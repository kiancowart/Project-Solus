/**
 * =============================================================================
 * imperial.js — Nine-well seal assembler + purge / bind animation
 * =============================================================================
 * WHAT THIS FILE DOES
 *   Imperial Clearance panel: three triangles × three wells. Each well wants
 *   the matching planet + Flight Log fragment. Well → seal mapping shuffles
 *   within veil / neutral / scourge bands (progress.getSealWellAssignments).
 *
 * CORRECT BIND
 *   Planet dropdown + fragment for that well's seal (EMPIRE_SEALS).
 *   Fragment chips in the tray stay scrambled until that Chart dossier is done.
 *
 * ANIMATION TIMING (playBindSequence) — edit the constants at the top
 *   EMPTY_TRI_HOLD_MS, SIDES_OUT_MS, BANQUET_SCAN_MS, RESET_SCAN_MS
 *   CSS classes on #imperial-gate drive the visuals (see main.css).
 *   is-playing-bind locks interaction + stops clearance resync mid-sequence.
 *
 * PURGE
 *   Confirm Y → wipeLatticeProgress + Imago reset sting + reload pad.
 *
 * DEV
 *   Pad code 111 calls completeImperialBind() without the animation.
 * =============================================================================
 */

import { IMPERIAL_SLOTS, EMPIRE_SEALS } from "../content/arg-path.js";
import { wipeLatticeProgress } from "./progress.js";
import { playBootLogo } from "./boot.js";
import { audio } from "./audio.js";
import { sleep, bootMs, prefersReducedMotion, scrambleText, descrambleText, createCrtSelect } from "./motion.js";
import {
  grantImperialClearance,
  hasImperialClearance,
  applyClearanceUI,
  syncImperialGateVisual,
} from "./clearance.js";
import {
  getClearanceDraft,
  setClearanceDraft,
  getRecoveredFragments,
  unlockChannelsForImperialBind,
  getSealForWell,
  getSealWellAssignments,
  isDossierUnlocked,
  hasSeenDescramble,
  markDescrambleSeen,
} from "./progress.js";
import { initHullPlan } from "./hull.js";
import { initFlightLog } from "./flight-log.js";
import { setNavInteractionLocked } from "./nav.js";

const INTERCEPT_HREF = "index.html";
/** CRT blackout before Imago on purge. */
const BLACKOUT_MS = 900;
/** Well corner ids per triangle (top-left, top-right, bottom). */
const CORNER_ORDER = ["tl", "tr", "bb"];
/** Left + right triangles hitch onto mid. */
const SIDES_OUT_MS = 2000;
/** Hold on three empty triangles after seals glitch out */
const EMPTY_TRI_HOLD_MS = 2400;
/** Banquet image scan-in. */
const BANQUET_SCAN_MS = 1500;
/** Silence on the filled triangle after the post-fill glitch. */
const TRI_SOLO_HOLD_MS = 9000;
/** Reset / purge scan. */
const RESET_SCAN_MS = 900;

/** Decode banquet image before the bind scan so it does not pop in late. */
async function waitBanquetImageReady() {
  const img = document.querySelector(".imperial-tri__banquet-img");
  if (!img) return;
  const deferred = img.getAttribute("data-src");
  if (deferred && !img.getAttribute("src")) {
    img.src = deferred;
    img.removeAttribute("data-src");
  }
  try {
    if (typeof img.decode === "function") {
      await img.decode();
      return;
    }
  } catch {
    /* fall through to load listeners */
  }
  if (img.complete && img.naturalWidth > 0) return;
  await new Promise((resolve) => {
    const done = () => {
      img.removeEventListener("load", done);
      img.removeEventListener("error", done);
      resolve();
    };
    img.addEventListener("load", done, { once: true });
    img.addEventListener("error", done, { once: true });
  });
}

function normFrag(s) {
  return String(s ?? "")
    .trim()
    .toUpperCase()
    .replace(/[▽▼\s]+/g, "");
}

/** Physical wells 1–9 (HTML data-slots on each triangle). */
function wellNumbers() {
  return [1, 2, 3, 4, 5, 6, 7, 8, 9];
}

/**
 * Same unlocks as a successful 9-slot Imperial bind:
 * clearance flag + Chart/Flight Log channels + STATUS hull progress.
 * Used by the assembler and the pad "111" dev cheat.
 */
export function completeImperialBind({ playStinger = true } = {}) {
  grantImperialClearance();
  unlockChannelsForImperialBind();
  if (playStinger) audio.play("imperial");
  applyClearanceUI();
  initHullPlan.applyHullUI?.();
  initFlightLog.refreshAccess?.();
}

/** Bind #imperial-gate wells, tray, submit, autofill, and purge confirm. */
export function initImperialClearance() {
  const root = document.getElementById("imperial-gate");
  const triad = document.getElementById("imperial-triad");
  const tray = document.getElementById("imperial-tray");
  const submit = document.getElementById("imperial-submit");
  const autofillBtn = document.getElementById("imperial-autofill");
  const assemble = document.getElementById("imperial-assemble");
  const btn = document.getElementById("imperial-purge-btn");
  const menu = document.getElementById("imperial-confirm");
  const input = document.getElementById("imperial-confirm-input");
  if (!root || !triad) return;

  let busy = false;
  const slotState = {};

  // Ensure shuffle exists for this playthrough
  getSealWellAssignments();

  const draft = getClearanceDraft();
  for (const n of wellNumbers()) {
    const saved = draft.slots?.[n] ?? draft.slots?.[String(n)] ?? {};
    slotState[n] = {
      planetId: saved.planetId ?? "",
      fragment: saved.fragment ?? "",
    };
  }

  const persistDraft = () => {
    setClearanceDraft({ slots: { ...slotState } });
  };

  const beginBindLock = () => {
    busy = true;
    root.classList.add("is-playing-bind");
    setNavInteractionLocked(true);
    if (submit) submit.disabled = true;
    if (autofillBtn) autofillBtn.disabled = true;
  };

  const endBindLock = () => {
    root.classList.remove("is-playing-bind");
    setNavInteractionLocked(false);
    busy = false;
    if (!hasImperialClearance()) {
      if (submit) submit.disabled = false;
      if (autofillBtn) autofillBtn.disabled = false;
    }
  };

  const syncGrantedUI = () => {
    if (busy || root.classList.contains("is-playing-bind")) return;
    if (assemble) assemble.hidden = false;
    applyClearanceUI();
  };

  const fragmentUsable = (fragment) => {
    const slot = IMPERIAL_SLOTS.find(
      (s) => normFrag(s.fragment) === normFrag(fragment)
    );
    return Boolean(slot && isDossierUnlocked(slot.planetId));
  };

  const denyScrambledUse = (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.play("deny");
  };

  /** Fragment chips: scrambled until Chart dossier; click/drag fills empty wells. */
  const renderTray = () => {
    if (!tray) return;
    if (busy || root.classList.contains("is-playing-bind")) return;
    tray.replaceChildren();
    const frags = getRecoveredFragments();
    const known = IMPERIAL_SLOTS.filter((s) =>
      frags.has(normFrag(s.fragment))
    );
    if (!known.length) {
      const empty = document.createElement("p");
      empty.className = "imperial-tray__empty";
      empty.textContent = "TRAY EMPTY";
      tray.appendChild(empty);
      return;
    }
    for (const s of known) {
      const unlocked = isDossierUnlocked(s.planetId);
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "imperial-frag";
      chip.dataset.fragment = s.fragment;
      chip.dataset.planetId = s.planetId;
      chip.title = unlocked
        ? `${s.planetName} · ${s.sealName ?? ""}`
        : "CORRUPTED — RESOLVE SYSTEM MAP FIRST";

      if (!unlocked) {
        chip.classList.add("is-scrambled", "is-locked");
        chip.textContent = scrambleText(s.fragment, 4);
        chip.draggable = false;
        chip.setAttribute("aria-disabled", "true");
        chip.addEventListener("click", denyScrambledUse);
        chip.addEventListener("dragstart", denyScrambledUse);
        tray.appendChild(chip);
        continue;
      }

      chip.draggable = false;
      chip.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        const startX = e.clientX;
        const startY = e.clientY;
        let dragging = false;
        let ghost = null;
        const page = document.documentElement;
        const placeGhost = (clientX, clientY) => {
          if (!ghost) {
            ghost = document.createElement("div");
            ghost.className = `${chip.className} imperial-frag--ghost`;
            ghost.classList.remove("is-dragging");
            ghost.setAttribute("aria-hidden", "true");
            document.body.appendChild(ghost);
          }
          ghost.textContent = chip.textContent;
          const w = ghost.offsetWidth;
          const h = ghost.offsetHeight;
          ghost.style.transform = `translate(${clientX - w / 2}px, ${clientY - h / 2}px)`;
        };
        const clearGhost = () => {
          ghost?.remove();
          ghost = null;
        };
        const move = (ev) => {
          if (!dragging) {
            if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) return;
            dragging = true;
            chip.classList.add("is-dragging");
            page.classList.add("is-lattice-drag");
          }
          placeGhost(ev.clientX, ev.clientY);
          const under = document.elementFromPoint(ev.clientX, ev.clientY);
          const canDrop = Boolean(
            under?.closest?.(".imperial-well__frag") ||
              under?.closest?.(".imperial-well")
          );
          page.classList.toggle("is-lattice-drop", canDrop);
        };
        const finish = (ev, dropped) => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          window.removeEventListener("pointercancel", cancel);
          page.classList.remove("is-lattice-drag", "is-lattice-drop");
          clearGhost();
          if (!dragging) return;
          chip.classList.remove("is-dragging");
          chip.dataset.suppressClick = "1";
          if (!dropped) return;
          const under = document.elementFromPoint(ev.clientX, ev.clientY);
          const input =
            under?.closest?.(".imperial-well__frag") ||
            under?.closest?.(".imperial-well")?.querySelector(".imperial-well__frag");
          if (!input) return;
          if (!fragmentUsable(s.fragment)) {
            audio.play("deny");
            return;
          }
          input.value = s.fragment;
          const slotNum = Number(input.closest(".imperial-well")?.dataset.slot);
          if (slotState[slotNum]) slotState[slotNum].fragment = s.fragment;
          persistDraft();
          audio.play("click");
        };
        const up = (ev) => finish(ev, true);
        const cancel = (ev) => finish(ev, false);
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", cancel);
      });
      chip.addEventListener("click", (e) => {
        if (chip.dataset.suppressClick) {
          delete chip.dataset.suppressClick;
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        audio.play("click");
        for (const n of wellNumbers()) {
          const st = slotState[n];
          if (!st.fragment) {
            st.fragment = s.fragment;
            persistDraft();
            renderTriad();
            return;
          }
        }
      });
      tray.appendChild(chip);
      const trayId = `tray:${s.fragment}`;
      if (hasSeenDescramble(trayId)) {
        chip.textContent = s.fragment;
        chip.classList.remove("is-scrambled");
      } else {
        chip.classList.add("is-scrambled");
        chip.textContent = scrambleText(s.fragment, 4);
        markDescrambleSeen(trayId);
        void descrambleText(chip, s.fragment, { durationMs: 850 });
      }
    }
  };

  /** One well: seal name (shuffled), planet CRT-select, fragment text/drop. */
  const buildWell = (slotNum, corner) => {
    const seal = getSealForWell(slotNum);
    const st = slotState[slotNum];
    const well = document.createElement("div");
    well.className = "imperial-well";
    well.dataset.slot = String(slotNum);
    well.dataset.corner = corner;
    if (seal?.id) well.dataset.seal = seal.id;

    const body = document.createElement("div");
    body.className = "imperial-well__body";

    const idx = document.createElement("span");
    idx.className = "imperial-well__idx";
    idx.textContent = seal?.name ?? "····";
    idx.title = seal?.facet ?? "";

    const planetSelect = createCrtSelect({
      className: "imperial-well__planet",
      ariaLabel: `${seal?.name ?? "Seal"} planet`,
      placeholder: "▽",
      value: st.planetId || "",
      options: [
        { value: "", label: "▽" },
        ...EMPIRE_SEALS.map((s) => ({
          value: s.planetId,
          label: s.planetName,
        })),
      ],
      onChange: (v) => {
        st.planetId = v;
        persistDraft();
        audio.play("dropdownToggle");
      },
    });

    const frag = document.createElement("input");
    frag.className = "imperial-well__frag";
    frag.type = "text";
    frag.autocomplete = "off";
    frag.spellcheck = false;
    frag.placeholder = "····";
    frag.setAttribute("aria-label", `${seal?.name ?? "Seal"} fragment`);
    frag.value = st.fragment || "";
    frag.addEventListener("input", () => {
      st.fragment = frag.value;
      persistDraft();
    });
    frag.addEventListener("dragover", (e) => e.preventDefault());
    frag.addEventListener("drop", (e) => {
      e.preventDefault();
      const data = e.dataTransfer.getData("text/plain");
      if (!data) return;
      if (!fragmentUsable(data)) {
        audio.play("deny");
        return;
      }
      frag.value = data;
      st.fragment = data;
      persistDraft();
      audio.play("click");
    });

    body.append(idx, planetSelect.root, frag);
    well.appendChild(body);

    body.addEventListener("animationend", (e) => {
      if (e.animationName === "imperial-deny-glitch") {
        well.classList.remove("is-deny-shake");
      }
    });

    well.title = seal ? `${seal.name} — ${seal.facet}` : `Well ${slotNum}`;
    return well;
  };

  const renderTriad = () => {
    if (busy || root.classList.contains("is-playing-bind")) return;
    for (const host of triad.querySelectorAll(".imperial-tri__corners")) {
      host.replaceChildren();
      const nums = String(host.dataset.slots || "")
        .split(",")
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      nums.forEach((slotNum, i) => {
        host.appendChild(buildWell(slotNum, CORNER_ORDER[i] || "bb"));
      });
    }
  };

  /** Slow stop-start loading-bar fill with warped button ticks. */
  const playGlitchMidFill = async () => {
    const fillEl = root.querySelector(".imperial-tri__glyph--fill");
    root.classList.add("is-mid-filling");

    const chunks = [
      0.05, 0.04, 0.07, 0.03, 0.09, 0.05, 0.06, 0.04, 0.08, 0.03, 0.1, 0.05,
      0.07, 0.04, 0.06, 0.08, 0.03, 0.05,
    ];
    let progress = 0;

    for (const chunk of chunks) {
      root.classList.add("is-mid-filling");
      progress = Math.min(1, progress + chunk);
      if (fillEl) {
        const remain = Math.max(0, (1 - progress) * 100);
        fillEl.style.clipPath = `inset(0 0 ${remain.toFixed(2)}% 0)`;
      }
      audio.play("glitchClick");
      await sleep(90 + Math.floor(Math.random() * 110));
      if (progress < 1 && Math.random() < 0.7) {
        await sleep(280 + Math.floor(Math.random() * 320));
      }
    }

    if (fillEl) fillEl.style.clipPath = "";
    root.classList.remove("is-mid-filling");
    root.classList.add("is-mid-filled");
  };

  const playRevealScan = async (durationMs, gainScale = 3.6) => {
    if (!audio.enabled) {
      try {
        await audio.enable();
      } catch {
        /* ignore */
      }
    }
    audio.play("revealScan", { durationMs, gainScale });
  };

  /**
   * Bind choreography. CSS classes are the edit surface for look;
   * sleeps / *_MS constants are the edit surface for pace.
   */
  const playBindSequence = async () => {
    beginBindLock();

    try {
      // Music drops for the bind animation
      audio.pauseSoundtrack();
      audio.play("imperial");

      const banquetReady = waitBanquetImageReady();

      if (prefersReducedMotion()) {
        syncImperialGateVisual(true);
        completeImperialBind({ playStinger: false });
        await banquetReady;
        await audio.playPostImperialMusic();
        window.dispatchEvent(
          new CustomEvent("lattice:clearance", { detail: { imperial: true } })
        );
        return;
      }

      // 1) Chrome hide; seals glitch out → hold on empty triangles
      root.classList.add("is-binding");
      audio.playGlitchBurst({ count: 5, gapMs: 80 });
      await sleep(900);
      await sleep(EMPTY_TRI_HOLD_MS);

      // 2) Left + right hitch onto mid
      void playRevealScan(SIDES_OUT_MS, 3.6);
      root.classList.add("is-sides-out");
      await sleep(SIDES_OUT_MS + 80);
      await sleep(1100);

      // Brief mid glitch, then fill
      root.classList.add("is-mid-glitch");
      audio.play("glitchClick");
      await sleep(180);
      audio.play("glitchClick");
      await sleep(400);
      root.classList.remove("is-mid-glitch");

      await playGlitchMidFill();

      /* Brief whole-screen hitch — same glitch burst as the pad laugh, much shorter.
         The hitch clears everything but the filled triangle and the CRT, and cuts the beds. */
      document.body.classList.remove("is-imperial-shake");
      void document.body.offsetWidth;
      document.body.classList.add("is-imperial-shake");
      audio.playGlitchBurst({ count: 6, gapMs: 70 });
      await sleep(320);
      document.body.classList.remove("is-imperial-shake");
      document.body.classList.add("is-tri-solo");
      audio.stopRevealScan();
      audio.stopImperialSting();
      audio.stopAmbience();
      audio.pauseSoundtrack();

      await sleep(TRI_SOLO_HOLD_MS);

      document.body.classList.remove("is-tri-solo");

      // 3) Banquet scan — picture, then music and ambience, on their existing entrances
      void playRevealScan(BANQUET_SCAN_MS, 4.0);
      root.classList.add("is-banquet-in");
      void audio.startAmbience();
      void audio.playPostImperialMusic();
      await Promise.all([sleep(BANQUET_SCAN_MS + 80), banquetReady]);

      root.classList.add("is-seal-bound");

      // 4) RESET scans back in, then grant
      root.classList.add("is-reset-in");
      await sleep(RESET_SCAN_MS);
      root.classList.add("is-reset-ready");

      completeImperialBind({ playStinger: false });
      window.dispatchEvent(
        new CustomEvent("lattice:clearance", { detail: { imperial: true } })
      );
    } finally {
      document.body.classList.remove("is-imperial-shake", "is-tri-solo");
      if (!hasImperialClearance()) {
        void audio.startAmbience();
        audio.resumeSoundtrack();
      }
      endBindLock();
    }
  };

  const shakeWrongSeals = (slotNums) => {
    for (const slotNum of slotNums) {
      const well = triad.querySelector(`.imperial-well[data-slot="${slotNum}"]`);
      if (!well) continue;
      well.classList.remove("is-deny-shake");
      void well.offsetWidth;
      well.classList.add("is-deny-shake");
    }
  };

  const tryBind = () => {
    if (hasImperialClearance() || busy) return;

    const wrong = [];
    for (const n of wellNumbers()) {
      const seal = getSealForWell(n);
      const st = slotState[n];
      if (
        !seal ||
        st.planetId !== seal.planetId ||
        normFrag(st.fragment) !== normFrag(seal.fragment)
      ) {
        wrong.push(n);
      }
    }

    if (wrong.length) {
      audio.play("deny");
      shakeWrongSeals(wrong);
      return;
    }

    beginBindLock();
    void playBindSequence();
  };

  const autofillSeals = () => {
    if (hasImperialClearance() || busy) return;
    for (const n of wellNumbers()) {
      const seal = getSealForWell(n);
      slotState[n] = {
        planetId: seal?.planetId ?? "",
        fragment: seal?.fragment ?? "",
      };
    }
    persistDraft();
    renderTriad();
    audio.play("click");
  };

  submit?.addEventListener("click", tryBind);
  autofillBtn?.addEventListener("click", autofillSeals);

  renderTriad();
  renderTray();
  syncGrantedUI();

  window.addEventListener("lattice:fragments", renderTray);
  window.addEventListener("lattice:dossier", renderTray);
  let onImperialChannel = false;
  window.addEventListener("lattice:channel", (e) => {
    const here = e.detail?.panel === "imperial";
    if (here && !onImperialChannel) {
      // Revisit: keep prior tray descrambles — show clear text, do not replay
      renderTray();
    }
    onImperialChannel = here;
  });
  window.addEventListener("focus", () => {
    if (busy || root.classList.contains("is-playing-bind")) return;
    renderTray();
    syncGrantedUI();
  });

  /* ---- RESET — wipe ARG and return to tuner ---- */
  if (!btn || !menu || !input) return;

  const closeMenu = () => {
    menu.hidden = true;
    btn.hidden = false;
    input.value = "";
    btn.focus();
  };

  const openMenu = () => {
    btn.hidden = true;
    menu.hidden = false;
    input.value = "";
    input.focus();
  };

  const runResetExit = async () => {
    busy = true;
    audio.play("select");
    menu.hidden = true;
    btn.hidden = true;

    wipeLatticeProgress();
    audio.stopSoundtrack();

    const hub = document.getElementById("hub");
    const boot = document.getElementById("boot");
    const log = document.getElementById("boot-log");
    const gate = document.getElementById("boot-gate");
    const skip = document.getElementById("boot-skip");
    const logo = document.getElementById("boot-logo");

    if (hub) hub.hidden = true;
    if (boot) boot.hidden = false;
    if (gate) gate.hidden = true;
    if (skip) skip.hidden = true;
    if (log) {
      log.innerHTML = "";
      log.classList.remove("is-dimmed");
    }
    if (logo) {
      logo.hidden = true;
      logo.classList.remove("is-visible", "is-loading", "is-dismissed");
      logo.style.opacity = "";
    }

    document.body.classList.remove(
      "has-deep-clearance",
      "has-imperial-clearance"
    );

    await playBootLogo({ variant: "reset" });
    await sleep(bootMs(BLACKOUT_MS));
    if (audio.enabled) audio.markAmbienceLive();
    window.location.href = INTERCEPT_HREF;
  };

  btn.addEventListener("click", () => {
    if (busy || !menu.hidden) return;
    openMenu();
  });

  input.addEventListener("keydown", (e) => {
    if (menu.hidden || busy) return;
    if (e.key === "Escape") {
      e.preventDefault();
      audio.play("select");
      closeMenu();
      return;
    }
    if (e.key !== "Enter") return;
    e.preventDefault();
    const answer = input.value.trim().toLowerCase();
    if (answer === "y" || answer === "yes") {
      void runResetExit();
      return;
    }
    if (answer === "n" || answer === "no") {
      audio.play("select");
      closeMenu();
      return;
    }
    input.value = "";
  });
}

/** Tell Flight Log / others that fragments changed (tray refresh). */
export function refreshImperialTray() {
  window.dispatchEvent(new CustomEvent("lattice:fragments"));
}
