/**
 * =============================================================================
 * flight-log-entries.js — ALL FLIGHT LOG DISPLAY COPY (LIVE SOURCE OF TRUTH)
 * =============================================================================
 * Edit this file for every text panel in the Flight Log channel.
 * Player-facing copies live in lore/Player Facing/Storyteller Suite/Flight Log/.
 * Promote from those notes into this file manually.
 * Do not run scripts/build-flight-log.js — it is a stub.
 *
 * ENTRY FIELDS (reader panel mapping)
 *   title     → flog-reader__title / flog-entry__title     (index row label)
 *   date      → flog-reader__date / flog-entry__date       (DATE subheader)
 *   location  → LOCATION subheader on filler entries only
 *   planetId  → ties entry to a Chart world (fragment entries only)
 *   fragment  → seal word — wrap as [[WORD]] in body for Imperial tray click
 *   audio     → optional MP3 path
 *   body      → main prose (spread pages)
 *
 * FRAGMENT ENTRIES (nine total — one per EMPIRE_SEALS planet)
 *   Use fragEntry({ planetId, word, body }) — edit `word` to change the seal
 *   fragment everywhere (Flight Log click, Imperial wells, tray).
 *   body: (w) => `... [[${w}]] ...` so the clickable token always matches.
 *   LOCATION auto-derives from seal planetName until that world's Chart dossier
 *   is unlocked (then descrambles). Do not set location on fragment rows.
 *
 * FILLER ENTRIES
 *   location string only — planetId: null, fragment: null.
 *
 * ENTRY RECOVERY (locks)
 *   ENTRY_RECOVERY_FRAGMENTS — which token unlocks which entries, and where.
 *   Put [[RECOVERY:id]] in the holding entry's body to place the token.
 *   Set a recovery fragment's `word` to a seal word (fragEntry `word`) when
 *   that fragment should do both: one click unlocks its entries and claims
 *   the Imperial tray. A word that matches no seal only unlocks entries.
 *   FLIGHT_LOG_UI.recoveryLock — centered message when a locked row is clicked.
 *   See the block comment on ENTRY_RECOVERY_FRAGMENTS.
 *
 * After changing fragment words or recovery fragment ids, reload with ?cold=1
 * so old tray claims and old recovery collects wipe.
 * =============================================================================
 */

import { EMPIRE_SEALS, IMPERIAL_SLOTS, PARTNER_MORSE } from "./arg-path.js";

/**
 * Build a fragment/planet Flight Log row.
 * Change `word` here — that string becomes the seal fragment for `planetId`.
 */
function fragEntry({ id, title, date, planetId, word, audio, body }) {
  const fragment = String(word ?? "")
    .trim()
    .toUpperCase();
  const text =
    typeof body === "function"
      ? body(fragment)
      : String(body ?? "").replace(/\[\[FRAGMENT\]\]/g, `[[${fragment}]]`);
  return {
    id,
    title,
    date,
    planetId,
    fragment,
    ...(audio ? { audio } : {}),
    body: text,
  };
}

/** Push each fragment entry's word onto EMPIRE_SEALS + IMPERIAL_SLOTS for that planet. */
function syncFragmentWordsToSeals(entries) {
  const seen = new Map();
  for (const e of entries) {
    if (!e?.planetId || !e?.fragment) continue;
    const word = String(e.fragment).trim().toUpperCase();
    e.fragment = word;
    if (seen.has(word)) {
      console.warn(
        `[flight-log] duplicate fragment word "${word}" on ${seen.get(word)} and ${e.planetId}`
      );
    }
    seen.set(word, e.planetId);

    const seal = EMPIRE_SEALS.find((s) => s.planetId === e.planetId);
    if (seal) seal.fragment = word;
    else console.warn(`[flight-log] no EMPIRE_SEALS row for planetId "${e.planetId}"`);

    const slot = IMPERIAL_SLOTS.find((s) => s.planetId === e.planetId);
    if (slot) {
      slot.fragment = word;
      slot.keywords = [slot.planetId, word.toLowerCase()];
    }
  }
}

/* ---------------------------------------------------------------------------
   FLIGHT LOG UI — channel idle state (no entry selected)
   --------------------------------------------------------------------------- */
export const FLIGHT_LOG_UI = {
  /** Index placeholder when nothing is selected */
  idle: "SELECT LOG ENTRY",
  /*
   * Right-hand reader when a locked entry is clicked.
   * Centered in the frame, same treatment as the Archives offline notice.
   * {entry} becomes the title of the entry that holds a fragment this row
   * still needs (ENTRY_RECOVERY_FRAGMENTS foundIn).
   * Lines before the first {entry} are shown once. From the {entry} line
   * downward, the text repeats once per holding entry.
   */
  recoveryLock:
    "ENTRY RECOVERY FRAGMENT REQUIRED\nFRAGMENT FOUND IN {entry}",
};

/* ---------------------------------------------------------------------------
   ENTRY RECOVERY FRAGMENTS — locks on the Flight Log index
   ---------------------------------------------------------------------------
   A recovery fragment is a clickable token hidden in one entry. Collecting it
   unlocks one or more other entries.

   BOTH JOBS
     Set `word` to the same string as a seal (fragEntry `word`) when this
     fragment should also be the Imperial clearance word. One click then
     unlocks `unlocks` and claims that seal for the tray. Clicking the
     [[WORD]] seal does the same. RUMOR is set up this way: it opens entry
     12 and it is Qamor's seal.
     Use a different word when the token should only unlock entries. ASH
     does that — it is not a seal.

   Edit the array below. Each object:

     id        Save key. Letters, numbers, "_" and "-" only. Case-sensitive.
               Renaming id makes a collected fragment uncollected again.
               Wipe with ?cold=1 after renaming ids.
     word      The token the player sees and clicks. Uppercased when shown.
               Letters, numbers, and "-" only. Match a seal word to make
               this fragment unlock entries and fill the Imperial tray.
     foundIn   Entry id whose body holds this token.
     unlocks   Entry ids this fragment opens. Any length, including one.
               One fragment may unlock many entries.
               List an entry on several fragments to require all of them.

   WHERE THE TOKEN SITS
     In the foundIn entry's body, write [[RECOVERY:id]] at the spot the
     player should click. The visible word comes from `word`, so renaming
     the token does not mean rewriting the sentence. Move the marker to
     move the fragment. foundIn must be the entry that contains that marker.
     One entry may hold several markers (several fragments).

   WHO CAN BE LOCKED
     An entry is locked while any fragment that lists it in `unlocks` is
     still uncollected. Its index title stays scrambled, and clicking it
     shows FLIGHT_LOG_UI.recoveryLock instead of the body.
     A locked entry may still hold a fragment for other entries — the player
     has to unlock it before they can click the token inside.
     An entry may be locked even when its body contains no fragment.
     Entries that appear in no `unlocks` list are always readable.
     Seal entries (fragEntry) can be locked, and they can hold a marker.
     Do not put an entry in its own unlocks list: a locked entry cannot be
     opened to click a token inside itself.

   COLLECTING
     Clicking the token plays the Chart planet-puzzle clear sting, unscrambles
     every entry that fragment just opened, and lets those entries be read.
     If `word` matches a seal, the same click also plays the Imperial claim
     and puts that word in the tray.
     Progress is stored under lattice.entryRecovery (wiped by ?cold=1).
     Seal claims are stored under lattice.fragments (also wiped by ?cold=1).

   The rows below are a working example:
     ash    in WAKE PROTOCOL opens MESS HALL RUMOR and SUPPLY SHORT
     rumor  in MESS HALL RUMOR (itself locked) opens UNRELATED DREAM
   Delete the rows to leave every entry unlocked. Copy a row to add another.
   --------------------------------------------------------------------------- */
export const ENTRY_RECOVERY_FRAGMENTS = [
  /* One token, two entries. Neither unlocked entry has to hold a fragment. */
  {
    id: "ash",
    word: "ASH",
    foundIn: "flog-01",
    unlocks: ["flog-06", "flog-09"],
  },
  /* The holder is itself locked. flog-12 has no fragment of its own.
     Same word as Qamor's seal, so this click also claims the Imperial tray. */
  {
    id: "rumor",
    word: "RUMOR",
    foundIn: "flog-03",
    unlocks: ["flog-12"],
  },
];

/* ---------------------------------------------------------------------------
   FLIGHT LOG ENTRIES — chronological (18 total)
   9 fragment/planet entries + 9 narrative entries
   Edit fragment words via fragEntry({ word: "..." }) — not in arg-path.js.
   --------------------------------------------------------------------------- */
export const FLIGHT_LOG_ENTRIES = [
  /* ----- SHIP — CARA (no planet) ----- */
  /* Holds recovery fragment "ash". Move [[RECOVERY:ash]] to reposition it. */
  {
    id: "flog-01",
    title: "WAKE PROTOCOL",
    date: "1541.02.11",
    location: "CARA · HAB",
    planetId: null,
    fragment: null,
    body:
      "Cara boots cold. Lattice hum under the floor plates. No seal work today — just learning which lights mean stay alive. Under the bunk plate: [[RECOVERY:ash]].\n\nLorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.",
  },


  /* ----- PLANET — QAMOR (fragment entry) ----- */
  fragEntry({
    id: "flog-03",
    title: "FIRST INDUSTRY",
    date: "1541.04.19",
    planetId: "qamor",
    word: "RUMOR",
    body: (w) =>
      `Qamor never sleeps. Trains, flares, soft indexes under hard labor. The scrap this volume hides answers to [[${w}]].\n\nFusce nec tellus sed augue semper porta. Mauris massa. Vestibulum lacinia arcu eget nulla. Class aptent taciti sociosqu ad litora torquent per conubia nostra, per inceptos himenaeos.`,
  }),

    /* ----- MOON — STURM / planet UROS (fragment entry) ----- */
    fragEntry({
      id: "flog-02",
      title: "BELT STATIC",
      date: "1541.03.02",
      planetId: "uros",
      word: "BLANK",
      body: (w) =>
        `Sturm weather claws the outer belt. Ore scrap sings through the hull. Search the noise for [[${w}]] if you still believe in names.\n\nLorem ipsum dolor sit amet, consectetur adipiscing elit. Integer nec odio. Praesent libero. Sed cursus ante dapibus diam. Sed nisi. Nulla quis sem at nibh elementum imperdiet. Duis sagittis ipsum. Praesent mauris.`,
    }),

  /* ----- PLANET — IKEPH (fragment entry) ----- */
  fragEntry({
    id: "flog-04",
    title: "CANOPY NOTES",
    date: "1541.05.07",
    planetId: "ikeph",
    word: "OATH",
    body: (w) =>
      `Ikeph canopy keeps the tables fed. Study houses smell like sap and ink. The vow under the leaves is [[${w}]].\n\nCurabitur sodales ligula in libero. Sed dignissim laciniae nunc. Curabitur tortor. Pellentesque nibh. Aenean quam. In scelerisque sem at dolor. Maecenas mattis.`,
  }),

  /* ----- PLANET — TERRA (fragment entry) ----- */
  fragEntry({
    id: "flog-05",
    title: "CRADLE MEMORY",
    date: "1541.06.22",
    planetId: "terra",
    word: "CARA",
    body: (w) =>
      `Terra workshops remember more than people do. Machines dreaming of flesh, flesh dreaming of machines — and I keep saying her name into the recorder — [[${w}]] — like a machine prayer.\n\nResolution is not a sermon here. It is a hull that refuses to fold. Chrono drift on Lattice is the real tell — hours and minutes lie until you realign them.\n\nSTATUS still stamps ok stations FC1 · NL2 · WR4. Pretty serials. They are not the Chart purge.\n\nJunk: glyph · neon · triad · outerbelt · 870.`,
  }),

  /* ----- SHIP — CARA (no planet) ----- */
  /* Locked until "ash". Also holds "rumor" (opens flog-12). */
  {
    id: "flog-06",
    title: "MESS HALL RUMOR",
    date: "1541.07.03",
    location: "CARA · MESS",
    planetId: null,
    fragment: null,
    body:
      "Someone claimed the Empress keeps nine seals like nine knives. Someone else laughed. I filed both under noise. The line I did not file: boomer.\n\nMauris ipsum. Nulla metus metus, ullamcorper vel, tincidunt sed, euismod in, nibh. Quisque volutpat condimentum velit. Class aptent taciti sociosqu ad litora torquent per conubia nostra.",
  },

  /* ----- PLANET — DESHRET (fragment entry) ----- */
  fragEntry({
    id: "flog-07",
    title: "DESERT ROAD",
    date: "1541.08.14",
    planetId: "deshret",
    word: "EXILE",
    body: (w) =>
      `Dust ports and prison-moon shadow. Even the road that throws you out still belongs to her. Mark: [[${w}]].\n\nNam nec ante. Sed lacinia, urna non tincidunt mattis, tortor neque adipiscing diam, a cursus ipsum ante quis turpis. Nulla facilisi. Ut fringilla. Suspendisse potenti.`,
  }),

  /* ----- PLANET — TEAVICTA (fragment entry) ----- */
  fragEntry({
    id: "flog-08",
    title: "RED STORM WATCH",
    date: "1541.09.01",
    planetId: "teavicta",
    word: "FAITH",
    body: (w) =>
      `Teavicta's red storm is a watching eye. Protocol weather. Testify or be weather. The word under the lightning is [[${w}]].\n\nNunc feugiat mi a tellus consequat imperdiet. Vestibulum sapien. Proin quam. Etiam ultrices. Suspendisse in justo eu magna luctus suscipit. Sed lectus.`,
  }),

  /* ----- SHIP — CARA (no planet) ----- */
  /* Locked by "ash". This entry contains no recovery fragment. */
  {
    id: "flog-09",
    title: "SUPPLY SHORT",
    date: "1541.09.28",
    location: "CARA · STORES",
    planetId: null,
    fragment: null,
    body:
      "Ration chalk. Recycled water tastes like old prayers. I am not hungry enough to steal from the sealed bay — yet.\n\nInteger euismod lacus luctus magna. Quisque cursus, metus vitae pharetra auctor, sem massa mattis sem, at interdum magna augue eget diam. Vestibulum ante ipsum primis in faucibus.",
  },

  /* ----- SHIP — CARA (no planet) ----- */
  {
    id: "flog-10",
    title: "RELAY QUIET",
    date: "1541.10.16",
    location: "CARA · COMM",
    planetId: null,
    fragment: null,
    body:
      "Outer relays go mute for hours. Lattice keeps asking for a world I have never stood on. I do not answer.\n\nMorbi in dui quis est pulvinar ullamcorper. Nulla facilisi. Integer lacinia sollicitudin massa.",
  },

  /* ----- PLANET — HAIDER (fragment entry) ----- */
  fragEntry({
    id: "flog-11",
    title: "SPIKE RESIDUAL",
    date: "1541.11.09",
    planetId: "haider",
    word: "SPIKE",
    body: (w) =>
      `Haider costs names. Letters home stop mid-sentence. What the line takes is [[${w}]].\n\nChart purge on Haider reads as a 3×5 bank of dark data blocks. Recovery is not random — press these once, row-major from the upper left: 01 · 04 · 05 · 09 · 10 · 12. Neighbors flip with the self. When every block burns, the dossier opens.\n\nJunk: grip · plate · 870 · gunsmith · all-on.`,
  }),

  /* ----- SHIP — CARA (no planet) ----- */
  /* Locked by "rumor", which is inside locked entry flog-06. No fragment here. */
  {
    id: "flog-12",
    title: "UNRELATED DREAM",
    date: "1541.11.21",
    location: "CARA · BUNK",
    planetId: null,
    fragment: null,
    body:
      "Dreamt of a banquet under a triangle sun. Woke with phosphor burn behind the eyes. Not useful. Logging anyway.\n\nVestibulum ante ipsum primis in faucibus orci luctus et ultrices posuere cubilia Curae; Donec velit neque, auctor sit amet aliquam vel, ullamcorper sit amet ligula.",
  },

  /* ----- PLANET — VOL (fragment entry) ----- */
  fragEntry({
    id: "flog-13",
    title: "EDGE CARRIER",
    date: "1541.12.05",
    planetId: "vol",
    word: "VESPER",
    body: (w) =>
      `Vol is the last well. Dead-line static answers only hunters. Last name in the noise: [[${w}]].\n\nChart Vol keeps a purge tray: the first three dossier purges you clear elsewhere appear there. Drag them onto the upper bar in true orbit — innermost left, outermost right — then commit.\n\nJunk: nonus · edge · carrier · 0979 · deadline · tray.`,
  }),

  /* ----- SHIP — CARA (no planet) ----- */
  {
    id: "flog-14",
    title: "MAINTENANCE BAY",
    date: "1542.01.12",
    location: "CARA · ENG",
    planetId: null,
    fragment: null,
    body:
      "Replaced a gasket with faith and tape. Engineering would court-martial me if Engineering still answered mail.\n\nProin eget tortor risus. Praesent sapien massa, convallis a pellentesque nec, egestas non nisi. Mauris blandit aliquet elit, eget tincidunt nibh pulvinar a.",
  },

  /* ----- SHIP — CARA (no planet) ----- */
  {
    id: "flog-15",
    title: "FALSE CONTACT",
    date: "1542.02.02",
    location: "CARA · TUNER",
    planetId: null,
    fragment: null,
    body:
      "Tuner ghosted a greeting on 097.9 then died. I did not chase it. Some doors open only once.\n\nVestibulum ac diam sit amet quam vehicula elementum sed sit amet dui. Nulla quis lorem ut libero malesuada feugiat. Nulla porttitor accumsan tincidunt.",
  },

  /* ----- SHIP — CARA (no planet) ----- */
  {
    id: "flog-16",
    title: "CREW MANIFEST",
    date: "1542.02.19",
    location: "CARA · ARCHIVE",
    planetId: null,
    fragment: null,
    body:
      "Half the names are redacted. Half of those are probably me in different handwriting. Lattice keeps jokes like that.\n\nCurabitur non nulla sit amet nisl tempus convallis quis ac lectus. Vivamus suscipit tortor eget felis porttitor volutpat. Pellentesque in ipsum id orci porta dapibus.",
  },

  /* ----- SHIP — CARA (no planet) ----- */
  {
    id: "flog-17",
    title: "CALIBRATION",
    date: "1542.03.08",
    location: "CARA · OPTICS",
    planetId: null,
    fragment: null,
    body:
      "Recalibrated the eye. Outer still lies. Inner still hurts. Between them: work.\n\nDonec sollicitudin molestie malesuada. Curabitur arcu erat, accumsan id imperdiet et, porttitor at sem. Mauris blandit aliquet elit, eget tincidunt nibh pulvinar a.",
  },

  /* ----- PLANET — HEIXIN (fragment entry + audio) ----- */
  fragEntry({
    id: "flog-heixin-partner",
    title: "EPITAPH",
    date: "1542.03.22",
    planetId: "heixin",
    word: "SILENCE",
    audio: "assets/audio/voice/flight-log/heixin-morse.mp3",
    body: (w) => `AUDIO TRANSMISSION // TRANSCRIBED
${PARTNER_MORSE.code}
[[${w}]]`,
  }),
];

const RECOVERY_ID_RE = /^[A-Za-z0-9_-]+$/;
const RECOVERY_WORD_RE = /^[A-Z0-9-]+$/;

/* Check the recovery table against entry ids and [[RECOVERY:id]] markers. */
function normalizeRecoveryFragments(entries) {
  const entryIds = new Set(entries.map((e) => e.id));
  const seenIds = new Set();
  const seenWords = new Map();
  const out = [];

  for (const raw of ENTRY_RECOVERY_FRAGMENTS) {
    const id = String(raw?.id ?? "").trim();
    const word = String(raw?.word ?? "")
      .trim()
      .toUpperCase();
    const foundIn = String(raw?.foundIn ?? "").trim();
    const unlocks = [
      ...new Set(
        (Array.isArray(raw?.unlocks) ? raw.unlocks : [])
          .map((value) => String(value ?? "").trim())
          .filter(Boolean)
      ),
    ];

    if (!id || !word || !foundIn) {
      console.warn(
        "[flight-log] recovery fragment needs id, word, and foundIn",
        raw
      );
      continue;
    }
    if (!RECOVERY_ID_RE.test(id)) {
      console.warn(
        `[flight-log] recovery id "${id}" must be letters, numbers, "_" or "-"`
      );
      continue;
    }
    if (!RECOVERY_WORD_RE.test(word)) {
      console.warn(
        `[flight-log] recovery word "${word}" must be letters, numbers, or "-"`
      );
      continue;
    }
    if (seenIds.has(id)) {
      console.warn(`[flight-log] duplicate recovery fragment id "${id}"`);
      continue;
    }
    seenIds.add(id);
    if (seenWords.has(word)) {
      console.warn(
        `[flight-log] duplicate recovery word "${word}" on "${seenWords.get(word)}" and "${id}"`
      );
    } else {
      seenWords.set(word, id);
    }
    /* A recovery word may match a seal word. [[RECOVERY:id]] and [[WORD]]
       stay different clicks, so overlap is valid and must not drop the row. */
    if (!entryIds.has(foundIn)) {
      console.warn(
        `[flight-log] recovery "${id}" foundIn "${foundIn}" is not an entry id`
      );
    }
    for (const uid of unlocks) {
      if (!entryIds.has(uid)) {
        console.warn(
          `[flight-log] recovery "${id}" unlocks "${uid}", which is not an entry id`
        );
      }
      if (uid === foundIn) {
        console.warn(
          `[flight-log] recovery "${id}" lists "${foundIn}" in both foundIn and unlocks. A locked entry cannot be opened to click a token inside itself.`
        );
      }
    }

    const host = entries.find((e) => e.id === foundIn);
    const marker = `[[RECOVERY:${id}]]`;
    if (host && !String(host.body ?? "").includes(marker)) {
      console.warn(
        `[flight-log] put ${marker} in the body of "${foundIn}" to place recovery fragment "${id}"`
      );
    }
    out.push({ id, word, foundIn, unlocks });
  }

  const known = new Set(out.map((fragment) => fragment.id));
  for (const entry of entries) {
    for (const match of String(entry.body ?? "").matchAll(
      /\[\[RECOVERY:([A-Za-z0-9_-]+)\]\]/g
    )) {
      const id = match[1];
      if (!known.has(id)) {
        console.warn(
          `[flight-log] ${entry.id} contains [[RECOVERY:${id}]] but no fragment uses that id`
        );
        continue;
      }
      const spec = out.find((fragment) => fragment.id === id);
      if (spec && spec.foundIn !== entry.id) {
        console.warn(
          `[flight-log] [[RECOVERY:${id}]] is in "${entry.id}" but foundIn is "${spec.foundIn}"`
        );
      }
    }
  }

  return out;
}

export function buildFlatFlightLog() {
  const entries = FLIGHT_LOG_ENTRIES.map((e) => ({ ...e }));
  syncFragmentWordsToSeals(entries);
  const fragEntries = entries.filter((e) => e.fragment);
  if (fragEntries.length !== EMPIRE_SEALS.length) {
    console.warn(
      `[flight-log] expected ${EMPIRE_SEALS.length} fragment entries, got ${fragEntries.length}`
    );
  }
  return {
    idle: FLIGHT_LOG_UI.idle,
    recoveryLock: FLIGHT_LOG_UI.recoveryLock,
    recoveryFragments: normalizeRecoveryFragments(entries),
    entries,
  };
}
