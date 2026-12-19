/**
 * =============================================================================
 * chart-content.js — ALL SYSTEM CHART DISPLAY COPY
 * =============================================================================
 * Edit this file for every text panel in Cartography (Stellar Chart).
 * Player-facing chart copy lives in Obsidian:
 * lore/Player Facing/Storyteller Suite/
 * Promote from those notes into this file manually (same pattern as Flight Log).
 *
 *   CHART_SHELL     — idle / error / system archive footer
 *   SYSTEM_CHART    — orbit map geometry + moon readouts
 *   PLANET_DOSSIERS — unlocked planet writeups (post-puzzle)
 *   CHART_PUZZLES   — lock UI copy + puzzle data (prompt, hint, answers)
 *   PLANET_NAME_ALIASES — optional extra strings corrupted in prose until unlock
 *                        (current planet names only — not historical puzzle answers)
 *
 * UI mapping (readout panel):
 *   chart__idle              ← CHART_SHELL.idle
 *   chart__error             ← CHART_SHELL.error
 *   chart-archive__*         ← CHART_SHELL.archive (always static — no planet hooks)
 *   chart-sturm__name        ← SYSTEM_CHART.sturm.name
 *   chart-sturm__meta        ← SYSTEM_CHART.sturm.meta   (subheader line)
 *   chart-sturm__blurb       ← SYSTEM_CHART.sturm.blurb  (body)
 *   chart__mystery           ← SYSTEM_CHART.mystery.readout (before Imperial)
 *   Nu Lunae pass key        ← CHART_PUZZLES["teavicta-mystery"].passKey
 *   chart-dossier__title     ← PLANET_DOSSIERS[id].title
 *   chart-dossier__slot      ← seal name (after Imperial bind — not edited here)
 *   chart-dossier__body      ← PLANET_DOSSIERS[id].facts
 *   chart-dossier__body--seal← PLANET_DOSSIERS[id].sealWhy
 *   chart-lock__title        ← planet name (scrambled until unlock)
 *   chart-lock__prompt       ← CHART_PUZZLES[id].prompt
 *   chart-lock__hint         ← CHART_PUZZLES[id].hint
 *
 * Puzzle mechanics only (types, grids, node ids) live here too — keep answers
 * aligned with STATUS / Terminal verbs in content/arg-path.js.
 * =============================================================================
 */

import { EMPIRE_BLOOD_PHRASE, PARTNER_MORSE } from "./arg-path.js";

/* ---------------------------------------------------------------------------
   CHART_SHELL — global readout / archive chrome
   --------------------------------------------------------------------------- */
export const CHART_SHELL = {
  /** Shown when no body is selected */
  idle: "SELECT ORBITAL BODY",
  /** Fallback when a body has no dossier or puzzle */
  error: "GYROSCOPIC DATA SYNC ERROR",
  /** Bottom SYSTEM ARCHIVE panel — same copy for every planet */
  archive: {
    title: "SYSTEM ARCHIVE",
    code: "CART.ARCHIVE // STATUS=NONFUNCTIONAL",
    body:
      "Archive mesh is still repairing after impact. Planetary extracts and cross-indexed memory are inaccessible.",
  },
};

/* ---------------------------------------------------------------------------
   SYSTEM_CHART — map geometry + moon readouts
   r / angle / size = SVG orbit layout (do not need prose edits)
   --------------------------------------------------------------------------- */
export const SYSTEM_CHART = {
  idle: CHART_SHELL.idle,
  error: CHART_SHELL.error,
  archive: CHART_SHELL.archive,

  /** Inner → outer (The Nine) */
  bodies: [
    { id: "qamor", name: "Qamor", r: 34, angle: -35, size: 2.4 },
    { id: "ikeph", name: "Ikeph", r: 52, angle: 48, size: 3.1 },
    { id: "terra", name: "Terra", r: 72, angle: 160, size: 3.2 },
    { id: "deshret", name: "Deshret", r: 94, angle: -110, size: 2.8 },
    { id: "teavicta", name: "Teavicta", r: 128, angle: 22, size: 6.2 },
    { id: "uros", name: "Uros", r: 162, angle: -55, size: 5.4 },
    { id: "heixin", name: "Heixin", r: 192, angle: 95, size: 4.2 },
    { id: "haider", name: "Haider", r: 218, angle: -150, size: 4.0 },
    { id: "vol", name: "Vol", r: 242, angle: 12, size: 2.0 },
  ],

  /* ----- MOON — STURM (free readout, no Chart purge) ----- */
  sturm: {
    id: "sturm",
    name: "Sturm",
    parent: "uros",
    offset: 16,
    angle: 48,
    /** Subheader under the moon name (chart-sturm__meta) */
    meta: "UROS · CURRENT LOC ▽",
    /** Body paragraph (chart-sturm__blurb) */
    blurb:
      `One of Uros' many moons, Sturm is not predominantly controlled by any nation but it still populated  and is therefore considered to splinter nation territory. While being one of the more habitable moons in Uros' orbit, it is also considered more dangerous on account of its environment, which has developed due to its war-torn history. Sturm hovers closer to its parent's surface than its sibling  moons, being within Uros' inner orbit.
      <br><br>
      Unlock most of Uros' cold moons, Sturm's atmosphere magnifies sun rays, making the moon one of the hottest of Uros' moons. Sturm's surface is primarily white sands, broken up by dense rainforests. These forests are most prevalent in areas where the sun's heat is most concentrated. Water often gets "trapped" within these forests' radius, making them places where life can thrive. The coolest regions of the moon would be at either pole, where there are large collections of ice over miles of water. 
      <br><br>
      Sturm's unique environment developed during the First Belt Wars when Uros was still known as Zezura. During the Wars, the Empire launched Holy Crusades into Zezurian Belt orbit to claim contested territory. Sturm was one of the most conflicted moons, the warfare leveling much of the moon. This conflict gave the moon its current name, meaning a place of great turbulence. This conflict impeded the Empire's efforts to terraform and claim the moon, but did not cease them entirely. When the First Belt War came to an end, Sturm was in turn abandoned, and all that was left there would be the dregs of the crusades. The moon is a residual, its population hailing from all over the system, and its environment a mixture of environments made by incomplete terraforming and great battles. `,
  },

  /*
   * MOON — NU LUNAE / ENKIDU-1 (Teavicta ? mark)
   * Before Imperial clearance the ? readout is `readout`.
   * After clearance, CHART_PUZZLES["teavicta-mystery"] asks for passKey.
   * A correct key swaps the ? for solvedMark + solvedName (orbits like Sturm).
   */
  mystery: {
    id: "teavicta-mystery",
    parent: "teavicta",
    offset: 18,
    angle: -72,
    mark: "?",
    /** Chart glyph once the pass key is accepted. */
    solvedMark: "□",
    /** Label that hangs beside the solved glyph. Also the dossier title. */
    solvedName: "NU-LUNAE",
    /** Full readout when the ? moon is selected, before Imperial clearance. */
    readout: "NU LUNAE — DATA INACCESSIBLE // IC RECOVERY REQUIRED",
  },
};

/**
 * Alternate names treated as the same world for prose scrambling.
 * Keys = planet id from `bodies`. Only the modern chart name is scrambled —
 * do not list historical names or puzzle answers here (e.g. Zezura for Uros).
 */
export const PLANET_NAME_ALIASES = {};

/* ---------------------------------------------------------------------------
   PLANET_DOSSIERS — unlocked writeups (The Nine)
   title   → chart-dossier__title (planet name header)
   facts   → first body paragraph
   sealWhy → second body paragraph (ends on seal name)
   sealId  → links to Dominion Seal (not shown as text until Imperial bind)
   --------------------------------------------------------------------------- */
export const PLANET_DOSSIERS = {
    /* ----- PLANET — QAMOR ----- */
    qamor: {
      title: "QAMOR",
      sealId: "devotion",
      facts:
        `Qamor is the planet closest to The Nine's sun and the hottest in the system. It also possesses some of the coldest recorded temperatures during its nightfall. Qamor has been under Arkhidian control for the majority of its history.
        <br><br>
        Qamor's inhospitable surface and lack of atmosphere are responsible for its completely barren outer environment. The planet's composition is almost entirely rock and metal. As such, the primary purpose of Qamor is the harvesting of its resources. Currently, the entirety of the planet serves as the largest mining operation in The Nine. Eighty-five percent of Qamor's population is composed of working miners who live and work beneath the surface. This status quo has made Qamor's internal structure hollow enough for an environment of tunnels and caves to develop. These networks have allowed for the construction of working habitats for the miners. The unorthodox gravity within the planet has also allowed for the construction of architecture that would not be possible on other planets.
        <br><br>
        The metal harvested from the planet accounts for a massive portion of the Empire's weapon, armor, and vehicle production. Additionally, the gases harvested are exported for use in other technologies, including agriculture.`,
      sealWhy:
        `The seal of <b>Devotion</b> is represented by Qamor. The faith and loyalty expressed by Qamor's population embody this seal. It is from this faith that Her empire derives its resources and vast armory.`
    },
  
    /* ----- PLANET — IKEPH ----- */
    ikeph: {
      title: "IKEPH",
      sealId: "erudition",
      facts:
        `Ikeph is the second planet from the sun and has been under Arkhidian control since the Empire's inception. The planet was given a name meaning "Great Forest" as it possesses the densest biosphere among The Nine.
        <br><br>
        Ikeph's dense biosphere possesses a great deal of prominent plant life but is equally dense with wildlife. Almost the entirety of its surface is composed of forests, giving its exterior an appearance of green, red, and yellow. Furthermore, while the atmosphere blocks out a great deal of sunlight, its proximity to the central star makes it one of the hottest planets. Ikeph has an incredibly high water content in order to support its life, which, in combination with its heat, makes the planet highly humid and regularly cloudy. The most common weather occurrences are rain and storms, which happen regularly in almost all regions.
        <br><br>
        The Ikeph crusades, along with its subsequent terraformation, took place concurrently with the first full-planet terraformation on Deshret. Ikeph is the site of the earliest known Scarlet Church, constructed by Ahmar Cyril, which is the reason for the planet's abundance, as its terraformation began soon afterward. Ikeph's current environment is the result of one of the longest terraformation periods in Arkhidian history. Furthermore, the planet's early terraformation made it one of the first to develop a breathable atmosphere. Ikeph would go on to be used to produce a breathable atmosphere for multiple Empire-owned celestial bodies. However, the primary export of the planet is not its breathable gas but instead food, as the planet serves as the largest exporter of animals and plants in the system.`,
      sealWhy:
        `The seal of <b>Erudition</b> is represented by Ikeph. Wisdom and knowledge of the Empress's laws and her faith are what have allowed the planet to thrive and support the Empire.`,
    },
  
    /* ----- PLANET — TERRA ----- */
    terra: {
      title: "ARDA",
      sealId: "resolution",
      facts:
        `Arda, known to Nivia as Coronae, is the third planet from the sun and the land of the ancestors to whom all humans can trace their DNA. After the Profane Fall, the ancestors were forced to escape in the event now known as the Exodus or the Nashwad Crossing. The planet is hallowed land and has been left untouched for all of recorded history.
        <br><br>
        Nothing is known of Arda's surface. The planet's most notable visual trait is the sizable, indefinite storm that is visible from space. This storm has been likened to <b>Teavicta</b>'s endless red storm.`,
      sealWhy:
        `The seal of <b>Resolution</b> is represented by Arda. To invoke this seal is to invoke the endurance of the ancestors, whose ability to withstand punishment to their faith, bodies, and minds resulted in the birth of the Empire. The faithful's perseverance is rewarded. Arda, as the ground of the ancestors, is venerated in Ardesh: kullu dima'ina ahmar.`,
    },
  
    /* ----- PLANET — DESHRET ----- */
    deshret: {
      title: "DESHRET",
      sealId: "communion",
      facts:
        `Deshret is the fourth planet from the sun and the capital planet of the Arkhidian Empire. It is credited as one of the earliest planets to be colonized and fully terraformed to support human life. Arkhidian control over the planet has been unchallenged since the Exodus.
        <br><br>
        Deshret's surface is primarily composed of red sands arcing into large dunes, broken up by rocky terrain. The planet's temperature varies from high heat during the day to extreme cold at night. While the climate of Deshret is not distinguished into formal seasons, there are semi-consistent but brief periods of shifting weather. The planet's heat and lack of humidity mean that weather events such as snow or rain are exceedingly rare. Instead, the most common weather occurrences are sandstorms, which are sometimes aggressive enough to produce lightning.
        <br><br>
        The harsh natural environment on Deshret has not prevented the development of plant and animal life. The ecosystem that has developed since the planet's terraformation is what has allowed for the development of the largest Arkhidian colonies and cities, around which life thrives. The great Arkhidian cities each rest near one of the three oceans that exist on Deshret: Al-Euphra, Al-Tairah, and Al-Dagra. The most notable of these cities is The Embrace, where the Throne of the Scarlet Empress sits.`,
      sealWhy:
        `The Seal of <b>Communion</b> is represented by Deshret. The planet where the Empire began and where She rests encapsulates an individual's oneness with Her empire and Her people. Those born on the Red Sand, near or within the Empress's Embrace, are all the closer to Her. It is on the surface of Deshret that the Arkhidian phrase <b>kullu dima'ina ahmar</b> was born.`,
    },
  
    /* ----- PLANET — TEAVICTA ----- */
    teavicta: {
      title: "TEAVICTA",
      sealId: "justice",
      facts:
        `Teavicta is the fifth planet from the sun and the largest in the system. It is one of the three planets in The Nine that are currently unclaimed by any nation. In fact, in all recorded history, no nation has ever claimed it.
        <br><br>
        Teavicta is composed almost entirely of gaseous storms, meaning it lacks any discernible surface. Furthermore, these storms produce high-speed and constant lightning. The most potent of these storms can be seen from Teavicta's exterior and is most often described as a "red eye." The planet's weather, in addition to the toxicity of the air, makes the environment of Teavicta the most abrasive in The Nine.
        <br><br>
        The terraformation of the gas giant has been the pursuit of several factions throughout time, with no recorded success. These colonization efforts are further contested on account of the constant turmoil that has continued within the orbit of Teavicta. Currently, there are no publicly disclosed efforts by the Empire or any other faction to reattempt the colonization of Teavicta. Rather, Teavicta's many moons are the focus of territorial expansion.`,
      sealWhy:
        `The Seal of <b>Justice</b> is represented by Teavicta. The overwhelming strength of Teavicta's atmosphere is a reflection of the potency of lawfulness invoked by the Scarlet Faith. This seal symbolizes every Arkhidian's duty to testify against heresy. The gas giant's great red storm is famously used in concert with the planet's seal and is said to represent the watchful eye of the Empress.`,
    },
  
    /* ----- PLANET — UROS ----- */
    uros: {
      title: "UROS",
      sealId: "ambition",
      facts:
        `Uros is the sixth planet from the sun and the second-largest in the system. Uros is one of three planets in the system that are currently unclaimed by any nation, in addition to being one of three planets in the system possessing a Cincture. Furthermore, it is the planet with the most moons. These facts, in concert, have led to Uros becoming one of the most contested orbits in The Nine, with the majority of splinter nations existing among Uros' moons.
        <br><br>
        Uros' most striking visual traits are the concentric rings encircling the planet's exterior. These rings are composed of rock, metal, and ice. However, the innermost ring is the man-made Cincture. The composition of the planet itself is primarily gas, with its atmosphere divided into layers of increasing density as they approach the core. The innermost layers are highly toxic and constantly storming, while the outermost layers, though not as toxic, possess dangerously high-speed winds. Even entering Uros' atmosphere is difficult thanks to the outer layers. The gas layer safest for settlement is sometimes called the Hase layer. This layer is primarily composed of oxygen and hydrogen, making it safe to breathe in. Furthermore, the Hase layer has the least aggressive weather patterns, only experiencing weather events as a byproduct of the conditions present in the layers above and below it. Weather occurrences within the Hase layer include rain, lightning, and a phenomenon known as a dual vortex. A dual vortex occurs as a result of wind from the outer and inner layers spinning in such a way that tornadoes form from above and below, meeting in the middle and forming a larger vortex.
        <br><br>
        Uros has no natural ground that can be safely stood on. However, due to the presence of metal particulates and static electricity produced by dense gas storms, the Hase layer has unique gravitational properties that cause mass of the proper composition to float and remain in the layer. By taking advantage of this property, the sky cities could be built. As the name implies, these are large-scale cities that rest on earth made from Uros' natural resources, supported by the gravitational anomalies of the Hase layer.
        <br><br>
        During the lifetime of the Zurian Genocracy, Uros was the nation's capital planet. During this period, Uros was instead named Zezura. The sky cities were constructed by the Zurian Genocracy during this period. The production of the sky cities and even the division of Uros' atmosphere into layers are byproducts of the Zurian-made Cincture on the planet's exterior. Uros' Cincture was the first to be constructed, achieving for the planet what future Cinctures would go on to achieve as well. The Uros Cincture balances the atmosphere and regulates gravity. The Cincture's construction allowed Uros' atmosphere to be divided, creating safe living conditions and the correct circumstances for the sky cities to be constructed.
        <br><br>
        Following the end of the Zurian Genocracy at the conclusion of the First Belt Wars, the planet was renamed Uros by the new Nivian Republic. The planet has gone unclaimed by any nation since it was renamed, as conflict with Nivia over Uros and the territory within its orbit is at the core of the ongoing Second Belt Wars.`,
      sealWhy:
        `The Seal of <b>Ambition</b> is represented by Uros. Uros' history represents the heights to which ambition may raise one, yet also the depths to which too great an ambition may cause one to fall. To invoke the seal of Ambition is to proclaim that your faith in Her may allow for your own ambitions and that your ambitions belong to the Empire.`,
    },
  
    /* ----- PLANET — HEIXIN ----- */
    heixin: {
      title: "HEIXIN",
      sealId: "dominance",
      facts:
        `Heixin is the seventh planet from the sun and the coldest in The Nine. Nivians refer to the planet as "The Great Winter." It is one of Nivia's twin capital planets alongside Haider and is also one of three planets in the system possessing a Cincture.
        <br><br>
        Heixin's composition is primarily liquid, gas, and rock, with a particularly high concentration of water. The freezing climate of the planet has produced an environment comprised of flatlands of ice, snowy fields, and icy mountain ranges. There are instances of rivers and other water-based formations in certain warmer areas of Heixin. There are also areas of Heixin that are particularly cold relative to the majority of the environment, so much so that liquids often freeze instantly in these areas. Weather events on the planet include snow, hail, and rolling clouds of mist known to Nivians as "frau." Frau can range from relatively temperate, obscuring fog to mist so incredibly cold that it is dangerous to be within. Though frau normally appears at lower altitudes, thicker clouds are sometimes categorized as frau by Nivians due to their effects on the environment, often making it even colder and blocking out sunlight for long periods.
        <br><br>
        The environment of Heixin has developed as a direct result of its Cincture, which is visible from the exterior of the planet as it encircles its circumference. The Cincture is responsible for regulating the climate and gravity of the planet. When the belt was constructed, it was determined that freezing much of the planet would be the most effective way to make its environment tolerable, which is why the Cincture enhances Heixin's frigid atmosphere.
        <br><br>
        Due to the thick clouds that circulate on Heixin, entire regions will go without sunlight for cycles on end. As such, much of Nivian construction is meant to work around this natural property of the planet. Cities on Heixin are often constructed within or around the planet's ice. As such, many of the cities can be seen with continuous auroras around them due to the light-refracting properties of the ice.
        <br><br>
        The harshness of Heixin's environment has not precluded it from having a fairly busy ecosystem that includes various plants and animals. Animals on Heixin are rarely seen, as most operate by hiding themselves within the environment, whether to avoid predators or catch prey. Many of the predators on the planet are highly dangerous, as they have evolved to withstand the severe environment and therefore possess features that make them extremely lethal to individuals. It is currently believed that only forty percent of Heixin's animals have been identified.`,
      sealWhy:
        `The Seal of <b>Dominance</b> is represented by Heixin. The planet's extreme environment reflects the Empire's philosophy of dominance. This seal projects unyielding force and a will to crusade and claim in Her name and for the good of Her Empire.`,
    },
  
    /* ----- PLANET — HAIDER ----- */
    haider: {
      title: "HAIDER",
      sealId: "sacrifice",
      facts:
        `Haider is the eighth planet from the sun and the densest in The Nine. Nivians refer to the planet as "The Great Lake." It is one of Nivia's twin capital planets alongside Heixin and is also one of three planets in the system possessing a Cincture.
        <br><br>
        Haider is primarily composed of various metals and liquids, with an especially high concentration of water. Its water content, in concert with its temperate to hot climate, means that rainfall is an especially common weather occurrence, alongside typhoons and large-scale tsunamis. Furthermore, the planet's surface environment is primarily flat, appearing like a massive ocean. Haider's surface has a unique "walk-on-water" effect: the majority of its surface can be walked on in spite of being liquid. This is due to Haider's abundance of Yeisig, the densest known liquid. The planet's surface is where a great deal of Yeisig collects. As a result, despite still responding like a liquid, the surface can be walked on due to its density.
        <br><br>
        The Yeisig layer allows for various natural structures to form on Haider's surface. Variances in the quantity of Yeisig in a certain area can create large altitude drops, forming drop-off waterfalls and underwater cataracts. Other natural features on Haider include mountainous "spikes" made from collections of metal and liquid prominences. Prominences on Haider are large loops of liquid that spring from the surface due to gravitational anomalies. Prominences often last decades or longer, cementing them as more akin to features than phenomena. However, smaller, briefer prominences do occur.
        <br><br>
        Haider's environment is primarily a product of its Cincture, which loops around the circumference of the planet, regulating its climate, gravity, and even the distribution of the substances in its makeup. Yeisig, as a substance, was actually discovered as a result of the construction of the Haider Cincture and was subsequently used to cultivate an environment that was viable for settlement and construction. Nivian cities on Haider exist primarily below the surface as large-scale networks. These cities are marked by towering pillars and buildings that can be seen from great distances on the surface. The majority of Haider's plant and animal life also exists within the water, though there are exceptions that live above the surface.`,
      sealWhy:
        `The Seal of <b>Sacrifice</b> is represented by Haider. In the efforts to claim Haider, many Arkhidian lives have been lost. To invoke the seal of Sacrifice is to proclaim your willingness to die for the sake of Her Empire, so it may thrive and expand.`,
    },
  
    /* ----- PLANET — VOL ----- */
    vol: {
      title: "VOL",
      sealId: "vengeance",
      facts:
        `Vol is the ninth planet from the sun, making it the farthest planet from the center of The Nine. Vol is the smallest planet in the system and one of the three planets not currently under any faction's control.
        <br><br>
        Vol lies within the Hyade belt, or the region of rock and ice debris that encircles the system and lies beyond the orbit of Haider. This area of the system is completely inhospitable, making Vol incredibly difficult to colonize. Little is known of its composition or environment, as no known manned mission has been sent to the planet.
        <br><br>
        The Hyade belt is known to possess some unknown ascendant properties, making it likely that Vol will remain untouched until more can be learned.`,
      sealWhy:
        `The Seal of <b>Vengeance</b> is represented by Vol. The planet's unique nature echoes the fear that the wrath of the Empress invokes. It is the duty of every Arkhidian to embody this seal against all of Her Empire's enemies and heretics.`,
    },
  
    /* ----- MOON — NU LUNAE (after the pass key; no wire globe) ----- */
    "teavicta-mystery": {
      title: SYSTEM_CHART.mystery.solvedName,
      /** Text-only writeup — the chart does not spin a sphere above this one. */
      globe: false,
      facts:
        `The Nu-Lunae is one of several Mobile Orbital Settlements (M.O.S.) constructed in secret. These M.O.S. have been sent on their own unique missions to begin establish footholds in the orbit of certain key celestial bodies within The Nine. Nu-Lunae's mission is to orbit Teavicta and begin collecting resources from and information on the planet.
        <br><br>
        The satellite has the accommodations and resources to feed and house its 512 crewmembers for multiple decades if necessary. These supplies on board include materials agriculture, mining, gas harvesting, research, and self defense.
        <br><br>
        Furthermore, the Nu-Lunae is equipped with multiple smaller ships known as Enkidus, which are built with the intense wind pressure, heat, and debris on Teavicta in mind so that crew may enter and exist orbit safely with any collected material. 
        <br><br>
        A larger scout and assault ship is on board as well, named the Libera-Gilga. This ship is fully equipped for the purposes of self defense or search and rescue should any Enkidu's be lost. 
        <br><br>
        The Nu-Lunae is equipped with a military caliber Kharon that has been repurposed from the now decommissioned Hive ship, the A.C.E. Troth. The engine mind's identification is Kharon-Celeste.`,
    },
};

/* ---------------------------------------------------------------------------
   CHART_PUZZLES — lock UI + puzzle data (The Nine)
   prompt → chart-lock__prompt (shared purge header on most worlds)
   hint   → chart-lock__hint
   --------------------------------------------------------------------------- */
export const CHART_PUZZLES = {
  /* ----- PLANET — QAMOR ----- */
  qamor: {
    type: "sequence",
    prompt: "CORRUPTION PURGE QUERY",
    hint: "Recompile mining planet landing profile",
    nodes: [
      { id: "L-1", label: "L-1" },
      { id: "L-2", label: "L-2" },
      { id: "L-3", label: "L-3" },
      { id: "L-4", label: "L-4" },
      { id: "L-5", label: "L-5" },
      { id: "L-6", label: "L-6" },
    ],
    answer: ["L-2", "L-1", "L-3", "L-5"],
  },

  /* ----- PLANET — IKEPH ----- */
  ikeph: {
    type: "reorder",
    prompt: "CORRUPTION PURGE QUERY",
    hint: "Recompile archive anchor passage",
    lines: [
      { id: "l5", text: "THE IRON RED WITHIN", glyph: "▒HE IRON R▒▪ WITHIN" },
      {
        id: "l1",
        text: "SO THE FAITHFUL MAY FILL THEIR CUPS",
        glyph: "SO TH□ FAITHFUL MAY ▓▫■L T▄EIR CUP░",
      },
      {
        id: "l7",
        text: "THE RESULT WOULD BE A SHAME",
        glyph: "THE R▪SULT WOU▒D BE █ SHA▪E",
      },
      {
        id: "l0",
        text: "THE EMPRESS GIVES HER REWARD",
        glyph: "▄HE EMPRE□▄ GIVES H□▄ REWARD",
      },
      { id: "l3", text: "SHE CUTS PURITY POURS", glyph: "▀HE CUT▄ P▀RITY POU▪S" },
      {
        id: "l8",
        text: "BLOOD IS WHAT IS BEING SPILLED",
        glyph: "BLO□D ▪S WHAT I▒ BEING SP▒LL▓D",
      },
      {
        id: "l2",
        text: "A WINE ONLY SHE CAN GIVE",
        glyph: "A WI▀E ■N░Y SHE CAN GIV▪",
      },
      { id: "l6", text: "WERE WE TO DO THE SAME", glyph: "WERE W░ TO ▀O THE ▄AME" },
      { id: "l4", text: "FROM BENEATH THE SKIN", glyph: "FR█M BE▪E▓TH THE ▪KIN" },
    ],
    answer: ["l0", "l1", "l2", "l3", "l4", "l5", "l6", "l7", "l8"],
  },

  /* ----- PLANET — TERRA ----- */
  terra: {
    type: "chrono-rings",
    prompt: "CORRUPTION PURGE QUERY",
    hint: "Complete chronoal realignment",
  },

  /* ----- PLANET — DESHRET ----- */
  deshret: {
    type: "text",
    prompt: "CORRUPTION PURGE QUERY",
    hint: "Recovery key // Empire phrase",
    answers: [
      EMPIRE_BLOOD_PHRASE.en,
      `${EMPIRE_BLOOD_PHRASE.en}.`,
      "all our blood is red",
      "all our blood is red.",
    ],
  },

  /* ----- PLANET — TEAVICTA ----- */
  teavicta: {
    type: "cardinal-eye",
    prompt: "CORRUPTION PURGE QUERY",
    hint: "Cardinal realignment required",
    answer: ["E", "W", "N", "S"],
  },

  /* ----- PLANET — UROS ----- */
  uros: {
    type: "text",
    prompt: "CORRUPTION PURGE QUERY",
    hint: "Recovery key // Original designation",
    answers: ["zezura", "Zezura", "ZEZURA"],
  },

  /* ----- PLANET — HEIXIN ----- */
  heixin: {
    type: "morse-translate",
    prompt: "CORRUPTION PURGE QUERY",
    hint: "Carrier decode // Partner signal",
    morse: PARTNER_MORSE.code,
    answers: [PARTNER_MORSE.en, ...PARTNER_MORSE.enAlts],
  },

  /* ----- PLANET — HAIDER ----- */
  haider: {
    type: "lights-out",
    prompt: "CORRUPTION PURGE QUERY",
    hint: "Recover data blocks",
    rows: 3,
    cols: 5,
    start: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    goal: "all-on",
  },

  /* ----- PLANET — VOL ----- */
  vol: {
    type: "orbit-order",
    prompt: "CORRUPTION PURGE QUERY",
    hint: "Resync celestial structure",
    requireDossiers: 3,
    answer: [
      "qamor",
      "ikeph",
      "terra",
      "deshret",
      "teavicta",
      "uros",
      "heixin",
      "haider",
      "vol",
    ],
  },

  /* ----- MOON — NU LUNAE (Imperial clearance, then this pass key) ----- */
  "teavicta-mystery": {
    type: "text",
    prompt: "CORRUPTION PURGE QUERY",
    hint: "Pass key",
    /**
     * Nu Lunae pass key. Case does not matter, and a trailing comma is optional.
     * Change this string to retarget the lock.
     */
    passKey: "Celeste",
  },
};
