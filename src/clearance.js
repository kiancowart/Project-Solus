/**
 * =============================================================================
 * clearance.js — Imperial flag + which hub channels are locked
 * =============================================================================
 * WHAT THIS FILE DOES
 *   Remembers whether Imperial Clearance is granted, and paints the hub:
 *   locked nav items, partition-seal overlays, Imported Channel panels,
 *   Imperial triad bound state, and offline Archives meta.
 *
 * FLAG STORAGE
 *   localStorage key / values come from CLEARANCE in content/boot-content.js
 *   (lattice.clearance = "imperial"). Legacy "deep" still counts as granted.
 *
 * LOCK RULES (isPanelLocked)
 *   Imperial granted     → nothing locked
 *   lockedUntilImperial  → Archives + Guest Channel (need 9-slot bind)
 *   lockedUntilProgress  → Flight Log + Chart (need STATUS bay puzzles)
 *
 * WHERE TO EDIT
 *   Which panels stay sealed          → CLEARANCE in content/boot-content.js
 *   Banner titles                     → CHANNEL_TITLES below (keep in sync
 *                                       with CHROME_CLEAR in src/nav.js)
 *   Seal overlay copy                 → CLEARANCE.seal / progressSeal
 *
 * EVENTS
 *   lattice:clearance — fired after applyClearanceUI({ imperial })
 * =============================================================================
 */

import { CLEARANCE, IMPORTED_CHANNELS } from "../content/boot-content.js";
import { isChannelUnlocked } from "./progress.js";
import { paintArchivesMeta } from "./archives.js";
import { audio } from "./audio.js";
import { prefersReducedMotion, typeText } from "./motion.js";

/* ==========================================================================
   IMPERIAL CLEARANCE — persistence (localStorage)
   ========================================================================== */

const CLEARANCE_KEY = CLEARANCE?.storageKey ?? "lattice.clearance";
const CLEARANCE_IMPERIAL = CLEARANCE?.imperialValue ?? "imperial";
const CLEARANCE_LEGACY_DEEP = CLEARANCE?.deepValue ?? "deep";

/** True for this page load even if localStorage is blocked. */
let sessionImperial = false;

/** True after a successful 9-slot bind (or pad cheat 111). */
export function hasImperialClearance() {
  if (sessionImperial) return true;
  try {
    const v = localStorage.getItem(CLEARANCE_KEY);
    return v === CLEARANCE_IMPERIAL || v === CLEARANCE_LEGACY_DEEP;
  } catch {
    return false;
  }
}

/** Write the Imperial flag. Call completeImperialBind() in imperial.js for the full unlock. */
export function grantImperialClearance() {
  sessionImperial = true;
  try {
    localStorage.setItem(CLEARANCE_KEY, CLEARANCE_IMPERIAL);
  } catch {
    /* session flag still unlocks */
  }
}

/* ==========================================================================
   IMPORTED CHANNELS — Lux Mori gate + hex channel copy
   ========================================================================== */

/** In-memory only — refresh / new load always starts at the code box. */
let luxMoriUnlocked = false;

function normalizePassphrase(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

function isLuxMoriUnlocked() {
  return luxMoriUnlocked;
}

function setLuxMoriUnlocked() {
  luxMoriUnlocked = true;
}

/** Drop any leftover session flag from earlier builds. */
function clearStaleLuxMoriStorage() {
  try {
    sessionStorage.removeItem("lattice.guest.luxMori");
  } catch {
    /* private mode */
  }
}

function paintImportedChannelCopy() {
  const lux = IMPORTED_CHANNELS?.luxMori;
  const hex = IMPORTED_CHANNELS?.hex;
  const luxMsg = document.getElementById("guest-lux-mori-message");
  const hexMsg = document.getElementById("guest-hex-message");
  // Lux Mori body is typed in on unlock — only paint if already unlocked.
  if (luxMsg && lux?.message != null && isLuxMoriUnlocked()) {
    luxMsg.textContent = lux.message;
  }
  if (hexMsg && hex?.message != null) hexMsg.textContent = hex.message;
}

/** Match number-pad DENIED flash duration (src/boot.js). */
const LUX_MORI_DENY_MS = 700;

let luxMoriRevealTimer = 0;
let luxMoriRevealBusy = false;
let luxMoriDenyTimer = 0;
let luxMoriDenyLocked = false;

function resetLuxMoriGateVisual() {
  const root = document.getElementById("guest-lux-mori");
  const gate = document.getElementById("guest-lux-mori-gate");
  const copy = document.getElementById("guest-lux-mori-copy");
  const message = document.getElementById("guest-lux-mori-message");
  const status = document.getElementById("guest-lux-mori-status");
  const commit = gate?.querySelector(".guest-channel__commit");
  root?.classList.remove("is-unlocked");
  if (gate) {
    gate.hidden = false;
    gate.classList.remove("is-purging", "is-denied", "is-shake");
    gate.removeAttribute("aria-busy");
  }
  if (copy) copy.hidden = true;
  if (message) message.textContent = "";
  if (status) {
    status.textContent = "";
    status.className = "guest-channel__status";
  }
  if (commit) commit.disabled = false;
}

/** Purge the code box, then type the channel message (same typewriter as banners). */
function revealLuxMoriChannel({ animate = false } = {}) {
  const root = document.getElementById("guest-lux-mori");
  const gate = document.getElementById("guest-lux-mori-gate");
  const copy = document.getElementById("guest-lux-mori-copy");
  const message = document.getElementById("guest-lux-mori-message");
  const status = document.getElementById("guest-lux-mori-status");
  const commit = gate?.querySelector(".guest-channel__commit");
  if (!root || luxMoriRevealBusy) return;

  const fullText = IMPORTED_CHANNELS?.luxMori?.message ?? "";

  const showMessage = async (typeIn) => {
    luxMoriRevealTimer = 0;
    if (status) {
      status.textContent = "";
      status.className = "guest-channel__status";
    }
    if (gate) {
      gate.hidden = true;
      gate.classList.remove("is-purging", "is-denied", "is-shake");
      gate.removeAttribute("aria-busy");
    }
    if (commit) commit.disabled = false;
    if (copy) copy.hidden = false;
    // Unlock class last so CSS never shows gate + message together.
    root.classList.add("is-unlocked");
    if (!message) {
      luxMoriRevealBusy = false;
      return;
    }
    if (typeIn && !prefersReducedMotion()) {
      message.textContent = "";
      await typeText(message, fullText);
    } else {
      message.textContent = fullText;
    }
    luxMoriRevealBusy = false;
  };

  if (animate && gate && !root.classList.contains("is-unlocked") && !prefersReducedMotion()) {
    luxMoriRevealBusy = true;
    luxMoriDenyLocked = false;
    window.clearTimeout(luxMoriDenyTimer);
    setLuxMoriUnlocked();
    if (status) {
      status.textContent = "";
      status.className = "guest-channel__status";
    }
    if (commit) commit.disabled = true;
    audio.play("unlock");
    gate.classList.remove("is-denied", "is-shake");
    gate.classList.add("is-purging");
    gate.setAttribute("aria-busy", "true");
    audio.playGlitchBurst({ count: 4, gapMs: 55 });
    window.clearTimeout(luxMoriRevealTimer);
    luxMoriRevealTimer = window.setTimeout(() => {
      void showMessage(true);
    }, 480);
    return;
  }

  setLuxMoriUnlocked();
  void showMessage(false);
}

/** Same DENIED shake + sting as the imperial number pad. */
function denyLuxMoriGate() {
  const gate = document.getElementById("guest-lux-mori-gate");
  const input = document.getElementById("guest-lux-mori-pass");
  const status = document.getElementById("guest-lux-mori-status");
  if (!gate || luxMoriDenyLocked || luxMoriRevealBusy) return;

  luxMoriDenyLocked = true;
  if (input) input.value = "";
  if (status) {
    status.textContent = "DENIED";
    status.className = "guest-channel__status guest-channel__status--deny";
  }
  gate.classList.remove("is-denied");
  void gate.offsetWidth;
  gate.classList.add("is-denied");
  audio.play("deny");

  window.clearTimeout(luxMoriDenyTimer);
  luxMoriDenyTimer = window.setTimeout(() => {
    if (status) {
      status.textContent = "";
      status.className = "guest-channel__status";
    }
    gate.classList.remove("is-denied");
    luxMoriDenyLocked = false;
    luxMoriDenyTimer = 0;
  }, LUX_MORI_DENY_MS);
}

function wireLuxMoriGate() {
  const form = document.getElementById("guest-lux-mori-gate");
  const input = document.getElementById("guest-lux-mori-pass");
  if (!form || !input || form.dataset.wired === "1") return;
  form.dataset.wired = "1";

  const expected = normalizePassphrase(IMPORTED_CHANNELS?.luxMori?.passphrase);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (luxMoriRevealBusy || luxMoriDenyLocked || form.classList.contains("is-purging")) {
      return;
    }
    const attempt = normalizePassphrase(input.value);
    if (expected && attempt === expected) {
      revealLuxMoriChannel({ animate: true });
      return;
    }
    denyLuxMoriGate();
  });
}

/** Keep LUX MORI on the code box until passphrase unlock this page load. */
export function syncLuxMoriChannel() {
  if (isLuxMoriUnlocked()) {
    const root = document.getElementById("guest-lux-mori");
    if (root && !root.classList.contains("is-unlocked")) {
      revealLuxMoriChannel({ animate: false });
    }
    return;
  }
  resetLuxMoriGateVisual();
}

/** Paint Imported Channel copy and wire the Lux Mori passphrase gate. */
export function initGuestChannel() {
  clearStaleLuxMoriStorage();
  paintImportedChannelCopy();
  wireLuxMoriGate();
  syncLuxMoriChannel();
}

/* ==========================================================================
   CHANNEL LOCKS / PARTITION UI
   ========================================================================== */

/** Red channel-banner copy — keyed by nav `data-panel` */
export const CHANNEL_TITLES = {
  terminal: "FTHFLL // KERNEL INTERFACE",
  overview: "HULL TELEMETRY // CRAFT FUNCTIONALITY",
  flightlog: "INTERNAL DATABASE // PERSONAL RECORD",
  imperial: "EMERGENCY OVERRIDE // RECOVERY AUTHORIZATION",
  archives: "ARCHIVES // SHIP MEMORY",
  cartography: "CARTOGRAPHY // STELLAR CHART",
  diagnostics: "FIDELITY BUS // SIGNAL DIAGNOSTICS",
  "guest-campaign-1":
    IMPORTED_CHANNELS?.luxMori?.title ?? "EXTERNAL // LUX MORI",
  "guest-corrupt":
    IMPORTED_CHANNELS?.hex?.title ?? "EXTERNAL // 4357555a48455245",
};

const LOCKED_UNTIL_IMPERIAL =
  CLEARANCE?.lockedUntilImperial ?? ["archives", "auxiliary"];

const LOCKED_UNTIL_PROGRESS =
  CLEARANCE?.lockedUntilProgress ?? ["flightlog", "cartography"];

export function isPanelLocked(panelId) {
  if (hasImperialClearance()) return false;
  if (LOCKED_UNTIL_IMPERIAL.includes(panelId)) {
    return true;
  }
  if (LOCKED_UNTIL_PROGRESS.includes(panelId)) {
    return !isChannelUnlocked(panelId);
  }
  return false;
}

export function sealMarkup(kind = "imperial") {
  const cfg =
    kind === "progress"
      ? CLEARANCE?.progressSeal
      : CLEARANCE?.seal;
  const title = cfg?.title ?? "PARTITION LOCKED";
  const body =
    cfg?.body ??
    (kind === "progress"
      ? "Channel offline. Restore INNER diagnostics on STATUS."
      : "Imperial Clearance required.");
  return `
    <div class="partition-seal" role="status">
      <p class="partition-seal__sigil" aria-hidden="true">▽</p>
      <p class="partition-seal__title">${title}</p>
      <p class="partition-seal__body">${body}</p>
    </div>`;
}

/** Classes snapped on when Imperial Clearance is already granted. */
export const IMPERIAL_GATE_BOUND_CLASSES = [
  "is-binding",
  "is-sides-out",
  "is-mid-filled",
  "is-banquet-in",
  "is-seal-bound",
  "is-reset-in",
  "is-reset-ready",
];

const IMPERIAL_GATE_TRANSIENT_CLASSES = ["is-mid-filling", "is-mid-glitch"];

/** Sync #imperial-gate to the final bound (or cleared) visual state. */
export function syncImperialGateVisual(granted) {
  const gate = document.getElementById("imperial-gate");
  if (!gate) return;

  // Bind sequence owns these classes + the mid-fill clip-path. A window
  // focus / applyClearanceUI pass mid-animation used to strip is-sides-out
  // while playGlitchMidFill kept painting the fill — outline triangles
  // overlapping the solid mid glyph.
  if (!granted && gate.classList.contains("is-playing-bind")) return;

  gate.classList.toggle("is-granted", granted);
  const assemble = document.getElementById("imperial-assemble");
  if (assemble) assemble.hidden = false;

  for (const cls of IMPERIAL_GATE_TRANSIENT_CLASSES) {
    gate.classList.remove(cls);
  }

  if (granted) {
    gate.classList.add(...IMPERIAL_GATE_BOUND_CLASSES);
    const img = gate.querySelector(".imperial-tri__banquet-img");
    const deferred = img?.getAttribute("data-src");
    if (img && deferred && !img.getAttribute("src")) {
      img.src = deferred;
      img.removeAttribute("data-src");
    }
  } else {
    gate.classList.remove(...IMPERIAL_GATE_BOUND_CLASSES);
  }

  const fillEl = gate.querySelector(".imperial-tri__glyph--fill");
  if (fillEl) fillEl.style.clipPath = "";
}

/**
 * Repaint locks, seals, Imperial gate chrome, and Archives meta line.
 * Call after any clearance / STATUS unlock change.
 */
export function applyClearanceUI() {
  const imperial = hasImperialClearance();
  document.body.classList.toggle("has-deep-clearance", imperial);
  document.body.classList.toggle("has-imperial-clearance", imperial);

  document.querySelectorAll(".nav-item[data-panel]").forEach((btn) => {
    const locked = isPanelLocked(btn.dataset.panel);
    btn.classList.toggle("is-locked", locked);
    if (locked) btn.setAttribute("aria-disabled", "true");
    else btn.removeAttribute("aria-disabled");
  });

  document.querySelectorAll(".nav-group--guest .nav-item--toggle").forEach((btn) => {
    const locked = isPanelLocked("guest-campaign-1");
    btn.classList.toggle("is-locked", locked);
    if (locked) btn.setAttribute("aria-disabled", "true");
    else btn.removeAttribute("aria-disabled");
  });

  document.querySelectorAll(".panel[data-panel]").forEach((panel) => {
    const id = panel.dataset.panel;
    const body = panel.querySelector(".panel__body");
    if (!body) return;

    const seal = body.querySelector(":scope > .partition-seal");
    const locked = isPanelLocked(id);
    const kind = LOCKED_UNTIL_PROGRESS.includes(id) ? "progress" : "imperial";

    if (locked) {
      body.classList.add("is-sealed");
      if (seal) seal.remove();
      body.insertAdjacentHTML("afterbegin", sealMarkup(kind));
    } else {
      body.classList.remove("is-sealed");
      seal?.remove();
    }
  });

  syncImperialGateVisual(imperial);

  document.querySelectorAll(".lattice-route--nav, .nav-route").forEach((el) => {
    el.hidden = !imperial;
  });
  const gateHub = document.getElementById("gate-hub");
  if (gateHub) gateHub.hidden = !imperial;

  if (imperial) initGuestChannel();

  window.dispatchEvent(
    new CustomEvent("lattice:clearance", { detail: { imperial } })
  );

  paintArchivesMeta();
}
