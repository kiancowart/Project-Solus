/**
 * =============================================================================
 * flight-log.js — Chronological log reader + fragment claims
 * =============================================================================
 * WHAT THIS FILE DOES
 *   Lists FLIGHT_LOG.entries (built from content/flight-log-entries.js).
 *   Search filters the index. Opening an entry pages the body. Nine entries
 *   hide a seal fragment in [[WORD]] markup — click claims it for Imperial.
 *
 * SCRAMBLE RULE
 *   Fragment entries scramble LOCATION until that world's Chart dossier unlocks.
 *   Every mention of an uncleared planet name inside log body copy is corrupted too
 *   (shared rule with Chart moon/dossier panels — see planet-text.js).
 *
 * AUDIO
 *   Optional entry.audio path (Heixin Morse clip). Player UI is in the reader.
 *
 * ENTRY RECOVERY
 *   Some rows stay locked until a recovery fragment is clicked in another
 *   entry. Locked titles are scrambled. Clicking a locked row shows
 *   FLIGHT_LOG_UI.recoveryLock, centered in this reader.
 *   Which token opens which rows, and where the token sits, is edited in
 *   content/flight-log-entries.js (ENTRY_RECOVERY_FRAGMENTS).
 *   Collecting a recovery fragment plays the Chart puzzle-clear sting.
 *   If its word matches a seal word, that one click also claims the Imperial
 *   tray, and clicking the seal word also unlocks those entries. A recovery
 *   word that matches no seal only unlocks entries.
 *
 * WHERE TO EDIT
 *   Story text, dates, fragment words, audio, locks → content/flight-log-entries.js
 *   Draft desk (manual promote) → lore/Player Facing/Flight Log/
 *   Fragment words: fragEntry({ word: "..." }) — synced onto EMPIRE_SEALS at boot
 * =============================================================================
 */

import { FLIGHT_LOG } from "../content/boot-content.js";
import { IMPERIAL_SLOTS, sealByPlanetId } from "../content/arg-path.js";
import { audio } from "./audio.js";
import { scrambleUnclearedPlanetNames } from "./planet-text.js";
import { applyClearanceUI } from "./clearance.js";
import {
  getRecoveredFragments,
  markFragmentRecovered,
  getRecoveredEntryFragments,
  markEntryFragmentRecovered,
  isDossierUnlocked,
  hasSeenDescramble,
  markDescrambleSeen,
} from "./progress.js";
import { scrambleText, descrambleText } from "./motion.js";

/** Bind Flight Log UI. refreshAccess() is hung on the function for Chart/Imperial. */
export function initFlightLog() {
  const flog = document.getElementById("flog");
  const host = document.getElementById("flog-journals");
  const reader = document.getElementById("flog-reader");
  const searchForm = document.getElementById("flog-search");
  const searchInput = document.getElementById("flog-query");
  const rail = document.getElementById("flog-rail");
  const railFill = document.getElementById("flog-rail-fill");
  const split = document.getElementById("flog-split");
  const journalCountEl = document.getElementById("flog-journal-count");
  const indexLabel = document.querySelector(".flog__index-label");
  const missEl = document.getElementById("flog-index-miss");
  const awaitEl = document.getElementById("flog-index-await");
  if (!host || !reader || !FLIGHT_LOG) return;

  const entries = FLIGHT_LOG.entries ?? [];
  const idle = FLIGHT_LOG.idle ?? "SELECT LOG ENTRY";

  let selectedBtn = null;
  let activeEntry = null;
  let filterQuery = "";
  let pages = [];
  let pageIndex = 0;
  let entryAudio = null;
  let entryAudioRaf = 0;
  /** While set, paint fragments as scrambled so descramble has something to reveal */
  let pendingDescrambleId = null;
  /** Entry id whose lock notice is showing in the reader (body stays hidden). */
  let lockViewId = null;
  /** Entry ids whose titles should animate from scramble → clear on the next paint. */
  const pendingTitleDescramble = new Set();
  /**
   * True while a claim is painting the index itself. The fragment event still
   * updates the Imperial tray, but this panel must not repaint over the
   * title descramble that paint is about to start.
   */
  let claimRefresh = false;

  const recoveryFragments = Array.isArray(FLIGHT_LOG.recoveryFragments)
    ? FLIGHT_LOG.recoveryFragments
    : [];
  const recoveryById = new Map(recoveryFragments.map((fragment) => [fragment.id, fragment]));
  const recoveryLockTemplate =
    FLIGHT_LOG.recoveryLock ??
    "ENTRY RECOVERY FRAGMENT REQUIRED\nFRAGMENT FOUND IN {entry}";

  const titleScrambleSeed = (id) => {
    const src = String(id ?? "");
    let hash = 0;
    for (let i = 0; i < src.length; i++) hash = (hash * 33 + src.charCodeAt(i)) >>> 0;
    return (hash % 89) + 1;
  };

  const isEntryLocked = (entry) => {
    if (!entry?.id) return false;
    const collected = getRecoveredEntryFragments();
    return recoveryFragments.some(
      (fragment) => fragment.unlocks.includes(entry.id) && !collected.has(fragment.id)
    );
  };

  /*
   * Lines before the first {entry} show once. From that line down, the
   * block repeats once per holding entry that still has an uncollected fragment.
   */
  const fillRecoveryTemplate = (template, titles) => {
    const text = String(template ?? "").replace(/\r\n/g, "\n");
    const names = titles.length ? titles : ["UNKNOWN ENTRY"];
    if (!text.includes("{entry}")) return text;
    const lines = text.split("\n");
    const firstWith = lines.findIndex((line) => line.includes("{entry}"));
    if (firstWith < 0) return text;
    const head = lines.slice(0, firstWith).join("\n");
    const tail = lines.slice(firstWith).join("\n");
    const repeated = names.map((name) => tail.replaceAll("{entry}", name));
    return [head, ...repeated].filter((part) => part !== "").join("\n");
  };

  const formatRecoveryLock = (entry) => {
    const collected = getRecoveredEntryFragments();
    const missing = recoveryFragments.filter(
      (fragment) => fragment.unlocks.includes(entry.id) && !collected.has(fragment.id)
    );
    const titles = [];
    const seen = new Set();
    for (const fragment of missing) {
      const host = entries.find((item) => item.id === fragment.foundIn);
      const title = host?.title ?? fragment.foundIn ?? "UNKNOWN ENTRY";
      if (seen.has(title)) continue;
      seen.add(title);
      titles.push(title);
    }
    return fillRecoveryTemplate(recoveryLockTemplate, titles);
  };

  const flogDescrambleId = (entryId) => `flog:${entryId}`;
  const sawFlogDescramble = (entryId) =>
    hasSeenDescramble(flogDescrambleId(entryId));
  const noteFlogDescramble = (entryId) =>
    markDescrambleSeen(flogDescrambleId(entryId));

  const stopEntryAudio = () => {
    if (entryAudioRaf) {
      cancelAnimationFrame(entryAudioRaf);
      entryAudioRaf = 0;
    }
    if (entryAudio) {
      try {
        entryAudio.pause();
      } catch {
        /* ignore */
      }
      entryAudio = null;
    }
  };

  const formatClock = (sec) => {
    if (!Number.isFinite(sec) || sec < 0) return "--:--";
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  };

  const bindEntryAudio = (entry) => {
    stopEntryAudio();
    const root = reader.querySelector("[data-flog-audio]");
    if (!root) return;
    const btn = root.querySelector("[data-flog-audio-toggle]");
    const fill = root.querySelector("[data-flog-audio-fill]");
    const timeEl = root.querySelector("[data-flog-audio-time]");
    const src = entry?.audio ? String(entry.audio) : "";
    if (!src || !btn) {
      root.classList.add("is-disabled");
      root.setAttribute("aria-disabled", "true");
      if (btn) btn.disabled = true;
      if (timeEl) timeEl.textContent = "--:--";
      if (fill) fill.style.transform = "scaleX(0)";
      return;
    }

    root.classList.remove("is-disabled");
    root.removeAttribute("aria-disabled");
    btn.disabled = false;
    const media = new Audio(src);
    media.preload = "metadata";
    entryAudio = media;

    const syncUi = () => {
      if (!entryAudio) return;
      const dur = entryAudio.duration;
      const cur = entryAudio.currentTime || 0;
      const pct = dur > 0 ? Math.min(1, cur / dur) : 0;
      if (fill) fill.style.transform = `scaleX(${pct})`;
      if (timeEl) {
        timeEl.textContent = Number.isFinite(dur)
          ? `${formatClock(cur)} / ${formatClock(dur)}`
          : `${formatClock(cur)} / --:--`;
      }
      btn.textContent = entryAudio.paused ? "▶" : "❚❚";
      btn.setAttribute(
        "aria-label",
        entryAudio.paused ? "Play log audio" : "Pause log audio"
      );
    };

    const tick = () => {
      syncUi();
      if (entryAudio && !entryAudio.paused) {
        entryAudioRaf = requestAnimationFrame(tick);
      } else {
        entryAudioRaf = 0;
      }
    };

    media.addEventListener("loadedmetadata", syncUi);
    media.addEventListener("ended", syncUi);
    media.addEventListener("error", () => {
      root.classList.add("is-disabled");
      btn.disabled = true;
      if (timeEl) timeEl.textContent = "ERR";
    });

    btn.addEventListener("click", async () => {
      if (!entryAudio) return;
      audio.play("click");
      try {
        if (entryAudio.paused) {
          await entryAudio.play();
          if (!entryAudioRaf) entryAudioRaf = requestAnimationFrame(tick);
        } else {
          entryAudio.pause();
        }
      } catch {
        root.classList.add("is-disabled");
        btn.disabled = true;
      }
      syncUi();
    });

    syncUi();
  };

  const knownFragments = new Set([
    ...IMPERIAL_SLOTS.map((s) => String(s.fragment).toUpperCase()),
    ...FLIGHT_LOG.entries
      .map((e) => String(e.fragment ?? "").toUpperCase())
      .filter(Boolean),
  ]);

  const escapeHtml = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  /** Unscrambled fragment-entry locations render as <strong> (visual cue). */
  const locationInnerHtml = (text, { scrambled, hasFragment }) => {
    const esc = escapeHtml(text);
    if (hasFragment && !scrambled) return `<strong>${esc}</strong>`;
    return esc;
  };

  const isFragInTray = (frag) => {
    const id = String(frag ?? "")
      .trim()
      .toUpperCase()
      .replace(/[▽▼\s]+/g, "");
    return Boolean(id) && getRecoveredFragments().has(id);
  };

  const planetMetaClear = (entry) => {
    if (entry?.location) return String(entry.location).toUpperCase();
    if (!entry?.planetId) return "—";
    const seal = sealByPlanetId(entry.planetId);
    return (seal?.planetName ?? entry.planetId).toUpperCase();
  };

  const planetUnlocked = (entry) =>
    Boolean(entry?.planetId) && isDossierUnlocked(entry.planetId);

  /** Only the nine fragment entries scramble LOC — until Chart dossier unlock. */
  const needsScramble = (entry) =>
    Boolean(entry?.fragment) && Boolean(entry?.planetId) && !planetUnlocked(entry);

  /* Zero-width payload so page measure sees `word` and the click still knows the id. */
  const encodeRecoveryToken = (word, id) => {
    let bits = "";
    const payload = String(id);
    for (let i = 0; i < payload.length; i++) {
      const code = payload.charCodeAt(i) & 127;
      for (let bit = 6; bit >= 0; bit--) {
        bits += (code >> bit) & 1 ? "\u200d" : "\u200c";
      }
    }
    return `${word}\u2060${bits}\u2060`;
  };

  const decodeRecoveryId = (bits) => {
    if (!bits || bits.length % 7 !== 0) return "";
    let id = "";
    for (let i = 0; i < bits.length; i += 7) {
      let code = 0;
      for (let bit = 0; bit < 7; bit++) {
        code = (code << 1) | (bits[i + bit] === "\u200d" ? 1 : 0);
      }
      id += String.fromCharCode(code);
    }
    return id;
  };

  const recoveryTokenRe = () =>
    /([A-Za-z0-9\-]+)\u2060([\u200c\u200d]+)\u2060/g;

  const expandRecoveryMarkers = (text) =>
    String(text ?? "").replace(/\[\[RECOVERY:([A-Za-z0-9_-]+)\]\]/g, (_, id) => {
      const spec = recoveryById.get(id);
      return spec ? encodeRecoveryToken(spec.word, spec.id) : "";
    });

  /** [[HIVE]] → word. [[RECOVERY:id]] → word plus a hidden id for the click. */
  const plainBody = (text) =>
    expandRecoveryMarkers(text).replace(/\[\[([A-Za-z0-9\-]+)\]\]/g, "$1");

  const searchBody = (text) => plainBody(text).replace(recoveryTokenRe(), "$1");

  /** Tray claim. False when the word is not a seal or is already in the tray. */
  const grantSeal = (word) => {
    if (!word || !knownFragments.has(word)) return false;
    if (isFragInTray(word)) return false;
    markFragmentRecovered(word);
    audio.play("imperial");
    return true;
  };

  /** Entry unlock. False when that recovery id is already collected. */
  const grantRecovery = (spec) => {
    if (!spec || getRecoveredEntryFragments().has(spec.id)) return false;
    markEntryFragmentRecovered(spec.id);
    audio.play("unlock");
    for (const entryId of spec.unlocks) {
      const entry = entries.find((item) => item.id === entryId);
      if (entry && !isEntryLocked(entry)) pendingTitleDescramble.add(entryId);
    }
    return true;
  };

  const refreshClaims = (sealed) => {
    claimRefresh = true;
    try {
      if (sealed) {
        window.dispatchEvent(new CustomEvent("lattice:fragments"));
        applyClearanceUI();
      }
      const openingId = lockViewId;
      const opening = openingId
        ? entries.find((item) => item.id === openingId && !isEntryLocked(item))
        : null;
      if (activeEntry) {
        if (sealed) void openEntry(activeEntry, { replayDescramble: false });
        else paintPage();
      }
      paintList();
      if (opening) {
        lockViewId = null;
        void openEntry(opening);
      }
    } finally {
      claimRefresh = false;
    }
  };

  /**
   * Seal click. When a recovery fragment uses this same word, also unlock
   * the entries that fragment opens.
   */
  const claimFragment = (frag) => {
    const id = String(frag ?? "")
      .trim()
      .toUpperCase()
      .replace(/[▽▼\s]+/g, "");
    if (!id || !knownFragments.has(id)) return;
    const sealed = grantSeal(id);
    let unlocked = false;
    for (const spec of recoveryFragments) {
      if (spec.word === id && grantRecovery(spec)) unlocked = true;
    }
    if (!sealed && !unlocked) return;
    refreshClaims(sealed);
  };

  /**
   * Recovery click. When this word is also a seal, also claim the Imperial tray.
   */
  const claimRecovery = (id) => {
    const spec = recoveryById.get(String(id ?? "").trim());
    if (!spec) return;
    const unlocked = grantRecovery(spec);
    const sealed = grantSeal(spec.word);
    if (!unlocked && !sealed) return;
    refreshClaims(sealed);
  };

  const recoveryButtonHtml = (id, word) => {
    const collected = getRecoveredEntryFragments().has(id);
    const cls = [
      "flog-inline-frag",
      "flog-recovery-frag",
      collected ? "is-claimed" : "is-boxed",
    ].join(" ");
    return `<button type="button" class="${cls}" data-recovery-frag="${escapeHtml(id)}" aria-pressed="${collected ? "true" : "false"}">${escapeHtml(word)}</button>`;
  };

  /**
   * Paint column HTML — fragment words become boxed/claimed buttons.
   * Recovery tokens are lifted out before the seal-word pass so one marker
   * stays one button. If that word is also a seal, the click handler claims both.
   */
  const colHtml = (text, entry) => {
    const held = [];
    const shielded = String(text ?? "").replace(recoveryTokenRe(), (_match, word, bits) => {
      held.push({ word, id: decodeRecoveryId(bits) });
      return `\u0001${held.length - 1}\u0001`;
    });
    const scrambled =
      needsScramble(entry) ||
      (pendingDescrambleId != null && pendingDescrambleId === entry?.id);
    let html = escapeHtml(scrambleUnclearedPlanetNames(shielded));
    // Wrap known fragment tokens (whole words)
    for (const id of knownFragments) {
      const re = new RegExp(`\\b(${id})\\b`, "gi");
      html = html.replace(re, (_, word) => {
        const up = word.toUpperCase();
        const claimed = isFragInTray(up);
        const display = scrambled ? scrambleText(up, 3) : up;
        const cls = [
          "flog-inline-frag",
          claimed ? "is-claimed" : "is-boxed",
          scrambled ? "is-scrambled" : "",
        ]
          .filter(Boolean)
          .join(" ");
        return `<button type="button" class="${cls}" data-inline-frag="${up}" aria-pressed="${claimed ? "true" : "false"}">${display}</button>`;
      });
    }
    html = html.replace(/\u0001(\d+)\u0001/g, (_match, index) => {
      const item = held[Number(index)];
      if (!item?.id) return escapeHtml(item?.word ?? "");
      const spec = recoveryById.get(item.id);
      return recoveryButtonHtml(item.id, spec?.word ?? item.word);
    });
    return html.replace(/\n/g, "<br />");
  };

  const bindInlineFrags = () => {
    reader.querySelectorAll("[data-inline-frag]").forEach((btn) => {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        claimFragment(btn.dataset.inlineFrag);
      });
    });
    reader.querySelectorAll("[data-recovery-frag]").forEach((btn) => {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        claimRecovery(btn.dataset.recoveryFrag);
      });
    });
  };

  const updateRail = () => {
    if (!railFill) return;
    const max = host.scrollHeight - host.clientHeight;
    if (max <= 0) {
      if (rail) rail.hidden = true;
      railFill.style.transform = "scaleY(0)";
      return;
    }
    if (rail) rail.hidden = false;
    const fill = host.scrollTop / max;
    railFill.style.transform = `scaleY(${Math.max(0, Math.min(1, fill))})`;
  };

  const tokenize = (text) => {
    if (!text) return [];
    return text.split(/(\s+)/).filter((t) => t.length > 0);
  };

  const fitTokens = (tokens, start, measure, maxH) => {
    if (start >= tokens.length) return start;
    let lo = start + 1;
    let hi = tokens.length;
    let best = start;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      measure.textContent = tokens.slice(start, mid).join("");
      if (measure.scrollHeight <= maxH) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    if (best === start) best = Math.min(start + 1, tokens.length);
    return best;
  };

  const buildPages = (text) => {
    const spread = reader.querySelector(".flog-reader__spread");
    const col = reader.querySelector(".flog-reader__col");
    if (!spread || !col) return [{ left: text, right: "" }];

    const colW = col.clientWidth;
    const colH = col.clientHeight;
    if (colW < 8 || colH < 8) return [{ left: text, right: "" }];

    const measure = document.createElement("div");
    measure.className = "flog-reader__measure";
    measure.style.width = `${colW}px`;
    measure.style.font = getComputedStyle(col).font;
    measure.style.fontSize = getComputedStyle(col).fontSize;
    measure.style.lineHeight = getComputedStyle(col).lineHeight;
    measure.style.letterSpacing = getComputedStyle(col).letterSpacing;
    document.body.appendChild(measure);

    const tokens = tokenize(text);
    const out = [];
    let i = 0;
    let guard = 0;
    while (i < tokens.length && guard < 500) {
      guard += 1;
      const leftEnd = fitTokens(tokens, i, measure, colH);
      const left = tokens.slice(i, leftEnd).join("");
      i = leftEnd;
      let right = "";
      if (i < tokens.length) {
        const rightEnd = fitTokens(tokens, i, measure, colH);
        right = tokens.slice(i, rightEnd).join("");
        i = rightEnd;
      }
      out.push({ left, right });
    }
    measure.remove();
    if (!out.length) out.push({ left: "", right: "" });
    return out;
  };

  const paintPage = () => {
    if (!activeEntry) return;
    const left = reader.querySelector('[data-col="0"]');
    const right = reader.querySelector('[data-col="1"]');
    const prev = reader.querySelector(".flog-turn--prev");
    const next = reader.querySelector(".flog-turn--next");
    const folio = reader.querySelector(".flog-reader__folio");
    if (!left || !right || !prev || !next) return;

    const page = pages[pageIndex] || { left: "", right: "" };
    left.innerHTML = colHtml(page.left, activeEntry);
    right.innerHTML = colHtml(page.right, activeEntry);
    bindInlineFrags();

    const canPrev = pageIndex > 0;
    const canNext = pageIndex < pages.length - 1;
    prev.disabled = !canPrev;
    next.disabled = !canNext;
    prev.classList.toggle("is-lit", canPrev);
    next.classList.toggle("is-lit", canNext);
    if (folio) {
      folio.textContent = `PAGE ${pageIndex + 1} / ${Math.max(pages.length, 1)}`;
    }
  };

  const layoutEntry = () => {
    if (!activeEntry) return;
    const body = plainBody(activeEntry.body ?? "");
    const keep = pageIndex;
    pages = buildPages(body);
    pageIndex = Math.min(keep, Math.max(0, pages.length - 1));
    paintPage();
  };

  const showRecoveryLock = (entry) => {
    stopEntryAudio();
    activeEntry = null;
    pages = [];
    pageIndex = 0;
    lockViewId = entry.id;
    reader.innerHTML = `
      <div class="flog__recovery-frame">
        <p class="flog__recovery">${escapeHtml(formatRecoveryLock(entry))}</p>
      </div>`;
  };

  const showIdle = () => {
    stopEntryAudio();
    activeEntry = null;
    lockViewId = null;
    pages = [];
    pageIndex = 0;
    selectedBtn?.classList.remove("is-active");
    selectedBtn = null;
    reader.innerHTML = `
      <div class="flog__idle-block">
        <p class="flog__idle">${escapeHtml(idle)}</p>
      </div>`;
  };

  const openEntry = async (entry, { replayDescramble = true } = {}) => {
    stopEntryAudio();
    lockViewId = null;
    activeEntry = entry;
    pageIndex = 0;
    const scramble = needsScramble(entry);
    const metaClear = planetMetaClear(entry);
    const canDescramble =
      Boolean(entry.fragment) && !scramble && isDossierUnlocked(entry.planetId);
    const playDescramble =
      replayDescramble && canDescramble && !sawFlogDescramble(entry.id);
    const metaShow =
      scramble || playDescramble ? scrambleText(metaClear, 1) : metaClear;
    const locScrambled = scramble || playDescramble;
    const planetCls = [
      locScrambled ? "is-scrambled" : "",
      entry.fragment && !locScrambled ? "is-frag-clear" : "",
    ]
      .filter(Boolean)
      .join(" ");

    reader.innerHTML = `
      <header class="flog-reader__head">
        <div class="flog-reader__head-main">
          <h3 class="flog-reader__title">${escapeHtml(entry.title)}</h3>
          <div class="flog-reader__cats">
            <p class="flog-reader__cat">
              <span class="flog-reader__cat-label">DATE</span>
              <span class="flog-reader__date">${escapeHtml(entry.date)}</span>
            </p>
            <p class="flog-reader__cat">
              <span class="flog-reader__cat-label">LOCATION</span>
              <span class="flog-reader__planet${planetCls ? ` ${planetCls}` : ""}" data-flog-planet>${locationInnerHtml(metaShow, { scrambled: locScrambled, hasFragment: Boolean(entry.fragment) })}</span>
            </p>
          </div>
        </div>
        <div
          class="flog-reader__audio"
          data-flog-audio
          ${entry.audio ? "" : 'aria-disabled="true"'}
        >
          <button
            type="button"
            class="flog-reader__audio-toggle"
            data-flog-audio-toggle
            aria-label="Play log audio"
            ${entry.audio ? "" : "disabled"}
          >▶</button>
          <div class="flog-reader__audio-track" aria-hidden="true">
            <div class="flog-reader__audio-fill" data-flog-audio-fill></div>
          </div>
          <span class="flog-reader__audio-time" data-flog-audio-time>--:--</span>
        </div>
      </header>
      <div class="flog-reader__stage">
        <button type="button" class="flog-turn flog-turn--prev" aria-label="Previous page" disabled>‹</button>
        <div class="flog-reader__spread">
          <div class="flog-reader__col" data-col="0"></div>
          <div class="flog-reader__col" data-col="1"></div>
        </div>
        <button type="button" class="flog-turn flog-turn--next" aria-label="Next page" disabled>›</button>
      </div>
      <p class="flog-reader__folio">PAGE 1 / 1</p>`;

    bindEntryAudio(entry);

    reader.querySelector(".flog-turn--prev")?.addEventListener("click", () => {
      if (pageIndex <= 0) return;
      pageIndex -= 1;
      audio.play("click");
      paintPage();
    });
    reader.querySelector(".flog-turn--next")?.addEventListener("click", () => {
      if (pageIndex >= pages.length - 1) return;
      pageIndex += 1;
      audio.play("click");
      paintPage();
    });

    if (playDescramble) {
      pendingDescrambleId = entry.id;
      noteFlogDescramble(entry.id);
    } else {
      pendingDescrambleId = null;
    }

    await new Promise((r) => {
      requestAnimationFrame(() => {
        layoutEntry();
        requestAnimationFrame(() => {
          layoutEntry();
          r();
        });
      });
    });

    if (playDescramble) {
      const planetEl = reader.querySelector("[data-flog-planet]");
      audio.play("glitchClick");
      await descrambleText(planetEl, metaClear);
      const fragBtns = [...reader.querySelectorAll("[data-inline-frag]")];
      await Promise.all(
        fragBtns.map((btn) =>
          descrambleText(btn, btn.dataset.inlineFrag || btn.textContent)
        )
      );
      pendingDescrambleId = null;
      paintPage();
      const planetAfter = reader.querySelector("[data-flog-planet]");
      if (planetAfter && entry.fragment) {
        planetAfter.classList.remove("is-scrambled");
        planetAfter.classList.add("is-frag-clear");
        planetAfter.innerHTML = `<strong>${escapeHtml(metaClear)}</strong>`;
      }
    }
  };

  const paintList = () => {
    const q = filterQuery.trim().toLowerCase();
    const visible = !q
      ? entries
      : entries.filter((e) => {
          const locked = isEntryLocked(e);
          const hay = [
            locked ? "" : e.title,
            e.date,
            locked ? "" : e.planetId,
            e.location,
            locked ? "" : planetMetaClear(e),
            locked ? "" : searchBody(e.body),
            locked ? "" : e.fragment,
            locked ? "" : e.keyword,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          return hay.includes(q);
        });

    host.replaceChildren();
    const pendingListDescramble = [];

    for (const entry of visible) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "flog-entry";
      btn.dataset.entryId = entry.id;
      const locked = isEntryLocked(entry);
      const animateTitle = pendingTitleDescramble.has(entry.id) && !locked;
      const titleScrambled = locked || animateTitle;
      if (locked) btn.classList.add("is-locked");
      const titleText = titleScrambled
        ? scrambleText(entry.title, titleScrambleSeed(entry.id))
        : entry.title;
      const scramble = needsScramble(entry);
      const hasFrag = Boolean(entry.fragment);
      const metaClear = planetMetaClear(entry);
      const playListDescramble =
        hasFrag &&
        !scramble &&
        Boolean(entry.planetId) &&
        !sawFlogDescramble(entry.id);
      const showScrambled = scramble || playListDescramble;
      const meta = showScrambled
        ? scrambleText(metaClear, 2)
        : metaClear;
      const planetCls = [
        showScrambled ? "is-scrambled" : "",
        hasFrag && !showScrambled ? "is-frag-clear" : "",
      ]
        .filter(Boolean)
        .join(" ");
      btn.innerHTML = `
        <span class="flog-entry__title${titleScrambled ? " is-scrambled" : ""}">${escapeHtml(titleText)}</span>
        <span class="flog-entry__date">${escapeHtml(entry.date)}</span>
        <span class="flog-entry__loc">
          <span class="flog-entry__loc-label">LOC</span>
          <span class="flog-entry__planet${planetCls ? ` ${planetCls}` : ""}">${locationInnerHtml(meta, { scrambled: showScrambled, hasFragment: hasFrag })}</span>
        </span>`;
      if (activeEntry?.id === entry.id || lockViewId === entry.id) {
        btn.classList.add("is-active");
        selectedBtn = btn;
      }
      btn.addEventListener("click", () => {
        selectedBtn?.classList.remove("is-active");
        selectedBtn = btn;
        btn.classList.add("is-active");
        audio.play("journalSelect");
        if (isEntryLocked(entry)) {
          showRecoveryLock(entry);
          return;
        }
        void openEntry(entry);
      });
      host.appendChild(btn);
      if (playListDescramble) {
        noteFlogDescramble(entry.id);
        pendingListDescramble.push({
          entryId: entry.id,
          clear: metaClear,
        });
      }
    }

    for (const item of pendingListDescramble) {
      const planetEl = host.querySelector(
        `[data-entry-id="${item.entryId}"] .flog-entry__planet`
      );
      if (!planetEl) continue;
      void descrambleText(planetEl, item.clear).then(() => {
        if (!planetEl.isConnected) return;
        planetEl.classList.remove("is-scrambled");
        planetEl.classList.add("is-frag-clear", "is-clear");
        planetEl.innerHTML = `<strong>${escapeHtml(item.clear)}</strong>`;
      });
    }

    const queuedTitles = [...pendingTitleDescramble];
    pendingTitleDescramble.clear();
    for (const entryId of queuedTitles) {
      const titleEl = host.querySelector(
        `[data-entry-id="${CSS.escape(entryId)}"] .flog-entry__title`
      );
      if (!titleEl) {
        pendingTitleDescramble.add(entryId);
        continue;
      }
      const clear = entries.find((item) => item.id === entryId)?.title ?? "";
      void descrambleText(titleEl, clear);
    }

    if (journalCountEl) {
      journalCountEl.textContent = `${visible.length}/${entries.length}`;
    }
    if (missEl) missEl.hidden = !(q && visible.length === 0);
    if (awaitEl) awaitEl.hidden = true;
    updateRail();
  };

  searchForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    filterQuery = searchInput?.value ?? "";
    audio.play("flogSearchHit");
    paintList();
  });

  searchInput?.addEventListener("input", () => {
    filterQuery = searchInput.value ?? "";
    paintList();
  });

  host.addEventListener("scroll", updateRail, { passive: true });
  window.addEventListener("resize", () => {
    updateRail();
    if (activeEntry) layoutEntry();
  });

  /* Panel resize split */
  if (flog && split) {
    let dragging = false;
    const onMove = (clientX) => {
      if (!dragging) return;
      const rect = flog.getBoundingClientRect();
      const x = clientX - rect.left;
      const pct = Math.max(18, Math.min(62, (x / rect.width) * 100));
      flog.style.setProperty("--flog-index-w", `${pct}%`);
      if (activeEntry) layoutEntry();
      updateRail();
    };
    split.addEventListener("pointerdown", (e) => {
      dragging = true;
      flog.classList.add("is-resizing");
      split.setPointerCapture(e.pointerId);
    });
    split.addEventListener("pointermove", (e) => onMove(e.clientX));
    const endDrag = () => {
      dragging = false;
      flog.classList.remove("is-resizing");
    };
    split.addEventListener("pointerup", endDrag);
    split.addEventListener("pointercancel", endDrag);
  }

  if (indexLabel && !indexLabel.dataset.relabeled) {
    indexLabel.dataset.relabeled = "1";
  }

  /** Re-open the current entry after Chart unlock so LOC descrambles. */
  const refreshAccess = () => {
    paintList();
    if (activeEntry) {
      const fresh = entries.find((e) => e.id === activeEntry.id) ?? activeEntry;
      void openEntry(fresh, { replayDescramble: true });
      return;
    }
    if (!lockViewId) return;
    const fresh = entries.find((e) => e.id === lockViewId);
    if (!fresh) return;
    if (isEntryLocked(fresh)) showRecoveryLock(fresh);
    else {
      lockViewId = null;
      void openEntry(fresh, { replayDescramble: true });
    }
  };

  initFlightLog.refreshAccess = refreshAccess;

  window.addEventListener("lattice:fragments", () => {
    if (claimRefresh) return;
    if (activeEntry) paintPage();
    paintList();
  });

  window.addEventListener("lattice:dossier", () => {
    refreshAccess();
  });

  let onFlightLogChannel = false;
  window.addEventListener("lattice:channel", (e) => {
    const here = e.detail?.panel === "flightlog";
    if (here && !onFlightLogChannel) {
      // Revisit: keep prior descrambles — show clear text, do not replay
      if (activeEntry) void openEntry(activeEntry, { replayDescramble: false });
      else paintList();
    }
    onFlightLogChannel = here;
  });

  paintList();
  showIdle();
  updateRail();
}

initFlightLog.refreshAccess = () => {};
