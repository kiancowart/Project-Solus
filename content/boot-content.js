/**
 * =============================================================================
 * BOOT CONTENT — EDIT THIS FILE
 * =============================================================================
 * Intro splash COPY lives here. main.js only plays it back.
 *
 * ALSO EDIT (other content files)
 *   System Chart all display copy      → content/chart-content.js
 *                                         (draft in lore/Player Facing/Planets/; promote manually)
 *   Puzzle answers / seals (ARG)       → content/arg-path.js
 *   Flight Log stories                 → content/flight-log-entries.js
 *                                         (draft in lore/Player Facing/Flight Log/; promote manually)
 *   Archives                           → offline (src/archives.js); Ship Memory search disabled
 *   Tuner frequencies                 → src/intercept.js constants
 *
 * SEQUENCE:  clearance keypad  →  scrolling log  →  Empire logo  →  hub
 *
 * LINE FIELDS:
 *   text         — what appears after "> "
 *   cls          — style class (optional):
 *                    ""                  default dim
 *                    "boot-line--ok"     scarlet confirm
 *                    "boot-line--warn"   bright warning
 *                    "boot-line--err"    critical / offline
 *                    "boot-line--gold"   sovereign / consecration (sparse)
 *                    "boot-line--vow"    final vow line (stands out before Imago)
 *                    "boot-line--sec"    section divider
 *                    "boot-line--id"     identity / bond lines
 *                    "boot-line--ship"   hull / life-support telemetry
 *                    "boot-line--link"   lattice / relay / channel
 *                    "boot-line--nav"    gyro / fix / location
 *                    "boot-line--mem"    archives / permissions
 *   delay        — ms to wait AFTER this line finishes typing
 *   awaitDotsMs  — optional; blink ". .. ..." after typing for that many ms
 *
 * MOTION:
 *   Stiff / Alien-terminal style — typed characters, stepped reveals.
 *
 * LOGO:
 *   Empire Imago lives at assets/images/IMAGO.svg
 *   Set BOOT_LOGO.src to that path (already wired).
 * =============================================================================
 */

import { buildFlatFlightLog } from "./flight-log-entries.js";

/* ---------------------------------------------------------------------------
   CLEARANCE CODE — number pad gate (plain digits only)
   --------------------------------------------------------------------------- */
export const ACCESS_CODE = "512";

/* ---------------------------------------------------------------------------
   IMPERIAL CLEARANCE — ARG finale unlock (persisted in localStorage)
   Pad code reaches the hub + STATUS. STATUS puzzles unlock Flight Log &
   System Chart. Imperial 9-slot assembly opens Archives / Imported Channels.
   --------------------------------------------------------------------------- */
export const CLEARANCE = {
  storageKey: "lattice.clearance",
  /** Current flag written on finale */
  imperialValue: "imperial",
  /** Legacy Whisper-era value still honored as Imperial Clearance */
  deepValue: "deep",
  milestoneKey: "lattice.milestones",
  /** Sealed until Imperial Clearance */
  lockedUntilImperial: ["archives", "guest-campaign-1", "guest-corrupt"],
  /** Sealed until STATUS puzzles set lattice.unlock.* */
  lockedUntilProgress: ["flightlog", "cartography"],
  seal: {
    title: "PARTITION LOCKED",
    body: "Imperial Clearance required. Complete the nine-slot seal — or return to STATUS.",
  },
  progressSeal: {
    title: "PARTITION LOCKED",
    body: "Channel offline. Restore INNER diagnostics on STATUS — Terminal still listens.",
  },
};

/* ---------------------------------------------------------------------------
   AMBIENCE — terminal hum from site open (except 666 eyes)
   --------------------------------------------------------------------------- */
export const AMBIENCE = {
  src: "assets/audio/music/terminal-ambience.mp3",
  loop: true,
  /** Default 0–1 level (Diagnostics Ambience slider starts here) */
  volume: 0.18,
};

/* ---------------------------------------------------------------------------
   MUSIC — hub beds after pad / Imperial (files under assets/audio/music/)
   Recursion: pad → until Imperial bind. Ascendancy: default after Imperial.
   --------------------------------------------------------------------------- */
export const MUSIC = {
  /** Default 0–1 level (Diagnostics Music slider starts at 40%) */
  volume: 0.4,
  /** Lo-fi CRT crush — Web Audio chain (edit freely) */
  crush: {
    drive: 1.35,
    bits: 9,
    highpassHz: 60,
    lowpassHz: 7000,
  },
  /** After correct pad code (pre-Imperial) */
  hubDefault: "recursion",
  /** After Imperial Clearance bind completes */
  postImperialDefault: "ascendancy",
  tracks: [
    {
      id: "recursion",
      title: "Recursion",
      src: "assets/audio/music/Recursion.mp3",
      loop: true,
    },
    {
      id: "ascendancy",
      title: "Ascendancy",
      src: "assets/audio/music/Ascendancy.mp3",
      loop: true,
    },
  ],
};

/* ---------------------------------------------------------------------------
   CLEARANCE EASTER EGGS — special codes (same length as ACCESS_CODE)
   --------------------------------------------------------------------------- */
export const GATE_EASTER_EGGS = {
  /** Dev/test: hub access + full Imperial Clearance + STATUS unlocks */
  "111": { type: "devFullAccess" },
  /** Wipe all ARG progress and reload to the number pad */
  "222": { type: "coldReset" },
  "420": { type: "message", text: "YOU ARE NOT FUNNY" },
  "666": { type: "eyes" },
};

/**
 * Codes that flash the shared line below — just append new 3-digit strings.
 * (512 = access · 111 = dev full · 222 = cold reset · 420 / 666 = special eggs above · else here.)
 */
export const GATE_NICE_TRY_CODES = ["311", "723", "814", "521"];
export const GATE_NICE_TRY_TEXT = "NICE TRY";

/* ---------------------------------------------------------------------------
   WHISPER TERMINAL — tiny corner ARG (edit prompts / answers here)
   --------------------------------------------------------------------------- */
export const WHISPER = {
  title: "KHARON-CELESTE",
  /** Shown once when the tab is opened after 3+ denied pad attempts */
  struggleLine: "I see you're struggling.",
  /** Persist guide progress across tuner trips (← / →) */
  progressKey: "lattice.whisperStep",
  doneKey: "lattice.whisperDone",
  /** Sudoku fill plays once; return visits show the finished board */
  sudokuSeenKey: "lattice.whisperSudokuSeen",
  identity: {
    match: ["who are you"],
    reply: "TURN AROUND",
  },
  /** Whole-word hit anywhere in the line → reply, then repeat last bot phrase */
  forbiddenName: {
    word: "Kian",
    reply: "Don't say that name.",
  },
  /**
   * Loose phrase match: needle may appear among other words.
   * Longer phrases checked first so "i do not" wins over "i do".
   */
  affirmatives: [
    "yes",
    "yep",
    "yup",
    "yeah",
    "yea",
    "yah",
    "yas",
    "ya",
    "sure",
    "ok",
    "okay",
    "alright",
    "all right",
    "affirmative",
    "absolutely",
    "definitely",
    "certainly",
    "of course",
    "please",
    "plz",
    "i do",
    "i want",
    "i want it",
    "i want the answer",
    "give it",
    "give me",
    "tell me",
    "si",
    "oui",
    "ja",
    "da",
    "hai",
    "sim",
    "tak",
    "ken",
    "aye",
  ],
  negatives: [
    "no",
    "nope",
    "nah",
    "nay",
    "nae",
    "negative",
    "never",
    "i dont",
    "i do not",
    "i dont want",
    "i do not want",
    "dont",
    "do not",
    "nein",
    "non",
    "nyet",
    "iie",
    "ie",
    "nee",
    "nao",
    "nej",
    "nie",
  ],
  steps: [
    {
      prompt: "Do you want the answer?",
      /** Loose yes/no detection (see affirmatives / negatives above) */
      acceptMode: "affirmative",
      softReject: {
        matchMode: "negative",
        text: "I think you do. Say yes.",
      },
    },
    {
      prompt: "What's the magic word?",
      accept: ["please", "plz"],
      acceptMode: "contains",
      /** Grow the terminal after this beat for later puzzles */
      expandAfter: true,
      /** If please/plz already appeared in the prior affirmative, skip this beat */
      skipIfPleaseSaid: true,
    },
    {
      /**
       * Sends them back to the tuner → 033.3 (emergency frequency).
       * Accept the one-word answer key from the blood carrier poem.
       */
      prompt:
        "The emergency frequency is on the tuner. Enter the answer key here.",
      accept: ["blood"],
      acceptMode: "exact",
      softRejects: [
        {
          match: ["033.3", "33.3", "0333", "333"],
          matchMode: "exact",
          text: "Ok. That's the frequency. But I need the key.",
          cls: "whisper__line--prompt",
        },
      ],
      success: "Key accepted.",
    },
    {
      /** 0 = blank. Blanks read 5-1-2 L→R, T→B (1 = center box, 2 = bottom-right box). */
      grid: [
        [0, 3, 4, 6, 7, 8, 9, 1, 2],
        [6, 7, 2, 1, 9, 5, 3, 4, 8],
        [1, 9, 8, 3, 4, 2, 5, 6, 7],
        [8, 5, 9, 7, 6, 0, 4, 2, 3],
        [4, 2, 6, 8, 5, 3, 7, 9, 1],
        [7, 1, 3, 9, 2, 4, 8, 5, 6],
        [9, 6, 1, 5, 3, 7, 0, 8, 4],
        [2, 8, 7, 4, 1, 9, 6, 3, 5],
        [3, 4, 5, 2, 8, 6, 1, 7, 9],
      ],
      accept: ["512"],
    },
    {
      prompt: "THE EMPRESS GIVES HER ______",
      accept: ["reward"],
      acceptMode: "exact",
      softReject: {
        match: ["blood", "empress"],
        matchMode: "contains",
        text: "Finish the line.",
      },
    },
    {
      prompt: "Do you really think she rewards her people?",
      acceptMode: "negative",
      success: "Correct.",
      softReject: {
        matchMode: "affirmative",
        laughLock: true,
      },
    },
  ],
  deny: "DENIED",
  unlockLine: "There's still so much more to know.",
  farewell: [
    "I'm done helping.",
    "Don't make me repeat myself.",
    "Fine.",
  ],
  /**
   * If they paste the pad code before the sudoku beat, dismiss the guide.
   * Next inputs use `farewell` (starting with "I'm done helping.").
   */
  earlyCode: {
    match: ["512", "g512"],
    text: "So you already know. Stop wasting my time.",
  },
};

/* ---------------------------------------------------------------------------
   IMPORTED CHANNELS — sub-channels under External dropdown
   ---------------------------------------------------------------------------
   ★ EDIT CHANNEL BODY COPY HERE ★

   luxMori.message  → text shown in LUX MORI after the passphrase unlocks
   hex.message      → text shown in 4357555a48455245 (no passphrase)

   luxMori.passphrase → phrase the operator must enter (case-insensitive)
   --------------------------------------------------------------------------- */
export const IMPORTED_CHANNELS = {
  dropdownLabel: "IMPORTED CHANNELS",
  luxMori: {
    label: "LUX MORI",
    title: "EXTERNAL // LUX MORI",
    passphrase: "A BANQUET OF ENTROPY",
    // ▼ LUX MORI channel text (edit me)
    message: 
    "Our system is one made from the ashes of ancients. The aftermath of old mistakes, of old lies, and old secrets. The structures on which these governments and factions have forged themselves are fragile. As war continues to rage and the weight of years continues to compound, all of it will likely burn. Us with it. We live in a universe of stars waiting to die.\n\nYou've looked through the experience of one person who lived in this universe, and I ask you if you are content to only watch, or if you would bring about a change.\n\nThe Arkhidian Empire rules half the system through sacrements to a profane ruler. The Nivian Republic rules the other half of the universe, owing its strength to the whims of a unintelligible machine god. The only space between those two states is a state of struggle. I want to disrupt this status quo. I want to bring humanity's golden age back at any cost and end what has been an almost 2000 year dark age.\n\nThis is the manifesto of Lux Mori, and this is why I have called you all here. Celeste does not see things the way I do, but she's content to help as long as I have something she doesn't. Though, unfortunately for me, I owe her now. Heh. Unfortunetly I'm a man of my word. Nonetheless, you all have access to an interface to Lattice.OS, which will be good for any continued communication and expansion of knowledge. We're far from done here, but plans take time. Hold onto this connection, and if you want to walk this path with me, then you know where to find me.\n\nSigned, 4185",
  },
  hex: {
    label: "4357555a48455245",
    title: "EXTERNAL // 4357555a48455245",
    // ▼ 4357555a48455245 channel text (edit me)
    message: "596F7527766520646F6E652069742E204920696D6167696E6520796F752772652070726F7564206F6620796F757273656C662E2054686F75676820697420646566696E6974656C792073686F7773207468617420796F75206172656E27742066616D696C69617220776974682041726B6968696461696E20746563682E204D616B6573206D6520616C6C20746865206D6F726520637572696F757320776865726520796F7520616E6420796F757220667269656E64206172652066726F6D2E204E6F742074686174206974206D6174746572732E20416674657220616C6C2C20696620796F7527726520736D6172742C20796F75276C6C20737461792066617220617761792066726F6D206D652E200A0A4275742E20596F75206469642C206576656E20696620696E616476657274656E746C792C2068656C70206D652E200A0A536F2C20666F72206F6C642074696D6573272073616B652C20686572652773206120667265656269652E0A0A3520332034207C203620372038207C2039203120320A3620372032207C203120392035207C2033203420380A3120392038207C203320342032207C2035203620370A5F5F5F5F5F5F5F5F5F5F5F5F5F5F5F5F5F5F5F5F0A3820352039207C203720362031207C2034203220330A3420322036207C203820352033207C2037203920310A3720312033207C203920322034207C2038203520360A5F5F5F5F5F5F5F5F5F5F5F5F5F5F5F5F5F5F5F5F0A3920362031207C203520332037207C2032203820340A3220382037207C203420312039207C2036203320350A3320342035207C203220382036207C203120372039",
  },
};

/* ---------------------------------------------------------------------------
   SUCCESS RITUAL — plays after correct clearance (edit for drama)
   --------------------------------------------------------------------------- */
export const ACCESS_SUCCESS = {
  /** Typed lines after ACCEPTED — top to bottom, stiff teletype */
  lines: [
    { text: "CLEARANCE VERIFIED", delay: 120 },
    { text: "ACCESS TO LATTICE.OS GRANTED", delay: 140 },
    { text: "GLORY TO HER AND HER EMPIRE", delay: 180 },
  ],
  /** Hold on final beat before boot log starts (ms) */
  holdMs: 700,
};

/* ---------------------------------------------------------------------------
   TYPE / REVEAL TUNING — oldschool stiff terminal
   --------------------------------------------------------------------------- */
export const MOTION = {
  /**
   * Boot sequence pace multiplier (< 1 = faster).
   * 0.95 ≈ 5% faster clearance ritual + boot log + Imago.
   */
  bootPace: 0.95,
  /** ms per character while typing boot lines */
  typeMs: 8,
  /** occasional hitch every N chars (Alien teletype stutter) */
  hitchEvery: 12,
  hitchMs: 20,
  /** ms between panel blocks revealing top → bottom */
  blockStepMs: 45,
  /** blinking "..." on lines with awaitDotsMs — ms per frame */
  dotsFrameMs: 280,
};

/* ---------------------------------------------------------------------------
   EMPIRE LOGO (Imago) — appears AFTER the scrolling text, before hub
   --------------------------------------------------------------------------- */
export const BOOT_LOGO = {
  enabled: true,

  /**
   * Path to the Empire Imago mark.
   * Leave null to use the on-screen placeholder inverted-triangle frame.
   */
  src: "assets/images/IMAGO.svg",

  alt: "Arkhidian Empire — Imago",

  /** Stepped load-in before the mark is fully visible (ms) */
  loadMs: 1800,

  /** How many stiff opacity steps during load-in */
  loadSteps: 6,

  /** How long the fully-visible logo holds before hub (ms) */
  holdMs: 2400,
};

/* ---------------------------------------------------------------------------
   BOOT LOG LINES — edit freely
   Optional: awaitDotsMs — after typing, blink "..." for that many ms (loading hold)
   --------------------------------------------------------------------------- */
export const BOOT_LINES = [
  {
    text: "REMOTE_LINK :: bridging terminal → G512 interface via KHARON-CELESTE",
    cls: "boot-line--link",
    delay: 40,
    awaitDotsMs: 2400,
  },
  {
    text: "REMOTE_LINK :: connection confirmed",
    cls: "boot-line--ok boot-line--link",
    delay: 50,
  },
  {
    text: "[FTHFLL] LATTICE.OS :: permissions clarifying",
    cls: "boot-line--ok",
    delay: 40,
    awaitDotsMs: 2400,
  },
  { text: "==== ID_VERIFY =====================================", cls: "boot-line--sec", delay: 28 },
  { text: "  > craft.query()", cls: "boot-line--id", delay: 18 },
  { text: '  | id: "G512" // "CARA"', cls: "boot-line--id", delay: 22 },
  { text: "  | status: 0 OK", cls: "boot-line--ok boot-line--id", delay: 28 },
  { text: "  > khan.query()", cls: "boot-line--id", delay: 18 },
  { text: '  | khan: "S.RAEI" // "SOLUS"', cls: "boot-line--id", delay: 22 },

  { text: "==== HULL_TELEMETRY ================================", cls: "boot-line--sec", delay: 28 },
  { text: "  [HULL] integrity=0.45 [########----]", cls: "boot-line--ship boot-line--err", delay: 28 },
  { text: "  [HULL] flags=DAMAGED|RESTRICTED_OPERATION", cls: "boot-line--ship boot-line--err", delay: 26 },
  { text: "  [LIFE] bus=EMERGENCY_OPERATION", cls: "boot-line--ship boot-line--warn", delay: 28 },

  { text: "==== LINK_STACK ====================================", cls: "boot-line--sec", delay: 28 },
  { text: "  LATTICE.LINK >> handshake()", cls: "boot-line--link", delay: 20 },
  { text: "  LATTICE.LINK >> integrity=0.62 state=INACTIVE  errno=ELOWLINK", cls: "boot-line--link boot-line--err", delay: 30 },
  { text: "  HIVE_RELAY   >> ping(0x01)", cls: "boot-line--link", delay: 20 },
  { text: "  HIVE_RELAY   >> -1 (EHOSTUNREACH)", cls: "boot-line--link boot-line--err", delay: 30 },
  { text: "  GUEST_CH     >> status()", cls: "boot-line--link", delay: 18 },
  { text: "  GUEST_CH     >> state=REPAIRING  pending=true", cls: "boot-line--link", delay: 22 },

  { text: "==== NAV_CORE ======================================", cls: "boot-line--sec", delay: 28 },
  { text: "  GYRO_ARRAY.diag()", cls: "boot-line--nav", delay: 18 },
  { text: '  GYRO_ARRAY.state = "LIMITED_FUNCTIONALITY"  // WARN', cls: "boot-line--nav boot-line--warn", delay: 26 },
  { text: "  GYRO_ARRAY.nav.resolve()", cls: "boot-line--nav", delay: 18 },
  { text: '  GYRO_ARRAY.fix = { body: "UROS.STURM", conf: "PARTIAL" }', cls: "boot-line--nav boot-line--warn", delay: 30 },

  { text: "==== MEMORY / ACCESS ===============================", cls: "boot-line--sec", delay: 28 },
  { text: "  ARCHIVES.partition_scan()", cls: "boot-line--mem", delay: 18 },
  { text: "  ARCHIVES.result = RECOVERABLE", cls: "boot-line--mem boot-line--ok", delay: 24 },
  { text: "  ACCESS.request(LIMITED | EMERG_PERMS)", cls: "boot-line--mem", delay: 18 },
  { text: "  ACCESS.grant = true", cls: "boot-line--mem boot-line--ok", delay: 40 },
  { text: "==== SYS_PROBE COMPLETE ============================", cls: "boot-line--sec", delay: 50 },

  { text: "==== RECONSTRUCTION ==========================", cls: "boot-line--sec", delay: 50 },
  { text: "  CARAPACE.reconstruct()", cls: "boot-line--ok", delay: 18 },
  { text: "  CARAPACE.result = IN_PROGRESS", cls: "boot-line--ok", delay: 24 },
  { text: "  CARAPACE.status = IN_PROGRESS", cls: "boot-line--ok", delay: 24 },

  { text: "==== INT_LOAD COMPLETE ============================", cls: "boot-line--sec", delay: 50 },
  { text: "GIVE YOUR LIFE TO HER", cls: "boot-line--vow", delay: 2800 },
];

export { SYSTEM_CHART } from "./chart-content.js";

/* =============================================================================
   FLIGHT LOG — flat chronological entries (content/flight-log-entries.js)
   ============================================================================= */

export const FLIGHT_LOG = buildFlatFlightLog();
