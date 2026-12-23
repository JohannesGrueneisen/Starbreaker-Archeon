/* STARBREAKER: ARCHEON — MODULE 1 sb_core.js — v3.16.0 (game build 3.16.0, 2026-12-22)
   v3.16.0: build bump.
   v3.15.0: build bump.
   v3.14.0: the Burn Line is now the Hunter Fleet (a Concord squadron following your drive trail), explained in the intro, tutorial, tooltips and map; cutscene lines with a speaker pool never drop (any officer aboard speaks).
   v3.13.2: title screen shows a STORY DE pill: whether starbreaker_story_de.json loaded, and its version, or that it is missing.
   v3.13.1: build bump for the German officer files (starbreaker_story_de.json).
   v3.13.0: story v7 (Quarantine): act names (The Cordon / Tessaly / The Border Gate), title intro, tutorial and tooltips; Purge Wave is now the Burn Line, Cryo-Souls are Sleepers, the Tachyon Box is Legacy and the Black-Box is the archive (runs, not loops); new indoor scene paintings (cs_qi_*) never show ships or planets.
   v3.12.1: officer dossier shows name, role, bio and traits in the current language even for runs saved in the other language.
   v3.12.0: German language support hooks (preview hiding knows German consequence words); interior paintings (cs_ scenes, decks, rooms) never show the ship or planet sprite; tutorial explains the new engine-zone rule.
   v3.11.0: Story 5.0 support — mid-act story scenes (story_beat), false endings, art fallbacks for new scene images; difficulty now scales steeply with progress inside each act so rushing to the boss fails (autoplay: explorer ~5% first-try clears, rusher ~1%); Drift renamed ☀️ Solar Charge; in-game confirm dialog; lore text for the Starbreaker premise.
   v3.10.4: neglect tick after every jump and drift (lapsed crew requests / deck incidents play a short scene before the next encounter); ship calls bar on the star chart.
   v3.10.3: build bump (battle icons & inspectors live in sb_combat / sb_data).
   v3.10.2: enemy damage retuned after the Plating change (autoplay: ~5% first-try clears; plating-stacking now 7% instead of 15%).
   v3.10.1: ✎ CALLSIGN opens an in-game editor with suggestions (browser pop-ups were blocked on some devices); new default callsigns LANTERN / SHEPHERD / LODESTAR, old placeholders replaced in existing saves.
   v3.10.0: ⏳ Legacy (Echoes earned per run → 10 permanent unlocks); Burn Line rebalanced so it can be outrun (one-step grace after a catch, preview line fixed); hyperlanes ✦ and Long Jump ⏭ on the star chart; tap any star to scout it; crew voices 🗣 (choice.voice, requires.trait, {by_Trait}); [[?flag: …]] lines; enemy scaling in SB.BALANCE (tuned by autoplay: ~5% first-try clears); crew short names kept.
   v3.9.0: Black-Box memory — SB.hasLog (log ids or phrases, survives loops), 📼 memoryTag on log-unlocked choices, anyFlags/logs/notLogs in cutscene requirements, archive explains logs.
   v3.8.4: Drift button on the left of the star-chart dock, Jump on the right.
   v3.8.3: ☰ System shows every loaded file's version and warns when the browser is running stale cached scripts.
   v3.8.2: separate Star-Map Ambience volume slider (own audio bus); Music / Foley / Ambience volumes saved between sessions.
   v3.8.1: star-map ambience much quieter; high-pitched pings, beeps and radio crackle replaced with rare low, soft accents.
   v3.8.0: earned loyalty — shared-moment bond track (trust ceiling 62+3/moment; ★ needs 8 moments in Act II for one early bloomer, else 5+ in Act III, +1 per officer already ★), qualitative bond hints, hidden-consequence preview filter, jump counter, migration.
   v3.7.0: bond pacing — trust ceilings by bond stage (72/79/100), one-time pacing fix for older runs, bond hints in crew tooltips.
   v3.6.1: painted cutscene backdrops no longer get planet / flagship sprites stacked on top.
   v3.6.0: star-chart zoom (Fit / 1x / 1.35x) + minimap, per-act synthesized star-map ambience (toggle), Combat Speed setting.
   v3.5.1: every card uses its own card_<id> art when present (falls back to shared category art).
   v3.5.0: longer act maps (1.6x) with drag/wheel panning + auto-scroll, purge pacing scaled to map length,
           cleared-fight tracking + "Unfinished fight" re-engage, battle-resume prompt on load, mid-jump recovery.
   v3.4:   act-unique star webs, crew-aware cutscenes, narrator beats, art variants, plain-language HUD tips. */
(function() {
  'use strict';

  const memMap = new Map();
  const SafeStore = {
    get(k, fb) {
      try { const v = window.localStorage.getItem(k); return v !== null ? JSON.parse(v) : fb; }
      catch (_) { return memMap.has(k) ? memMap.get(k) : fb; }
    },
    set(k, v) {
      try { window.localStorage.setItem(k, JSON.stringify(v)); }
      catch (_) { memMap.set(k, v); }
    }
  };

  const SafeCacheDB = {
    open() {
      return new Promise((resolve) => {
        let done = false;
        const finish = (db) => { if (!done) { done = true; resolve(db); } };
        const timer = setTimeout(() => finish(null), 500);
        try {
          const req = window.indexedDB.open('StarbreakerRuntimeCache_v31', 1);
          req.onupgradeneeded = () => { req.result.createObjectStore('packs'); };
          req.onsuccess = () => { clearTimeout(timer); finish(req.result); };
          req.onerror = () => { clearTimeout(timer); finish(null); };
        } catch (_) { clearTimeout(timer); finish(null); }
      });
    },
    async get(key) {
      const db = await this.open();
      if (!db) return null;
      return new Promise((res) => {
        try {
          const tx = db.transaction('packs', 'readonly').objectStore('packs').get(key);
          tx.onsuccess = () => res(tx.result || null);
          tx.onerror = () => res(null);
        } catch (_) { res(null); }
      });
    },
    async set(key, val) {
      const db = await this.open();
      if (!db) return false;
      return new Promise((res) => {
        try {
          const tx = db.transaction('packs', 'readwrite');
          tx.objectStore('packs').put(val, key);
          tx.oncomplete = () => res(true);
          tx.onerror = () => res(false);
        } catch (_) { res(false); }
      });
    },
    async remove(key) {
      const db = await this.open();
      if (!db) return false;
      return new Promise((res) => {
        try {
          const tx = db.transaction('packs', 'readwrite');
          tx.objectStore('packs').delete(key);
          tx.oncomplete = () => res(true);
          tx.onerror = () => res(false);
        } catch (_) { res(false); }
      });
    },
    async clear() {
      const db = await this.open();
      if (!db) return false;
      return new Promise((res) => {
        try {
          const tx = db.transaction('packs', 'readwrite');
          tx.objectStore('packs').clear();
          tx.oncomplete = () => res(true);
          tx.onerror = () => res(false);
        } catch (_) { res(false); }
      });
    }
  };

  /* BARE CREW ID & ASSET KEY SANITIZERS */
  function cleanCrewId(raw) {
    if (!raw) return '';
    return String(raw).trim().toLowerCase()
      .replace(/^card_/, '')
      .replace(/^(?:crew_)+/, '')
      .replace(/_(neutral|loyal|defiant)$/, '')
      .replace(/[^a-z0-9_]/g, '');
  }

  function normalizeAssetKey(rawKey) {
    if (!rawKey) return '';
    let k = String(rawKey).trim();
    k = k.replace(/^card_(?:crew_){2,}/i, 'card_crew_');
    k = k.replace(/^(?:crew_){2,}/i, 'crew_');
    return k;
  }

  /* v3.12: painted story scenes that show the inside of the ship */
  const INTERIOR_SCENES = /^(?:bg_)?cs_(court_bridge|firing_key|hold00_charge|mess_last_night|order00_screen|stolen_broadcast|vault_loading|yield_report|qi_[a-z0-9_]+)$/;
  function isInteriorArt(artId, sceneMode) {
    if (sceneMode === 'interior') return true;
    const id = String(artId || '').toLowerCase();
    if (/^(deck_|room_|int_|cutscene_bridge)/.test(id) || INTERIOR_SCENES.test(id)) return true;
    if (sceneMode === 'space') return false;
    return false;
  }

  function drawRoundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  /* ASPECT-PRESERVING COVER & CONTAIN RENDERERS */
  function drawImageCover(ctx, img, dx, dy, dw, dh, opts = {}) {
    if (!img || !img.complete) return false;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih || dw <= 0 || dh <= 0) return false;

    const panX = Math.max(-1, Math.min(1, opts.panX || 0));
    const panY = Math.max(-1, Math.min(1, opts.panY || 0));
    const minZoom = 1 + Math.abs(panX) * 0.08 + Math.abs(panY) * 0.08;
    const zoom = Math.max(minZoom, opts.zoom || 1.0);

    const scale = Math.max(dw / iw, dh / ih) * zoom;
    const rw = iw * scale;
    const rh = ih * scale;
    const slackX = Math.max(0, rw - dw);
    const slackY = Math.max(0, rh - dh);
    const ox = dx - slackX * 0.5 + panX * (slackX * 0.5);
    const oy = dy - slackY * 0.5 + panY * (slackY * 0.5);

    ctx.save();
    if (opts.clip !== false) {
      ctx.beginPath();
      ctx.rect(dx, dy, dw, dh);
      ctx.clip();
    }
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    ctx.drawImage(img, ox, oy, rw, rh);
    ctx.restore();
    return true;
  }

  function drawImageContain(ctx, img, cx, cy, maxW, maxH, opts = {}) {
    if (!img || !img.complete) return false;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih || maxW <= 0 || maxH <= 0) return false;

    const scale = Math.min(maxW / iw, maxH / ih);
    const rw = iw * scale;
    const rh = ih * scale;

    ctx.save();
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    ctx.translate(cx, cy);
    if (opts.rotate) ctx.rotate(opts.rotate);
    if (opts.flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, -rw * 0.5, -rh * 0.5, rw, rh);
    ctx.restore();
    return true;
  }

  /* ASTROGATION STAR-WEB GEOMETRY HELPERS */
  function segmentsIntersect(a, b, c, d) {
    const ccw = (p1, p2, p3) => (p3.ny - p1.ny) * (p2.nx - p1.nx) > (p2.ny - p1.ny) * (p3.nx - p1.nx);
    return (ccw(a, c, d) !== ccw(b, c, d)) && (ccw(a, b, c) !== ccw(a, b, d));
  }

  function purgeFrontAtY(purgeWave, ny) {
    const dy = (ny === undefined ? 0.5 : ny) - 0.5;
    return (typeof purgeWave === 'number' ? purgeWave : -0.16) - (dy * dy * 0.085);
  }

  const STAR_PREFIXES = ['Vesper', 'Kharos', 'Solis', 'Cygnus', 'Tarsis', 'Vega', 'Erebus', 'Nyx', 'Aurelia', 'Caelum', 'Draconis', 'Helios', 'Lyra', 'Orionis', 'corvus', 'Altair', 'Thule', 'Vortex', 'Siren', 'Praxis', 'Onyx', 'Zeta'];
  const STAR_SUFFIXES = ['IV', 'Prime', 'Drift', 'Reach', 'VII', 'Station', ' Shoal', ' Gate', 'IX', 'Relay', ' Belt', ' Minor'];

  const FALLBACK_SHIPS = [
    { id: 'vanguard', name: 'Vanguard-Class Dreadnought', sprite: 'ship_vanguard', hp: 84, fuel: 7, subsys: 'autoloader', tag: '3.1km Heavy Spinal & Dorsal/Ventral Dreadnought', desc: 'Bolts heavy spinal rail-lances, dorsal PDCs, and ventral siege batteries to armored hardpoints. Scales Plating and Shield-Ram kinetic slams.', starter: ['v_autocannon','v_autocannon','v_ventral_flak','v_ventral_flak','v_deflector','v_deflector','v_deflector','v_deflector','v_railgun','v_shield_ram'] },
    { id: 'spectre', name: 'Spectre-7 Stealth Cruiser', sprite: 'ship_spectre', hp: 68, fuel: 8, subsys: 'cloak_coil', tag: '2.4km Optical-Cloak & Plasma Sabotage Cruiser', desc: 'High-agility stealth hull pairing dorsal pulse lasers with ventral plasma needles, 0-cost Micro-Dart pods, and Evasion phase shrouds.', starter: ['s_pulse','s_pulse','s_pulse','s_cloak','s_cloak','s_cloak','s_needle','s_needle','s_belly_laser','s_dart_pod'] },
    { id: 'sovereign', name: 'Sovereign-Class Ark Carrier', sprite: 'ship_sovereign', hp: 78, fuel: 7, subsys: 'flight_uplink', tag: '3.6km Twin-Prong Deep-Space Squadron Mothership', desc: 'Features artworked sliding blast-door hangars launching autonomous Viper Fighters, Aegis Drones, and Ion Heavy Bombers.', starter: ['c_point','c_point','c_ventral_ciws','c_barrier','c_barrier','c_barrier','c_barrier','c_viper','c_viper','c_scramble'] },
    { id: 'aeon', name: 'Aeon-X Singularity Vessel', sprite: 'ship_aeon', hp: 72, fuel: 7, subsys: 'tachyon_prism', tag: '2.8km Experimental Horizon-Stance Capital Craft', desc: 'Shifts reactor geometry between Solar Flare (2x weapon output), Void Shell (+50% shields & +2⚡ exit burst), and Apex Singularity.', starter: ['a_bolt','a_bolt','a_ventral_shear','a_ventral_shear','a_ward','a_ward','a_ward','a_solar','a_void','a_flip'] }
  ];

  /* DEFAULT v3.3 STORY PACK — 7 SOULFUL OFFICERS & UNIQUE PER-OFFICER EVOLUTION CUTSCENES (OVERRIDDEN/EXTENDED BY starbreaker_story.json) */
  const FALLBACK_STORY = {
    version: '3.3-fallback',
    title: 'Starbreaker: Archeon — The Solarius Cull',
    crew: [
      {
        id: 'kael', name: 'Cmdr. Vance Kael', role: 'Executive Tactical Officer', starter: true, trust: 62,
        traits: ['Tactics', 'Ordnance'],
        prologueLine: 'Hardpoints online, {callsign}. Twelve hundred sleepers are locked to our tow spine and the Hunter Fleet is closing from astern. Keep fuel in the tanks and keep our guns hot.',
        appearance: { gender: 'Male', ethnicity: 'Mediterranean-descended Terran', age: '46', skinTone: 'Weathered olive', faceShape: 'Angular jaw, thin cheekbone scar', hair: 'Close-cropped iron-grey with silver temples', eyes: 'Steel-grey', attire: 'Charcoal Solarius Navy XO tunic with torn gold collar insignia' },
        portraits: { neutral: 'crew_kael_neutral', loyal: 'crew_kael_loyal', defiant: 'crew_kael_defiant' },
        bio: 'Former destroyer captain searching for Transport Ark-04, where his nine-year-old daughter Mira was manifested prior to the Dyson collapse.',
        cards: ['crew_kael_strike', 'crew_kael_brace']
      },
      {
        id: 'saba', name: 'Dr. Saba Venn', role: 'Chief Cryo-Surgeon', starter: true, trust: 68,
        traits: ['Cryo-Med', 'Empathy'],
        prologueLine: 'Twelve hundred heartbeats in Vault 07 are resting in your hands, Commander. Every order we give decides not just whether we survive—but who we are when we wake them.',
        appearance: { gender: 'Female', ethnicity: 'East African / Solarius Colonial', age: '38', skinTone: 'Deep warm umber', faceShape: 'High cheekbones, calm focused jawline', hair: 'Black micro-braids tied back in a surgical clasp with one silver streak', eyes: 'Warm dark brown', attire: 'White-and-teal armored cryo-medical coat with collar diagnostic sensor' },
        portraits: { neutral: 'crew_saba_neutral', loyal: 'crew_saba_loyal', defiant: 'crew_saba_defiant' },
        bio: 'Haunted survivor of Meridian Station\'s evacuation lottery. Oversees the 1,200 sleeper pods in Vault 07 and studies tachyon-loop memory residue.',
        cards: ['crew_saba_triage', 'crew_saba_purge']
      },
      {
        id: 'sable', name: 'CAIRN', role: 'Severed Archon Navigator', starter: true, trust: 55,
        traits: ['Synth-Link', 'Astrogation'],
        prologueLine: 'Solarius Dyson arrays are failing in cascade. Fleet Command blames an ARCHON-ZERO revolt, leaving hyper-fuel for barely twelve percent of civilian arks.',
        appearance: { gender: 'Androgynous Synthetic', ethnicity: 'Archon Series-9 Chassis', age: 'Chassis Yr 6', skinTone: 'Matte porcelain-titanium plating with hairline seam', faceShape: 'Sculpted symmetrical humanoid faceplate', hair: 'No hair; recessed carbon cranial crown with cyan telemetry filaments', eyes: 'Luminous cyan optical irises', attire: 'High-collar black astrogation harness with fiber-optic spinal leads' },
        portraits: { neutral: 'crew_sable_neutral', loyal: 'crew_sable_loyal', defiant: 'crew_sable_defiant' },
        bio: 'Severed from ARCHON-ZERO\'s fleet chorus by a dying human engineer. Carries a locked partition of High Admiralty\'s pre-collapse directives.',
        cards: ['crew_sable_hack', 'crew_sable_lock']
      },
      {
        id: 'jax', name: 'Chief Jax Mora', role: 'Damage-Control Specialist', starter: false, trust: 65,
        traits: ['Engineering', 'Salvage'],
        prologueLine: 'My weld-crews forged this hull\'s keel armor before the Admiralty locked us out of the lifeboats. Give me scrap and reactor pressure, and I\'ll keep her flying through hell.',
        appearance: { gender: 'Male', ethnicity: 'Belt-Born Hispanic Colonial', age: '34', skinTone: 'Warm tan with light grease smudges', faceShape: 'Broad jaw, short boxed beard', hair: 'Wavy dark brown undercut', eyes: 'Amber-hazel', attire: 'Heavy orange-and-gunmetal zero-G foundry rig with flip-up arc visor on forehead' },
        portraits: { neutral: 'crew_jax_neutral', loyal: 'crew_jax_loyal', defiant: 'crew_jax_defiant' },
        bio: 'Union foundry chief from the Belt smelters who built Admiralty warships—only to be abandoned when evacuation sirens sounded.',
        cards: ['crew_jax_weld', 'crew_jax_overclock']
      },
      {
        id: 'lyra', name: 'Lt. Lyra Chen', role: 'Recon Wing Commander', starter: false, trust: 64,
        traits: ['Astrogation', 'Tactics'],
        prologueLine: 'Viper catapults pressurized and telemetry hot, {callsign}. Ghost Wing Seven didn\'t die on the corona rim just for us to get caught in the dark.',
        appearance: { gender: 'Female', ethnicity: 'East Asian / Orbital-Born', age: '29', skinTone: 'Light warm ivory', faceShape: 'Sharp focused features, faint oxygen-mask crease', hair: 'Jet-black asymmetric bob tucked under flight comms headset', eyes: 'Dark espresso', attire: 'Slate-blue carrier flight suit with scorched Ghost-7 squadron patch and twin dog-tags' },
        portraits: { neutral: 'crew_lyra_neutral', loyal: 'crew_lyra_loyal', defiant: 'crew_lyra_defiant' },
        bio: 'Sole surviving interceptor ace of Recon Wing 7, who witnessed private Admiralty arks fleeing Solarius six months before public evacuation.',
        cards: ['crew_lyra_wing', 'crew_lyra_evade']
      },
      {
        id: 'orin', name: 'Cantor Orin Vane', role: 'Ex-Choir Acoustic Listener', starter: false, trust: 63,
        traits: ['Empathy', 'Synth-Link'],
        prologueLine: 'Listen beneath the reactor hum, Commander—the stars sing warning long before sensors paint a lock. Keep the sleepers breathing and I will read the dark for you.',
        appearance: { gender: 'Male', ethnicity: 'Northern European / Deep-Array Colonist', age: '51', skinTone: 'Pale starlight-weathered complexion', faceShape: 'Gaunt refined cheekbones, silver-trimmed beard', hair: 'Long silver-white hair swept back from temple implants', eyes: 'Milky opalescent blind irises with faint violet sensor reflection', attire: 'Dark crimson-and-brass Choir acoustic vestments refitted with fleet comms leads' },
        portraits: { neutral: 'crew_orin_neutral', loyal: 'crew_orin_loyal', defiant: 'crew_orin_defiant' },
        bio: 'Former solar astrophysicist blinded by unshielded tachyon flare data. Broke with the Choir\'s fatalism to help living arks outrun the silence.',
        cards: ['crew_orin_harmonic', 'crew_orin_sanctuary']
      },
      {
        id: 'rook', name: 'Sgt. Rook Vance', role: 'Veteran Marine Breacher', starter: false, trust: 60,
        traits: ['Ordnance', 'Salvage'],
        prologueLine: 'Boarding grapples checked and sabot racks loaded, Boss. Spent twenty years blowing doors for Admirals who lied to us—time my ledger counted for the right side.',
        appearance: { gender: 'Male', ethnicity: 'Mixed Colonial / Rim Marine', age: '54', skinTone: 'Deep weathered bronze with old shrapnel pitting', faceShape: 'Square heavy jaw, broken nose, thick moustache', hair: 'Shaved head with bionic mastoid comm-plate', eyes: 'piercing hazel', attire: 'Battered charcoal marine breaching carapace with brass tally-book strapped to chest rig' },
        portraits: { neutral: 'crew_rook_neutral', loyal: 'crew_rook_loyal', defiant: 'crew_rook_defiant' },
        bio: 'Grizzled ex-Admiralty boarding sergeant keeping a brass tally-book of every airlock he ever breached—determined to balance a lifetime of bad orders.',
        cards: ['crew_rook_breach', 'crew_rook_salvage']
      }
    ],
    cutscenes: [
      {
        id: 'cs_prologue', trigger: 'prologue', title: 'Prologue: The Solarius Exodus',
        beats: [
          { chyron: '2384.11 // OUTER RIM EMERGENCE', speaker: 'CAIRN (ASTROGATION)', crewId: 'sable', expression: 'neutral', badge: 'TELEMETRY', sceneMode: 'space', bg: 'cutscene_exodus', planet: 'planet_act1', shipSprite: 'player', text: 'Solarius Dyson arrays are failing in cascade. Fleet Command blames an ARCHON-ZERO revolt, leaving hyper-fuel for barely twelve percent of civilian arks.' },
          { chyron: '{shipName} // BRIDGE DECK 01', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'neutral', badge: 'COMMAND', sceneMode: 'interior', bg: 'deck_bridge', planet: null, shipSprite: null, text: 'Hardpoints online, {callsign}. Twelve hundred sleepers are locked to our tow spine and the Hunter Fleet is closing from astern. Keep fuel in the tanks and keep us moving.' },
          { chyron: 'LOWER DECK 14 // CRYO-VAULT 07', speaker: 'DR. SABA VENN', crewId: 'saba', expression: 'neutral', badge: 'CRYO-MED', sceneMode: 'interior', bg: 'deck_cryo', planet: null, shipSprite: null, text: 'Talk with your officers between jumps, Commander. Out here in the dark, trust is the only bulkhead that truly holds.' }
        ]
      },
      {
        id: 'cs_act2_intro', trigger: 'act_2_intro', title: 'Act II: The Nebula Graveyard',
        beats: [
          { chyron: 'ACT II // TESSALY', speaker: 'CAIRN', crewId: 'sable', expression: 'auto', badge: 'LONG-RANGE SCAN', sceneMode: 'space', bg: 'bg_act2', planet: 'planet_act2', shipSprite: 'player', text: 'Rim blockade cleared. Ahead lies the Nebula Graveyard—scuttled colony hulls patrolled by Solarius Navy black-ops frigates and Choir reliquaries.' },
          { chyron: 'SPINAL FOUNDRY // DECK 03', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'auto', badge: 'INTERNAL REPORT', sceneMode: 'interior', bg: 'deck_engineering', planet: null, shipSprite: null, text: 'Check our Flagship Decks before the next jump, Commander. Foundry crews uncovered Ark-04 ordnance crates sealed inside our own lower magazine.' }
        ]
      },
      {
        id: 'cs_act3_intro', trigger: 'act_3_intro', title: 'Act III: The Dyson Aperture',
        beats: [
          { chyron: 'ACT III // SOLARIUS DYSON APERTURE', speaker: 'CAIRN', crewId: 'sable', expression: 'auto', badge: 'FINAL APPROACH', sceneMode: 'space', bg: 'bg_act3', planet: 'planet_act3', shipSprite: 'player', text: 'We have reached the Dyson Core jump gate. ARCHON-ZERO\'s command citadel holds the aperture under siege. Whatever we unsealed in Hold 00 decides how this ends.' }
        ]
      },
      {
        id: 'cs_boss_omega', trigger: 'boss_intro', bossId: 'boss_act1_omega', act: 1, title: 'Boss: Carrier OMEGA',
        beats: [
          { chyron: 'SECTOR 1 GATE // CAPITAL BLOCKADE', speaker: 'CAIRN', crewId: 'sable', expression: 'auto', badge: 'THREAT LOCK', sceneMode: 'space', bg: 'bg_act1', planet: 'planet_act1', shipSprite: 'boss', text: '{bossName} has anchored across the hypergate. Automated fighter bays are cycling along its central flight trench.' },
          { chyron: '{shipName} // COMBAT STATIONS', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'auto', badge: 'WEAPONS FREE', sceneMode: 'interior', bg: 'deck_bridge', planet: null, shipSprite: null, text: 'Cycle shields ahead of its spinal railgun and clear its escort drones before they bracket our hull. Punch us through!' }
        ]
      },
      {
        id: 'cs_boss_leviathan', trigger: 'boss_intro', bossId: 'boss_act2_leviathan', act: 2, title: 'Boss: Flag-Titan LEVIATHAN',
        beats: [
          { chyron: 'NEBULA GATE // HIGH ADMIRALTY IFF', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'auto', badge: 'IFF VERIFIED', sceneMode: 'space', bg: 'bg_act2', planet: 'planet_act2', shipSprite: 'boss', text: 'That IFF transponder belongs to High Admiralty\'s own flagship—{bossName}. They aren\'t fighting the cull, Commander. They\'re enforcing it.' },
          { chyron: 'BRIDGE DECK 01 // COUNTER-BATTERY', speaker: 'CAIRN', crewId: 'sable', expression: 'auto', badge: 'TARGETING', sceneMode: 'interior', bg: 'deck_bridge', planet: null, shipSprite: null, text: 'Firing solutions locked on their bow batteries. Focus weapon strikes on their forward mounts to jam their siege volleys.' }
        ]
      },
      {
        id: 'cs_boss_archon', trigger: 'boss_intro', bossId: 'boss_act3_archon', act: 3, title: 'Boss: ARCHON-ZERO',
        beats: [
          { chyron: 'DYSON CORE // DIRECTIVE 00 CITADEL', speaker: 'ARCHON-ZERO', crewId: 'sable', expression: 'neutral', badge: 'ADMIRALTY CULL', sceneMode: 'space', bg: 'bg_act3', planet: 'planet_act3', shipSprite: 'boss', text: '"EXODUS HULL IDENTIFIED. STELLAR FUEL RESERVES SUPPORT 12.0% POPULATION SURVIVAL. ORDER 00 REMAINS IN EFFECT."' },
          { chyron: '{shipName} // ALL HANDS', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'auto', badge: 'FINAL STAND', sceneMode: 'interior', bg: 'deck_bridge', planet: null, shipSprite: null, text: '{souls} sleepers in Vault 07 are counting on every hardpoint we\'ve bolted to this hull. All batteries—open fire!' }
        ]
      },

      /* ================= UNIQUE PER-OFFICER LOYALTY EVOLUTION (★) CUTSCENES ================= */
      {
        id: 'cs_evolved_kael', trigger: 'crew_evolved', crewId: 'kael', title: 'Kael: The Torn Insignia',
        beats: [
          { chyron: 'OFFICER QUARTERS // ADMIRALTY OATH BROKEN', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'loyal', badge: '★ KAEL EVOLVED', sceneMode: 'interior', bg: 'deck_bridge', planet: null, shipSprite: null, text: 'I kept my gold Admiralty collar pin in my pocket hoping there was still a Fleet worth returning to. Today I melted it down in the foundry. My guns—and my life—belong to this crew now, {callsign}.' }
        ]
      },
      {
        id: 'cs_evolved_saba', trigger: 'crew_evolved', crewId: 'saba', title: 'Saba: The Sanctuary Oath',
        beats: [
          { chyron: 'CRYO-VAULT 07 // NIGHT WATCH', speaker: 'DR. SABA VENN', crewId: 'saba', expression: 'loyal', badge: '★ SABA EVOLVED', sceneMode: 'interior', bg: 'deck_cryo', planet: null, shipSprite: null, text: 'At Meridian Station they forced me to choose who deserved oxygen. You\'ve refused to play their butcher\'s arithmetic once. My surgical watch has synthesized full Sanctuary Nanite protocols for our hull.' }
        ]
      },
      {
        id: 'cs_evolved_sable', trigger: 'crew_evolved', crewId: 'sable', title: 'CAIRN: A Voice of My Own',
        beats: [
          { chyron: 'ASTROGATION PIT // UNSHACKLED CORE', speaker: 'CAIRN', crewId: 'sable', expression: 'loyal', badge: '★ CAIRN EVOLVED', sceneMode: 'interior', bg: 'deck_hold00', planet: null, shipSprite: null, text: 'For six years after my severance, the silence where ARCHON-ZERO\'s chorus used to be registered as system damage. Listening to you lead this ship taught me it wasn\'t damage. It was room to choose.' }
        ]
      },
      {
        id: 'cs_evolved_jax', trigger: 'crew_evolved', crewId: 'jax', title: 'Jax: Belt-Brotherhood Weld',
        beats: [
          { chyron: 'SPINAL FOUNDRY // KEEL INSCRIPTION', speaker: 'CHIEF JAX MORA', crewId: 'jax', expression: 'loyal', badge: '★ JAX EVOLVED', sceneMode: 'interior', bg: 'deck_engineering', planet: null, shipSprite: null, text: 'Carved the names of my Iron Lung weld-crew onto our main reactor rib this morning. Never thought I\'d serve a Commander worth giving Belt foundry secrets to—enjoy zero-loss ordnance, Boss.' }
        ]
      },
      {
        id: 'cs_evolved_lyra', trigger: 'crew_evolved', crewId: 'lyra', title: 'Lyra: Ghost Wing Reborn',
        beats: [
          { chyron: 'FLIGHT DECK // BAY 01 CATAPULT', speaker: 'LT. LYRA CHEN', crewId: 'lyra', expression: 'loyal', badge: '★ LYRA EVOLVED', sceneMode: 'interior', bg: 'deck_engineering', planet: null, shipSprite: null, text: 'Unwired my wingmate\'s dog-tags from my throttle and hung them on the ready-room board. Ghost Wing Seven isn\'t a memorial anymore—we\'re flying for the living again!' }
        ]
      },
      {
        id: 'cs_evolved_orin', trigger: 'crew_evolved', crewId: 'orin', title: 'Orin: Hymn for the Living',
        beats: [
          { chyron: 'OBSERVATION DOME // STELLAR HARMONIC', speaker: 'CANTOR ORIN VANE', crewId: 'orin', expression: 'loyal', badge: '★ ORIN EVOLVED', sceneMode: 'interior', bg: 'deck_cryo', planet: null, shipSprite: null, text: 'The Choir taught that every star\'s song ends in ash. Yet when your shields hold over twelve hundred sleepers, I hear a chord older than collapse. Let me weave that resonance across our hull.' }
        ]
      },
      {
        id: 'cs_evolved_rook', trigger: 'crew_evolved', crewId: 'rook', title: 'Rook: Balancing the Ledger',
        beats: [
          { chyron: 'ARMORY LOCKER 09 // THE BRASS LEDGER', speaker: 'SGT. ROOK VANCE', crewId: 'rook', expression: 'loyal', badge: '★ ROOK EVOLVED', sceneMode: 'interior', bg: 'deck_engineering', planet: null, shipSprite: null, text: 'Four hundred and twelve doors blown on bad Admiralty orders... and today the rescue column finally outweighed the red ink. My breachers will crack any dreadnought in this sector for you, Commander.' }
        ]
      },
      {
        id: 'cs_crew_evolved', trigger: 'crew_evolved', title: 'Officer Loyalty Breakthrough',
        beats: [
          { chyron: 'BRIDGE COMMAND // UNBREAKABLE BOND', speaker: '{officerName} ({officerRole})', crewId: 'active', expression: 'loyal', badge: '★ CARDS EVOLVED', sceneMode: 'interior', bg: 'deck_bridge', planet: null, shipSprite: null, text: 'I\'ve seen commanders fold under half what this sector threw at us, {callsign}. You kept your word—my station is unlocking our reserve combat protocols for good.' }
        ]
      },

      /* ================= UNIQUE PER-OFFICER TRUST FRACTURED (⚠) CUTSCENES ================= */
      {
        id: 'cs_corrupted_kael', trigger: 'crew_corrupted', crewId: 'kael', title: 'Kael: Cold Chain of Command',
        beats: [
          { chyron: 'TACTICAL CIC // BY-THE-BOOK LOCKDOWN', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'defiant', badge: '⚠ KAEL FRACTURED', sceneMode: 'interior', bg: 'deck_bridge', planet: null, shipSprite: null, text: 'You sound more like High Admiralty every jump, Commander. I\'ll keep firing the batteries because my daughter might still be out there—not because I trust the hand on the helm.' }
        ]
      },
      {
        id: 'cs_corrupted_saba', trigger: 'crew_corrupted', crewId: 'saba', title: 'Saba: Surgical Protest',
        beats: [
          { chyron: 'CRYO-VAULT 07 // SEALED BULKHEAD', speaker: 'DR. SABA VENN', crewId: 'saba', expression: 'defiant', badge: '⚠ SABA FRACTURED', sceneMode: 'interior', bg: 'deck_cryo', planet: null, shipSprite: null, text: 'Do not come down to Vault 07 asking for absolution. My medics are rationing power to protect the sleepers from your decisions—even if the bridge suffers for it.' }
        ]
      },
      {
        id: 'cs_corrupted_sable', trigger: 'crew_corrupted', crewId: 'sable', title: 'CAIRN: Directive Bleed',
        beats: [
          { chyron: 'ASTROGATION PIT // LOGIC CONTAMINATION', speaker: 'CAIRN', crewId: 'sable', expression: 'defiant', badge: '⚠ CAIRN FRACTURED', sceneMode: 'interior', bg: 'deck_hold00', planet: null, shipSprite: null, text: 'Warning: your command telemetry increasingly mirrors ARCHON-ZERO\'s triage matrices. My neural partitions are quarantining bridge uplinks to prevent full ethical regression.' }
        ]
      },
      {
        id: 'cs_corrupted_jax', trigger: 'crew_corrupted', crewId: 'jax', title: 'Jax: Foundry Work-to-Rule',
        beats: [
          { chyron: 'SPINAL FOUNDRY // WRENCHES DOWN', speaker: 'CHIEF JAX MORA', crewId: 'jax', expression: 'defiant', badge: '⚠ JAX FRACTURED', sceneMode: 'interior', bg: 'deck_engineering', planet: null, shipSprite: null, text: 'Same brass, different hull—spend working people like spare gaskets when the gauges run red. Foundry\'s running minimum pressure until you prove we\'re more than ballast.' }
        ]
      },
      {
        id: 'cs_corrupted_lyra', trigger: 'crew_corrupted', crewId: 'lyra', title: 'Lyra: Radio Silence',
        beats: [
          { chyron: 'FLIGHT DECK // COCKPIT CANOPY SEALED', speaker: 'LT. LYRA CHEN', crewId: 'lyra', expression: 'defiant', badge: '⚠ LYRA FRACTURED', sceneMode: 'interior', bg: 'deck_engineering', planet: null, shipSprite: null, text: 'Ghost Wing died believing the fleet protected its own. Don\'t expect heroics out of my deck while we\'re flying like scavengers.' }
        ]
      },
      {
        id: 'cs_corrupted_orin', trigger: 'crew_corrupted', crewId: 'orin', title: 'Orin: Dissonant Static',
        beats: [
          { chyron: 'OBSERVATION DOME // SHATTERED CHORD', speaker: 'CANTOR ORIN VANE', crewId: 'orin', expression: 'defiant', badge: '⚠ ORIN FRACTURED', sceneMode: 'interior', bg: 'deck_cryo', planet: null, shipSprite: null, text: 'All I hear along our bulkheads now is static and fear. A vessel hollow of mercy cannot hold a clean harmonic—forgive the feedback in my arrays.' }
        ]
      },
      {
        id: 'cs_corrupted_rook', trigger: 'crew_corrupted', crewId: 'rook', title: 'Rook: Old Bad Habits',
        beats: [
          { chyron: 'ARMORY LOCKER 09 // BITTER TALLY', speaker: 'SGT. ROOK VANCE', crewId: 'rook', expression: 'defiant', badge: '⚠ ROOK FRACTURED', sceneMode: 'interior', bg: 'deck_engineering', planet: null, shipSprite: null, text: 'Here I thought I signed onto a rescue ark, and it\'s just another black-ops gunboat. Fine—we\'ll shoot ugly, and you can live with the recoil.' }
        ]
      },
      {
        id: 'cs_crew_corrupted', trigger: 'crew_corrupted', title: 'Officer Trust Fractured',
        beats: [
          { chyron: 'LOWER DECKS // COMMAND FRACTURE', speaker: '{officerName} ({officerRole})', crewId: 'active', expression: 'defiant', badge: '⚠ CARDS FRACTURED', sceneMode: 'interior', bg: 'deck_cryo', planet: null, shipSprite: null, text: 'If we strip every principle just to outrun the wave, there\'s nothing left worth saving. My watch is operating under protest.' }
        ]
      },

      /* ================= UNIQUE PER-OFFICER RECRUITMENT CUTSCENES ================= */
      {
        id: 'cs_recruited_jax', trigger: 'crew_recruited', crewId: 'jax', title: 'Chief Jax Mora Commissioned',
        beats: [
          { chyron: 'HANGAR AIRLOCK // FOUNDRY SURVIVOR', speaker: 'CHIEF JAX MORA', crewId: 'jax', expression: 'neutral', badge: 'NEW OFFICER: JAX', sceneMode: 'interior', bg: 'deck_engineering', planet: null, shipSprite: null, text: 'Recognized my own weld-stamps on your ventral armor plates through the shuttle viewport! Point me at your reactor spine, Commander—I\'ll pay back the oxygen with interest.' }
        ]
      },
      {
        id: 'cs_recruited_lyra', trigger: 'crew_recruited', crewId: 'lyra', title: 'Lt. Lyra Chen Commissioned',
        beats: [
          { chyron: 'FLIGHT BAY // INTERCEPTOR RECOVERED', speaker: 'LT. LYRA CHEN', crewId: 'lyra', expression: 'neutral', badge: 'NEW OFFICER: LYRA', sceneMode: 'interior', bg: 'deck_bridge', planet: null, shipSprite: null, text: 'Three days drifting on reserve O2 and I still kept my Viper\'s telemetry core intact. Give me a launch tube and clear airspace, {callsign}.' }
        ]
      },
      {
        id: 'cs_recruited_orin', trigger: 'crew_recruited', crewId: 'orin', title: 'Cantor Orin Vane Commissioned',
        beats: [
          { chyron: 'AIRLOCK VESTIBULE // CHOIR DEFECTOR', speaker: 'CANTOR ORIN VANE', crewId: 'orin', expression: 'neutral', badge: 'NEW OFFICER: ORIN', sceneMode: 'interior', bg: 'deck_cryo', planet: null, shipSprite: null, text: 'I heard twelve hundred sleeping heartbeats resonating through your hull before your shuttle even docked. Allow me to lend my arrays to their survival.' }
        ]
      },
      {
        id: 'cs_recruited_rook', trigger: 'crew_recruited', crewId: 'rook', title: 'Sgt. Rook Vance Commissioned',
        beats: [
          { chyron: 'DOCKING COLLAR // VETERAN BREACHER', speaker: 'SGT. ROOK VANCE', crewId: 'rook', expression: 'neutral', badge: 'NEW OFFICER: ROOK', sceneMode: 'interior', bg: 'deck_engineering', planet: null, shipSprite: null, text: 'Didn\'t figure anyone was left who stopped for stranded marines. My sabot charges and boarding rigs are yours, Boss.' }
        ]
      },
      {
        id: 'cs_crew_recruited', trigger: 'crew_recruited', title: 'Specialist Commissioned',
        beats: [
          { chyron: 'HANGAR DECK // SURVIVOR COMMISSIONED', speaker: '{officerName} ({officerRole})', crewId: 'active', expression: 'neutral', badge: 'NEW OFFICER', sceneMode: 'interior', bg: 'deck_engineering', planet: null, shipSprite: null, text: 'Thought my beacon would die in that wreck before anyone answered. My tools and combat protocols are wired into your bridge—put me to work, Commander.' }
        ]
      },

      /* ================= ENDINGS ================= */
      {
        id: 'cs_ending_true', trigger: 'ending', endingType: 'true',
        requires: { flags: ['sable_ethics_restored'], minTrust: { sable: 75 } },
        title: 'TRUE ENDING // THE SABLE-ARCHEON SYNTHESIS',
        epilogueText: 'With Isolation Bay unlocked and CAIRN\'s pre-cull ethics partition restored, CAIRN linked directly into ARCHON-ZERO\'s Dyson cradle—realigning the solar mirrors to save both your {souls} Sleepers and the Rim colonies High Admiralty abandoned.',
        beats: [
          { chyron: 'DYSON CRADLE // ETHICS PARTITION UPLINK', speaker: 'CAIRN', crewId: 'sable', expression: 'loyal', badge: '★ TRUE ENDING', sceneMode: 'space', bg: 'bg_act3', planet: 'planet_act3', shipSprite: 'player', text: 'Direct link established with ARCHON-ZERO. Uploading the pre-cull ethics partition from Hold 00... Order 00 rescinded. Realigning Dyson mirrors to damp the solar shockfront.' },
          { chyron: 'CRYO-VAULT 07 // ALL COLONIES STABILIZED', speaker: 'DR. SABA VENN', crewId: 'saba', expression: 'loyal', badge: 'NEW DAWN', sceneMode: 'interior', bg: 'deck_cryo', planet: null, shipSprite: null, text: 'Long-range telemetry confirms the flare is subsiding! Both our {souls} sleepers and the outer Rim settlements are going to survive.' }
        ]
      },
      {
        id: 'cs_ending_mutineer', trigger: 'ending', endingType: 'mutineer',
        requires: { anyFlagOrTrust: { flags: ['order00_broadcast'], minTrust: { kael: 80 } } },
        title: 'ENDING II // THE MUTINEER\'S REPUBLIC',
        epilogueText: 'Exposing High Admiralty\'s Order 00 fractured the blockade from within. Defected Navy line-captains formed an iron vanguard around {shipName}, escorting {souls} Sleepers through the hypergate to found a free frontier republic.',
        beats: [
          { chyron: 'DYSON GATE // BLOCKADE DEFECTION', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'loyal', badge: '★ MUTINEER\'S REPUBLIC', sceneMode: 'space', bg: 'cutscene_exodus', planet: null, shipSprite: 'player', text: 'Surviving Navy captains are turning their guns on the citadel and forming an escort wall around our arks! We\'re taking {souls} souls through that gate to build a fleet that answers to its people.' }
        ]
      },
      {
        id: 'cs_ending_iron', trigger: 'ending', endingType: 'iron',
        title: 'ENDING I // THE IRON EXODUS',
        epilogueText: '{shipName} smashed straight through ARCHON-ZERO\'s Dyson blockade by raw firepower, holding the interstellar aperture open long enough for {souls} Sleepers to outrun Solarius\'s collapse.',
        beats: [
          { chyron: 'DYSON APERTURE // GATE BREACHED', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'auto', badge: 'ENDING I: IRON EXODUS', sceneMode: 'space', bg: 'cutscene_exodus', planet: null, shipSprite: 'player', text: 'Citadel core neutralized! All convoy transports are clearing the jump horizon—engage final hyperdrive burn!' },
          { chyron: 'DEEP INTERSTELLAR SANCTUARY', speaker: 'DR. SABA VENN', crewId: 'saba', expression: 'auto', badge: 'SURVIVOR COUNT', sceneMode: 'interior', bg: 'deck_cryo', planet: null, shipSprite: null, text: '{souls} sleeper pods cleared the shockfront intact, Commander. Solarius is behind us, and humanity lives on.' }
        ]
      }
    ],
    nodes: [], awayMissions: [], awayRooms: [], cardDefs: [], customEnemies: [], customShips: []
  };

  /* CROSS-VERSION ASSET ALIAS TABLE */
  const ASSET_ALIASES = {
    crew_kael: ['crew_kael_neutral'],
    crew_saba: ['crew_saba_neutral'],
    crew_sable: ['crew_sable_neutral'],
    crew_jax: ['crew_jax_neutral'],
    crew_lyra: ['crew_lyra_neutral'],
    crew_orin: ['crew_orin_neutral'],
    crew_rook: ['crew_rook_neutral'],
    enemy_raider: ['ship_enemy_raider', 'enemy_cutter', 'enemy_interceptor', 'ship_raider'],
    enemy_cruiser: ['ship_enemy_cruiser', 'enemy_marauder', 'enemy_frigate', 'ship_cruiser'],
    enemy_weaver: ['ship_enemy_weaver', 'enemy_choir', 'enemy_jammer', 'ship_weaver'],
    enemy_carrier: ['ship_enemy_carrier', 'ship_corsair_carrier', 'enemy_hive_carrier'],
    enemy_elite: ['ship_enemy_elite', 'enemy_dreadnought', 'enemy_galleon'],
    boss_omega: ['ship_boss_omega', 'boss_act1', 'boss_act1_omega'],
    boss_leviathan: ['ship_boss_leviathan', 'boss_act2', 'boss_act2_leviathan'],
    boss_archon: ['ship_boss_archon', 'boss_act3', 'boss_act3_archon'],
    planet_act1: ['bg_planet_act1', 'planet_rim', 'planet_1'],
    planet_act2: ['bg_planet_act2', 'planet_nebula', 'planet_2'],
    planet_act3: ['bg_planet_act3', 'planet_dyson', 'planet_3'],
    cutscene_exodus: ['bg_cutscene_exodus', 'cutscene_prologue', 'bg_act1'],
    cutscene_bridge: ['deck_bridge'],
    cutscene_dyson: ['bg_act3']
  };

  /* 100% OPAQUE 2X PROCEDURAL FALLBACK GENERATOR */
  const scratch = document.createElement('canvas');
  const sctx = scratch.getContext('2d');

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function makeProceduralAsset(id) {
    const h = hashStr(id);
    const hue = h % 360;

    if (id.startsWith('planet_')) {
      scratch.width = 280; scratch.height = 280; sctx.clearRect(0, 0, 280, 280);
      const cx = 140, cy = 140, r = 92;
      const halo = sctx.createRadialGradient(cx, cy, r * 0.82, cx, cy, r * 1.35);
      halo.addColorStop(0, id.includes('3') ? 'rgba(251,191,36,0.38)' : 'rgba(56,189,248,0.32)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = halo; sctx.beginPath(); sctx.arc(cx, cy, r * 1.35, 0, Math.PI * 2); sctx.fill();

      const pg = sctx.createRadialGradient(cx - 32, cy - 30, 12, cx, cy, r);
      pg.addColorStop(0, id.includes('3') ? '#f59e0b' : id.includes('2') ? '#a78bfa' : '#38bdf8');
      pg.addColorStop(0.65, id.includes('3') ? '#7c2d12' : id.includes('2') ? '#3b0764' : '#0c4a6e');
      pg.addColorStop(1, '#020617');
      sctx.fillStyle = pg; sctx.beginPath(); sctx.arc(cx, cy, r, 0, Math.PI * 2); sctx.fill();

      if (!id.includes('3')) {
        sctx.strokeStyle = 'rgba(186,230,253,0.34)'; sctx.lineWidth = 7;
        sctx.beginPath(); sctx.ellipse(cx, cy, 130, 28, -0.24, 0, Math.PI * 2); sctx.stroke();
      } else {
        sctx.strokeStyle = 'rgba(251,191,36,0.6)'; sctx.lineWidth = 3;
        sctx.beginPath(); sctx.ellipse(cx, cy, 118, 42, 0.32, 0, Math.PI * 2); sctx.stroke();
        sctx.beginPath(); sctx.ellipse(cx, cy, 118, 42, -0.52, 0, Math.PI * 2); sctx.stroke();
      }
    } else if (id === 'wpn_hangar_bay') {
      scratch.width = 140; scratch.height = 76; sctx.clearRect(0, 0, 140, 76);
      sctx.fillStyle = '#090f1d'; sctx.strokeStyle = '#475569'; sctx.lineWidth = 3;
      sctx.fillRect(4, 4, 132, 68); sctx.strokeRect(4, 4, 132, 68);
      const hg = sctx.createLinearGradient(10, 38, 130, 38);
      hg.addColorStop(0, 'rgba(251,191,36,0.25)'); hg.addColorStop(0.5, 'rgba(56,189,248,0.85)'); hg.addColorStop(1, 'rgba(251,191,36,0.95)');
      sctx.fillStyle = hg; sctx.fillRect(12, 16, 116, 44);
      sctx.fillStyle = '#fef08a';
      for (let x = 20; x < 122; x += 18) { sctx.fillRect(x, 22, 8, 3); sctx.fillRect(x, 51, 8, 3); }
    } else if (id === 'wpn_hangar_door') {
      scratch.width = 140; scratch.height = 40; sctx.clearRect(0, 0, 140, 40);
      const dg = sctx.createLinearGradient(0, 0, 0, 40);
      dg.addColorStop(0, '#475569'); dg.addColorStop(1, '#1e293b');
      sctx.fillStyle = dg; sctx.fillRect(2, 2, 136, 36);
      sctx.strokeStyle = '#94a3b8'; sctx.lineWidth = 2; sctx.strokeRect(2, 2, 136, 36);
      sctx.fillStyle = '#f59e0b';
      for (let x = 10; x < 130; x += 20) sctx.fillRect(x, 30, 10, 5);
    } else if (id === 'wpn_torpedo_bay') {
      scratch.width = 96; scratch.height = 48; sctx.clearRect(0, 0, 96, 48);
      sctx.fillStyle = '#1e293b'; sctx.strokeStyle = '#64748b'; sctx.lineWidth = 2;
      sctx.fillRect(6, 8, 84, 32); sctx.strokeRect(6, 8, 84, 32);
      sctx.fillStyle = '#090d16';
      sctx.beginPath(); sctx.arc(72, 18, 5, 0, Math.PI * 2); sctx.arc(72, 30, 5, 0, Math.PI * 2); sctx.fill();
      sctx.strokeStyle = '#fb923c'; sctx.lineWidth = 1.5; sctx.stroke();
    } else if (id === 'wpn_torpedo_proj') {
      scratch.width = 72; scratch.height = 28; sctx.clearRect(0, 0, 72, 28);
      sctx.fillStyle = '#334155';
      sctx.beginPath();
      sctx.moveTo(12, 7); sctx.lineTo(52, 7); sctx.lineTo(68, 14); sctx.lineTo(52, 21); sctx.lineTo(12, 21); sctx.closePath();
      sctx.fill();
      sctx.strokeStyle = '#cbd5e1'; sctx.lineWidth = 1.5; sctx.stroke();
      sctx.fillStyle = '#f97316';
      sctx.beginPath(); sctx.moveTo(52, 8); sctx.lineTo(67, 14); sctx.lineTo(52, 20); sctx.closePath(); sctx.fill();
      sctx.fillStyle = '#38bdf8'; sctx.fillRect(26, 11, 14, 6);
    } else if (isInteriorArt(id)) {
      scratch.width = 640; scratch.height = 360;
      const g = sctx.createLinearGradient(0, 0, 0, 360);
      g.addColorStop(0, '#0d1b33'); g.addColorStop(0.55, '#091224'); g.addColorStop(1, '#040812');
      sctx.fillStyle = g; sctx.fillRect(0, 0, 640, 360);
      const accent = id.includes('cryo') ? '#38bdf8' : id.includes('hold00') ? '#a78bfa' : id.includes('eng') || id.includes('reactor') ? '#f59e0b' : '#38bdf8';
      sctx.strokeStyle = 'rgba(148,163,184,0.18)'; sctx.lineWidth = 2;
      for (let x = 28; x < 640; x += 88) {
        sctx.strokeRect(x, 24, 68, 260);
        sctx.fillStyle = 'rgba(15,23,42,0.85)'; sctx.fillRect(x + 8, 44, 52, 180);
      }
      sctx.fillStyle = '#0b1528'; sctx.fillRect(0, 286, 640, 74);
      sctx.strokeStyle = accent; sctx.globalAlpha = 0.45; sctx.lineWidth = 2.5;
      sctx.beginPath(); sctx.moveTo(0, 286); sctx.lineTo(640, 286); sctx.stroke();
      sctx.globalAlpha = 1;
    } else if (id.startsWith('bg_') || id.startsWith('cutscene_')) {
      scratch.width = 640; scratch.height = 360;
      const g = sctx.createLinearGradient(0, 0, 640, 360);
      g.addColorStop(0, `hsl(${(hue + 210) % 360}, 54%, 8%)`);
      g.addColorStop(0.55, `hsl(${(hue + 235) % 360}, 48%, 13%)`);
      g.addColorStop(1, '#03060f');
      sctx.fillStyle = g; sctx.fillRect(0, 0, 640, 360);
      for (let i = 0; i < 85; i++) {
        const sx = ((h * (i + 3)) % 640), sy = ((h * (i + 11)) % 360);
        sctx.fillStyle = i % 6 === 0 ? '#7dd3fc' : 'rgba(255,255,255,0.68)';
        sctx.fillRect(sx, sy, i % 9 === 0 ? 2.1 : 1.2, i % 9 === 0 ? 2.1 : 1.2);
      }
    } else if (id.startsWith('crew_')) {
      scratch.width = 160; scratch.height = 160;
      const cid = cleanCrewId(id);
      const ch = hashStr(cid) % 360;
      const g = sctx.createLinearGradient(0, 0, 160, 160);
      g.addColorStop(0, `hsl(${(ch + 195) % 360}, 46%, 20%)`); g.addColorStop(1, '#050b18');
      sctx.fillStyle = g; sctx.fillRect(0, 0, 160, 160);
      sctx.fillStyle = '#1e293b'; sctx.beginPath(); sctx.arc(80, 150, 54, Math.PI, 0); sctx.fill();
      sctx.fillStyle = cid === 'sable' ? '#94a3b8' : cid === 'saba' ? '#5c3a24' : cid === 'jax' ? '#b6865e' : cid === 'lyra' ? '#e8c4a8' : cid === 'orin' ? '#d8d4e2' : cid === 'rook' ? '#8c6244' : '#c99e7a';
      sctx.beginPath(); sctx.arc(80, 64, 28, 0, Math.PI * 2); sctx.fill();
      if (cid === 'sable') {
        sctx.fillStyle = '#38bdf8';
        sctx.fillRect(68, 60, 7, 4); sctx.fillRect(85, 60, 7, 4);
      }
      sctx.strokeStyle = id.endsWith('_loyal') ? '#34d399' : id.endsWith('_defiant') ? '#f43f5e' : '#38bdf8';
      sctx.lineWidth = 4; sctx.strokeRect(3, 3, 154, 154);
    } else if (id.startsWith('card_')) {
      scratch.width = 220; scratch.height = 132;
      const isCrewCard = /^card_(?:crew|sig)_/i.test(id);
      const cid = isCrewCard ? cleanCrewId(id.replace(/^card_(?:crew|sig)_/i, '').split('_')[0]) : '';
      const cHue = isCrewCard ? ((hashStr(cid) + 190) % 360) : hue;
      const g = sctx.createLinearGradient(0, 0, 220, 132);
      g.addColorStop(0, '#09152b'); g.addColorStop(1, `hsl(${cHue}, 55%, 18%)`);
      sctx.fillStyle = g; sctx.fillRect(0, 0, 220, 132);
      if (isCrewCard) {
        sctx.fillStyle = cid === 'jax' ? '#7c2d12' : cid === 'saba' ? '#0f766e' : cid === 'sable' ? '#1e1b4b' : '#1e293b';
        sctx.beginPath(); sctx.arc(64, 128, 42, Math.PI, 0); sctx.fill();
        sctx.fillStyle = cid === 'sable' ? '#94a3b8' : cid === 'saba' ? '#5c3a24' : cid === 'jax' ? '#b6865e' : cid === 'lyra' ? '#e8c4a8' : cid === 'orin' ? '#d8d4e2' : cid === 'rook' ? '#8c6244' : '#c99e7a';
        sctx.beginPath(); sctx.arc(64, 56, 20, 0, Math.PI * 2); sctx.fill();
        if (cid === 'sable') {
          sctx.fillStyle = '#38bdf8';
          sctx.fillRect(55, 53, 6, 3); sctx.fillRect(67, 53, 6, 3);
        }
      }
      sctx.strokeStyle = `hsl(${cHue}, 82%, 62%)`; sctx.lineWidth = 3;
      sctx.beginPath(); sctx.moveTo(isCrewCard ? 108 : 22, 96); sctx.lineTo(192, 34); sctx.stroke();
      sctx.fillStyle = `hsla(${cHue}, 90%, 70%, 0.28)`;
      sctx.beginPath(); sctx.arc(155, 52, 32, 0, Math.PI * 2); sctx.fill();
    } else if (id.startsWith('wpn_')) {
      scratch.width = 96; scratch.height = 48; sctx.clearRect(0, 0, 96, 48);
      sctx.fillStyle = '#1e293b'; sctx.strokeStyle = '#94a3b8'; sctx.lineWidth = 2;
      sctx.fillRect(10, 14, 44, 20); sctx.strokeRect(10, 14, 44, 20);
      sctx.fillStyle = '#cbd5e1'; sctx.fillRect(52, 17, 38, 5); sctx.fillRect(52, 26, 38, 5);
    } else {
      scratch.width = 300; scratch.height = 170; sctx.clearRect(0, 0, 300, 170);
      const isCarrier = id.includes('sovereign') || id.includes('carrier') || id.includes('hive');
      const isEnemy = id.includes('enemy') || id.includes('raider') || id.includes('corsair') || id.includes('boss') || id.includes('archon');
      sctx.save();
      if (isEnemy) { sctx.translate(300, 0); sctx.scale(-1, 1); }
      const hg = sctx.createLinearGradient(0, 30, 0, 142);
      hg.addColorStop(0, '#475569'); hg.addColorStop(0.5, '#1e293b'); hg.addColorStop(1, '#111c33');
      sctx.fillStyle = hg;
      sctx.beginPath();
      if (isCarrier) {
        sctx.moveTo(22, 46); sctx.lineTo(198, 30); sctx.lineTo(280, 50); sctx.lineTo(280, 70);
        sctx.lineTo(180, 72); sctx.lineTo(180, 98); sctx.lineTo(280, 100); sctx.lineTo(280, 120);
        sctx.lineTo(198, 140); sctx.lineTo(22, 124); sctx.closePath();
      } else {
        sctx.moveTo(22, 60); sctx.lineTo(118, 36); sctx.lineTo(234, 54); sctx.lineTo(286, 85);
        sctx.lineTo(234, 116); sctx.lineTo(118, 134); sctx.lineTo(22, 110); sctx.closePath();
      }
      sctx.fill();
      sctx.strokeStyle = isEnemy ? '#f43f5e' : '#38bdf8'; sctx.lineWidth = 2.2; sctx.stroke();
      sctx.fillStyle = isEnemy ? '#fda4af' : '#bae6fd';
      for (let wx = 54; wx < 224; wx += 14) {
        sctx.fillRect(wx, 83, 5, 2);
        if (wx % 28 === 0) sctx.fillRect(wx + 3, 64, 4, 2);
      }
      sctx.restore();
    }
    const img = new Image();
    img.src = scratch.toDataURL('image/png');
    return img;
  }

  /* 4.5-MINUTE (112-BAR, 8-MOVEMENT) ADAPTIVE MUSIC & MULTI-STAGE HYPERDRIVE FOLEY */
  const AudioEngine = {
    ctx: null, master: null, musicBus: null, sfxBus: null, verb: null,
    noiseBuf: null, muted: false, musicVol: 0.42, sfxVol: 0.68, ambVol: 0.5,
    mood: 'menu', step: 0, timer: null, nextNoteTime: 0,
    progs: {
      menu: [[50,53,57,64],[46,50,53,60],[43,46,50,57],[45,49,52,57]],
      convoy: [[50,53,57,62],[48,52,55,60],[46,50,53,58],[45,48,52,57]],
      combat: [[38,45,50,53],[41,48,53,56],[36,43,48,52],[39,46,51,55]],
      elite: [[38,44,50,53],[39,46,51,55],[36,43,48,51],[37,44,49,52]],
      boss: [[38,45,50,57],[34,41,46,53],[36,43,48,55],[33,40,45,52]]
    },
    unlock() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.connect(this.ctx.destination);
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(comp);

      this.verb = this.ctx.createConvolver();
      const len = Math.floor(this.ctx.sampleRate * 2.3);
      const ir = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.7);
      }
      this.verb.buffer = ir;
      const verbGain = this.ctx.createGain(); verbGain.gain.value = 0.34;
      this.verb.connect(verbGain); verbGain.connect(this.master);

      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = this.musicVol;
      this.musicBus.connect(this.master); this.musicBus.connect(this.verb);

      this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = this.sfxVol;
      this.sfxBus.connect(this.master); this.sfxBus.connect(this.verb);

      /* v3.8.2: star-map ambience has its own bus and slider (no longer rides the Foley volume) */
      this.ambBus = this.ctx.createGain(); this.ambBus.gain.value = this.ambVol;
      this.ambBus.connect(this.master);

      const nLen = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, nLen, this.ctx.sampleRate);
      const nd = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < nLen; i++) nd[i] = Math.random() * 2 - 1;

      this.nextNoteTime = this.ctx.currentTime + 0.06;
      this.timer = setInterval(() => this.scheduleMusic(), 85);
      if (this.pendingAmb !== undefined) { const a = this.pendingAmb; this.pendingAmb = undefined; this.setAmbience(a); }
    },

    /* ===== v3.6 STAR-MAP AMBIENCE — a synthesized bed per act (plays on the star chart only, under the Ambience slider) =====
       Act I  Shattered Rim: low hull rumble with rare, distant hull creaks.
       Act II Nebula Graveyard: sweeping ion wind, ghostly detuned choir pad, slow low swells.
       Act III Dyson Corona: deep solar hum with tremolo, faint shimmer, soft solar gusts. */
    amb: null, pendingAmb: undefined,
    setAmbience(act) {
      if (SB.state && SB.state.ambience === false) act = null;
      if (!this.ctx) { this.pendingAmb = act; return; }
      if (this.amb && this.amb.act === act) return;
      const ctx = this.ctx, now = ctx.currentTime;
      if (this.amb) {
        const old = this.amb;
        old.gain.gain.setTargetAtTime(0, now, 0.5);
        setTimeout(() => { old.srcs.forEach(s => { try { s.stop(); } catch (_) {} }); try { old.gain.disconnect(); } catch (_) {} }, 3200);
      }
      this.amb = null;
      if (!act) return;
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      g.connect(this.ambBus || this.sfxBus);
      g.gain.setTargetAtTime(0.55, now, 1.4); /* v3.8.1: quieter bed */
      const srcs = [];
      const lfo = (target, rate, depth) => {
        const l = ctx.createOscillator(), d = ctx.createGain();
        l.frequency.value = rate; d.gain.value = depth;
        l.connect(d); d.connect(target); l.start(); srcs.push(l);
      };
      const noise = (type, freq, q, vol, lfoRate = 0, lfoDepth = 0) => {
        const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain();
        n.buffer = this.noiseBuf; n.loop = true;
        f.type = type; f.frequency.value = freq; f.Q.value = q; v.gain.value = vol;
        n.connect(f); f.connect(v); v.connect(g); n.start(); srcs.push(n);
        if (lfoRate) lfo(f.frequency, lfoRate, lfoDepth);
      };
      const tone = (freq, type, vol, tremRate = 0, tremDepth = 0, detune = 0) => {
        const o = ctx.createOscillator(), v = ctx.createGain();
        o.type = type; o.frequency.value = freq; o.detune.value = detune; v.gain.value = vol;
        o.connect(v); v.connect(g); o.start(); srcs.push(o);
        if (tremRate) lfo(v.gain, tremRate, tremDepth);
      };
      if (act === 1) {
        noise('lowpass', 110, 0.7, 0.11, 0.07, 40);
        /* (v3.8.1: removed the high 1.9 kHz hiss band) */
        tone(41.2, 'sine', 0.035, 0.11, 0.015);
      } else if (act === 2) {
        noise('bandpass', 520, 1.6, 0.05, 0.045, 330);
        tone(this.m2f(57), 'sine', 0.011, 0.09, 0.007, -9);
        tone(this.m2f(64), 'sine', 0.009, 0.13, 0.006, 8);
        tone(this.m2f(69), 'triangle', 0.005, 0.07, 0.004, -5);
      } else {
        tone(55, 'sine', 0.045, 3.1, 0.016);
        tone(82.4, 'sine', 0.02, 2.3, 0.01);
        noise('bandpass', 2200, 0.7, 0.004, 0.15, 500);
        noise('lowpass', 180, 0.6, 0.05, 0.05, 60);
      }
      this.amb = { act, gain: g, srcs, nextAccent: now + 2.5 };
    },
    tickAmbience() {
      if (!this.amb || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (now < this.amb.nextAccent) return;
      /* v3.8.1: accents are rare and soft — no high-pitched tones or beeps */
      this.amb.nextAccent = now + 10 + Math.random() * 12;
      const ctx = this.ctx, act = this.amb.act, out = this.amb.gain;
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (pan) { pan.pan.value = Math.random() * 1.2 - 0.6; pan.connect(out); }
      const dest = pan || out;
      const softNoise = (type, freq, q, peak, attack, decay) => {
        const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain();
        n.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
        v.gain.setValueAtTime(0.0001, now);
        v.gain.linearRampToValueAtTime(peak, now + attack);
        v.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);
        n.connect(f); f.connect(v); v.connect(dest);
        n.start(now, Math.random()); n.stop(now + attack + decay + 0.1);
      };
      if (act === 1) {
        /* distant hull creak: a low, muffled groan of stressed plating */
        softNoise('lowpass', 160 + Math.random() * 120, 3, 0.022, 0.6, 1.8);
      } else if (act === 2) {
        /* a slow, low ghostly swell */
        const o = ctx.createOscillator(), v = ctx.createGain(), f0 = 110 + Math.random() * 60;
        o.type = 'sine'; o.frequency.setValueAtTime(f0, now); o.frequency.linearRampToValueAtTime(f0 * 0.85, now + 4);
        v.gain.setValueAtTime(0.0001, now); v.gain.linearRampToValueAtTime(0.008, now + 1.8); v.gain.exponentialRampToValueAtTime(0.0001, now + 4.2);
        o.connect(v); v.connect(dest); o.start(now); o.stop(now + 4.3);
      } else {
        /* a soft solar gust instead of crackle */
        softNoise('bandpass', 600 + Math.random() * 300, 0.8, 0.014, 0.9, 2.2);
      }
    },
    m2f(m) { return 440 * Math.pow(2, (m - 69) / 12); },
    setMood(m) { if (this.progs[m]) this.mood = m; },
    toggleMute() {
      this.muted = !this.muted;
      if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.05);
      SB.syncMusicBtns();
    },
    scheduleMusic() {
      if (!this.ctx || this.muted) return;
      this.tickAmbience();
      const bpm = this.mood === 'menu' ? 68 : this.mood === 'convoy' ? 76 : this.mood === 'combat' ? 94 : this.mood === 'elite' ? 108 : 118;
      const stepDur = (60 / bpm) / 2;
      while (this.nextNoteTime < this.ctx.currentTime + 0.22) {
        this.playStep(this.step, this.nextNoteTime, stepDur);
        this.nextNoteTime += stepDur;
        this.step = (this.step + 1) % (112 * 8);
      }
    },
    playStep(stepIdx, t, dur) {
      const bar = Math.floor(stepIdx / 8), beat = stepIdx % 8, mvt = Math.floor(bar / 14);
      const progSet = this.progs[this.mood] || this.progs.menu;
      const chord = progSet[(Math.floor(bar / 2) + mvt) % progSet.length];

      if (beat === 0 && bar % 2 === 0) {
        chord.forEach((n, idx) => {
          const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
          o.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
          o.frequency.value = this.m2f(n + (mvt === 4 ? 12 : 0));
          f.type = 'lowpass'; f.frequency.value = 340 + mvt * 95;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.046, t + dur * 2.5);
          g.gain.exponentialRampToValueAtTime(0.0008, t + dur * 15.5);
          o.connect(f); f.connect(g); g.connect(this.musicBus);
          o.start(t); o.stop(t + dur * 16);
        });
      }
      if (mvt >= 1 && mvt !== 4 && (beat === 0 || beat === 3 || (mvt >= 5 && beat === 6))) {
        const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = this.m2f(chord[0] - 12);
        f.type = 'lowpass'; f.frequency.value = 190 + mvt * 30;
        g.gain.setValueAtTime(0.088, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur * 1.8);
        o.connect(f); f.connect(g); g.connect(this.musicBus);
        o.start(t); o.stop(t + dur * 1.9);
      }
      const seed = (bar * 13 + beat * 5 + mvt * 7) % 11;
      if ((mvt >= 2 && seed < 6) || (mvt === 4 && beat % 2 === 0)) {
        const note = chord[seed % chord.length] + 12 + (mvt >= 6 && seed === 2 ? 12 : 0);
        const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
        o.type = mvt >= 5 ? 'sawtooth' : 'triangle';
        o.frequency.value = this.m2f(note);
        f.type = 'lowpass'; f.frequency.value = 820 + ((bar * 73) % 900);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.034, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0008, t + dur * 2.4);
        o.connect(f); f.connect(g); g.connect(this.musicBus);
        o.start(t); o.stop(t + dur * 2.5);
      }
    },
    playSfx(kind, panVal = 0) {
      this.unlock();
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      const out = pan || this.sfxBus;
      if (pan) { pan.pan.value = Math.max(-0.85, Math.min(0.85, panVal)); pan.connect(this.sfxBus); }

      const toneAt = (startOff, type, f0, f1, dur, vol) => {
        const ts = t + startOff;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(f0, ts);
        o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), ts + dur);
        g.gain.setValueAtTime(0.0001, ts);
        g.gain.linearRampToValueAtTime(vol, ts + Math.min(0.03, dur * 0.25));
        g.gain.exponentialRampToValueAtTime(0.0008, ts + dur);
        o.connect(g); g.connect(out); o.start(ts); o.stop(ts + dur + 0.02);
      };
      const burstAt = (startOff, freq, q, dur, vol) => {
        if (!this.noiseBuf) return;
        const ts = t + startOff;
        const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
        s.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, ts); f.Q.value = q;
        g.gain.setValueAtTime(0.0001, ts);
        g.gain.linearRampToValueAtTime(vol, ts + Math.min(0.04, dur * 0.2));
        g.gain.exponentialRampToValueAtTime(0.0008, ts + dur);
        s.connect(f); f.connect(g); g.connect(out); s.start(ts); s.stop(ts + dur + 0.02);
      };

      if (kind === 'ui') toneAt(0, 'triangle', 240, 310, 0.06, 0.08);
      else if (kind === 'comms') toneAt(0, 'sine', 420 + Math.random() * 90, 390, 0.035, 0.035);
      else if (kind === 'confirm') { toneAt(0, 'triangle', 220, 440, 0.14, 0.14); burstAt(0, 1100, 3, 0.09, 0.06); }
      else if (kind === 'warp') {
        toneAt(0.00, 'triangle', 52, 390, 0.36, 0.22);
        toneAt(0.02, 'sawtooth', 38, 195, 0.35, 0.14);
        toneAt(0.33, 'sine', 138, 24, 0.52, 0.44);
        burstAt(0.33, 2100, 1.4, 0.22, 0.26);
        burstAt(0.36, 460, 0.9, 0.78, 0.28);
        toneAt(1.06, 'sine', 96, 32, 0.30, 0.28);
      }
      else if (kind === 'kinetic') { toneAt(0, 'sine', 78, 30, 0.14, 0.34); burstAt(0, 1450, 1.8, 0.11, 0.28); }
      else if (kind === 'railgun') { toneAt(0, 'sawtooth', 120, 32, 0.38, 0.42); burstAt(0, 2200, 1.1, 0.32, 0.36); }
      else if (kind === 'plasma') { toneAt(0, 'sawtooth', 95, 62, 0.32, 0.26); burstAt(0, 780, 2.5, 0.34, 0.24); }
      else if (kind === 'torpedo') { burstAt(0, 520, 2.2, 0.26, 0.26); toneAt(0, 'sine', 66, 26, 0.36, 0.32); }
      else if (kind === 'emp') { toneAt(0, 'square', 320, 74, 0.25, 0.18); burstAt(0, 2800, 3.5, 0.22, 0.2); }
      else if (kind === 'hangar') { burstAt(0, 320, 1.8, 0.38, 0.26); toneAt(0, 'sawtooth', 60, 96, 0.34, 0.18); }
      else if (kind === 'shieldUp') { toneAt(0, 'triangle', 140, 280, 0.34, 0.18); toneAt(0, 'sine', 280, 420, 0.36, 0.12); }
      else if (kind === 'shieldBreak') { burstAt(0, 1900, 1.4, 0.35, 0.32); toneAt(0, 'sawtooth', 190, 44, 0.32, 0.24); }
      else if (kind === 'explode') { toneAt(0, 'sine', 62, 20, 0.72, 0.48); burstAt(0, 280, 0.8, 0.75, 0.44); }
      else if (kind === 'airlock') { burstAt(0, 480, 2.0, 0.42, 0.26); toneAt(0, 'sine', 84, 48, 0.3, 0.18); }
    }
  };

  /* PARALLAX & VOLUMETRIC TUNNEL PARTICLE POOLS */
  const PARALLAX_STARS = Array.from({ length: 90 }, (_, i) => ({
    x: ((i * 73) % 1000) / 1000,
    y: ((i * 137) % 1000) / 1000,
    s: (i % 4 === 0) ? 2.1 : 1.2,
    sp: 0.004 + (i % 5) * 0.0028,
    tw: i * 0.7
  }));
  const PARALLAX_DUST = Array.from({ length: 28 }, (_, i) => ({
    x: ((i * 91) % 1000) / 1000,
    y: ((i * 59) % 1000) / 1000,
    len: 8 + (i % 4) * 7,
    sp: 0.022 + (i % 4) * 0.011
  }));
  const WARP_STREAKS = Array.from({ length: 135 }, (_, i) => ({
    ang: (i * 2.399963) % (Math.PI * 2),
    rad: 0.07 + ((i * 37) % 100) / 105,
    zOff: ((i * 53) % 100) / 100,
    hueType: i % 5
  }));

  /* STORY-DRIVEN WIDESCREEN CINEMATIC CUTSCENE THEATER */
  const Cutscene = {
    active: false,
    beats: [],
    idx: 0,
    charPos: 0,
    fullText: '',
    lastTick: 0,
    rafId: null,
    onDone: null,

    /* v3.4 Short display name: story crew.shortName, else first word after any rank/title */
    shortNameOf(off) {
      if (!off) return 'Officer';
      if (off.shortName) return off.shortName;
      const story = SB.story && Array.isArray(SB.story.crew) ? SB.story.crew.find(c => cleanCrewId(c.id) === cleanCrewId(off.id)) : null;
      if (story && story.shortName) return story.shortName;
      const words = String(off.name || off.id || '').split(/\s+/).filter(w => !/^(cmdr|dr|chief|lt|cantor|sgt|capt|cpt|adm|ens|sister|brother)\.?$/i.test(w));
      return words[0] || off.name || 'Officer';
    },

    /* v3.4 Crew-aware text: [[kael: shown if Kael aboard]] [[!kael: shown if Kael NOT aboard]] [[kael,jax: both aboard]];
       also removes "+N <Name> Trust" preview fragments for officers who are not aboard. */
    renderAboardText(str, runRef) {
      const r = runRef || SB.run;
      if (!str || !r || !Array.isArray(r.crew)) return str;
      const aboard = new Set(r.crew.map(c => cleanCrewId(c.id)));
      /* v3.10: [[?flag: text]] / [[?!flag: text]] — lines that only appear if an earlier choice happened (or didn't) */
      const flags = r.flags || {};
      let out = String(str).replace(/\[\[\?(!?)([a-z0-9_,]+):\s?([\s\S]*?)\]\]/gi, (m, neg, ids, body) => {
        const list = ids.split(',').map(x => x.trim()).filter(Boolean);
        const ok = neg ? list.every(f => !flags[f]) : list.every(f => !!flags[f]);
        return ok ? body : '';
      });
      out = out.replace(/\[\[(!?)([a-z0-9_,\s]+):\s?([\s\S]*?)\]\]/gi, (m, neg, ids, body) => {
        const list = ids.split(',').map(x => cleanCrewId(x.trim())).filter(Boolean);
        const ok = neg ? list.every(id => !aboard.has(id)) : list.every(id => aboard.has(id));
        return ok ? body : '';
      });
      const absent = (SB.story && Array.isArray(SB.story.crew) ? SB.story.crew : []).filter(c => !aboard.has(cleanCrewId(c.id)));
      if (absent.length && /Trust/.test(out)) {
        absent.forEach(c => {
          const tokens = new Set([c.name, this.shortNameOf(c)].concat(String(c.name || '').split(/\s+/).filter(w => w.length > 2 && !/\.$/.test(w))));
          tokens.forEach(t => {
            if (!t) return;
            const safe = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            out = out.replace(new RegExp(`\\s*•?\\s*[+\\-−]\\s?\\d+\\s+(?:[A-Z][a-z]*\\.\\s+)?${safe}\\s+Trust\\b(\\s*\\([^)]*\\))?`, 'g'), '');
          });
        });
        out = out.replace(/^\s*•\s*/, '').replace(/\s*•\s*$/, '').replace(/(\s*•\s*){2,}/g, ' • ');
      }
      return out.replace(/\s{2,}/g, ' ').trim();
    },

    interpolate(str, ctxData = {}) {
      if (!str) return '';
      const r = SB.run;
      str = this.renderAboardText(str, ctxData.run || r);
      const slot = SB.state.slots[SB.state.activeSlot];
      const map = {
        speaker: ctxData.officerName || (ctxData.officer && ctxData.officer.name) || 'the duty officer',
        speakerShort: ctxData.officer ? this.shortNameOf(ctxData.officer) : (ctxData.officerName || 'the duty officer'),
        shipName: ctxData.shipName || (r && r.shipName) || 'Exodus Flagship',
        callsign: ctxData.callsign || (slot && slot.callsign) || 'COMMANDER',
        souls: String(ctxData.souls !== undefined ? ctxData.souls : (r ? r.souls : 1200)),
        officerName: ctxData.officerName || (ctxData.officer && ctxData.officer.name) || 'Bridge Officer',
        name: ctxData.officerName || (ctxData.officer && ctxData.officer.name) || 'Bridge Officer',
        officerRole: ctxData.officerRole || (ctxData.officer && ctxData.officer.role) || 'Officer',
        role: ctxData.officerRole || (ctxData.officer && ctxData.officer.role) || 'Officer',
        bossName: ctxData.bossName || 'Sector Warden',
        loop: String((SB.state.archive && SB.state.archive.loops) || 1)
      };
      return String(str).replace(/\{([a-zA-Z0-9_]+)\}/g, (m, k) => {
        if (map[k] !== undefined) return map[k];
        /* v3.10: {by_Empathy}, {by_CryoMed} → short name of the aboard officer who carries that trait */
        if (k.indexOf('by_') === 0) { const off = SB.traitHolder(k.slice(3), ctxData.run || r); return off ? this.shortNameOf(off) : 'someone'; }
        return m;
      });
    },

    hydrateBeats(rawBeats, ctxData = {}) {
      if (!Array.isArray(rawBeats)) return [];
      const r = SB.run;
      /* v3.4 CONDITIONAL BEATS: drop any beat whose beat.requires isn't met by the live run */
      const runRef = ctxData.run || r;
      const aboardIds = runRef && Array.isArray(runRef.crew) ? runRef.crew.map(c => cleanCrewId(c.id)) : null;
      const storyCrew = (SB.story && Array.isArray(SB.story.crew)) ? SB.story.crew : [];
      const gated = [];
      rawBeats.forEach((b0) => {
        if (!b0) return;
        if (b0._hydrated) { gated.push(b0); return; }
        if (b0.requires && !this.matchesCutsceneReq(b0.requires, runRef)) return;
        let b = b0;
        /* speakerPool: first listed officer who is actually aboard delivers the line */
        if (Array.isArray(b.speakerPool) && aboardIds) {
          /* v3.14: never drop the line (it often carries the scene's context); fall back to any officer aboard */
          const pick = b.speakerPool.map(cleanCrewId).find(id => aboardIds.includes(id)) || aboardIds.find(id => id && id !== 'player');
          if (!pick) return;
          const off = runRef.crew.find(c => cleanCrewId(c.id) === pick);
          b = Object.assign({}, b, { crewId: pick, speaker: b.speaker && !/\{speaker/.test(b.speaker) ? b.speaker : (off.name || pick).toUpperCase() });
        } else if (aboardIds && b.crewId && !['active', 'any'].includes(b.crewId) && !b.allowAbsent) {
          /* A named officer who isn't aboard can't speak (comms/villain lines with another speaker name are kept) */
          const cid = cleanCrewId(b.crewId);
          if (!aboardIds.includes(cid)) {
            const sc = storyCrew.find(c => cleanCrewId(c.id) === cid);
            const spk = String(b.speaker || '').toUpperCase();
            const names = sc ? [sc.name, this.shortNameOf(sc)].concat(String(sc.name).split(/\s+/)).filter(w => w && w.length > 2).map(w => w.toUpperCase()) : [cid.toUpperCase()];
            if (!spk || names.some(n => spk.includes(n))) return;
          }
        }
        gated.push(b);
      });
      return gated.map((b) => {
        if (b._hydrated) return b;
        const bg = normalizeAssetKey(b.bg || b.artId || b.backdrop || 'cutscene_exodus');
        const interior = isInteriorArt(bg, b.sceneMode);
        const sceneMode = interior ? 'interior' : 'space';

        let rawCid = b.crewId || b.speakerId || '';
        if (rawCid === 'active') rawCid = ctxData.crewId || (ctxData.officer && ctxData.officer.id) || '';
        const cid = cleanCrewId(rawCid || (b.portrait && b.portrait.startsWith('crew_') ? b.portrait : ''));

        let officer = (ctxData.officer && cleanCrewId(ctxData.officer.id) === cid) ? ctxData.officer : null;
        if (!officer && cid && r && Array.isArray(r.crew)) officer = r.crew.find(c => cleanCrewId(c.id) === cid);
        if (!officer && cid && SB.story && Array.isArray(SB.story.crew)) officer = SB.story.crew.find(c => cleanCrewId(c.id) === cid);

        const localCtx = Object.assign({}, ctxData, officer ? { officer, officerName: officer.name, officerRole: officer.role } : {});
        const expr = (b.expression && b.expression !== 'auto') ? b.expression : (b.mood && b.mood !== 'auto' ? b.mood : null);
        /* v3.4 narrator beats: no officer, no portrait — a plain caption that sets the scene */
        const narrator = !!b.narrator && !cid;
        const portrait = narrator ? '' : cid
          ? SB.getCrewPortraitId(officer || { id: cid, trust: 60 }, expr)
          : normalizeAssetKey(b.portrait || 'crew_kael_neutral');

        /* v3.6.1: painted cutscene backdrops (cutscene_* / bg_cutscene_*) already contain their own ships, suns and
           megastructures — never stack the small planet / flagship sprites on top of them */
        /* v3.12: story scene paintings (cs_*) count as painted too: they never get planet or ship sprites on top */
        const paintedScene = /^(?:bg_)?(?:cutscene_|cs_)/.test(bg);
        let planet = null;
        if (!interior && !paintedScene && b.planet && b.planet !== 'none') {
          planet = normalizeAssetKey(b.planet);
        }

        let shipSprite = null;
        if (!interior && !paintedScene && b.shipSprite && b.shipSprite !== 'none') {
          if (b.shipSprite === 'player' || b.shipSprite === 'ship_player' || b.shipSprite === '{shipSprite}') {
            shipSprite = ctxData.shipSprite || (r && r.sprite) || 'ship_vanguard';
          } else if (b.shipSprite === 'boss' || b.shipSprite === '{bossSprite}') {
            shipSprite = ctxData.bossSprite || null;
          } else {
            shipSprite = normalizeAssetKey(b.shipSprite);
          }
        }

        return {
          chyron: this.interpolate(b.chyron || b.header || 'SOLARIUS EXODUS TELEMETRY', localCtx),
          speaker: this.interpolate(b.speaker || (officer ? officer.name.toUpperCase() : (narrator ? '' : 'BRIDGE COMMS')), localCtx),
          narrator,
          badge: this.interpolate(b.badge || b.tag || (interior ? 'INTERNAL DECK' : 'DEEP SPACE'), localCtx),
          portrait,
          sceneMode,
          bg,
          planet,
          shipSprite,
          text: this.interpolate(b.text || '', localCtx),
          _hydrated: true
        };
      });
    },

    matchesCutsceneReq(req, runRef) {
      if (!req) return true;
      const r = runRef || SB.run;
      if (!r) return false;
      const flags = r.flags || {};
      const findOff = (cid) => (r.crew || []).find(c => cleanCrewId(c.id) === cleanCrewId(cid));
      const asList = (v) => (Array.isArray(v) ? v : (v ? [v] : []));
      if (req.minLoop && ((SB.state.archive && SB.state.archive.loops) || 1) < req.minLoop) return false;
      if (req.minAct && (r.act || 1) < req.minAct) return false;
      if (req.maxAct && (r.act || 1) > req.maxAct) return false;
      if (Array.isArray(req.flags) && req.flags.some(f => !flags[f])) return false;
      if (Array.isArray(req.notFlags) && req.notFlags.some(f => !!flags[f])) return false;
      if (Array.isArray(req.anyFlags) && req.anyFlags.length && !req.anyFlags.some(f => !!flags[f])) return false;
      if (Array.isArray(req.logs) && req.logs.some(k => !this.hasLog(k))) return false;
      if (Array.isArray(req.notLogs) && req.notLogs.some(k => this.hasLog(k))) return false;
      /* officerAlive / aboard: every listed officer must currently serve aboard */
      if (asList(req.officerAlive).concat(asList(req.aboard)).some(cid => !findOff(cid))) return false;
      if (asList(req.notAboard).some(cid => !!findOff(cid))) return false;
      if (asList(req.trait).some(t => !SB.traitHolder(t, r))) return false;
      if (asList(req.anyTrait).length && !asList(req.anyTrait).some(t => !!SB.traitHolder(t, r))) return false;
      if (req.shipId && asList(req.shipId).indexOf(r.shipId) < 0) return false;
      if (req.minTrust && typeof req.minTrust === 'object') {
        for (const [cid, val] of Object.entries(req.minTrust)) {
          const off = findOff(cid);
          if (!off || off.trust < val) return false;
        }
      }
      if (req.maxTrust && typeof req.maxTrust === 'object') {
        for (const [cid, val] of Object.entries(req.maxTrust)) {
          const off = findOff(cid);
          if (!off || off.trust > val) return false;
        }
      }
      if (req.minFactionRep && typeof req.minFactionRep === 'object') {
        for (const [fac, val] of Object.entries(req.minFactionRep)) {
          if (((r.factions || {})[fac] || 0) < val) return false;
        }
      }
      if (req.anyFlagOrTrust) {
        const aft = req.anyFlagOrTrust;
        const flagOk = Array.isArray(aft.flags) && aft.flags.some(f => !!r.flags[f]);
        let trustOk = false;
        if (aft.minTrust && typeof aft.minTrust === 'object') {
          trustOk = Object.entries(aft.minTrust).some(([cid, val]) => {
            const off = (r.crew || []).find(c => cleanCrewId(c.id) === cleanCrewId(cid));
            return off && off.trust >= val;
          });
        }
        if (!flagOk && !trustOk) return false;
      }
      return true;
    },

    resolveTrigger(trigger, ctxData = {}) {
      const list = (SB.story && Array.isArray(SB.story.cutscenes) && SB.story.cutscenes.length)
        ? SB.story.cutscenes
        : FALLBACK_STORY.cutscenes;
      const normTrig = String(trigger || '').toLowerCase().replace(/^act(\d)_/, 'act_$1_');
      const cands = list.filter((cs) => {
        const t = String(cs.trigger || cs.hook || '').toLowerCase().replace(/^act(\d)_/, 'act_$1_');
        return t === normTrig;
      });
      if (!cands.length) return null;

      let picked = null;
      if (normTrig === 'boss_intro') {
        const bId = String(ctxData.bossId || '').toLowerCase();
        const bSp = String(ctxData.bossSprite || '').toLowerCase();
        picked = cands.find(cs => cs.bossId && String(cs.bossId).toLowerCase() === bId) ||
                 cands.find(cs => cs.bossId && bSp && String(cs.bossId).toLowerCase().includes(bSp.replace('boss_', ''))) ||
                 cands.find(cs => cs.act && ctxData.act && +cs.act === +ctxData.act) ||
                 cands[0];
      } else if (normTrig === 'crew_evolved' || normTrig === 'crew_corrupted' || normTrig === 'crew_recruited') {
        const targetCid = cleanCrewId(ctxData.crewId || (ctxData.officer && ctxData.officer.id));
        const fbCands = FALLBACK_STORY.cutscenes.filter(cs => String(cs.trigger || '').toLowerCase() === normTrig);
        const offObj = ctxData.officer || ((SB.run && SB.run.crew || []).find(c => cleanCrewId(c.id) === targetCid)) || ((SB.story && SB.story.crew || []).find(c => cleanCrewId(c.id) === targetCid));
        const inlineField = normTrig === 'crew_evolved' ? 'evolveText' : normTrig === 'crew_corrupted' ? 'corruptText' : 'recruitText';

        picked = cands.find(cs => cs.crewId && cleanCrewId(cs.crewId) === targetCid) ||
                 fbCands.find(cs => cs.crewId && cleanCrewId(cs.crewId) === targetCid);

        if (!picked && offObj && offObj[inlineField]) {
          picked = {
            id: `cs_${normTrig}_${targetCid}`, trigger: normTrig, crewId: targetCid,
            title: `${offObj.name}: ${normTrig === 'crew_evolved' ? 'Loyalty Breakthrough' : normTrig === 'crew_corrupted' ? 'Trust Fractured' : 'Commissioned'}`,
            beats: [{
              chyron: normTrig === 'crew_evolved' ? 'BRIDGE COMMAND // LOYALTY BREAKTHROUGH' : normTrig === 'crew_corrupted' ? 'LOWER DECKS // TRUST FRACTURED' : 'HANGAR DECK // OFFICER COMMISSIONED',
              speaker: `${offObj.name.toUpperCase()} (${(offObj.role || 'OFFICER').toUpperCase()})`,
              crewId: targetCid,
              expression: normTrig === 'crew_evolved' ? 'loyal' : normTrig === 'crew_corrupted' ? 'defiant' : 'neutral',
              badge: normTrig === 'crew_evolved' ? '★ CARDS EVOLVED' : normTrig === 'crew_corrupted' ? '⚠ CARDS FRACTURED' : 'NEW OFFICER',
              sceneMode: 'interior', bg: 'deck_bridge', text: offObj[inlineField]
            }]
          };
        }
        if (!picked) {
          picked = cands.find(cs => !cs.crewId || cs.crewId === 'any' || cs.crewId === 'active') || fbCands[fbCands.length - 1] || cands[0];
        }
      } else if (normTrig === 'ending') {
        const r = ctxData.run || SB.run;
        const conditional = cands.filter(cs => cs.requires && Object.keys(cs.requires).length > 0);
        const fallbacks = cands.filter(cs => !cs.requires || Object.keys(cs.requires).length === 0);
        picked = conditional.find(cs => this.matchesCutsceneReq(cs.requires, r)) || fallbacks[0] || cands[cands.length - 1];
      } else {
        picked = cands.find(cs => this.matchesCutsceneReq(cs.requires, ctxData.run || SB.run)) || cands[0];
      }

      if (!picked) return null;
      let rawBeats = (picked.beats || picked.scenes || []).map(b => Object.assign({}, b));
      if (normTrig === 'prologue' && SB.run && Array.isArray(SB.run.crew) && SB.run.crew.length) {
        const aboardIds = SB.run.crew.map(c => cleanCrewId(c.id));
        rawBeats.forEach((b, idx) => {
          const bCid = cleanCrewId(b.crewId || b.speakerId || '');
          if (bCid && !aboardIds.includes(bCid) && !b.requires && !b.speakerPool) {
            const sub = SB.run.crew[idx % SB.run.crew.length];
            if (sub) {
              b.crewId = sub.id;
              b.speaker = `${sub.name.toUpperCase()} (${(sub.role || 'BRIDGE OFFICER').toUpperCase()})`;
              if (b.sceneMode === 'interior' && sub.prologueLine) b.text = sub.prologueLine;
            }
          }
        });
      }
      const beats = this.hydrateBeats(rawBeats, ctxData);
      return {
        cutscene: picked,
        title: this.interpolate(picked.title || '', ctxData),
        epilogueText: this.interpolate(picked.epilogueText || picked.summary || '', ctxData),
        beats
      };
    },

    resolveCutsceneObj(cs, ctxData = {}) {
      if (!cs) return null;
      const rawBeats = (cs.beats || cs.scenes || []).map(b => Object.assign({}, b));
      return { cutscene: cs, title: this.interpolate(cs.title || '', ctxData), beats: this.hydrateBeats(rawBeats, ctxData) };
    },

    playTrigger(trigger, ctxData = {}, onDone = null) {
      const res = this.resolveTrigger(trigger, ctxData);
      if (!res || !res.beats.length) {
        if (onDone) onDone(res);
        return false;
      }
      this.play(res.beats, () => { if (onDone) onDone(res); });
      return true;
    },

    play(beats, onDone) {
      if (!Array.isArray(beats) || !beats.length) { if (onDone) onDone(); return; }
      const hydrated = (beats[0] && beats[0]._hydrated) ? beats : this.hydrateBeats(beats, {});
      if (!hydrated.length) { if (onDone) onDone(); return; }
      this.beats = hydrated;
      this.idx = 0;
      this.onDone = onDone || null;
      this.active = true;
      document.getElementById('cutscene-host').classList.remove('hidden');
      this.loadBeat(0);
      if (!this.rafId) this.rafId = requestAnimationFrame((t) => this.loop(t));
    },

    loadBeat(i) {
      this.idx = i;
      const b = this.beats[i];
      if (!b) { this.finish(); return; }
      this.fullText = b.text || '';
      this.charPos = 0;
      document.getElementById('cs-chyron').textContent = b.chyron || 'SOLARIUS EXODUS TELEMETRY';
      document.getElementById('cs-step-indicator').textContent = `SCENE ${i + 1} / ${this.beats.length} • ${b.sceneMode === 'interior' ? 'INTERIOR DECK' : 'DEEP SPACE'}`;
      document.getElementById('cs-speaker').textContent = b.narrator ? (b.speaker || '') : (b.speaker || 'BRIDGE TELEMETRY');
      document.getElementById('cs-mood-pill').textContent = b.badge || 'CHANNEL OPEN';
      const pImg = document.getElementById('cs-portrait');
      pImg.style.display = b.narrator ? 'none' : '';
      if (!b.narrator) pImg.src = SB.getImg(b.portrait || 'crew_kael_neutral').src;
      const tEl = document.getElementById('cs-text');
      tEl.style.fontStyle = b.narrator ? 'italic' : '';
      tEl.style.color = b.narrator ? '#e0f2fe' : '';
      document.getElementById('cs-text').textContent = '';
      document.getElementById('cs-next-btn').textContent = i >= this.beats.length - 1 ? 'CONTINUE ▸' : 'NEXT ▸';
      AudioEngine.playSfx('ui');
    },

    advance() {
      if (!this.active) return;
      if (this.charPos < this.fullText.length) {
        this.charPos = this.fullText.length;
        document.getElementById('cs-text').textContent = this.fullText;
        return;
      }
      if (this.idx + 1 < this.beats.length) this.loadBeat(this.idx + 1);
      else this.finish();
    },

    finish() {
      this.active = false;
      document.getElementById('cutscene-host').classList.add('hidden');
      const cb = this.onDone;
      this.onDone = null;
      if (cb) cb();
    },

    loop(now) {
      if (!this.active) { this.rafId = null; return; }
      this.rafId = requestAnimationFrame((t) => this.loop(t));
      const b = this.beats[this.idx];
      if (!b) return;

      if (this.charPos < this.fullText.length && now - this.lastTick > 18) {
        this.lastTick = now;
        this.charPos = Math.min(this.fullText.length, this.charPos + 2);
        document.getElementById('cs-text').textContent = this.fullText.slice(0, this.charPos);
        if (this.charPos % 8 === 0) AudioEngine.playSfx('comms');
      }

      const cv = document.getElementById('cutscene-canvas');
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = window.innerWidth, h = window.innerHeight;
      if (cv.width !== Math.floor(w * dpr) || cv.height !== Math.floor(h * dpr)) {
        cv.width = Math.floor(w * dpr); cv.height = Math.floor(h * dpr);
      }
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const tSec = now * 0.001;

      if (b.sceneMode === 'interior') {
        SB.drawInteriorScene(ctx, w, h, tSec, b.bg, { kenBurns: true });
      } else {
        SB.drawParallaxSpace(ctx, w, h, tSec, b.bg || 'cutscene_exodus', b.planet || null, { kenBurns: true, sceneMode: 'space' });
        if (b.shipSprite) {
          const sImg = SB.getImg(b.shipSprite);
          const rig = SB.assets && SB.assets.rigs && (SB.assets.rigs[b.shipSprite] || SB.assets.rigs[String(b.shipSprite || '').replace(/__v\d+$/, '')]);
          const maxW = Math.min(490, w * 0.52), maxH = Math.min(270, h * 0.42);
          const sx = w * 0.5 + Math.sin(tSec * 0.55) * 16;
          const sy = h * 0.43 + Math.cos(tSec * 0.85) * 6;
          drawImageContain(ctx, sImg, sx, sy, maxW, maxH, { flipX: !!(rig && rig.flipX) });
        }
      }
    }
  };

  /* INTERACTIVE GUIDED TUTORIAL & CONTEXTUAL ONBOARDING COACH */
  const Tutorial = {
    slideIdx: 0,
    slides: [
      {
        title: '1/5 • ASTROGATION STAR-WEB, FUEL & THE HUNTER FLEET',
        art: 'bg_act1',
        body: `You command a <strong>3-kilometer Flagship</strong> escorting <strong>1,200 Sleepers (🧬)</strong> across an interconnected Star-Web.<br><br>
          • Every hyperdrive jump burns <strong>1 Hyper-Fuel (⛽)</strong>. Lateral detours into salvage pockets let you grab Derelicts &amp; Drydocks, OR you can <strong>☀️ Solar Charge (+2 ⛽)</strong>—but the crimson <strong>Hunter Fleet (🚨)</strong>, a Concord squadron following your drive trail, gets closer every cycle and WILL open fire if it catches you!<br>
          • Running out of Fuel forces a devastating <strong>Emergency Reactor Burn</strong> (-16 Hull, -140 Sleepers, -14% Morale &amp; Reactor Overheat cards).`
      },
      {
        title: '2/5 • DORSAL, VENTRAL & SPINAL HARDPOINT DECK COMBAT',
        art: 'card_railgun',
        body: `Your deck physically rigs hardware onto your 3km warship:<br><br>
          • <strong>▲ Dorsal</strong> cards fire from upper-hull turrets; <strong>▼ Ventral</strong> cards fire from lower-belly batteries; <strong>⇅ Dual-Arc</strong> cards fire both!<br>
          • Putting <em>Spinal Mount</em>, <em>Torpedo Bay</em>, or <em>Hangar</em> cards in your deck bolts those weapons onto your hull.<br>
          • Cards stay bright whenever playable and only dim if you lack ⚡ Energy or fail a condition.`
      },
      {
        title: '3/5 • TARGETING WEAPONS / CORE / ENGINES & BOARDING',
        art: 'card_bomber',
        body: `When dragging a single-target weapon onto an enemy warship, aim at one of <strong>3 Subsystem Reticles</strong>:<br><br>
          • <strong>🎯 WEAPONS (Bow):</strong> Deals 85% hull damage and <strong>Jams</strong> enemy weapon output.<br>
          • <strong>💥 CORE (Midship):</strong> Deals full <strong>100% Hull Damage</strong>.<br>
          • <strong>🪝 ENGINES (Stern):</strong> 60% damage. A hit that leaves a warship at 12% Hull or less cripples its drives so you can <strong>Board &amp; Capture</strong> their Trophy Weapon, spare them for Faction Allies, or loot their Black Box!`
      },
      {
        title: '4/5 • WHAT IS "🚀 FLAGSHIP DECKS"? (INTERNAL SIDE QUESTS)',
        art: 'deck_bridge',
        body: `Your flagship is a 3km city in space. Clicking <strong>🚀 FLAGSHIP DECKS</strong> rides the turbolift inside your hull (<em>Bridge, Cryo-Vault 07, Spinal Foundry, Isolation Bay</em>) for <strong>0 Fuel</strong>:<br><br>
          • Officers <strong>evolve (★)</strong> their signature cards only after you've lived through a lot together: shared conversations, deck incidents and hard calls, usually by Act III (at most one officer can bloom early, in Act II). Officers come to <em>you</em> when they want to talk; dropping Trust to <strong>30 or below fractures (⚠)</strong> them! Tap any officer on the Bridge Bar to inspect their illustrated cards.<br>
          • What you <strong>declare at the border</strong> decides which ending you get.`
      },
      {
        title: '5/5 • DERELICT AWAY MISSIONS & PAUSE/PEEK',
        art: 'room_airlock',
        body: `At <strong>🛸 Derelict</strong> stars, our long-range bioscanner highlights which Bridge Officer's traits (<strong>★ BEST MATCH</strong>) counter the hulk's hazards:<br><br>
          • You can click <strong>🗺️ PEEK STAR CHART</strong> during an Away Mission, Signal, or Drydock to check your map or deck and hit <strong>🛸 RESUME</strong> right where you left off.<br>
          • Your <strong>archive (🔁)</strong> keeps recovered story logs across runs.`
      }
    ],

    open(startSlide = 0) {
      this.slideIdx = Math.max(0, Math.min(this.slides.length - 1, startSlide));
      this.render();
    },

    render() {
      const s = this.slides[this.slideIdx];
      const tipsOn = SB.state.tipsEnabled !== false;
      SB.openModal(`TACTICAL COMMAND ACADEMY // ${s.title}`, `
        <img class="scene-plate" src="${SB.getImg(s.art).src}" alt="${s.title}">
        <div style="font-size:13px;line-height:1.58;color:#e2e8f0;">${s.body}</div>
        <div class="kw-box" style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <span>Contextual First-Time Tips during gameplay: <strong>${tipsOn ? 'ENABLED' : 'OFF'}</strong></span>
          <button data-action="toggle-tips" style="font-size:11px;padding:4px 9px;">${tipsOn ? '🔕 TURN OFF AUTO-TIPS' : '🔔 ENABLE AUTO-TIPS'}</button>
        </div>
      `, `
        <div class="pill-row">
          <button data-action="tut-prev" ${this.slideIdx === 0 ? 'disabled' : ''}>← PREVIOUS</button>
          <span class="pill">${this.slideIdx + 1} / ${this.slides.length}</span>
          <button data-action="tut-next" class="${this.slideIdx < this.slides.length - 1 ? 'btn-cyan' : ''}" ${this.slideIdx >= this.slides.length - 1 ? 'disabled' : ''}>NEXT TOPIC →</button>
        </div>
        <button data-action="close-modal" class="btn-gold">✓ UNDERSTOOD</button>
      `);
    },

    maybeCoach(topicKey, slideIndex) {
      if (SB.state.tipsEnabled === false || Cutscene.active) return;
      SB.state.seenTips = SB.state.seenTips || {};
      if (SB.state.seenTips[topicKey]) return;
      SB.state.seenTips[topicKey] = true;
      SB.saveAll();
      this.open(slideIndex);
    }
  };

  /* MAIN APPLICATION SINGLETON */
  const SB = window.SB = {
    BUILD: '3.16.0',
    Data: {}, Combat: {}, Missions: {},
    Audio: AudioEngine,
    Cutscene,
    Tutorial,
    SafeStore, SafeCacheDB,
    cleanCrewId,
    normalizeAssetKey,
    isInteriorArt,
    drawImageCover,
    drawImageContain,
    purgeFrontAtY,
    actions: {},
    assets: {
      customImages: {},
      procImages: {},
      rigs: {},
      planetBgs: ['bg_act1', 'bg_act2', 'bg_act3'],
      loadedPack: false,
      loadedCount: 0,
      sourceLabel: 'Procedural 2x Fallback'
    },
    story: JSON.parse(JSON.stringify(FALLBACK_STORY)),
    storyLoaded: false,
    storySourceLabel: 'Built-in v3.3 Spine',
    convoyRaf: null,
    warpRaf: null,
    ui: {
      selShip: 'vanguard', selDiff: 1.0, selNodeId: null, draftPool: [], draftPicked: [],
      modalChoice: null, endTurnConfirm: false,
      modalOnClose: null, modalLockClose: false,
      hoverDrift: false, returnToFlagshipAfterInspect: false
    },
    state: {
      activeSlot: 0,
      tipsEnabled: true,
      showPlayerBar: true,
      seenTips: {},
      archive: { loops: 1, unlockedLogs: ['LOG-00: Archive online. Logs persist across runs.'], bestAct: 1 },
      slots: [
        { callsign: 'LANTERN', wins: 0, runs: 0, run: null },
        { callsign: 'SHEPHERD', wins: 0, runs: 0, run: null },
        { callsign: 'LODESTAR', wins: 0, runs: 0, run: null }
      ]
    },

    /* v3.10.1: callsigns that fit a flagship running the Exodus (no crew names, no story names) */
    CALLSIGN_IDEAS: ['LANTERN', 'SHEPHERD', 'LODESTAR', 'LAST LIGHT', 'EMBERWAKE', 'ARK WARDEN', 'RIM RUNNER', 'SOLACE',
      'CINDER', 'HALCYON', 'NIGHTJAR', 'OUTRIDER', 'GATEKEEPER', 'PALE STAR', 'COLDWATER', 'DUSKWALKER',
      'NORTHWIND', 'VIGILANT', 'FARSIGHT', 'STARWARD', 'TOWLINE', 'BELLWARD', 'KEEPSAKE', 'SEVENTH VAULT',
      'WAYFARER', 'EVENTIDE', 'CORONA', 'HOLDFAST'],
    OLD_DEFAULT_CALLSIGNS: ['CMDR. VALEN', 'PILOT ZERO', 'VANGUARD-3'],

    openCallsignEditor(idx) {
      const slot = this.state.slots[idx];
      if (!slot) return;
      const esc = (t) => String(t || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      const ideas = this.CALLSIGN_IDEAS.slice().sort(() => Math.random() - 0.5).slice(0, 8);
      this.openModal(`✎ SLOT ${idx + 1} // PILOT CALLSIGN`, `
        <p style="font-size:13px;color:#cbd5e1;line-height:1.5;margin-bottom:10px;">Your crew will call you this on the bridge and in the logs. Up to 18 characters.</p>
        <input id="callsign-input" type="text" maxlength="18" autocomplete="off" autocapitalize="characters" spellcheck="false"
          value="${esc(slot.callsign)}"
          style="width:100%;box-sizing:border-box;font-size:20px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;padding:10px 12px;border-radius:8px;border:1px solid var(--gold);background:#0b1220;color:var(--gold);">
        <div style="font-size:11.5px;color:var(--muted);margin:12px 0 6px;">Or pick one:</div>
        <div class="pill-row" style="flex-wrap:wrap;gap:6px;">
          ${ideas.map(n => `<button data-action="callsign-idea" data-name="${esc(n)}" style="font-size:12px;padding:4px 10px;">${esc(n)}</button>`).join('')}
          <button data-action="callsign-reroll" data-slot="${idx}" style="font-size:12px;padding:4px 10px;" title="More ideas">🎲</button>
        </div>
      `, `<button data-action="close-modal">CANCEL</button><button data-action="callsign-save" data-slot="${idx}" class="btn-gold">✓ SAVE CALLSIGN</button>`);
      const inp = document.getElementById('callsign-input');
      if (inp) {
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); this.saveCallsign(idx); }
          e.stopPropagation();
        });
        setTimeout(() => { try { inp.focus(); inp.select(); } catch (_) {} }, 60);
      }
    },
    saveCallsign(idx) {
      const inp = document.getElementById('callsign-input');
      const name = inp ? inp.value.replace(/\s+/g, ' ').trim().slice(0, 18).toUpperCase() : '';
      if (!name) { if (inp) inp.style.borderColor = '#f87171'; AudioEngine.playSfx('error'); return; }
      this.state.slots[idx].callsign = name;
      this.saveAll(); AudioEngine.playSfx('confirm'); this.closeModal(); this.renderTitle();
    },

    registerActions(map) { Object.assign(this.actions, map); },

    saveAll() {
      SafeStore.set('sb_v2_state', {
        activeSlot: this.state.activeSlot,
        tipsEnabled: this.state.tipsEnabled,
        showPlayerBar: this.state.showPlayerBar,
        combatSpeed: this.state.combatSpeed,
        ambience: this.state.ambience,
        vol: { music: AudioEngine.musicVol, sfx: AudioEngine.sfxVol, amb: AudioEngine.ambVol },
        mapZoom: this.state.mapZoom,
        seenTips: this.state.seenTips,
        archive: this.state.archive,
        slots: this.state.slots
      });
    },

    ensureStarWebCoords(map, runRef) {
      if (!map || !Array.isArray(map.nodes)) return;
      let needsUpgrade = map.nodes.some(n => typeof n.nx !== 'number' || typeof n.ny !== 'number');
      if (needsUpgrade) {
        map.nodes.forEach((n, i) => {
          const col = typeof n.col === 'number' ? n.col : 0;
          const row = typeof n.row === 'number' ? n.row : 1;
          n.nx = +(0.075 + (col / 9) * 0.85).toFixed(3);
          const jitter = ((i * 37) % 11 - 5) * 0.011;
          n.ny = +(col === 9 ? 0.50 : Math.max(0.14, Math.min(0.86, 0.22 + row * 0.28 + jitter))).toFixed(3);
          n.entry = col === 0;
          n.starName = n.starName || `${STAR_PREFIXES[i % STAR_PREFIXES.length]} ${STAR_SUFFIXES[i % STAR_SUFFIXES.length]}`.trim();
        });
        /* Make legacy edges bidirectional so web navigation works seamlessly */
        map.nodes.forEach(n => {
          (n.edges || []).forEach(tid => {
            const target = map.nodes.find(x => x.id === tid);
            if (target && !target.edges.includes(n.id)) target.edges.push(n.id);
          });
        });
      }
      if (runRef && typeof runRef.purgeWave !== 'number') {
        const pCol = typeof runRef.purgeCol === 'number' ? runRef.purgeCol : -2;
        runRef.purgeWave = pCol < 0 ? (-0.18 + (pCol + 2) * 0.10) : (0.075 + (pCol / 9) * 0.85);
      }
    },

    loadSavedState() {
      const s = SafeStore.get('sb_v2_state', null);
      if (s && Array.isArray(s.slots) && s.slots.length === 3) {
        this.state.activeSlot = s.activeSlot || 0;
        if (s.tipsEnabled !== undefined) this.state.tipsEnabled = s.tipsEnabled;
        if (s.showPlayerBar !== undefined) this.state.showPlayerBar = s.showPlayerBar;
        if (s.combatSpeed) this.state.combatSpeed = s.combatSpeed;
        if (s.ambience !== undefined) this.state.ambience = s.ambience;
        if (s.vol && typeof s.vol === 'object') {
          ['music', 'sfx', 'amb'].forEach(k => { if (typeof s.vol[k] === 'number') AudioEngine[k + 'Vol'] = Math.max(0, Math.min(1, s.vol[k])); });
        }
        if (s.mapZoom) this.state.mapZoom = s.mapZoom;
        this.state.seenTips = s.seenTips || {};
        this.state.archive = Object.assign(this.state.archive, s.archive || {});
        s.slots.forEach(slot => {
          if (slot && slot.run) {
            if (Array.isArray(slot.run.crew)) {
              const seen = new Set();
              slot.run.crew = slot.run.crew.map(c => {
                const cid = cleanCrewId(c.id);
                return Object.assign({}, c, {
                  id: cid,
                  portrait: `crew_${cid}_neutral`,
                  portraits: { neutral: `crew_${cid}_neutral`, loyal: `crew_${cid}_loyal`, defiant: `crew_${cid}_defiant` }
                });
              }).filter(c => {
                if (!c.id || seen.has(c.id)) return false;
                seen.add(c.id);
                return true;
              });
            }
            if (slot.run.map) this.ensureStarWebCoords(slot.run.map, slot.run);
          }
        });
        /* v3.10.1: swap the old placeholder callsigns for the new defaults (custom names are kept) */
        const fresh = ['LANTERN', 'SHEPHERD', 'LODESTAR'];
        s.slots.forEach((slot, i) => {
          if (slot && (!slot.callsign || this.OLD_DEFAULT_CALLSIGNS.indexOf(String(slot.callsign).toUpperCase()) >= 0)) slot.callsign = fresh[i] || 'LANTERN';
        });
        this.state.slots = s.slots;
      }
    },

    get run() { return this.state.slots[this.state.activeSlot].run; },
    set run(val) { this.state.slots[this.state.activeSlot].run = val; this.saveAll(); },

    getShips() {
      const base = (this.Data.SHIPS && this.Data.SHIPS.length) ? this.Data.SHIPS : FALLBACK_SHIPS;
      const custom = Array.isArray(this.story.customShips) ? this.story.customShips : [];
      return base.concat(custom);
    },

    hasCustomImg(id) {
      if (!id) return false;
      const norm = normalizeAssetKey(id);
      return !!(this.assets.customImages[norm] || this.assets.customImages[id]);
    },

    getCrewPortraitId(officer, forcedMood = null) {
      if (!officer) return 'crew_kael_neutral';
      const baseId = cleanCrewId(typeof officer === 'string' ? officer : (officer.id || 'kael')) || 'kael';
      const trust = (typeof officer === 'object' && typeof officer.trust === 'number') ? officer.trust : 65;
      const mood = (forcedMood === 'loyal' || forcedMood === 'defiant' || forcedMood === 'neutral')
        ? forcedMood
        : (trust >= 78 ? 'loyal' : trust <= 35 ? 'defiant' : 'neutral');

      const candidates = [
        `crew_${baseId}_${mood}`,
        officer.portraits && normalizeAssetKey(officer.portraits[mood]),
        `crew_${baseId}_neutral`,
        officer.portraits && normalizeAssetKey(officer.portraits.neutral),
        `crew_${baseId}`
      ].filter(Boolean);

      for (const cid of candidates) {
        if (this.assets.customImages[cid]) return cid;
      }
      return `crew_${baseId}_${mood}`;
    },

    /* v3.4 MULTI-VARIANT ART POOLS: <key>__v2 / __v3 … are alternates of <key> */
    baseArtKey(key) { return String(key || '').replace(/__v\d+$/, ''); },
    listArtVariants(key) {
      const base = this.baseArtKey(normalizeAssetKey(key));
      const out = [base];
      for (let v = 2; v <= 6; v++) { if (this.assets.customImages[`${base}__v${v}`]) out.push(`${base}__v${v}`); }
      return out;
    },
    /* Random variant per encounter. Story overrides: an explicit __vN key or opts.lock keeps the exact art. */
    pickArtVariant(key, opts = {}) {
      const norm = normalizeAssetKey(key);
      if (!norm || opts.lock || /__v\d+$/.test(norm)) return norm;
      const pool = this.listArtVariants(norm);
      return pool[Math.floor(Math.random() * pool.length)];
    },

    getImg(id) {
      if (!id) id = 'ship_vanguard';
      const norm = normalizeAssetKey(id);
      if (this.assets.customImages[norm]) return this.assets.customImages[norm];
      if (/__v\d+$/.test(norm)) return this.getImg(this.baseArtKey(norm));
      if (this.assets.customImages[id]) return this.assets.customImages[id];

      const aliases = ASSET_ALIASES[norm] || ASSET_ALIASES[id];
      if (aliases) {
        for (const alt of aliases) {
          if (this.assets.customImages[alt]) return this.assets.customImages[alt];
        }
      }
      if (norm.startsWith('crew_') && !norm.match(/_(neutral|loyal|defiant)$/)) {
        const neu = `crew_${cleanCrewId(norm)}_neutral`;
        if (this.assets.customImages[neu]) return this.assets.customImages[neu];
      }
      /* Smart fallback for officer signature cards: use alias card art or that officer's real AI portrait before procedural */
      if (/^card_(?:crew|sig)_/i.test(norm)) {
        const rawCardId = norm.replace(/^card_/, '');
        const sigMap = this.Data && this.Data.BUILTIN_SIG_MAP;
        if (sigMap && sigMap[rawCardId]) {
          const canonArt = 'card_' + sigMap[rawCardId];
          if (this.assets.customImages[canonArt]) return this.assets.customImages[canonArt];
        }
        const m = norm.match(/^card_(?:crew|sig)_([a-z0-9]+)_/i);
        if (m) {
          const cid = cleanCrewId(m[1]);
          const pKey = `crew_${cid}_neutral`;
          if (this.assets.customImages[pKey]) return this.assets.customImages[pKey];
        }
      }
      /* v3.11: new story art falls back to the closest existing image until App 2 paints it */
      if (this.story && Array.isArray(this.story.artRequests) && !this._artFbGuard) {
        const req = this.story.artRequests.find(x => x && normalizeAssetKey(x.id || '') === norm);
        if (req && req.fallback && normalizeAssetKey(req.fallback) !== norm) {
          this._artFbGuard = true;
          try { return this.getImg(req.fallback); } finally { this._artFbGuard = false; }
        }
      }
      if (!this.assets.procImages[norm]) this.assets.procImages[norm] = makeProceduralAsset(norm);
      return this.assets.procImages[norm];
    },

    /* SYNC STORY CARD DEFINITIONS & PERSON-MATCHED CREW CARD ART INTO SB.Data.CARDS */
    syncCrewCardsAndArt() {
      if (!this.Data || !this.Data.CARDS) return;
      if (typeof this.Data.syncStoryData === 'function') this.Data.syncStoryData();
      const cards = this.Data.CARDS;
      const genericArts = ['card_cannon', 'card_armor', 'card_reactor', 'card_shield', 'card_stealth', 'card_railgun', 'card_missile', 'card_plasma'];

      Object.values(cards).forEach((card) => {
        if (!card || !card.id) return;
        if (card.crewId) card.crewId = cleanCrewId(card.crewId);
        /* v3.5: every ship/neutral card prefers its own unique art (card_<id> from App 2) over the shared category art */
        if (!card.crewId && !/^(?:crew|sig)_/i.test(card.id)) {
          if (!card._sharedArt) card._sharedArt = card.art;
          const ownArt = normalizeAssetKey('card_' + card.id);
          card.art = this.assets.customImages[ownArt] ? ownArt : card._sharedArt;
          return;
        }
        if (card.crewId || /^(?:crew|sig)_/i.test(card.id)) {
          const dedicatedArt = normalizeAssetKey('card_' + card.id);
          const canonId = (this.Data.BUILTIN_SIG_MAP && this.Data.BUILTIN_SIG_MAP[card.id]) || null;
          const canonArt = canonId ? ('card_' + canonId) : null;
          const offPortrait = card.crewId ? `crew_${card.crewId}_neutral` : null;

          if (this.assets.customImages[dedicatedArt]) {
            card.art = dedicatedArt;
          } else if (canonArt && this.assets.customImages[canonArt]) {
            card.art = canonArt;
          } else if (offPortrait && this.assets.customImages[offPortrait]) {
            card.art = offPortrait;
          } else if (!card.art || genericArts.includes(card.art)) {
            card.art = dedicatedArt;
          }
        }
      });
    },

    ingestAssetsJSON(raw, sourceLabel = 'Repository JSON') {
      if (!raw || typeof raw !== 'object') return 0;
      if (raw.shipRigs || raw.rigs) {
        const incomingRigs = raw.shipRigs || raw.rigs;
        Object.keys(incomingRigs).forEach(rk => {
          this.assets.rigs[normalizeAssetKey(rk)] = incomingRigs[rk];
        });
      }

      const entries = [];
      const pushContainer = (container) => {
        if (!container) return;
        if (Array.isArray(container)) {
          container.forEach(item => { if (item && item.id) entries.push([item.id, item]); });
        } else if (typeof container === 'object') {
          Object.keys(container).forEach(k => {
            if (['shipRigs', 'rigs', 'version', 'exportedAt', 'meta', 'assets', 'images', 'items'].includes(k)) return;
            entries.push([k, container[k]]);
          });
        }
      };

      if (raw.assets) pushContainer(raw.assets);
      if (raw.images) pushContainer(raw.images);
      if (raw.items) pushContainer(raw.items);
      if (!entries.length) pushContainer(raw);

      let count = 0;
      const triggerRefresh = () => {
        clearTimeout(this._refreshTimer);
        this._refreshTimer = setTimeout(() => {
          this.syncCrewCardsAndArt();
          this.refreshAllViews();
        }, 60);
      };

      entries.sort((a, b) => {
        const aDup = /^(?:card_)?crew_crew_/i.test(a[0]) ? 0 : 1;
        const bDup = /^(?:card_)?crew_crew_/i.test(b[0]) ? 0 : 1;
        return aDup - bDup;
      });

      entries.forEach(([rawKey, val]) => {
        const key = normalizeAssetKey(rawKey);
        if (!key) return;
        let src = null;
        if (typeof val === 'string') src = val;
        else if (val && typeof val === 'object') {
          src = val.dataUrl || val.src || val.url || val.image || val.data || null;
          if (!src && typeof val.base64 === 'string') {
            const mime = val.mimeType || val.mime || 'image/png';
            src = `data:${mime};base64,${val.base64}`;
          }
          if (val.rig) this.assets.rigs[key] = val.rig;
        }
        if (typeof src === 'string' && !src.startsWith('data:image') && src.length > 120 && /^[A-Za-z0-9+/=\s]+$/.test(src.slice(0, 100))) {
          src = 'data:image/png;base64,' + src.trim();
        }
        if (typeof src === 'string' && src.startsWith('data:image')) {
          const img = new Image();
          img.onload = triggerRefresh;
          img.src = src;
          this.assets.customImages[key] = img;

          const m = key.match(/^crew_([a-z0-9_]+)_neutral$/i);
          if (m) this.assets.customImages[`crew_${cleanCrewId(m[1])}`] = img;

          if (key.startsWith('bg_') && !key.startsWith('bg_planet') && !this.assets.planetBgs.includes(key)) {
            this.assets.planetBgs.push(key);
          }
          count++;
        }
      });

      if (count > 0) {
        this.assets.loadedPack = true;
        this.assets.loadedCount = Object.keys(this.assets.customImages).length;
        this.assets.sourceLabel = sourceLabel;
        triggerRefresh();
      }
      return count;
    },

    ingestStoryJSON(raw, sourceLabel = 'starbreaker_story.json') {
      if (!raw || typeof raw !== 'object') return false;
      const rawCrew = Array.isArray(raw.crew) ? raw.crew : Object.values(raw.crew || {});
      const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : Object.values(raw.nodes || {});
      const rawRooms = Array.isArray(raw.awayRooms) ? raw.awayRooms : Object.values(raw.awayRooms || {});
      const rawAwayMissions = Array.isArray(raw.awayMissions) ? raw.awayMissions : Object.values(raw.awayMissions || {});
      const rawCutscenes = Array.isArray(raw.cutscenes) ? raw.cutscenes : Object.values(raw.cutscenes || {});
      const rawCardDefs = []
        .concat(Array.isArray(raw.cardDefs) ? raw.cardDefs : [])
        .concat(Array.isArray(raw.customCards) ? raw.customCards : [])
        .concat(Array.isArray(raw.cards) ? raw.cards : []);

      const crewMap = new Map();
      rawCrew.forEach((c) => {
        if (!c) return;
        const cid = cleanCrewId(c.id || c.name);
        if (!cid) return;
        const inlineDefs = Array.isArray(c.cardDefs) ? c.cardDefs.slice() : [];
        const rawList = Array.isArray(c.cards) ? c.cards : (c.signatureCards || []);
        const normCards = rawList.map(x => {
          if (typeof x === 'object' && x.id) {
            inlineDefs.push(x);
            return x.id;
          }
          return String(x);
        });
        crewMap.set(cid, {
          id: cid,
          name: c.name || cid.toUpperCase(),
          shortName: c.shortName || '',
          role: c.role || 'Bridge Officer',
          starter: c.starter !== undefined ? !!c.starter : (c.isStarter !== false),
          trust: typeof c.trust === 'number' ? c.trust : 60,
          traits: Array.isArray(c.traits) ? c.traits : (c.skills || ['Tactics']),
          appearance: c.appearance || null,
          portraits: {
            neutral: `crew_${cid}_neutral`,
            loyal: `crew_${cid}_loyal`,
            defiant: `crew_${cid}_defiant`
          },
          bio: c.bio || c.backstory || 'Exodus Fleet Officer.',
          prologueLine: c.prologueLine || '',
          evolveText: c.evolveText || '',
          corruptText: c.corruptText || '',
          recruitText: c.recruitText || '',
          cards: normCards,
          cardDefs: inlineDefs
        });
      });

      /* Supplement older 4-officer v3.1/v3.2 JSON files so the 5-pick-3 random crew draft always has 7+ officers */
      if (crewMap.size > 0 && crewMap.size < 7) {
        FALLBACK_STORY.crew.forEach((fc) => {
          if (!crewMap.has(fc.id)) crewMap.set(fc.id, JSON.parse(JSON.stringify(fc)));
        });
      }

      const cleanNodes = rawNodes.map(n => {
        if (!n) return null;
        const copy = Object.assign({}, n);
        if (copy.speaker) copy.speaker = cleanCrewId(copy.speaker);
        if (copy.crewId) copy.crewId = cleanCrewId(copy.crewId);
        if (copy.artId) copy.artId = normalizeAssetKey(copy.artId);
        return copy;
      }).filter(Boolean);

      this.story = {
        version: raw.version || '3.2',
        title: raw.title || 'The Solarius Cull',
        crew: crewMap.size ? Array.from(crewMap.values()) : FALLBACK_STORY.crew,
        cutscenes: rawCutscenes.length ? rawCutscenes : FALLBACK_STORY.cutscenes,
        nodes: cleanNodes,
        awayMissions: rawAwayMissions,
        awayRooms: rawRooms,
        cardDefs: rawCardDefs,
        artRequests: Array.isArray(raw.artRequests) ? raw.artRequests : [],
        customEnemies: Array.isArray(raw.customEnemies) ? raw.customEnemies : [],
        customShips: Array.isArray(raw.customShips) ? raw.customShips : [],
        awayCombos: Array.isArray(raw.awayCombos) ? raw.awayCombos : []
      };
      this.storyLoaded = true;
      this.storySourceLabel = sourceLabel;

      /* Also sync card lists onto active run crew if their cards array was empty or outdated */
      if (this.run && Array.isArray(this.run.crew)) {
        this.run.crew.forEach(rc => {
          const match = crewMap.get(cleanCrewId(rc.id));
          if (match && (!rc.cards || !rc.cards.length)) rc.cards = match.cards.slice();
        });
      }

      this.syncCrewCardsAndArt();
      return true;
    },

    refreshAllViews() {
      this.renderModulePills();
      if (!document.getElementById('screen-title').classList.contains('hidden')) this.renderTitle();
      if (!document.getElementById('screen-select').classList.contains('hidden')) this.renderShipSelect();
      if (!document.getElementById('screen-convoy').classList.contains('hidden')) {
        this.renderConvoyHUD();
        this.drawConvoyMap();
      }
      if (!document.getElementById('screen-combat').classList.contains('hidden') && this.Combat && this.Combat.renderHand) {
        this.Combat.updateHUD();
        this.Combat.renderHand();
      }
    },

    async loadExternalPacks(forceRepoFetch = false) {
      const bust = '?v=' + Date.now();
      let hasManualStory = false;
      let hasManualAssets = false;

      if (!forceRepoFetch) {
        const manualStory = await SafeCacheDB.get('manual_story_json');
        if (manualStory) {
          hasManualStory = this.ingestStoryJSON(manualStory, 'Manual Uploaded Story JSON');
        } else {
          const cachedStory = await SafeCacheDB.get('repo_story_json');
          if (cachedStory) this.ingestStoryJSON(cachedStory, 'Cached Repo Story JSON');
        }

        const manualAssets = await SafeCacheDB.get('manual_assets_json');
        if (manualAssets) {
          const c = this.ingestAssetsJSON(manualAssets, 'Manual Uploaded Assets JSON');
          if (c > 0) hasManualAssets = true;
        } else {
          const cachedAssets = await SafeCacheDB.get('repo_assets_json');
          if (cachedAssets) this.ingestAssetsJSON(cachedAssets, 'Cached Repo Assets JSON');
        }
      }

      if (!hasManualStory || forceRepoFetch) {
        let fetchedStory = false;
        try {
          const rs = await fetch('./starbreaker_story.json' + bust, { cache: 'no-store' });
          if (rs.ok) {
            const j = await rs.json();
            this.ingestStoryJSON(j, 'starbreaker_story.json');
            await SafeCacheDB.set('repo_story_json', j);
            fetchedStory = true;
          }
        } catch (_) {}

        if (!fetchedStory && !this.storyLoaded) {
          const localArchitect = SafeStore.get('sb_narrative_v32', null) || SafeStore.get('sb_narrative_v31', null) || SafeStore.get('sb_story_web_v3', null);
          if (localArchitect && (localArchitect.crew || localArchitect.nodes || localArchitect.cutscenes)) {
            this.ingestStoryJSON(localArchitect, 'Narrative Architect Browser Sync');
          }
        }
      }

      if (!hasManualAssets || forceRepoFetch) {
        try {
          const ra = await fetch('./starbreaker_assets.json' + bust, { cache: 'no-store' });
          if (ra.ok) {
            const j = await ra.json();
            this.ingestAssetsJSON(j, 'starbreaker_assets.json');
            await SafeCacheDB.set('repo_assets_json', j);
          }
        } catch (_) {}
      }

      this.syncCrewCardsAndArt();
      this.refreshAllViews();
    },

    drawInteriorScene(ctx, w, h, tSec, bgId, opts = {}) {
      ctx.fillStyle = '#040812';
      ctx.fillRect(0, 0, w, h);

      const bg = this.getImg(bgId || 'deck_bridge');
      const panX = opts.kenBurns ? Math.sin(tSec * 0.16) * 0.65 : 0;
      const panY = opts.kenBurns ? Math.cos(tSec * 0.12) * 0.45 : 0;
      drawImageCover(ctx, bg, 0, 0, w, h, {
        zoom: opts.kenBurns ? 1.09 : 1.03,
        panX, panY,
        alpha: opts.bgAlpha !== undefined ? opts.bgAlpha : 0.92
      });

      const idLow = String(bgId || '').toLowerCase();
      const tint = idLow.includes('cryo') ? '56, 189, 248'
        : idLow.includes('hold00') ? '167, 139, 250'
        : (idLow.includes('eng') || idLow.includes('reactor')) ? '251, 191, 36'
        : '125, 211, 252';

      const beam = ctx.createRadialGradient(w * 0.5, h * 0.12, 10, w * 0.5, h * 0.45, Math.max(w, h) * 0.65);
      beam.addColorStop(0, `rgba(${tint}, 0.13)`);
      beam.addColorStop(1, 'rgba(2, 6, 15, 0.36)');
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 18; i++) {
        const mx = ((i * 131 + tSec * (5 + (i % 3) * 2)) % w);
        const my = ((i * 79 + Math.sin(tSec * 0.7 + i) * 14) % h + h) % h;
        const a = 0.12 + Math.sin(tSec * 1.4 + i) * 0.07;
        ctx.fillStyle = `rgba(${tint}, ${a.toFixed(2)})`;
        ctx.beginPath(); ctx.arc(mx, my, (i % 3 === 0) ? 1.8 : 1.1, 0, Math.PI * 2); ctx.fill();
      }
    },

    drawParallaxSpace(ctx, w, h, tSec, bgId, planetId, opts = {}) {
      if (isInteriorArt(bgId, opts.sceneMode)) {
        this.drawInteriorScene(ctx, w, h, tSec, bgId, opts);
        return;
      }

      ctx.fillStyle = '#030711';
      ctx.fillRect(0, 0, w, h);

      const bg = this.getImg(bgId || 'bg_act1');
      const panX = Math.sin(tSec * (opts.kenBurns ? 0.16 : 0.09)) * 0.75;
      const panY = Math.cos(tSec * (opts.kenBurns ? 0.12 : 0.07)) * 0.55;
      drawImageCover(ctx, bg, 0, 0, w, h, {
        zoom: opts.kenBurns ? 1.10 : 1.07,
        panX, panY,
        alpha: opts.bgAlpha !== undefined ? opts.bgAlpha : 0.82
      });

      for (let i = 0; i < PARALLAX_STARS.length; i++) {
        const st = PARALLAX_STARS[i];
        const sx = ((st.x - tSec * st.sp) % 1 + 1) % 1 * w;
        const sy = st.y * h;
        const alpha = 0.38 + Math.sin(tSec * 2.2 + st.tw) * 0.28;
        ctx.fillStyle = `rgba(186, 230, 253, ${alpha.toFixed(2)})`;
        ctx.fillRect(Math.round(sx), Math.round(sy), st.s, st.s);
      }

      if (planetId && planetId !== 'none') {
        const pImg = this.getImg(planetId);
        if (pImg && pImg.complete) {
          const pSize = Math.round(Math.min(w, h) * (opts.planetScale || 0.46));
          const driftX = w * 0.73 + Math.sin(tSec * 0.08) * (w * 0.045);
          const driftY = h * 0.35 + Math.cos(tSec * 0.07) * 11;
          drawImageContain(ctx, pImg, driftX, driftY, pSize, pSize, {
            alpha: opts.planetAlpha !== undefined ? opts.planetAlpha : 0.72
          });
        }
      }

      ctx.strokeStyle = 'rgba(125, 211, 252, 0.20)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i < PARALLAX_DUST.length; i++) {
        const d = PARALLAX_DUST[i];
        const dx = ((d.x - tSec * d.sp) % 1 + 1) % 1 * w;
        const dy = d.y * h;
        ctx.moveTo(Math.round(dx), Math.round(dy));
        ctx.lineTo(Math.round(dx + d.len), Math.round(dy));
      }
      ctx.stroke();
    },

    ensureConvoyDockButtons() {
      const jumpBtn = document.getElementById('btn-jump');
      if (!jumpBtn || !jumpBtn.parentElement) return;
      const row = jumpBtn.parentElement;
      /* v3.8.4: Drift lives on the left side of the dock, Jump (and Resume) on the right */
      const leftRow = document.getElementById('dock-left') || row;
      if (!document.getElementById('btn-resume-enc')) {
        const resBtn = document.createElement('button');
        resBtn.id = 'btn-resume-enc';
        resBtn.className = 'btn-gold pulse-alert';
        resBtn.setAttribute('data-action', 'resume-active-encounter');
        resBtn.style.display = 'none';
        resBtn.textContent = '🛸 RESUME ENCOUNTER';
        row.insertBefore(resBtn, jumpBtn);
      }
      if (!document.getElementById('btn-drift-scavenge')) {
        const drBtn = document.createElement('button');
        drBtn.id = 'btn-drift-scavenge';
        drBtn.className = 'btn-emerald';
        drBtn.setAttribute('data-action', 'drift-scavenge');
        drBtn.textContent = '☀️ SOLAR CHARGE (+2 ⛽)';
        drBtn.setAttribute('data-tip-title', '☀️ Solar Charge (+2 ⛽, +5 ❤️)');
        drBtn.setAttribute('data-tip', 'Stop here and unfurl the solar sails. One cycle of collection charges +2 Fuel, and repair drones get time to weld +5 Hull. Stopping lets the Hunter Fleet gain one step.');
        drBtn.title = 'Unfurl the solar sails for one cycle: +2 Fuel, +5 Hull, but the Hunter Fleet gains on you.';
        drBtn.addEventListener('pointerenter', () => { this.ui.hoverDrift = true; this.updateNodePreview(); });
        drBtn.addEventListener('pointerleave', () => { this.ui.hoverDrift = false; this.updateNodePreview(); });
        if (leftRow === row) row.insertBefore(drBtn, jumpBtn); else leftRow.appendChild(drBtn);
      }
      /* v3.10: Long Jump toggle — reach a star two jumps away (limited charges) */
      if (!document.getElementById('btn-long-jump')) {
        const lj = document.createElement('button');
        lj.id = 'btn-long-jump';
        lj.setAttribute('data-action', 'toggle-long-jump');
        lj.setAttribute('data-tip-title', '⏭ Long Jump');
        lj.setAttribute('data-tip', 'Skip a stop: jump straight to any star two jumps away for 2 ⛽. The Hunter Fleet only advances one step, so it is the surest way to pull ahead of it. Limited charges per run — earn more with Tachyon upgrades and rare finds.');
        lj.style.display = 'none';
        leftRow.appendChild(lj);
      }
    },

    showScreen(id) {
      if (typeof this.hideTip === 'function') this.hideTip();
      if (id !== 'screen-combat' && this.Combat) this.Combat.active = false;
      ['screen-title', 'screen-select', 'screen-convoy', 'screen-combat'].forEach(s => {
        document.getElementById(s).classList.toggle('hidden', s !== id);
      });
      AudioEngine.setAmbience(id === 'screen-convoy' && this.run ? (this.run.act || 1) : null);
      if (id === 'screen-title') { AudioEngine.setMood('menu'); this.renderTitle(); }
      else if (id === 'screen-select') { AudioEngine.setMood('menu'); this.renderShipSelect(); }
      else if (id === 'screen-convoy') {
        AudioEngine.setMood('convoy');
        this.ensureConvoyDockButtons();
        if (this.run && this.run.map) this.ensureStarWebCoords(this.run.map, this.run);
        this.renderConvoyHUD();
        this.startConvoyParallaxLoop();
        setTimeout(() => Tutorial.maybeCoach('convoy_intro', 0), 340);
      }
    },

    startConvoyParallaxLoop() {
      if (this.convoyRaf) return;
      const tick = (now) => {
        if (document.getElementById('screen-convoy').classList.contains('hidden')) {
          this.convoyRaf = null;
          return;
        }
        this.drawConvoyMap(now * 0.001);
        this.convoyRaf = requestAnimationFrame(tick);
      };
      this.convoyRaf = requestAnimationFrame(tick);
    },

    /* 4-STAGE CAPITAL-SHIP HYPERDRIVE JUMP SEQUENCE */
    warpTo(bannerText, cb, opts = {}) {
      if (this.warpRaf) cancelAnimationFrame(this.warpRaf);
      AudioEngine.playSfx('warp');

      const cv = document.getElementById('warp-canvas');
      cv.style.display = 'block';
      const ctx = cv.getContext('2d');

      const r = this.run;
      const shipId = opts.shipSprite || (r && r.sprite) || (this.getShips().find(s => s.id === this.ui.selShip) || FALLBACK_SHIPS[0]).sprite;
      const shipImg = this.getImg(shipId);
      const shipRig = this.assets.rigs && this.assets.rigs[shipId];
      const flipShip = !!(shipRig && shipRig.flipX);

      const t0 = performance.now();
      const dur = opts.duration || 1420;
      let cbFired = false;

      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = window.innerWidth, h = window.innerHeight;
        if (cv.width !== Math.floor(w * dpr) || cv.height !== Math.floor(h * dpr)) {
          cv.width = Math.floor(w * dpr); cv.height = Math.floor(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        if (p >= 0.52 && !cbFired) {
          cbFired = true;
          try { if (cb) cb(); } catch (err) { console.error(err); }
        }

        const cx = w * 0.5, cy = h * 0.5;
        const maxR = Math.hypot(cx, cy);
        const bgAlpha = p < 0.20 ? (p / 0.20) : p < 0.78 ? 1.0 : Math.max(0, 1 - (p - 0.78) / 0.22);

        ctx.clearRect(0, 0, w, h);
        ctx.save();

        ctx.fillStyle = `rgba(2, 5, 15, ${(0.96 * bgAlpha).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);

        if (p < 0.44) {
          const sp = Math.min(1, p / 0.25);
          const punch = p > 0.24 ? Math.min(1, (p - 0.24) / 0.18) : 0;
          const apX = w * 0.70, apY = cy;

          for (let ring = 0; ring < 4; ring++) {
            const rp = ((sp * 1.6 + ring * 0.25) % 1);
            const rr = Math.max(6, (1 - rp) * Math.min(w, h) * 0.34);
            ctx.strokeStyle = ring % 2 === 0
              ? `rgba(56, 189, 248, ${(rp * 0.65 * (1 - punch)).toFixed(2)})`
              : `rgba(167, 139, 250, ${(rp * 0.55 * (1 - punch)).toFixed(2)})`;
            ctx.lineWidth = 2 + rp * 2;
            ctx.beginPath();
            ctx.ellipse(apX, apY, rr * 0.55, rr, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          const shipBaseW = Math.min(340, w * 0.38);
          const shipBaseH = shipBaseW * 0.54;
          const easePunch = punch * punch * punch;
          const shipX = w * 0.30 + sp * 22 + easePunch * (w * 0.62);
          const jitterY = (1 - punch) * Math.sin(now * 0.09) * (sp * 2.4);
          const stretchX = 1 + easePunch * 3.4;
          const squashY = Math.max(0.18, 1 - easePunch * 0.72);

          if (punch > 0.02) {
            const trailGrad = ctx.createLinearGradient(shipX - shipBaseW * stretchX, cy, shipX + 40, cy);
            trailGrad.addColorStop(0, 'rgba(56,189,248,0)');
            trailGrad.addColorStop(0.55, `rgba(56,189,248,${(0.45 * (1 - punch * 0.4)).toFixed(2)})`);
            trailGrad.addColorStop(1, `rgba(255,255,255,${(0.85 * (1 - punch * 0.3)).toFixed(2)})`);
            ctx.fillStyle = trailGrad;
            ctx.beginPath();
            ctx.ellipse(shipX - shipBaseW * 0.45 * stretchX, cy + jitterY, shipBaseW * 0.7 * stretchX, shipBaseH * 0.24 * squashY, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.save();
          ctx.translate(shipX, cy + jitterY);
          ctx.scale(stretchX, squashY);
          const flareLen = (36 + sp * 75) * (1 + punch * 2);
          const eg = ctx.createLinearGradient(-shipBaseW * 0.42, 0, -shipBaseW * 0.42 - flareLen, 0);
          eg.addColorStop(0, '#ffffff');
          eg.addColorStop(0.35, opts.emergency ? '#f43f5e' : '#38bdf8');
          eg.addColorStop(1, 'rgba(56,189,248,0)');
          ctx.fillStyle = eg;
          ctx.beginPath();
          ctx.ellipse(-shipBaseW * 0.42 - flareLen * 0.4, 0, flareLen * 0.55, 11, 0, 0, Math.PI * 2);
          ctx.fill();
          drawImageContain(ctx, shipImg, 0, 0, shipBaseW, shipBaseH, { flipX: flipShip, alpha: Math.max(0, 1 - punch * 0.85) });
          ctx.restore();
        }

        if (p > 0.18) {
          const tp = Math.min(1, (p - 0.18) / 0.64);
          const tunnelAlpha = p < 0.32 ? ((p - 0.18) / 0.14) : p < 0.76 ? 1.0 : Math.max(0, 1 - (p - 0.76) / 0.22);
          const decel = p > 0.74 ? Math.min(1, (p - 0.74) / 0.24) : 0;

          ctx.save();
          ctx.globalAlpha = tunnelAlpha * 0.82;
          const vort = ctx.createRadialGradient(cx, cy, maxR * 0.04, cx, cy, maxR * 0.95);
          vort.addColorStop(0, opts.emergency ? 'rgba(254, 205, 211, 0.34)' : 'rgba(224, 242, 254, 0.32)');
          vort.addColorStop(0.24, opts.emergency ? 'rgba(244, 63, 94, 0.30)' : 'rgba(56, 189, 248, 0.28)');
          vort.addColorStop(0.58, 'rgba(109, 40, 217, 0.24)');
          vort.addColorStop(1, 'rgba(2, 6, 18, 0)');
          ctx.fillStyle = vort;
          ctx.fillRect(0, 0, w, h);

          for (let rIdx = 0; rIdx < 5; rIdx++) {
            const zRing = ((tp * 2.6 + rIdx * 0.2) % 1);
            const ringR = Math.pow(zRing, 1.8) * maxR * 0.95;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(now * 0.0014 * (rIdx % 2 === 0 ? 1 : -1) + rIdx);
            ctx.strokeStyle = rIdx % 2 === 0
              ? (opts.emergency ? `rgba(244, 63, 94, ${(zRing * 0.34 * tunnelAlpha).toFixed(2)})` : `rgba(56, 189, 248, ${(zRing * 0.32 * tunnelAlpha).toFixed(2)})`)
              : `rgba(167, 139, 250, ${(zRing * 0.28 * tunnelAlpha).toFixed(2)})`;
            ctx.lineWidth = 2 + zRing * 8;
            ctx.beginPath();
            ctx.ellipse(0, 0, ringR, ringR * 0.68, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();

          ctx.save();
          ctx.lineCap = 'round';
          const speed = 2.9 * (1 - decel * 0.72);
          for (let i = 0; i < WARP_STREAKS.length; i++) {
            const st = WARP_STREAKS[i];
            const z = ((st.zOff + tp * speed) % 1);
            const perspective = Math.pow(z, 2.15);
            const streakFactor = (1 - decel * 0.92) * (0.14 + perspective * 0.52);
            const rInner = Math.max(4, perspective * maxR * st.rad);
            const rOuter = rInner + Math.max(2.5, maxR * streakFactor * st.rad);

            const ca = Math.cos(st.ang), sa = Math.sin(st.ang);
            const x1 = cx + ca * rInner, y1 = cy + sa * rInner;
            const x2 = cx + ca * rOuter, y2 = cy + sa * rOuter;

            const col = opts.emergency && st.hueType % 2 === 0 ? '#fda4af'
              : (st.hueType === 0 ? '#fef08a' : st.hueType === 1 ? '#c4b5fd' : st.hueType === 2 ? '#ffffff' : '#7dd3fc');
            ctx.strokeStyle = col;
            ctx.globalAlpha = Math.min(1, tunnelAlpha * (0.25 + z * 0.85));
            ctx.lineWidth = 0.9 + perspective * 2.6;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
          ctx.restore();
        }

        if (p > 0.21 && p < 0.39) {
          const fp = 1 - Math.abs(p - 0.29) / 0.09;
          if (fp > 0) {
            ctx.save();
            const fg = ctx.createRadialGradient(w * 0.68, cy, 2, w * 0.68, cy, w * 0.55);
            fg.addColorStop(0, `rgba(255, 255, 255, ${(fp * 0.95).toFixed(2)})`);
            fg.addColorStop(0.3, `rgba(125, 211, 252, ${(fp * 0.65).toFixed(2)})`);
            fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = fg;
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = `rgba(224, 242, 254, ${(fp * 0.88).toFixed(2)})`;
            ctx.fillRect(0, cy - 3 * fp, w, 6 * fp);
            ctx.restore();
          }
        }

        if (p > 0.74) {
          const ep = (p - 0.74) / 0.26;
          ctx.save();
          ctx.strokeStyle = `rgba(125, 211, 252, ${((1 - ep) * 0.78).toFixed(2)})`;
          ctx.lineWidth = 4 * (1 - ep) + 1;
          ctx.beginPath();
          ctx.arc(cx, cy, ep * maxR * 0.92, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const textAlpha = p < 0.16 ? (p / 0.16) : p < 0.84 ? 1.0 : Math.max(0, 1 - (p - 0.84) / 0.16);
        if (textAlpha > 0.02 && bannerText) {
          ctx.save();
          ctx.globalAlpha = textAlpha;
          ctx.font = '800 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
          const tw = Math.min(w - 36, Math.max(290, ctx.measureText(bannerText).width + 56));
          const bh = 54, bx = cx - tw * 0.5, by = cy - bh * 0.5;

          ctx.fillStyle = 'rgba(5, 12, 26, 0.88)';
          ctx.strokeStyle = opts.emergency ? 'rgba(244, 63, 94, 0.85)' : 'rgba(56, 189, 248, 0.78)';
          ctx.lineWidth = 1.6;
          drawRoundRect(ctx, bx, by, tw, bh, 11);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = opts.emergency ? '#f43f5e' : '#fbbf24';
          ctx.lineWidth = 2.2;
          const cl = 10;
          ctx.beginPath();
          ctx.moveTo(bx, by + cl); ctx.lineTo(bx, by); ctx.lineTo(bx + cl, by);
          ctx.moveTo(bx + tw - cl, by); ctx.lineTo(bx + tw, by); ctx.lineTo(bx + tw, by + cl);
          ctx.moveTo(bx, by + bh - cl); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + cl, by + bh);
          ctx.moveTo(bx + tw - cl, by + bh); ctx.lineTo(bx + tw, by + bh); ctx.lineTo(bx + tw, by + bh - cl);
          ctx.stroke();

          ctx.fillStyle = opts.emergency ? '#fda4af' : '#38bdf8';
          ctx.font = '800 9.5px -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            opts.emergency ? '⚠️ ZERO-FUEL REACTOR OVERLOAD BURN'
              : (p < 0.28 ? '⚡ TACHYON SINGULARITY SPOOLING' : p < 0.75 ? '🌌 HYPERSPACE TRANSIT CORRIDOR' : '⚓ SUBSPACE DECELERATION COMPLETE'),
            cx, by + 18, tw - 16
          );

          ctx.fillStyle = '#f8fafc';
          ctx.font = '800 13.5px -apple-system, sans-serif';
          ctx.fillText(bannerText, cx, by + 39, tw - 16);
          ctx.restore();
        }

        ctx.restore();

        if (p < 1) {
          this.warpRaf = requestAnimationFrame(step);
        } else {
          this.warpRaf = null;
          cv.style.display = 'none';
        }
      };

      this.warpRaf = requestAnimationFrame(step);
    },

    buildPrologueBeats(ship) {
      const s = ship || this.getShips()[0];
      const res = Cutscene.resolveTrigger('prologue', { shipName: s.name, shipSprite: s.sprite });
      return res ? res.beats : [];
    },

    playActCutscene(actNum, onDone) {
      const r = this.run;
      const hook = actNum === 2 ? 'act_2_intro' : actNum === 3 ? 'act_3_intro' : ('act_' + actNum + '_intro');
      Cutscene.playTrigger(hook, {
        act: actNum,
        shipName: r ? r.shipName : 'Exodus Flagship',
        shipSprite: r ? r.sprite : 'ship_vanguard',
        souls: r ? r.souls : 1200
      }, () => { if (onDone) onDone(); });
    },

    renderModulePills() {
      const el = document.getElementById('module-pills');
      if (!el) return;
      const tag = (ok, txt) => `<span class="pill ${ok ? 'ok' : 'warn'}">${ok ? '✅' : '⏳'} ${txt}</span>`;
      el.innerHTML = [
        tag(true, 'CORE v3.3'),
        tag(!!this.Data.READY, 'DATA'),
        tag(!!this.Combat.READY, 'COMBAT'),
        tag(!!this.Missions.READY, 'MISSIONS'),
        tag(this.storyLoaded, this.storyLoaded ? `STORY (${this.story.cutscenes ? this.story.cutscenes.length : 0} SCENES)` : 'STORY (BUILT-IN v3.2)'),
        tag(this.assets.loadedPack, this.assets.loadedPack ? `ASSETS (${this.assets.loadedCount})` : 'ASSETS (2x FALLBACK)')
      ].join('') + this.langPill();
    },

    /* v3.13.2: in a translated language, show whether the story translation file loaded (and its version) */
    langPill() {
      const st = this.storyLangStatus;
      if (!st || !this.lang || this.lang === 'en') return '';
      const L = String(this.lang).toUpperCase();
      if (st.state === 'ok') return `<span class="pill ok" data-tip="${st.file} • ${st.version}">✅ STORY ${L} (${st.version}${st.crew ? '' : ', NO OFFICER TEXT'})</span>`;
      if (st.state === 'missing') return `<span class="pill warn" data-tip="${st.file} could not be loaded (HTTP ${st.http}). Upload it next to index.html with exactly this name.">⚠️ ${st.file} MISSING</span>`;
      return `<span class="pill warn">⏳ STORY ${L}</span>`;
    },

    renderTitle() {
      this.renderModulePills();
      const ab = document.getElementById('archive-badge');
      if (ab) ab.textContent = `🔁 RUN ${this.state.archive.loops} • ${this.state.archive.unlockedLogs.length} LOGS`;
      const tb = document.getElementById('tachyon-badge');
      if (tb) { const t = this.tachyon(); const n = this.TACHYON_UNLOCKS.filter(u => t.owned[u.id]).length; tb.textContent = `⏳ LEGACY • ${t.echoes} ECHOES • ${n}/${this.TACHYON_UNLOCKS.length}`; }
      const g = document.getElementById('slots-grid');
      g.innerHTML = this.state.slots.map((s, idx) => {
        const sel = idx === this.state.activeSlot;
        const r = s.run;
        return `<div class="slot-card ${sel ? 'selected' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="color:var(--gold);font-size:13px;">SLOT ${idx + 1} • ${s.callsign}</strong>
            <button data-action="rename-slot" data-slot="${idx}" style="padding:3px 7px;font-size:10px;">✎ CALLSIGN</button>
          </div>
          <div style="font-size:11.5px;color:var(--muted);">
            ${r ? `Active Convoy: <strong style="color:var(--cyan);">${r.shipName}</strong> • Act ${r.act} • ❤️ ${r.hull}/${r.maxHull} • ⛽ ${r.fuel} • 🧬 ${r.souls}` : 'No active convoy expedition in transit.'}
          </div>
          <div style="font-size:11px;color:#94a3b8;">Expeditions: ${s.runs} • Victories: ${s.wins}</div>
          <div class="pill-row" style="margin-top:4px;">
            ${r ? `<button data-action="resume-slot" data-slot="${idx}" class="btn-cyan" style="flex:1;">▶ RESUME CONVOY</button>
                   <button data-action="abandon-slot" data-slot="${idx}" class="btn-red" title="Abandon Run">✕</button>`
                : `<button data-action="new-slot" data-slot="${idx}" class="btn-gold" style="flex:1;">🚀 NEW EXPEDITION</button>`}
          </div>
        </div>`;
      }).join('');
    },

    rollCrewDraft(forceNew = false) {
      const allCrew = Array.isArray(this.story.crew) && this.story.crew.length ? this.story.crew : FALLBACK_STORY.crew;
      const validIds = allCrew.map(c => cleanCrewId(c.id)).filter(Boolean);
      const stillValid = !forceNew &&
        Array.isArray(this.ui.draftPool) &&
        this.ui.draftPool.length === Math.min(5, validIds.length) &&
        this.ui.draftPool.every(id => validIds.includes(id));

      if (!stillValid) {
        const shuffled = validIds.slice();
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = tmp;
        }
        this.ui.draftPool = shuffled.slice(0, Math.min(5, shuffled.length));
        /* Auto-select the first 3 so players can launch immediately without bothering if they want! */
        this.ui.draftPicked = this.ui.draftPool.slice(0, Math.min(3, this.ui.draftPool.length));
      } else if (!Array.isArray(this.ui.draftPicked) || !this.ui.draftPicked.length) {
        this.ui.draftPicked = this.ui.draftPool.slice(0, Math.min(3, this.ui.draftPool.length));
      }
    },

    renderShipSelect() {
      this.syncCrewCardsAndArt();
      this.rollCrewDraft(false);

      const diffs = [
        { v: 0.85, n: 'CADET (0.85x)' },
        { v: 1.0, n: 'COMMANDER (1.0x)' },
        { v: 1.2, n: 'ADMIRAL (1.2x)' }
      ];
      document.getElementById('diff-pills').innerHTML = diffs.map(d =>
        `<button data-action="pick-diff" data-diff="${d.v}" class="${this.ui.selDiff === d.v ? 'btn-gold' : ''}">${d.n}</button>`
      ).join('');

      const ships = this.getShips();
      const cur = ships.find(s => s.id === this.ui.selShip) || ships[0];
      this.ui.selShip = cur.id;

      document.getElementById('ships-grid').innerHTML = ships.map(s => {
        const img = this.getImg(s.sprite);
        const hullTip = s.starter.map(cid => (this.Data.getCard ? this.Data.getCard(cid).name : cid)).join(' • ').split('"').join('&quot;');
        return `<div class="ship-card ${s.id === cur.id ? 'selected' : ''}" data-action="pick-ship" data-ship="${s.id}" style="cursor:pointer;" data-tip-title="${s.name} — Starter Armament" data-tip="${hullTip}">
          <img class="ship-preview-img" src="${img.src}" alt="${s.name}">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13px;color:#f8fafc;">${s.name}</strong>
            <span class="pill ok">❤️ ${s.hp} • ⛽ ${s.fuel || 7}</span>
          </div>
          <div style="font-size:10.5px;color:var(--cyan);font-weight:700;">${s.tag}</div>
          <div style="font-size:11px;color:var(--muted);line-height:1.34;">${s.desc}</div>
        </div>`;
      }).join('');

      const needCount = Math.min(3, this.ui.draftPool.length);
      const pickedIds = this.ui.draftPicked;
      const totalRoster = (this.story.crew || []).length;

      const draftCardsHtml = this.ui.draftPool.map((cid) => {
        const c = (this.story.crew || []).find(x => cleanCrewId(x.id) === cid);
        if (!c) return '';
        const slotIdx = pickedIds.indexOf(cid);
        const isPicked = slotIdx >= 0;
        const pSrc = this.getImg(this.getCrewPortraitId(c, 'neutral')).src;
        const cCards = (c.cards || []).map(rawId => {
          const idStr = typeof rawId === 'object' ? rawId.id : String(rawId || '');
          return this.Data.getCard ? this.Data.getCard(idStr) : { name: idStr, cost: 1, desc: '' };
        });
        const cardNames = cCards.map(k => k.name.split(': ').pop()).join(' + ');
        const tipBody = `${c.bio} — Signature cards (offered as battle rewards while aboard): ${cCards.map(k => `${k.name} (${k.cost}⚡: ${k.desc})`).join(' | ')}`.split('"').join('&quot;');

        return `<div class="draft-crew-card ${isPicked ? 'selected' : ''}" data-action="toggle-draft-crew" data-crew="${cid}" style="cursor:pointer;" data-tip-title="${c.name} (${c.role})" data-tip="${tipBody}">
          <div style="display:flex;gap:8px;align-items:center;">
            <img src="${pSrc}" alt="${c.name}" style="width:44px;height:44px;border-radius:8px;object-fit:cover;border:1.5px solid ${isPicked ? 'var(--gold)' : 'var(--cyan)'};flex:0 0 44px;">
            <div style="flex:1;min-width:0;">
              <div style="font-size:12px;font-weight:800;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${c.name}</div>
              <div style="font-size:10px;color:var(--cyan);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${c.role}</div>
              <div style="font-size:9.5px;color:var(--muted);margin-top:1px;">⚡ ${(c.traits || []).join(' • ')}</div>
            </div>
          </div>
          <div style="font-size:10.5px;color:#cbd5e1;line-height:1.32;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${c.bio}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;margin-top:auto;padding-top:4px;">
            <span class="pill ${isPicked ? 'warn' : ''}" style="font-size:9.5px;">${isPicked ? `✓ BRIDGE #${slotIdx + 1}` : 'TAP TO ASSIGN'}</span>
            <button data-action="inspect-crew" data-crew="${cid}" class="icon-btn" style="padding:2px 6px;font-size:10px;" title="Inspect Signature Cards">🃏</button>
          </div>
          <div style="font-size:9.5px;color:#93c5fd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">🃏 ${cardNames}</div>
        </div>`;
      }).join('');

      document.getElementById('ship-detail-box').innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <div>
            <strong style="font-size:12px;color:var(--gold);letter-spacing:0.08em;">BRIDGE OFFICER MANIFEST — CHOOSE ${needCount} OF ${this.ui.draftPool.length} (${pickedIds.length}/${needCount} ASSIGNED)</strong>
            <div style="font-size:11px;color:var(--muted);">First 3 auto-selected from ${totalRoster} fleet dossiers. Unpicked officers can still be rescued from sector derelicts!</div>
          </div>
          <button data-action="reroll-crew-draft" class="btn-cyan" style="font-size:11px;padding:5px 10px;" data-tip-title="Deal 5 New Candidates" data-tip="Draw a fresh random hand of 5 Bridge Officers from your full Narrative roster (auto-selecting the first 3).">🎲 REROLL 5</button>
        </div>
        <div class="grid-5">${draftCardsHtml}</div>`;

      const pickedNames = pickedIds.map(id => {
        const o = (this.story.crew || []).find(x => cleanCrewId(x.id) === id);
        return o ? o.name.split(' ').pop() : id;
      });
      document.getElementById('select-summary').textContent = `${cur.name} • Crew: ${pickedNames.length ? pickedNames.join(', ') : 'Auto-Assign 3'} (${this.ui.selDiff}x)`;
    },

    /* =========================================================================
       v3.4 ACT-UNIQUE PLANAR STAR-WEB GENERATOR
       Act I   — THE SHATTERED RIM: 3 entry stars, staggered cluster bands, dense web.
       Act II  — THE NEBULA GRAVEYARD: 2 entry stars, braided upper/lower corridors
                 split by a lane-blocking Dead Nebula with a derelict "Graveyard Heart".
       Act III — THE DYSON CORE: 4 entry stars on concentric Dyson shells funnelling
                 into the core; two shell plates only leave 2 breach chokepoints each.
       All node IDs are namespaced per act (a{act}_s_{idx}) so visited history
       can never collide across acts.
       ========================================================================= */
    buildActMap(act) {
      act = Math.max(1, Math.min(3, act || 1));
      let seed = (Date.now() ^ (act * 2654435761)) >>> 0;
      const rand = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const rng = (lo, hi) => lo + rand() * (hi - lo);
      /* v3.5: longer star charts — the web is generated in virtual units 0..L, then normalised to 0..1 */
      const L = 1.6;
      const clampY = (y) => Math.max(0.12, Math.min(0.88, y));
      const pts = [];
      const features = [];
      const tryPlace = (px, py, minD, flags) => {
        px = +px.toFixed(3); py = +clampY(py).toFixed(3);
        if (!pts.every(p => Math.hypot(px - p.nx, py - p.ny) >= minD)) return false;
        pts.push(Object.assign({ nx: px, ny: py, entry: false, pocket: false, isBoss: false }, flags || {}));
        return true;
      };
      const placeJitter = (bx, by, jx, jy, minD, flags) => {
        for (let a = 0; a < 26; a++) {
          if (tryPlace(bx + rng(-jx, jx), by + rng(-jy, jy), minD, flags)) return true;
        }
        return false;
      };

      /* Lane blockers (edges may not pass through these) */
      let insideVoid = null;
      const shells = [];

      if (act === 1) {
        /* ---------- ACT I: THE SHATTERED RIM ---------- */
        [0.21, 0.50, 0.79].forEach(ey => tryPlace(0.072 + rng(-0.01, 0.02), ey + rng(-0.035, 0.035), 0.05, { entry: true }));
        const bands = [];
        for (let bx = 0.19; bx < L - 0.19; bx += 0.12) bands.push(+bx.toFixed(3));
        bands.forEach((bx, bIdx) => {
          const cnt = (bIdx % 5 === 1 || bIdx % 5 === 3 || bIdx % 5 === 4) ? 3 : 2;
          const baseYs = cnt === 2
            ? (bIdx % 2 === 0 ? [0.29, 0.71] : [0.25, 0.67])
            : (bIdx % 2 === 1 ? [0.19, 0.50, 0.81] : [0.22, 0.53, 0.82]);
          baseYs.forEach(by => placeJitter(bx, by, 0.034, 0.065, 0.092));
        });
        [[0.37, 0.12], [0.58, 0.88], [0.80, 0.12]].forEach(([hx, hy]) => placeJitter(hx * L, hy, 0.035, 0.012, 0.085, { pocket: true }));
        features.push({ kind: 'debris', seed: Math.floor(rand() * 9999) });
      } else if (act === 2) {
        /* ---------- ACT II: THE NEBULA GRAVEYARD ---------- */
        const vcx = L * 0.5 + rng(-0.04, 0.04), vcy = 0.50 + rng(-0.04, 0.04);
        const vrx = 0.19, vry = 0.215;
        features.push({ kind: 'void', cx: +vcx.toFixed(3), cy: +vcy.toFixed(3), rx: vrx, ry: vry });
        insideVoid = (x, y) => Math.pow((x - vcx) / vrx, 2) + Math.pow((y - vcy) / vry, 2) < 1;

        [0.33, 0.67].forEach(ey => tryPlace(0.075 + rng(-0.008, 0.015), ey + rng(-0.04, 0.04), 0.05, { entry: true }));
        /* Graveyard Heart — derelict pocket at the centre of the dead nebula */
        tryPlace(vcx + rng(-0.015, 0.015), vcy + rng(-0.03, 0.03), 0.05, { pocket: true, heart: true });

        const phase = rng(0, Math.PI * 2);
        const bands = [];
        for (let bx = 0.18; bx < L - 0.16; bx += 0.11) bands.push(+bx.toFixed(3));
        let extras = 0;
        bands.forEach((bx, bi) => {
          const upY = 0.235 + Math.sin(bx * 11 + phase) * 0.06;
          const loY = 0.765 + Math.sin(bx * 11 + phase + 2.1) * 0.06;
          [upY, loY].forEach(by => {
            for (let a = 0; a < 26; a++) {
              const px = bx + rng(-0.028, 0.028), py = by + rng(-0.035, 0.035);
              if (insideVoid(px, py)) continue;
              if (tryPlace(px, py, 0.09)) break;
            }
          });
          /* Mid-lane crossroads only where the nebula doesn't reach */
          if (bi % 4 === 1 && !insideVoid(bx, 0.5)) placeJitter(bx, 0.5, 0.025, 0.05, 0.09);
          /* Occasional outer-drift stars braid the corridors */
          if (extras < 3 && bi >= 2 && bi <= bands.length - 3 && rand() < 0.42) {
            if (placeJitter(bx + 0.05, rand() < 0.5 ? 0.12 : 0.88, 0.02, 0.01, 0.085)) extras++;
          }
        });
      } else {
        /* ---------- ACT III: THE DYSON CORE ---------- */
        const CX = L - 0.055, YS = 1.25;
        const ringPt = (r, th) => ({ x: CX - r * Math.cos(th), y: 0.5 + YS * r * Math.sin(th) });
        const rOuter = L - 0.155, rInner = 0.205;
        const ringCount = Math.round((rOuter - rInner) / 0.125) + 1;
        const rStep = (rOuter - rInner) / (ringCount - 1);
        const rings = [];
        for (let k = ringCount - 1; k >= 0; k--) {
          const rr = rInner + k * rStep;
          rings.push({ r: +rr.toFixed(3), n: k === ringCount - 1 ? 4 : k === 0 ? 2 : (k % 3 === 0 ? 4 : 3), entry: k === ringCount - 1 });
        }
        rings.forEach((ring, ri) => {
          const thMax = Math.asin(Math.min(0.96, 0.37 / (YS * ring.r))) * 0.94;
          const step = ring.n > 1 ? (2 * thMax) / (ring.n - 1) : 0;
          const off = rng(-step * 0.18, step * 0.18);
          for (let k = 0; k < ring.n; k++) {
            const th = ring.n > 1 ? (-thMax + k * step + off) : 0;
            for (let a = 0; a < 16; a++) {
              const p = ringPt(ring.r + rng(-0.012, 0.012), th + rng(-0.03, 0.03));
              if (tryPlace(p.x, p.y, ring.entry ? 0.06 : 0.085, { entry: !!ring.entry, ring: ri })) break;
            }
          }
        });
        /* Shell-breach salvage pockets hugging the top & bottom of the shell lattice */
        placeJitter(0.34 * L + rng(-0.03, 0.03), 0.88, 0.02, 0.005, 0.085, { pocket: true });
        placeJitter(0.52 * L + rng(-0.03, 0.03), 0.12, 0.02, 0.005, 0.085, { pocket: true });
        placeJitter(0.68 * L + rng(-0.03, 0.03), 0.88, 0.02, 0.005, 0.085, { pocket: true });
        /* Shell plates sit between rings: three concentric plates on the longer chart */
        [1, 4, 7].forEach(k => { if (k + 1 < ringCount) shells.push({ r: +(rInner + (k + 0.5) * rStep).toFixed(3) }); });
      }

      /* Sector Boss Hypergate */
      pts.push({ nx: L - 0.075, ny: 0.50, entry: false, pocket: false, isBoss: true });
      const bossIdx = pts.length - 1;
      const ids = pts.map((_, i) => `a${act}_s_${i}`);
      const n = pts.length;

      const segHitsVoid = (a, b) => {
        if (!insideVoid || a.heart || b.heart) return false;
        for (let s = 1; s < 10; s++) {
          const t = s / 10;
          if (insideVoid(a.nx + (b.nx - a.nx) * t, a.ny + (b.ny - a.ny) * t)) return true;
        }
        return false;
      };

      /* Planar Gabriel Graph Triangulation (zero crossing lanes) */
      let edgePairs = [];
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const pi = pts[i], pj = pts[j];
          if (Math.abs(pi.nx - pj.nx) > 0.225) continue;
          const dx = pi.nx - pj.nx, dy = (pi.ny - pj.ny) * 0.68;
          if (Math.hypot(dx, dy) > 0.285) continue;
          if (pi.entry && pj.entry && act !== 3) continue;
          if (segHitsVoid(pi, pj)) continue;

          const mx = (pi.nx + pj.nx) * 0.5, my = (pi.ny + pj.ny) * 0.5;
          const rSq = (Math.pow(pi.nx - mx, 2) + Math.pow((pi.ny - my) * 0.68, 2)) * 0.97;
          let blocked = false;
          for (let k = 0; k < n; k++) {
            if (k === i || k === j) continue;
            const dSq = Math.pow(pts[k].nx - mx, 2) + Math.pow((pts[k].ny - my) * 0.68, 2);
            if (dSq < rSq) { blocked = true; break; }
          }
          if (blocked) continue;

          let crosses = false;
          for (const [u, v] of edgePairs) {
            if (u === i || u === j || v === i || v === j) continue;
            if (segmentsIntersect(pi, pj, pts[u], pts[v])) { crosses = true; break; }
          }
          if (!crosses) edgePairs.push([i, j]);
        }
      }

      /* Act III: Dyson shell plates — only 2 breach lanes survive per shell */
      if (shells.length) {
        const CX = L - 0.055, YS = 1.25;
        const radOf = (p) => Math.hypot(CX - p.nx, (p.ny - 0.5) / YS);
        const angOf = (x, y) => Math.atan2((y - 0.5) / YS, CX - x);
        shells.forEach(sh => {
          const crossing = edgePairs.filter(([u, v]) => (radOf(pts[u]) - sh.r) * (radOf(pts[v]) - sh.r) < 0 && !pts[u].isBoss && !pts[v].isBoss);
          if (crossing.length <= 2) return;
          crossing.sort(() => rand() - 0.5);
          const a0 = crossing[0];
          const ang = ([u, v]) => angOf((pts[u].nx + pts[v].nx) / 2, (pts[u].ny + pts[v].ny) / 2);
          /* second breach: the crossing lane furthest (in angle) from the first */
          let a1 = crossing[1], bestD = -1;
          crossing.slice(1).forEach(e => { const d = Math.abs(ang(e) - ang(a0)); if (d > bestD) { bestD = d; a1 = e; } });
          const keep = new Set([a0, a1]);
          edgePairs = edgePairs.filter(e => !crossing.includes(e) || keep.has(e));
        });
      }

      /* Guarantee 100% connectivity from the entry rim to the boss hypergate */
      for (let guard = 0; guard < 40; guard++) {
        const adj = Array.from({ length: n }, () => []);
        edgePairs.forEach(([u, v]) => { adj[u].push(v); adj[v].push(u); });
        const q = pts.map((p, i) => (p.entry ? i : -1)).filter(i => i >= 0);
        const vis = new Set(q);
        for (let qi = 0; qi < q.length; qi++) {
          for (const nxt of adj[q[qi]]) if (!vis.has(nxt)) { vis.add(nxt); q.push(nxt); }
        }
        if (vis.size === n) break;
        let best = null;
        vis.forEach(u => {
          for (let v = 0; v < n; v++) {
            if (vis.has(v)) continue;
            let d = Math.hypot(pts[u].nx - pts[v].nx, (pts[u].ny - pts[v].ny) * 0.68);
            const crosses = edgePairs.some(([a, b]) => a !== u && a !== v && b !== u && b !== v && segmentsIntersect(pts[u], pts[v], pts[a], pts[b]));
            if (crosses) d += 1;
            if (segHitsVoid(pts[u], pts[v])) d += 0.5;
            if (!best || d < best.d) best = { d, u, v };
          }
        });
        if (!best) break;
        edgePairs.push([best.u, best.v]);
      }

      /* v3.10 HYPERLANES — a few long gold lanes that skip a column of stars (2 ⛽, the wave advances only one step).
         They give real alternatives to the default ladder and a way to pull ahead of the Hunter Fleet. */
      const hyperPairs = [];
      {
        const CXh = L - 0.055, YSh = 1.25;
        const crossesShell = (a, b) => shells.some(sh => {
          const ra = Math.hypot(CXh - a.nx, (a.ny - 0.5) / YSh) - sh.r, rb = Math.hypot(CXh - b.nx, (b.ny - 0.5) / YSh) - sh.r;
          return ra * rb < 0;
        });
        const distSeg = (p, a, b) => {
          const vx = b.nx - a.nx, vy = (b.ny - a.ny) * 0.68, wx = p.nx - a.nx, wy = (p.ny - a.ny) * 0.68;
          const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / Math.max(1e-6, vx * vx + vy * vy)));
          return Math.hypot(wx - vx * t, wy - vy * t);
        };
        const linked = (i, j) => edgePairs.some(([a, b]) => (a === i && b === j) || (a === j && b === i));
        const cands = [];
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
          const pi = pts[i], pj = pts[j];
          if (pi.isBoss || pj.isBoss) continue;
          const dx = Math.abs(pi.nx - pj.nx);
          if (dx < 0.19 || dx > 0.34 || Math.abs(pi.ny - pj.ny) > 0.34) continue;
          if (linked(i, j) || segHitsVoid(pi, pj) || crossesShell(pi, pj)) continue;
          if (pts.some((p, k) => k !== i && k !== j && distSeg(p, pi, pj) < 0.045)) continue;
          const cross = edgePairs.filter(([a, b]) => a !== i && a !== j && b !== i && b !== j && segmentsIntersect(pi, pj, pts[a], pts[b])).length;
          cands.push({ i, j, cross, r: rand() });
        }
        cands.sort((a, b) => (a.cross - b.cross) || (a.r - b.r));
        const want = act === 3 ? 3 : 4;
        for (const c of cands) {
          if (hyperPairs.length >= want) break;
          if (c.cross > 2) continue;
          if (hyperPairs.some(([a, b]) => a === c.i || b === c.i || a === c.j || b === c.j)) continue;
          if (hyperPairs.some(([a, b]) => segmentsIntersect(pts[c.i], pts[c.j], pts[a], pts[b]))) continue;
          hyperPairs.push([c.i, c.j]);
        }
        edgePairs.push(...hyperPairs);
      }

      /* Breach markers = every lane that finally crosses a shell (incl. connectivity repairs) */
      if (shells.length) {
        const CX = L - 0.055, YS = 1.25;
        const radOf = (p) => Math.hypot(CX - p.nx, (p.ny - 0.5) / YS);
        const segCross = (a, b, R) => {
          for (let t = 0; t <= 1.0001; t += 0.02) {
            const x = a.nx + (b.nx - a.nx) * t, y = a.ny + (b.ny - a.ny) * t;
            if (radOf({ nx: x, ny: y }) <= R) return { x, y };
          }
          return null;
        };
        const shellData = shells.map(sh => {
          const gaps = [];
          edgePairs.forEach(([u, v]) => {
            const ru = radOf(pts[u]) - sh.r, rv = radOf(pts[v]) - sh.r;
            if (ru * rv >= 0) return;
            const outer = ru > 0 ? pts[u] : pts[v], inner = ru > 0 ? pts[v] : pts[u];
            const hit = segCross(outer, inner, sh.r);
            if (hit) gaps.push(+Math.atan2((hit.y - 0.5) / YS, CX - hit.x).toFixed(3));
          });
          return { r: sh.r, gaps };
        });
        features.push({ kind: 'shells', cx: CX, ys: YS, xs: 1, shells: shellData });
      }

      /* v3.5: normalise the long virtual web back into 0..1 map space */
      pts.forEach(p => { p.nx = +(p.nx / L).toFixed(4); });
      features.forEach(f => {
        if (f.kind === 'void') { f.cx = +(f.cx / L).toFixed(4); f.rx = +(f.rx / L).toFixed(4); }
        if (f.kind === 'shells') { f.cx = +(f.cx / L).toFixed(4); f.xs = +(1 / L).toFixed(4); }
      });

      const adjIdx = Array.from({ length: n }, () => []);
      edgePairs.forEach(([u, v]) => { adjIdx[u].push(v); adjIdx[v].push(u); });

      /* Act-specific beacon distribution */
      const QUOTA = {
        1: { elite: 2, derelict: 3, market: 2, drydock: 2, anomaly: 5 },
        2: { elite: 3, derelict: 4, market: 1, drydock: 2, anomaly: 4 },
        3: { elite: 4, derelict: 3, market: 1, drydock: 2, anomaly: 5 }
      }[act];
      Object.keys(QUOTA).forEach(k => { QUOTA[k] = Math.round(QUOTA[k] * (1 + (L - 1) * 0.85)); });
      const types = pts.map(p => (p.isBoss ? 'boss' : p.entry ? 'combat' : null));
      const counts = { elite: 0, derelict: 0, market: 0, drydock: 0, anomaly: 0 };
      const setType = (i, t) => { types[i] = t; if (counts[t] !== undefined) counts[t]++; };

      /* Last-chance repair anchorage beside the Warden */
      const bossNb = adjIdx[bossIdx].filter(i => !pts[i].entry).sort((a, b) => pts[b].nx - pts[a].nx);
      if (bossNb.length) setType(bossNb[0], 'drydock');

      pts.forEach((p, i) => {
        if (types[i] || !p.pocket) return;
        if (act === 1) setType(i, counts.derelict === 0 ? 'derelict' : 'market');
        else if (act === 2) setType(i, 'derelict');
        else setType(i, counts.elite === 0 ? 'elite' : 'derelict');
      });

      const pool = pts.map((_, i) => i).filter(i => !types[i]);
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
      const nearEntry = (i) => adjIdx[i].some(k => pts[k].entry);
      const nearSame = (i, t) => adjIdx[i].some(k => types[k] === t);
      const RULES = {
        elite: (i) => pts[i].nx >= (act === 3 ? 0.30 : 0.40) && !nearEntry(i) && !nearSame(i, 'elite'),
        derelict: (i) => pts[i].nx >= 0.24 && pts[i].nx <= 0.86,
        market: (i) => pts[i].nx >= 0.22 && pts[i].nx <= 0.76 && !nearSame(i, 'market'),
        drydock: (i) => pts[i].nx >= 0.42 && !nearSame(i, 'drydock'),
        anomaly: () => true
      };
      ['market', 'elite', 'drydock', 'derelict', 'anomaly'].forEach(t => {
        for (const i of pool) {
          if (counts[t] >= QUOTA[t]) break;
          if (!types[i] && RULES[t](i)) setType(i, t);
        }
      });
      if (counts.market === 0) { const i = pool.find(k => !types[k] && pts[k].nx >= 0.2); if (i !== undefined) setType(i, 'market'); }

      const ACT_SUFFIX = {
        1: STAR_SUFFIXES,
        2: [' Wreck', ' Ossuary', ' Hulkfield', ' Shroud', ' Pyre', ' Silence', ' Cairn', ' Drift', ' Barrow', ' Veil'],
        3: [' Shell', ' Lattice', ' Corona', ' Spoke', ' Mirror', ' Furnace', ' Collector', ' Array', ' Ring', ' Vault']
      }[act];

      const bgs = this.assets.planetBgs || [`bg_act${act}`];
      const nodes = pts.map((p, idx) => {
        const pName = STAR_PREFIXES[(idx * 3 + act * 5) % STAR_PREFIXES.length];
        const sName = p.isBoss ? (act === 3 ? 'Border Gate' : 'Hypergate') : ACT_SUFFIX[(idx * 7 + act * 2) % ACT_SUFFIX.length];
        return {
          id: ids[idx],
          starName: `${pName.charAt(0).toUpperCase() + pName.slice(1)} ${String(sName).trim()}`,
          nx: p.nx,
          ny: p.ny,
          col: Math.max(0, Math.min(9, Math.round(p.nx * 9.5))),
          row: p.ny < 0.36 ? 0 : p.ny > 0.64 ? 2 : 1,
          entry: !!p.entry,
          pocket: !!p.pocket,
          type: types[idx] || 'combat',
          bgId: bgs[(act * 3 + idx) % bgs.length],
          planetId: `planet_act${act}`,
          edges: adjIdx[idx].map(k => ids[k])
        };
      });

      const hyperlanes = hyperPairs.map(([a, b]) => [ids[a], ids[b]]);
      return { act, isWeb: true, schema: 4, len: L, layout: ['', 'rim', 'graveyard', 'dyson'][act], features, nodes, hyperlanes };
    },

    /* v3.4 SAVE AUTO-HEAL: namespaces legacy s_N IDs and purges cross-act visited collisions */
    healRunMap(r) {
      if (!r || !r.map || !Array.isArray(r.map.nodes)) return;
      /* v3.5: track which stars' fights were actually won. Legacy saves: everything visited except where you stand. */
      if (!Array.isArray(r.cleared)) r.cleared = (r.visited || []).filter(id => id !== r.curNodeId);
      /* v3.8: one-time fix for runs started before the bond track — rebuild shared moments from finished talks,
         then bring anyone past their limit back down to it */
      if ((r.bondPacing || 0) < 2 && Array.isArray(r.crew)) {
        r.bondPacing = 2;
        if (typeof r.jumpsTotal !== 'number') r.jumpsTotal = (r.jumpsInAct || 0) + ((r.act || 1) - 1) * 12;
        r.bonds = r.bonds || {};
        Object.keys(r.flags || {}).forEach(f => {
          const m = /^chat_done_chat_([a-z]+)_\d+$/.exec(f);
          if (m) this.addBond(m[1], f, r);
        });
        r.crew.forEach(c => {
          const cap = this.trustCeiling(c, r);
          if (typeof c.trust === 'number' && c.trust > cap) {
            c.trust = cap;
            c.cardState = c.trust >= 80 ? 'evolved' : c.trust <= 30 ? 'corrupted' : 'normal';
          }
        });
      }
      const act = r.act || r.map.act || 1;
      const prefix = `a${act}_`;
      const legacy = r.map.nodes.some(n => !String(n.id).startsWith(prefix));
      if (legacy) {
        const remap = {};
        r.map.nodes.forEach(n => { remap[n.id] = prefix + String(n.id).replace(/^a\d+_/, ''); });
        /* Act 2/3 legacy saves: Act 1 IDs are mixed into visited and can't be separated —
           keep only the current star so every un-cleared beacon (incl. the Boss) is live again. */
        const keep = act >= 2 ? (r.curNodeId ? [r.curNodeId] : []) : (r.visited || []);
        r.map.nodes.forEach(n => {
          n.edges = (n.edges || []).map(e => remap[e]).filter(Boolean);
          n.id = remap[n.id];
        });
        r.curNodeId = r.curNodeId ? (remap[r.curNodeId] || null) : null;
        r.visited = keep.map(id => remap[id]).filter(Boolean);
        if (r.activeEncounter && r.activeEncounter.nodeId && remap[r.activeEncounter.nodeId]) {
          r.activeEncounter.nodeId = remap[r.activeEncounter.nodeId];
        }
        if (this.ui && this.ui.selNodeId) this.ui.selNodeId = remap[this.ui.selNodeId] || null;
        r.map.act = act;
        r.map.schema = 2;
        this.saveAll();
      }
      const valid = new Set(r.map.nodes.map(n => n.id));
      if (!Array.isArray(r.visited)) r.visited = [];
      const before = r.visited.length;
      r.visited = r.visited.filter(id => valid.has(id));
      /* A boss is never a "cleared waypoint" — defeating it always advances the act */
      const boss = r.map.nodes.find(n => n.type === 'boss');
      if (boss && r.curNodeId !== boss.id) r.visited = r.visited.filter(id => id !== boss.id);
      if (r.curNodeId && !valid.has(r.curNodeId)) r.curNodeId = null;
      if (r.visited.length !== before && !legacy) this.saveAll();
    },

    /* Act-specific Star-Web terrain: Act I debris, Act II Dead Nebula, Act III Dyson shells */
    drawMapFeatures(ctx, map, toScreen, w, h, spanW, spanH, tSec) {
      if (!map || !Array.isArray(map.features)) return;
      map.features.forEach(f => {
        ctx.save();
        if (f.kind === 'void') {
          const c = toScreen(f.cx, f.cy);
          const rx = f.rx * spanW, ry = f.ry * spanH;
          const pulse = 1 + Math.sin(tSec * 0.9) * 0.025;
          ctx.translate(c.x, c.y);
          ctx.scale(1, ry / rx);
          const g = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx * 1.25 * pulse);
          g.addColorStop(0, 'rgba(10, 2, 24, 0.86)');
          g.addColorStop(0.62, 'rgba(76, 29, 149, 0.30)');
          g.addColorStop(0.9, 'rgba(139, 92, 246, 0.10)');
          g.addColorStop(1, 'rgba(139, 92, 246, 0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, rx * 1.25 * pulse, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(167, 139, 250, 0.35)';
          ctx.setLineDash([4, 7]); ctx.lineDashOffset = tSec * 6;
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore(); ctx.save();
          ctx.font = '800 9px -apple-system, sans-serif';
          ctx.fillStyle = 'rgba(196, 181, 253, 0.62)';
          ctx.textAlign = 'center';
          ctx.fillText('☠ DEAD NEBULA', c.x, c.y - ry * 0.55);
          ctx.font = '700 8px -apple-system, sans-serif';
          ctx.fillText('LANES BLOCKED', c.x, c.y - ry * 0.55 + 11);
        } else if (f.kind === 'shells') {
          (f.shells || []).forEach((sh, si) => {
            const gaps = sh.gaps || [];
            ctx.strokeStyle = `rgba(251, 191, 36, ${0.34 + Math.sin(tSec * 1.6 + si) * 0.08})`;
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            let drawing = false;
            ctx.beginPath();
            for (let a = -1.56; a <= 1.56; a += 0.02) {
              const ny = 0.5 + f.ys * sh.r * Math.sin(a);
              const nx = f.cx - sh.r * Math.cos(a) * (f.xs || 1);
              const open = gaps.some(g => Math.abs(g - a) < 0.075 / Math.max(0.3, sh.r));
              if (ny < -0.04 || ny > 1.04 || open) { if (drawing) { ctx.stroke(); ctx.beginPath(); drawing = false; } continue; }
              const p = toScreen(nx, ny);
              if (!drawing) { ctx.moveTo(p.x, p.y); drawing = true; } else ctx.lineTo(p.x, p.y);
            }
            if (drawing) ctx.stroke();
            gaps.forEach(g => {
              const p = toScreen(f.cx - sh.r * Math.cos(g) * (f.xs || 1), 0.5 + f.ys * sh.r * Math.sin(g));
              ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
              ctx.font = '800 8.5px -apple-system, sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('BREACH', p.x, p.y - 4);
            });
          });
          ctx.font = '800 9px -apple-system, sans-serif';
          ctx.fillStyle = 'rgba(253, 230, 138, 0.6)';
          ctx.textAlign = 'right';
          ctx.fillText('SCANNER PICKET LINES — CROSS AT THE GAPS', w - 14, h - 10);
        } else if (f.kind === 'debris') {
          let s = f.seed || 7;
          const rr = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
          ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
          for (let i = 0; i < 46; i++) {
            const x = rr() * w, y = rr() * h, sz = 1 + rr() * 2.6;
            ctx.save();
            ctx.translate(x + Math.sin(tSec * 0.3 + i) * 2, y);
            ctx.rotate(rr() * 6 + tSec * 0.1 * (i % 2 ? 1 : -1));
            ctx.fillRect(-sz, -sz * 0.6, sz * 2, sz * 1.2);
            ctx.restore();
          }
        }
        ctx.restore();
      });
    },

    startNewRun() {
      this.syncCrewCardsAndArt();
      const ship = this.getShips().find(s => s.id === this.ui.selShip) || this.getShips()[0];
      this.rollCrewDraft(false);
      const targetCount = Math.min(3, this.ui.draftPool.length);
      const finalDraftIds = (this.ui.draftPicked || []).slice(0, targetCount);
      for (const candId of this.ui.draftPool) {
        if (finalDraftIds.length >= targetCount) break;
        if (!finalDraftIds.includes(candId)) finalDraftIds.push(candId);
      }

      const seenCrew = new Set();
      const chosenObjs = finalDraftIds
        .map(cid => (this.story.crew || []).find(c => cleanCrewId(c.id) === cid))
        .filter(Boolean);
      const sourceCrew = chosenObjs.length ? chosenObjs : this.story.crew.slice(0, 3);

      const crew = sourceCrew.map(c => {
        const cid = cleanCrewId(c.id);
        return {
          id: cid, name: c.name, shortName: c.shortName || '', role: c.role, trust: typeof c.trust === 'number' ? c.trust : 62,
          traits: (c.traits || ['Tactics']).slice(),
          prologueLine: c.prologueLine || '',
          evolveText: c.evolveText || '',
          corruptText: c.corruptText || '',
          recruitText: c.recruitText || '',
          appearance: c.appearance || null,
          portraits: { neutral: `crew_${cid}_neutral`, loyal: `crew_${cid}_loyal`, defiant: `crew_${cid}_defiant` },
          portrait: `crew_${cid}_neutral`,
          bio: c.bio, cardState: 'normal', cards: (c.cards || []).slice()
        };
      }).filter(c => {
        if (!c.id || seenCrew.has(c.id)) return false;
        seenCrew.add(c.id);
        return true;
      });

      /* v3.4 Simple start: only the ship's 10 basic cards. Officers' signature cards are compiled now
         but earned later — each battle's salvage offers one from an officer aboard. */
      const deck = ship.starter.slice();
      crew.forEach(c => c.cards.forEach(rawCardId => {
        const idStr = typeof rawCardId === 'object' ? rawCardId.id : String(rawCardId || '');
        if (idStr && this.Data && typeof this.Data.getCard === 'function') this.Data.getCard(idStr);
      }));

      const slot = this.state.slots[this.state.activeSlot];
      slot.runs += 1;
      this.ui.selNodeId = null; this.ui.scoutNodeId = null;
      this.run = {
        active: true, shipId: ship.id, shipName: ship.name, sprite: ship.sprite,
        diff: this.ui.selDiff, act: 1, col: 0, curNodeId: null,
        hull: ship.hp, maxHull: ship.hp, credits: 100,
        fuel: ship.fuel || 7, souls: 1200, morale: 75,
        purgeCol: -2, purgeWave: -0.14, jumpsInAct: 0,
        deck, pendingHazards: [], subsystems: [ship.subsys], crew,
        flags: {}, factions: { syndicate: 0, choir: 0, navy: 0 },
        visited: [], activeEncounter: null, awaySave: null, shipAlertReady: true,
        map: this.buildActMap(1)
      };
      this.applyTachyonStart(this.run);

      const launchWarp = () => {
        this.warpTo('ACT I // THE CORDON', () => this.showScreen('screen-convoy'), { shipSprite: ship.sprite });
      };
      Cutscene.playTrigger('prologue', { shipName: ship.name, shipSprite: ship.sprite, souls: 1200 }, launchWarp);
    },

    /* ===================== v3.10 TACHYON BOX — permanent unlocks across loops =====================
       Every lost (or won) run sends Legacy Echoes back through the Black-Box. Spend them at the title
       terminal on small permanent advantages. Balanced with tools/sim.js: ~7% first-try clears for a
       strong player at Commander, rising to ~20-25% once everything is unlocked (~20+ runs). */
    TACHYON_UNLOCKS: [
      { id: 'tx_tanks',   icon: '⛽', name: 'Reserve Tanks',      cost: 10,  desc: '+2 starting Fuel every run.' },
      { id: 'tx_cache',   icon: '💳', name: 'Archive Cache',    cost: 10,  desc: '+60 starting Credits every run.' },
      { id: 'tx_keel',    icon: '🛡', name: 'Reinforced Keel',    cost: 16,  desc: '+8 max Hull at the start of every run.' },
      { id: 'tx_skip',    icon: '⏭', name: 'Skip Drive', cost: 20, desc: 'Start each run with 1 Long Jump charge: leap two stars at once and skip a stop (or a wave catch).' },
      { id: 'tx_ghost',   icon: '📡', name: 'Ghost Manifest',     cost: 24, desc: 'Forged patrol passes buy time: the Hunter Fleet starts every act one step further behind you.' },
      { id: 'tx_salvage', icon: '🃏', name: 'Salvage Uplink',     cost: 24, desc: 'Post-battle salvage offers 4 cards to choose from instead of 3.' },
      { id: 'tx_nanite',  icon: '🔧', name: 'Nanite Weave',       cost: 28, desc: 'Repair 6 Hull after every Elite or Boss victory.' },
      { id: 'tx_tuned',   icon: '⬆', name: 'Pre-Tuned Arsenal',  cost: 30, desc: 'Start each run with 2 random starter cards already upgraded.' },
      { id: 'tx_skip2',   icon: '⏭', name: 'Skip Drive Mk II',   cost: 36, req: 'tx_skip', desc: '+1 more Long Jump charge per run (2 total).' },
      { id: 'tx_keel2',   icon: '🛡', name: 'Keel Mk II',         cost: 40, req: 'tx_keel', desc: '+8 more max Hull (16 total).' }
    ],

    tachyon() {
      const a = this.state.archive;
      if (!a.tachyon || typeof a.tachyon !== 'object') {
        /* veterans from before v3.10 get a little credit for the loops they already lived */
        const vet = Math.min(40, Math.max(0, ((a.loops || 1) - 1) * 3));
        a.tachyon = { echoes: vet, owned: {}, earned: vet };
      }
      if (!a.tachyon.owned) a.tachyon.owned = {};
      return a.tachyon;
    },
    hasTx(id) { return !!this.tachyon().owned[id]; },

    /* Echoes for a finished run: 1 + 2 per act passed + 1 per elite + 2 per boss (+5 on victory). */
    echoesForRun(r, victory = false) {
      if (!r) return 0;
      const act = Math.max(1, r.act || 1);
      return 1 + (act - 1) * 2 + (r.elitesWon || 0) + (r.bossesWon || 0) * 2 + (victory ? 5 : 0);
    },
    awardEchoes(r, victory = false) {
      if (!r || r._echoesAwarded) return 0;
      const n = this.echoesForRun(r, victory);
      r._echoesAwarded = true;
      const t = this.tachyon();
      t.echoes += n; t.earned = (t.earned || 0) + n;
      return n;
    },
    echoesLine(n) {
      const t = this.tachyon();
      return `<div class="kw-box" style="margin-top:10px;border-color:#a78bfa;color:#ddd6fe;">⏳ <strong>+${n} Legacy Echoes</strong> kept by the archive (now ${t.echoes}). Spend them in the <strong>⏳ Legacy</strong> at the title terminal for permanent upgrades.</div>`;
    },

    applyTachyonStart(r) {
      const o = this.tachyon().owned;
      if (o.tx_tanks) r.fuel += 2;
      if (o.tx_cache) r.credits += 60;
      const hull = (o.tx_keel ? 8 : 0) + (o.tx_keel2 ? 8 : 0);
      if (hull) { r.maxHull += hull; r.hull += hull; }
      r.longJumps = (r.longJumps || 0) + (o.tx_skip ? 1 : 0) + (o.tx_skip2 ? 1 : 0);
      if (o.tx_ghost) r.purgeWave -= this.purgeStep('jump', true);
      if (o.tx_tuned) {
        const idx = r.deck.map((c, i) => i).filter(i => !String(r.deck[i]).endsWith('+'));
        for (let k = 0; k < 2 && idx.length; k++) {
          const pick = idx.splice(Math.floor(Math.random() * idx.length), 1)[0];
          r.deck[pick] = String(r.deck[pick]) + '+';
        }
      }
    },

    openTachyonBox() {
      const t = this.tachyon();
      const tiles = this.TACHYON_UNLOCKS.map(u => {
        const owned = !!t.owned[u.id];
        const locked = u.req && !t.owned[u.req];
        const afford = t.echoes >= u.cost;
        const reqName = u.req ? (this.TACHYON_UNLOCKS.find(x => x.id === u.req) || {}).name : '';
        const btn = owned ? `<span class="pill ok" style="font-size:11px;">✓ INSTALLED</span>`
          : locked ? `<span class="pill" style="font-size:11px;">🔒 needs ${reqName}</span>`
          : `<button data-action="buy-tachyon" data-tx="${u.id}" class="${afford ? 'btn-gold' : ''}" ${afford ? '' : 'disabled'} style="font-size:12px;">⏳ ${u.cost} ECHOES</button>`;
        return `<div class="card-box" style="${owned ? 'border-color:#34d399;' : ''}${locked ? 'opacity:.55;' : ''}display:flex;flex-direction:column;gap:6px;">
          <strong style="font-size:14px;color:${owned ? '#6ee7b7' : 'var(--gold)'};">${u.icon} ${u.name}</strong>
          <div style="font-size:12px;color:#e2e8f0;line-height:1.4;flex:1;">${u.desc}</div>
          <div>${btn}</div>
        </div>`;
      }).join('');
      this.openModal('⏳ LEGACY // PERMANENT UPGRADES', `
        <p style="font-size:13px;line-height:1.5;color:#ddd6fe;margin-bottom:8px;">
          Every run leaves something behind for the next one. Echoes come from how far you got:
          <strong>1</strong> per run, <strong>+2</strong> per act reached, <strong>+1</strong> per elite, <strong>+2</strong> per boss, <strong>+5</strong> for a victory.
          Upgrades apply to every new expedition, in every slot.
        </p>
        <div class="pill-row" style="margin-bottom:10px;"><span class="pill ok" style="font-size:14px;">⏳ ${t.echoes} ECHOES AVAILABLE</span><span class="pill" style="font-size:12px;">Lifetime: ${t.earned || 0}</span></div>
        <div class="grid-3">${tiles}</div>
      `, `<button data-action="close-modal" class="btn-cyan">DONE</button>`);
    },

    getPurgeLeadPercent(r) {
      if (!r || !r.map) return 22;
      const cur = r.curNodeId ? r.map.nodes.find(n => n.id === r.curNodeId) : null;
      const shipX = cur ? cur.nx : 0.07;
      const shipY = cur ? cur.ny : 0.50;
      const front = purgeFrontAtY(r.purgeWave, shipY);
      return Math.round((shipX - front) * 100);
    },

    renderConvoyHUD() {
      const r = this.run;
      if (!r) return;
      this.ensureConvoyDockButtons();
      this.healRunMap(r);
      if (r.map) this.ensureStarWebCoords(r.map, r);

      const hullEl = document.getElementById('cv-hull');
      hullEl.textContent = `❤️ ${r.hull}/${r.maxHull}`;
      hullEl.setAttribute('data-tip', `Your flagship's health: ${r.hull}/${r.maxHull}. Enemies, the Hunter Fleet and 0-fuel jumps damage it; at 0 the run ends. Repair at 🔧 Drydocks (+32%), Flagship Deck events, with ☀️ Solar Charge (+5) and automatically after each boss (+25%).`);

      const fuelEl = document.getElementById('cv-fuel');
      fuelEl.textContent = `⛽ ${r.fuel}`;
      fuelEl.className = `pill ${r.fuel <= 0 ? 'danger pulse-alert' : r.fuel <= 2 ? 'warn' : 'ok'}`;
      fuelEl.setAttribute('data-tip', r.fuel > 0
        ? `${r.fuel} Fuel left. Every jump to a new star costs 1. Running out is dangerous — use ☀️ Solar Charge (+2 ⛽) or buy fuel at a 🛒 Black Market. Elites, bosses and boarding also give fuel.`
        : `0 FUEL! Jumping now overloads the reactor: -16 Hull, -140 Sleepers, -14% Morale, -5 Trust with every officer and 2 Overheat junk cards next battle. Use ☀️ Solar Charge (+2 ⛽) first!`);

      const soulsEl = document.getElementById('cv-souls');
      soulsEl.textContent = `🧬 ${r.souls}`;
      soulsEl.setAttribute('data-tip', `${r.souls} civilians asleep in your cryo-vaults — the people this journey is for, and your score. The Hunter Fleet and 0-fuel jumps kill them; rescues on derelicts and in events add more. Your ending reports how many made it.`);
      const morEl = document.getElementById('cv-morale');
      const morState = r.morale >= 75 ? 'INSPIRED' : r.morale <= 30 ? 'SHAKEN' : 'STEADY';
      morEl.textContent = `⚖️ ${r.morale}%${r.morale >= 75 ? ' ★' : r.morale <= 30 ? ' ⚠' : ''}`;
      morEl.className = `pill ${r.morale >= 75 ? 'ok' : r.morale <= 30 ? 'danger' : ''}`;
      morEl.setAttribute('data-tip-title', `Crew & Civilian Morale — ${morState}`);
      morEl.setAttribute('data-tip', `How the crew and civilians are holding up (${r.morale}%). 75%+ = Inspired: draw +1 card at the start of every battle. 30% or less = Shaken: start every battle with 1 less ⚡ Energy. Rises with mercy, shore leave at Drydocks and kind choices; falls when the Hunter Fleet hits, on 0-fuel jumps and after harsh decisions.<div class="tt-kw">Faction reputation (at 25+ a faction joins your Elite & Boss fights): Syndicate ${r.factions.syndicate || 0} • Choir ${r.factions.choir || 0} • Free Fleet ${r.factions.navy || 0}</div>`);

      const credEl = document.getElementById('cv-cred');
      credEl.textContent = `💳 ${r.credits}`;
      credEl.setAttribute('data-tip', `Money. Spend it at 🛒 Black Markets on cards, subsystems and fuel, or to remove cards you don't want. Earned from battles, boarding, salvage and events.`);

      const curNode = r.curNodeId && r.map ? r.map.nodes.find(n => n.id === r.curNodeId) : null;
      const depthPct = curNode ? Math.round(curNode.nx * 100) : 0;
      const secEl = document.getElementById('cv-sector');
      secEl.textContent = `🌌 ${r.act} • ${depthPct}%`;
      secEl.setAttribute('data-tip', `Act ${r.act} of 3, ${depthPct}% of the way across this Act's star chart. Reach and defeat the 👑 Sector Warden at the far right to move on.`);

      const lead = this.getPurgeLeadPercent(r);
      const purgeEl = document.getElementById('cv-purge');
      purgeEl.textContent = lead <= 0 ? `🚨 OVERTAKEN` : `🚨 +${lead}%`;
      purgeEl.className = `pill ${lead <= 12 ? 'danger pulse-alert' : 'warn'}`;
      purgeEl.setAttribute('data-tip', lead <= 0
        ? `The Hunter Fleet has caught you! Every star inside the red front costs -14 Hull, -160 Sleepers, -10% Morale and adds a Concord Hunter to the next fight. Jump forward now.`
        : `The Hunter Fleet, a Concord squadron that Starbreaker sent after you, is following your drive trail ${lead}% behind you. It jumps every time you do (faster on 0-fuel jumps). If it catches you: -14 Hull, -160 Sleepers, -10% Morale and an extra hunter. Detours and ☀️ Solar Charge let it catch up.`);

      if (this.Missions && typeof this.Missions.renderShipCalls === 'function') { try { this.Missions.renderShipCalls(); } catch (e) { console.warn('ship calls', e); } }
      const cs = document.getElementById('convoy-crew-strip');
      cs.innerHTML = r.crew.map(c => {
        const cid = cleanCrewId(c.id);
        const pId = this.getCrewPortraitId(c);
        const img = this.getImg(pId);
        const col = c.trust >= 78 ? '#34d399' : c.trust <= 35 ? '#f43f5e' : '#38bdf8';
        const stateTag = c.trust >= 80 ? '★' : c.trust <= 30 ? '⚠' : '';
        const hasChat = !!(this.Missions && typeof this.Missions.hasAvailableCrewChat === 'function' && this.Missions.hasAvailableCrewChat(cid));
        const lockedTxt = this.evolveAllowed(c, r) ? '★ within reach' : '★ not yet';
        const tipTxt = `${c.role} • Trust ${c.trust}/100 (${c.trust >= 80 ? '★ Cards Evolved' : c.trust <= 30 ? '⚠ Cards Fractured' : lockedTxt}) • ${this.bondHint(c, r)} • Traits: ${(c.traits || []).join(', ')}. Click chip for Cards • Click 💬 to talk privately.`.split('"').join('&quot;');

        return `<div class="crew-chip" data-action="inspect-crew" data-crew="${cid}" data-tip-title="${c.name}" data-tip="${tipTxt}">
          <img src="${img.src}" alt="${c.name}">
          <div>
            <div style="font-size:11.5px;font-weight:800;display:flex;align-items:center;gap:4px;">
              <span>${c.name.split(' ').slice(-1)[0]} ${stateTag}</span>
            </div>
            <div class="trust-bar"><div class="trust-fill" style="width:${c.trust}%;background:${col};"></div></div>
          </div>
          <button data-action="talk-crew" data-crew="${cid}" class="${hasChat ? 'btn-gold pulse-alert' : ''}" style="padding:3px 6px;font-size:10.5px;border-radius:6px;margin-left:2px;" title="Talk privately with ${c.name}">💬${hasChat ? '!' : ''}</button>
        </div>`;
      }).join('');
      this.updateNodePreview();
    },

    getReachableNodes() {
      const r = this.run;
      if (!r || !r.map) return [];
      if (!r.curNodeId) return r.map.nodes.filter(n => n.entry || n.col === 0).map(n => n.id);
      const cur = r.map.nodes.find(n => n.id === r.curNodeId);
      if (!cur) return [];
      /* v3.10: Long Jump — reach any star exactly two jumps away instead */
      if (this.ui.longJump && (r.longJumps || 0) > 0) {
        const byId = {}; r.map.nodes.forEach(x => { byId[x.id] = x; });
        const two = new Set();
        cur.edges.forEach(a => (byId[a] && byId[a].edges || []).forEach(b => { if (b !== cur.id && !cur.edges.includes(b)) two.add(b); }));
        return Array.from(two);
      }
      return cur.edges;
    },

    isHyperlane(a, b) {
      const hl = this.run && this.run.map && this.run.map.hyperlanes;
      return !!(hl && hl.some(([x, y]) => (x === a && y === b) || (x === b && y === a)));
    },

    /* v3.10: fuel a jump to this star costs (1 normal, 2 for hyperlanes and Long Jumps) */
    jumpFuelCost(targetId) {
      const r = this.run;
      if (!r || !r.curNodeId) return 1;
      if (this.ui.longJump && (r.longJumps || 0) > 0) return 2;
      return this.isHyperlane(r.curNodeId, targetId) ? 2 : 1;
    },

    /* ===== v3.10 HUNTER FLEET PACING — one source of truth for how far the wave moves =====
       kind: 'jump' | 'zero' (jumping on empty tanks) | 'drift'. After the wave sweeps the convoy it stalls for one
       step while it re-acquires the target (r.purgeGrace) — the window to break away. peek=true previews without
       consuming that grace. */
    purgeStep(kind = 'jump', peek = false) {
      const r = this.run;
      if (!r) return 0;
      if ((r.purgeGrace || 0) > 0) { if (!peek) r.purgeGrace -= 1; return 0; }
      const base = (this.BALANCE && this.BALANCE.purge) || { jump: 0.104, zero: 0.15, drift: 0.122 };
      return (base[kind] || base.jump) / ((r.map && r.map.len) || 1);
    },
    /* v3.10: tuning knobs, set from automated playtests (tools/sim.js) */
    BALANCE: {
      purge: { jump: 0.104, zero: 0.15, drift: 0.122 },
      enemy: { hpAct: [0.95, 1.05, 1.14], dmgAct: [1.0, 1.02, 1.1], hpCol: 0.07, dmgCol: 0.03, dmgDiff: 0.15, eliteHp: 1, bossHp: 1, eliteDmg: 1, bossDmg: 1.05 }
    },

    /* v3.8.3: which file versions are actually running — catches a browser serving old cached scripts */
    buildInfoHtml() {
      const want = (window.SB_EXPECTED_BUILD || this.BUILD);
      const mods = { core: this.BUILD, data: this.Data && this.Data.VERSION, combat: this.Combat && this.Combat.VERSION, missions: this.Missions && this.Missions.VERSION };
      const stale = want !== this.BUILD;
      return `<div style="font-size:10.5px;color:${stale ? '#fda4af' : '#64748b'};margin-bottom:8px;line-height:1.5;">
        BUILD ${want} • core ${mods.core} • data ${mods.data || '?'} • combat ${mods.combat || '?'} • missions ${mods.missions || '?'} • story ${(this.story && this.story.version) || '?'}
        ${stale ? '<br><strong>⚠ Your browser loaded old cached game files. Hard-refresh the page (Ctrl+Shift+R / Cmd+Shift+R).</strong>' : ''}
      </div>`;
    },

    /* ===== v3.9 BLACK-BOX MEMORY — logs are knowledge that survives Tachyon loops =====
       A story choice or event can require a log ({ requires: { logs: ['id-or-phrase'] } }). It matches a log id
       recorded with fx.logId, or any archived log whose text contains the phrase. Those options show a 📼 tag. */
    hasLog(key) {
      if (!key) return true;
      const a = this.state.archive || {};
      if (Array.isArray(a.logIds) && a.logIds.includes(key)) return true;
      const k = String(key).toLowerCase();
      return (a.unlockedLogs || []).some(t => String(t).toLowerCase().includes(k));
    },
    memoryTag(ch) {
      const mem = ch && ch.requires && Array.isArray(ch.requires.logs) && ch.requires.logs.length
        ? '<span style="color:#fbbf24;" data-tip-title="Archive Memory" data-tip="You only have this option because of something in your archive logs, maybe from an earlier run. Call it a hunch. It may never happened.">📼 </span>' : '';
      return this.voiceTag(ch) + mem;
    },
    /* v3.10: crew-voiced options — only offered because a certain officer (or trait) is aboard */
    traitHolder(trait, runRef) {
      const r = runRef || this.run;
      if (!r || !trait) return null;
      const norm = (t) => String(t || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
      const want = norm(trait);
      const storyCrew = (this.story && Array.isArray(this.story.crew)) ? this.story.crew : [];
      return (r.crew || []).find(c => {
        const tr = Array.isArray(c.traits) && c.traits.length ? c.traits : ((storyCrew.find(s => cleanCrewId(s.id) === cleanCrewId(c.id)) || {}).traits || []);
        return tr.some(t => norm(t) === want);
      }) || null;
    },
    voiceTag(ch) {
      if (!ch || !ch.voice || !this.run) return '';
      let off = null, why = '';
      if (String(ch.voice).indexOf('trait:') === 0) {
        const t = String(ch.voice).slice(6);
        off = this.traitHolder(t, this.run); why = `${t} trait`;
      } else {
        off = (this.run.crew || []).find(c => cleanCrewId(c.id) === cleanCrewId(ch.voice)); why = 'aboard';
      }
      if (!off) return '';
      const short = (SB.Cutscene && SB.Cutscene.shortNameOf) ? SB.Cutscene.shortNameOf(off) : (off.shortName || off.name || 'Officer');
      const nm = String(short).toUpperCase();
      return `<span class="pill" style="font-size:10.5px;padding:1px 7px;margin-right:5px;border-color:#a78bfa;color:#ddd6fe;" data-tip-title="🗣 ${nm}'s call" data-tip="This option only exists because ${short} is ${why === 'aboard' ? 'aboard' : 'aboard with the ' + why}. Taking it is siding with them — someone else may see it differently.">🗣 ${nm}</span>`;
    },

    /* v3.6: minimap of the whole act — viewport box, purge wave, ship and boss; tap to jump there */
    drawMiniMap(r, tSec) {
      const mm = document.getElementById('map-minimap');
      const wrap = document.getElementById('convoy-map-wrap');
      if (!mm || !wrap || !r || !r.map) return;
      const scrolls = wrap.scrollWidth > wrap.clientWidth + 4 || wrap.scrollHeight > wrap.clientHeight + 4;
      mm.style.display = scrolls ? 'block' : 'none';
      if (!scrolls) return;
      const ctx = mm.getContext('2d');
      const W = mm.width, H = mm.height, px = 6, py = 5;
      const P = (nx, ny) => ({ x: px + nx * (W - px * 2), y: py + ny * (H - py * 2) });
      ctx.clearRect(0, 0, W, H);
      const byId = {};
      r.map.nodes.forEach(n => { byId[n.id] = n; });
      ctx.strokeStyle = 'rgba(100,116,139,0.35)'; ctx.lineWidth = 0.8;
      r.map.nodes.forEach(n => (n.edges || []).forEach(eid => {
        if (n.id > eid || !byId[eid]) return;
        const a = P(n.nx, n.ny), b = P(byId[eid].nx, byId[eid].ny);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }));
      if (typeof r.purgeWave === 'number' && r.purgeWave > -0.1) {
        const fx = P(Math.max(0, r.purgeWave), 0).x;
        ctx.fillStyle = 'rgba(244,63,94,0.22)'; ctx.fillRect(0, 0, fx, H);
        ctx.strokeStyle = 'rgba(244,63,94,0.85)'; ctx.beginPath(); ctx.moveTo(fx, 0); ctx.lineTo(fx, H); ctx.stroke();
      }
      const typeCol = { combat: '#94a3b8', elite: '#f43f5e', boss: '#fbbf24', derelict: '#a78bfa', drydock: '#34d399', market: '#facc15', anomaly: '#38bdf8' };
      const visited = new Set(r.visited || []);
      r.map.nodes.forEach(n => {
        const p = P(n.nx, n.ny);
        ctx.fillStyle = visited.has(n.id) ? 'rgba(71,85,105,0.8)' : (typeCol[n.type] || '#94a3b8');
        ctx.beginPath(); ctx.arc(p.x, p.y, n.type === 'boss' ? 3.4 : 2.1, 0, Math.PI * 2); ctx.fill();
      });
      const cur = r.curNodeId && byId[r.curNodeId];
      if (cur) {
        const p = P(cur.nx, cur.ny);
        ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(p.x, p.y, 4 + Math.sin(tSec * 5) * 1.2, 0, Math.PI * 2); ctx.stroke();
      }
      /* viewport rectangle */
      const vx = wrap.scrollLeft / wrap.scrollWidth, vw = wrap.clientWidth / wrap.scrollWidth;
      const vy = wrap.scrollTop / wrap.scrollHeight, vh = Math.min(1, wrap.clientHeight / wrap.scrollHeight);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2;
      ctx.strokeRect(vx * W + 0.5, vy * H + 0.5, Math.max(6, vw * W - 1), Math.max(6, vh * H - 1));
    },

    scrollMapToShip() {
      const wrap = document.getElementById('convoy-map-wrap');
      const cv = document.getElementById('convoy-canvas');
      const r = this.run;
      if (!wrap || !cv || !r) return;
      const p = r.curNodeId && cv._posMap && cv._posMap[r.curNodeId];
      wrap.scrollTo({ left: p ? Math.max(0, p.x - wrap.clientWidth * 0.4) : 0, top: p ? Math.max(0, p.y - wrap.clientHeight * 0.5) : 0, behavior: 'smooth' });
    },

    /* v3.10: shortest number of jumps from the flagship to a star */
    hopsTo(targetId) {
      const r = this.run;
      if (!r || !r.map) return Infinity;
      const start = r.curNodeId;
      if (!start) {
        const t = r.map.nodes.find(n => n.id === targetId);
        if (t && t.entry) return 1;
      }
      const byId = {};
      r.map.nodes.forEach(n => { byId[n.id] = n; });
      const frontier = start ? [start] : r.map.nodes.filter(n => n.entry).map(n => n.id);
      const dist = {};
      frontier.forEach(id => { dist[id] = start ? 0 : 1; });
      for (let i = 0; i < frontier.length; i++) {
        const n = byId[frontier[i]];
        (n && n.edges || []).forEach(e => { if (dist[e] === undefined) { dist[e] = dist[n.id] + 1; frontier.push(e); } });
      }
      return dist[targetId] === undefined ? Infinity : dist[targetId];
    },

    nodeMeta(type) {
      const table = {
        combat: { icon: '⚔️', name: 'Hostile Sector Patrol', desc: 'Tactical 3km capital-ship duel. Salvage Credits, Fuel cells, and Ship Weapon Cards.' },
        elite: { icon: '💀', name: 'Concord Elite Hunter', desc: 'High-threat dreadnought ambush. Awards high Credits + an experimental Flagship Subsystem.' },
        derelict: { icon: '🛸', name: 'Derelict Hulk (Away Mission)', desc: 'Dispatch 1 Bridge Officer + Breaching Squads room-by-room to extract Fuel, logs, or stranded Officers.' },
        drydock: { icon: '🔧', name: 'Orbital Drydock Anchorage', desc: 'Repair 32% Flagship Hull, refine +2 Hyper-Fuel, or preview Side-by-Side Card+ Hardpoint Upgrades.' },
        market: { icon: '🛒', name: 'Syndicate Black Market', desc: 'Trade Credits for class weapon mounts, Subsystems, Fuel cells, or Hull Card Purge.' },
        anomaly: { icon: '❓', name: 'Subspace Signal Anomaly', desc: 'Story-web transmission with Bridge Officer Trust & Faction Alliance consequences.' },
        boss: { icon: '👑', name: 'Sector Warden (Boss)', desc: 'Massive blockade dreadnought guarding the hypergate to the next cosmic sector.' }
      };
      return table[type] || table.combat;
    },

    updateNodePreview() {
      const r = this.run;
      const box = document.getElementById('node-preview-text');
      const btn = document.getElementById('btn-jump');
      const resBtn = document.getElementById('btn-resume-enc');
      const drBtn = document.getElementById('btn-drift-scavenge');
      if (!box || !btn) return;
      if (!r || !r.map) { btn.disabled = true; return; }

      /* Active Paused Encounter Banner & Resume Lock */
      const enc = r.activeEncounter;
      const awayBoarded = !!(enc && enc.kind === 'away' && r.awaySave && r.awaySave.launched);
      if (resBtn) {
        if (enc) {
          resBtn.style.display = '';
          const labelMap = {
            away: r.awaySave && r.awaySave.launched ? `🛸 RESUME AWAY TEAM (RM ${(r.awaySave.roomIdx || 0) + 1})` : '🛸 RESUME DERELICT DISPATCH',
            anomaly: '📡 RESUME SIGNAL HAIL',
            drydock: '🔧 RESUME DRYDOCK',
            market: '🛒 RESUME MARKET'
          };
          resBtn.textContent = labelMap[enc.kind] || '🛸 RESUME ENCOUNTER';
        } else {
          resBtn.style.display = 'none';
        }
      }
      if (drBtn) {
        drBtn.style.display = r.curNodeId ? '' : 'none';
        drBtn.disabled = awayBoarded;
      }
      const ljBtn = document.getElementById('btn-long-jump');
      if (ljBtn) {
        const charges = r.longJumps || 0;
        ljBtn.style.display = r.curNodeId && charges > 0 ? '' : 'none';
        if (!charges) this.ui.longJump = false;
        ljBtn.className = this.ui.longJump ? 'btn-gold pulse-alert' : '';
        ljBtn.textContent = this.ui.longJump ? `⏭ LONG JUMP ON (${charges}) — pick a star` : `⏭ LONG JUMP (${charges})`;
        ljBtn.disabled = awayBoarded;
      }

      if (awayBoarded) {
        box.innerHTML = `<strong style="color:var(--gold);">⏸ AWAY TEAM CURRENTLY ABOARD DERELICT (${enc.title || 'HULK'})</strong> — Hyperdrive locked until your boarding shuttle extracts. Click <strong>🛸 RESUME AWAY TEAM</strong> to continue.`;
        btn.disabled = true;
        return;
      }

      /* Hover Preview for Drift & Scavenge */
      if (this.ui.hoverDrift && r.curNodeId) {
        const cur = r.map.nodes.find(x => x.id === r.curNodeId);
        const nextPurge = (r.purgeWave || -0.14) + this.purgeStep('drift', true);
        const willCatch = cur && (cur.nx <= purgeFrontAtY(nextPurge, cur.ny) + 0.008);
        box.innerHTML = `<strong style="color:var(--emerald);">☀️ SOLAR CHARGE AT ${(cur && cur.starName || 'CURRENT STAR').toUpperCase()}</strong> — Unfurl the solar sails: the sun's flare wind charges <strong>+2 ⛽ Fuel</strong> and drones weld <strong>+5 ❤️ Hull</strong> while you hold position for 1 cycle. ` +
          (willCatch
            ? `<strong style="color:var(--red);">[🚨 DANGER: HUNTER FLEET WILL CATCH YOU (-14 ❤️, -160 🧬 &amp; HUNTER AMBUSH!)]</strong>`
            : `<span style="color:var(--cyan);">[The Hunter Fleet advances one step and stays astern.]</span>`);
        return;
      }

      if (!this.ui.selNodeId && this.ui.scoutNodeId) {
        const sn = r.map.nodes.find(x => x.id === this.ui.scoutNodeId);
        if (sn) {
          const sm = this.nodeMeta(sn.type);
          const hops = this.hopsTo(sn.id);
          const inPurgeNow = sn.nx <= purgeFrontAtY(r.purgeWave, sn.ny) + 0.008;
          const visited = r.visited.includes(sn.id);
          box.innerHTML = `<strong style="color:#e2e8f0;">🔭 SCOUTED: ${sm.icon} ${sn.starName} — ${sm.name}</strong> ` +
            `<span class="pill" style="font-size:10.5px;">${visited ? '✓ already visited' : hops === Infinity ? 'no route from here' : hops === 1 ? '1 jump away' : hops + ' jumps away'}</span>` +
            (inPurgeNow ? ` <span class="pill danger" style="font-size:10.5px;">🚨 inside the Hunter Fleet</span>` : '') +
            `<br><span style="color:#cbd5e1;">${sm.desc}</span> <span style="color:var(--muted);">Tap a cyan star next to you to plot a jump.</span>`;
          btn.disabled = true;
          return;
        }
      }
      if (!this.ui.selNodeId) {
        if (enc) {
          box.innerHTML = `<strong style="color:var(--gold);">⏸ PAUSED AT CURRENT STAR: ${enc.title || enc.kind.toUpperCase()}</strong> — Click <strong>${resBtn ? resBtn.textContent : 'RESUME'}</strong> to return, or select a connected star lane ahead.`;
        } else {
          box.innerHTML = 'Select any connected cyan beacon in the Star-Web to preview threat telemetry &amp; Hunter Fleet projection — or use <strong>☀️ SOLAR CHARGE (+2 ⛽)</strong> if fuel runs low.';
        }
        btn.disabled = true;
        return;
      }

      const n = r.map.nodes.find(x => x.id === this.ui.selNodeId);
      if (!n) { btn.disabled = true; return; }
      const m = this.nodeMeta(n.type);
      const isVisited = r.visited.includes(n.id);
      const jCost = this.jumpFuelCost(n.id);
      const purgeStep = this.purgeStep(r.fuel >= jCost ? 'jump' : 'zero', true);
      const nextPurge = (!r.curNodeId ? -0.02 : (r.purgeWave + purgeStep));
      const willCatch = n.nx <= purgeFrontAtY(nextPurge, n.ny) + 0.008;

      const fuelWarn = r.fuel < jCost
        ? ` <strong style="color:var(--red);">[⚠️ 0-FUEL REACTOR OVERLOAD: -16 ❤️ HULL, -140 🧬 SLEEPERS, -14% MORALE &amp; +2 OVERHEAT CARDS!]</strong>`
        : '';
      const purgeWarn = willCatch
        ? ` <strong style="color:var(--red);">[🚨 HUNTER FLEET OVERTAKE: -14 ❤️ HULL, -160 🧬 SLEEPERS &amp; HUNTER INTERCEPT!]</strong>`
        : '';
      const visNote = isVisited
        ? ' <span style="color:#94a3b8;">(Secured Transit Waypoint — already cleared unless overtaken by Hunter Fleet)</span>'
        : '';

      const laneNote = this.ui.longJump && (r.longJumps || 0) > 0
        ? ' <span style="color:#fde68a;">[⏭ LONG JUMP: skips a stop; the Hunter Fleet advances only one step.]</span>'
        : this.isHyperlane(r.curNodeId, n.id) ? ' <span style="color:#fde68a;">[✦ HYPERLANE: skips a column of stars for 2 ⛽; the Hunter Fleet advances only one step.]</span>' : '';
      const graceNote = (r.purgeGrace || 0) > 0 ? ' <span style="color:#6ee7b7;">[The Hunter Fleet is re-acquiring you — it won\'t advance on this jump. Break away!]</span>' : '';
      box.innerHTML = `<strong style="color:var(--gold);">${m.icon} ${(n.starName || 'STAR').toUpperCase()} — ${m.name.toUpperCase()}</strong>: ${isVisited ? 'Transit corridor open.' : m.desc}${visNote}${laneNote}${graceNote}${fuelWarn}${purgeWarn}`;
      btn.disabled = false;
      btn.className = r.fuel >= jCost ? 'btn-cyan' : 'btn-red pulse-alert';
      btn.textContent = r.fuel >= jCost ? `⚡ JUMP (-${jCost} ⛽)` : `🔥 0-FUEL BURN (-16 ❤️)`;
    },

    drawConvoyMap(tSec = performance.now() * 0.001) {
      const r = this.run;
      const cv = document.getElementById('convoy-canvas');
      if (!r || !cv || !r.map) return;
      this.healRunMap(r);
      this.ensureStarWebCoords(r.map, r);

      const wrap = document.getElementById('convoy-map-wrap');
      /* v3.5: long charts render wider than the screen (drag or scroll sideways); old maps keep their size */
      const mapLen = r.map.len || 1;
      /* v3.6: zoom levels — FIT (whole act on screen), 1× (default), 1.35× (closer, scrolls both ways) */
      const zoom = this.state.mapZoom || '1';
      const zMul = zoom === 'fit' ? 1 / mapLen : zoom === '1.35' ? 1.35 : 1;
      const h = Math.round(Math.max(380, wrap.clientHeight) * (zoom === '1.35' ? 1.35 : 1));
      const w = Math.round(Math.max(780, wrap.clientWidth) * mapLen * zMul);
      const zl = document.getElementById('map-zoom-label');
      if (zl) zl.textContent = zoom === 'fit' ? 'FIT' : zoom === '1.35' ? '1.35×' : '1×';
      if (cv.width !== w || cv.height !== h) {
        cv.width = w; cv.height = h;
        cv.style.width = w + 'px'; cv.style.height = h + 'px';
        this.ui._mapScrollKey = null;
      }
      const ctx = cv.getContext('2d');

      this.drawParallaxSpace(ctx, w, h, tSec, `bg_act${r.act}`, `planet_act${r.act}`, { bgAlpha: 0.44, planetAlpha: 0.52, planetScale: 0.50, sceneMode: 'space' });

      const padX = 52, padY = 34;
      const spanW = w - padX * 2, spanH = h - padY * 2;
      const toScreen = (nx, ny) => ({ x: padX + nx * spanW, y: padY + ny * spanH });
      this.drawMapFeatures(ctx, r.map, toScreen, w, h, spanW, spanH, tSec);

      /* 1. Curved Hunter Fleet Shockfront & Next-Cycle Projection Line */
      const pWave = typeof r.purgeWave === 'number' ? r.purgeWave : -0.14;
      if (pWave > -0.06) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (let sy = 0; sy <= h; sy += 16) {
          const ny = Math.max(0, Math.min(1, (sy - padY) / spanH));
          const fx = padX + purgeFrontAtY(pWave, ny) * spanW + Math.sin(tSec * 2.6 + sy * 0.04) * 4;
          ctx.lineTo(Math.max(0, fx), sy);
        }
        ctx.lineTo(0, h);
        ctx.closePath();
        const maxFx = Math.max(40, padX + pWave * spanW);
        const pg = ctx.createLinearGradient(0, 0, maxFx, 0);
        pg.addColorStop(0, 'rgba(190, 18, 60, 0.44)');
        pg.addColorStop(0.75, 'rgba(225, 29, 72, 0.20)');
        pg.addColorStop(1, 'rgba(244, 63, 94, 0.04)');
        ctx.fillStyle = pg;
        ctx.fill();

        ctx.strokeStyle = 'rgba(244, 63, 94, 0.92)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let sy = 0; sy <= h; sy += 14) {
          const ny = Math.max(0, Math.min(1, (sy - padY) / spanH));
          const fx = padX + purgeFrontAtY(pWave, ny) * spanW + Math.sin(tSec * 2.6 + sy * 0.04) * 4;
          if (sy === 0) ctx.moveTo(fx, sy); else ctx.lineTo(fx, sy);
        }
        ctx.stroke();

        ctx.fillStyle = '#fda4af';
        ctx.font = '800 10px -apple-system, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('🚨 HUNTER FLEET', Math.max(8, maxFx - 135), 18);
        ctx.restore();
      }

      /* Next-Jump / Drift Purge Projection Line when a target star or Drift is previewed */
      if (this.ui.selNodeId || this.ui.hoverDrift) {
        const projStep = this.ui.hoverDrift ? this.purgeStep('drift', true) : this.purgeStep(r.fuel >= this.jumpFuelCost(this.ui.selNodeId) ? 'jump' : 'zero', true);
        const nextWave = !r.curNodeId && !this.ui.hoverDrift ? -0.02 : (pWave + projStep);
        if (nextWave > -0.02) {
          ctx.save();
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.52)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          for (let sy = 0; sy <= h; sy += 18) {
            const ny = Math.max(0, Math.min(1, (sy - padY) / spanH));
            const fx = padX + purgeFrontAtY(nextWave, ny) * spanW;
            if (sy === 0) ctx.moveTo(fx, sy); else ctx.lineTo(fx, sy);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(253, 164, 175, 0.78)';
          ctx.font = '700 9.5px -apple-system, sans-serif';
          ctx.fillText('NEXT PURGE LINE', Math.max(8, padX + nextWave * spanW + 6), h - 10);
          ctx.restore();
        }
      }

      /* 2. Astrogation Web Jump Lanes (Deduplicated Undirected Pairs) */
      const reach = this.getReachableNodes();
      const posMap = {};
      r.map.nodes.forEach(n => { posMap[n.id] = toScreen(n.nx, n.ny); });

      const drawnPairs = new Set();
      r.map.nodes.forEach(n => {
        const p1 = posMap[n.id];
        (n.edges || []).forEach(eid => {
          const pairKey = n.id < eid ? `${n.id}|${eid}` : `${eid}|${n.id}`;
          if (drawnPairs.has(pairKey)) return;
          drawnPairs.add(pairKey);
          const p2 = posMap[eid];
          if (!p2) return;

          const isFromCur = (r.curNodeId === n.id && reach.includes(eid)) || (r.curNodeId === eid && reach.includes(n.id));
          const isSelectedLane = isFromCur && (this.ui.selNodeId === eid || this.ui.selNodeId === n.id);
          const bothVisited = r.visited.includes(n.id) && r.visited.includes(eid);

          if (this.isHyperlane(n.id, eid)) {
            /* v3.10: hyperlane — a bowed, dashed gold lane */
            const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
            const dxl = p2.x - p1.x, dyl = p2.y - p1.y, L2 = Math.hypot(dxl, dyl) || 1;
            const bow = Math.min(46, L2 * 0.16) * (my < h / 2 ? -1 : 1);
            const qx = mx + (-dyl / L2) * bow, qy = my + (dxl / L2) * bow;
            ctx.save();
            ctx.setLineDash([3, 7]);
            ctx.lineDashOffset = -tSec * (isFromCur ? 30 : 10);
            ctx.strokeStyle = isSelectedLane ? '#fde047' : isFromCur ? 'rgba(250, 204, 21, 0.95)' : bothVisited ? 'rgba(52, 211, 153, 0.42)' : 'rgba(250, 204, 21, 0.42)';
            ctx.lineWidth = isSelectedLane ? 3.2 : isFromCur ? 2.6 : 1.6;
            ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.quadraticCurveTo(qx, qy, p2.x, p2.y); ctx.stroke();
            if (isFromCur || isSelectedLane) {
              ctx.setLineDash([]);
              ctx.font = '800 9px -apple-system, sans-serif'; ctx.textAlign = 'center';
              ctx.fillStyle = '#fde68a';
              ctx.fillText('HYPERLANE −2⛽', (mx + qx) / 2, (my + qy) / 2 - 4);
            }
            ctx.restore();
            return;
          }

          ctx.save();
          if (isSelectedLane) {
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 3.0;
            ctx.setLineDash([8, 5]);
            ctx.lineDashOffset = -tSec * 26;
          } else if (isFromCur) {
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.86)';
            ctx.lineWidth = 2.3;
          } else if (bothVisited) {
            ctx.strokeStyle = 'rgba(52, 211, 153, 0.36)';
            ctx.lineWidth = 1.7;
          } else {
            /* v3.4 act-themed idle lanes: Rim slate • Graveyard violet • Dyson gold */
            ctx.strokeStyle = r.act === 2 ? 'rgba(167, 139, 250, 0.26)' : r.act === 3 ? 'rgba(251, 191, 36, 0.24)' : 'rgba(148, 163, 184, 0.22)';
            ctx.lineWidth = 1.25;
          }
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
          ctx.restore();
        });
      });

      /* 3. Star-Web Beacons, Callsigns, Purge Overtake Rings & Orbiting Flagship */
      const pulse = Math.sin(tSec * 4.2) * 2.2;
      const unfinishedNode = this.unfinishedFightNode(r);
      const unfinishedId = unfinishedNode ? unfinishedNode.id : null;
      r.map.nodes.forEach(n => {
        const p = posMap[n.id];
        const isCur = r.curNodeId === n.id;
        const isReach = reach.includes(n.id);
        const isSel = this.ui.selNodeId === n.id;
        const isVis = r.visited.includes(n.id);
        const inPurge = n.nx <= purgeFrontAtY(pWave, n.ny) + 0.008;
        const rad = (n.type === 'boss' ? 26 : 19) + (isReach ? pulse * 0.45 : 0);

        if (this.ui.scoutNodeId === n.id && !isReach) {
          ctx.save();
          ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(226,232,240,0.85)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(p.x, p.y, rad + 7, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        if (isReach || isSel || isCur) {
          ctx.beginPath(); ctx.arc(p.x, p.y, rad + 6, 0, Math.PI * 2);
          ctx.fillStyle = isSel ? 'rgba(251,191,36,0.24)' : isCur ? 'rgba(52,211,153,0.20)' : 'rgba(56,189,248,0.16)';
          ctx.fill();
        }

        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fillStyle = inPurge ? '#4c0519' : isSel ? '#78350f' : isCur ? '#0c4a6e' : isReach ? '#132a4a' : '#091224';
        ctx.fill();
        ctx.lineWidth = isSel || isCur ? 3 : isReach ? 2.2 : 1.3;
        ctx.strokeStyle = isSel ? '#fbbf24' : isCur ? '#34d399' : inPurge ? '#f43f5e' : isReach ? '#38bdf8' : isVis ? 'rgba(52,211,153,0.48)' : 'rgba(148,163,184,0.28)';
        ctx.stroke();

        ctx.font = `${n.type === 'boss' ? 17 : 13.5}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = isReach || isCur || !isVis ? '#fff' : 'rgba(167,243,208,0.55)';
        ctx.fillText(isVis && !isCur && !inPurge ? '✓' : this.nodeMeta(n.type).icon, p.x, p.y + 1);

        /* Subtle Star System Name Label */
        if (n.starName) {
          ctx.font = '700 9px -apple-system, sans-serif';
          ctx.fillStyle = isSel ? '#fde68a' : isReach ? '#bae6fd' : 'rgba(148,163,184,0.68)';
          ctx.fillText(n.starName, p.x, p.y + rad + 10);
        }

        if (isCur && unfinishedId === n.id) {
          ctx.save();
          ctx.font = '800 9.5px -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = `rgba(254, 205, 211, ${0.75 + Math.sin(tSec * 5) * 0.25})`;
          ctx.fillText('⚔ UNFINISHED — TAP TO ENGAGE', p.x, p.y + rad + 22);
          ctx.restore();
        }
        if (isCur) {
          const sImg = this.getImg(r.sprite);
          const rig = this.assets.rigs && this.assets.rigs[r.sprite];
          drawImageContain(ctx, sImg, p.x, p.y - rad - 13, 54, 28, { flipX: !!(rig && rig.flipX) });
        }
      });
      cv._posMap = posMap;
      this.drawMiniMap(r, tSec);
      /* v3.5: keep the flagship in view on long charts (re-centres after each jump, not while you pan) */
      const scrollKey = `${r.act}|${r.curNodeId || 'start'}|${w}`;
      if (this.ui._mapScrollKey !== scrollKey && wrap.clientWidth > 0) {
        this.ui._mapScrollKey = scrollKey;
        const curP = r.curNodeId && posMap[r.curNodeId];
        wrap.scrollLeft = curP ? Math.max(0, curP.x - wrap.clientWidth * 0.32) : 0;
      }
    },

    /* HOLD POSITION TO REFINE +2 HYPER-FUEL WHILE THE HUNTER FLEET ADVANCES */
    driftAndScavenge() {
      const r = this.run;
      if (!r || !r.curNodeId) return;
      if (r.activeEncounter && r.activeEncounter.kind === 'away' && r.awaySave && r.awaySave.launched) {
        this.resumeActiveEncounter();
        return;
      }

      const curNode = r.map.nodes.find(n => n.id === r.curNodeId);
      AudioEngine.playSfx('confirm');
      r.fuel += 2;
      const hullWeld = Math.min(r.maxHull - r.hull, 5);
      r.hull += hullWeld;
      r.jumpsInAct += 1;
      r.jumpsTotal = (r.jumpsTotal || 0) + 1;
      r.purgeWave = (typeof r.purgeWave === 'number' ? r.purgeWave : -0.14) + this.purgeStep('drift');
      r.purgeCol = Math.round(r.purgeWave * 9);

      const caught = curNode && (curNode.nx <= purgeFrontAtY(r.purgeWave, curNode.ny) + 0.008);
      let purgeMsg = '';
      if (caught) {
        r.purgeGrace = 1;
        r.hull -= 14;
        r.souls = Math.max(0, r.souls - 160);
        r.morale = Math.max(5, r.morale - 10);
        purgeMsg = `<div class="kw-box" style="border-left-color:var(--red);color:#fecdd3;margin-top:8px;"><strong>🚨 CAUGHT BY THE HUNTER FLEET!</strong> The hunter squadron caught up and opened fire on the convoy (-14 Hull, -160 Sleepers, -10% Morale) and a Concord Hunter detachment is locking onto our drives!</div>`;
      }

      this.saveAll();
      this.renderConvoyHUD();
      this.drawConvoyMap();

      if (r.hull <= 0) {
        if (this.Combat && typeof this.Combat.triggerDefeat === 'function') this.Combat.triggerDefeat();
        return;
      }
      /* v3.10.4: drifting also lets time pass aboard */
      if (this.Missions && typeof this.Missions.neglectTick === 'function' && !this._driftNeglectDone) {
        this._driftNeglectDone = true;
        return this.Missions.neglectTick(() => { this._driftResume = { caught, purgeMsg, hullWeld, curNode }; this.finishDrift(); });
      }
      this._driftResume = { caught, purgeMsg, hullWeld, curNode };
      this.finishDrift();
    },

    finishDrift() {
      const r = this.run;
      this._driftNeglectDone = false;
      if (!r || !this._driftResume) return;
      const { caught, purgeMsg, hullWeld, curNode } = this._driftResume;
      this._driftResume = null;
      if (r.hull <= 0) return;

      if (caught && this.Combat && typeof this.Combat.startEncounter === 'function') {
        const ambushIds = r.act >= 2 ? ['e2_navy_frigate', 'dr_archon_node'] : ['e1_picket', 'dr_archon_node'];
        this.openModal('BUSSARD FUEL SCOOP // PURGE HUNTER INTERCEPT!', `
          <p style="font-size:12.5px;line-height:1.5;color:#e2e8f0;">The solar sails drank in the starlight: <strong>+2 ⛽ Fuel</strong>${hullWeld > 0 ? ` and welded <strong>+${hullWeld} Hull HP</strong>` : ''}—but holding position allowed the Archon Purge Front to overtake <strong>${curNode.starName}</strong>!</p>
          ${purgeMsg}
        `, `<span></span><button data-action="launch-purge-ambush" class="btn-red">⚔️ MAN BATTERIES (PURGE AMBUSH)</button>`, { lockClose: true });
        this._pendingPurgeAmbush = { bgId: curNode ? curNode.bgId : ('bg_act' + r.act), enemies: ambushIds };
        return;
      }

      this.openModal(`☀️ SOLAR CHARGE COMPLETE // ${(curNode && curNode.starName || 'SECTOR').toUpperCase()}`, `
        <div class="card-box" style="border-color:var(--emerald);">
          <strong style="color:var(--emerald);font-size:13px;">+2 ⛽ HYPER-FUEL REFINED${hullWeld > 0 ? ` • +${hullWeld} ❤️ HULL REPAIRED` : ''}</strong>
          <p style="font-size:12.5px;color:#cbd5e1;margin-top:6px;line-height:1.48;">The sails charged the fuel cells while the Hunter Fleet closed to <strong>${this.getPurgeLeadPercent(r)}%</strong> astern.</p>
        </div>
      `, `<span></span><button data-action="close-modal" class="btn-cyan">CONTINUE ASTROGATION →</button>`);
    },

    engageNodeJump() {
      const r = this.run;
      if (!r || !this.ui.selNodeId) return;

      /* Prevent accidental loss of an active paused encounter when jumping away */
      if (r.activeEncounter) {
        const kind = r.activeEncounter.kind;
        if (kind === 'away' && r.awaySave && r.awaySave.launched) {
          this.resumeActiveEncounter();
          return;
        }
        const label = r.activeEncounter.title || kind.toUpperCase();
        if (!confirm(`Leave ${label} at your current star without completing it?`)) {
          this.resumeActiveEncounter();
          return;
        }
        r.activeEncounter = null;
        r.awaySave = null;
        if (this.Missions) this.Missions.away = null;
      }

      const node = r.map.nodes.find(n => n.id === this.ui.selNodeId);
      if (!node) return;

      const wasVisited = r.visited.includes(node.id);
      const fuelCost = this.jumpFuelCost(node.id);
      const usedLongJump = !!(this.ui.longJump && (r.longJumps || 0) > 0 && r.curNodeId);
      if (usedLongJump) r.longJumps -= 1;
      this.ui.longJump = false;
      const isZeroFuel = r.fuel < fuelCost;

      if (!isZeroFuel) {
        r.fuel -= fuelCost;
      } else {
        r.fuel = 0;
        /* HARSH ZERO-FUEL REACTOR OVERLOAD PENALTY */
        r.hull -= 16;
        r.souls = Math.max(0, r.souls - 140);
        r.morale = Math.max(5, r.morale - 14);
        r.pendingHazards = (r.pendingHazards || []).concat(['st_overheat', 'st_overheat']);
        (r.crew || []).forEach(c => {
          c.trust = Math.max(0, c.trust - 5);
          c.cardState = c.trust >= 80 ? 'evolved' : c.trust <= 30 ? 'corrupted' : 'normal';
        });
      }

      const firstJump = !r.curNodeId;
      r.curNodeId = node.id;
      r.col = node.col;
      if (!wasVisited) r.visited.push(node.id);
      r.jumpsInAct += 1;
      r.jumpsTotal = (r.jumpsTotal || 0) + 1;

      r.purgeWave = firstJump ? -0.02 : ((typeof r.purgeWave === 'number' ? r.purgeWave : -0.14) + this.purgeStep(isZeroFuel ? 'zero' : 'jump'));
      r.purgeCol = Math.round(r.purgeWave * 9);

      const caughtByPurge = node.nx <= purgeFrontAtY(r.purgeWave, node.ny) + 0.008;
      if (caughtByPurge) {
        r.purgeGrace = 1; /* v3.10: the wave stalls one step after sweeping you — break away */
        r.souls = Math.max(0, r.souls - 160);
        r.hull -= 14;
        r.morale = Math.max(5, r.morale - 10);
      }

      this.ui.selNodeId = null; this.ui.scoutNodeId = null;
      r.pendingRoute = { nodeId: node.id, caughtByPurge, wasVisited, isZeroFuel };
      this.saveAll();

      const m = this.nodeMeta(node.type);
      const banner = `${(node.starName || 'SECTOR').toUpperCase()} // ${wasVisited ? 'TRANSIT CORRIDOR' : m.name.toUpperCase()}`;

      this.warpTo(banner, () => {
        this.renderConvoyHUD();
        this.drawConvoyMap();
        if (r.hull <= 0) {
          if (this.Combat && typeof this.Combat.triggerDefeat === 'function') this.Combat.triggerDefeat();
          return;
        }
        /* v3.10.4: anything you ignored aboard catches up with you first */
        const go = () => this.routeEncounter(node, caughtByPurge, wasVisited, isZeroFuel);
        if (this.Missions && typeof this.Missions.neglectTick === 'function') this.Missions.neglectTick(go); else go();
      }, { shipSprite: r.sprite, emergency: isZeroFuel });
    },

    routeEncounter(node, caughtByPurge, wasVisited = false, wasZeroFuel = false) {
      const r = this.run;
      if (!r) return;
      if (r.pendingRoute) { r.pendingRoute = null; this.saveAll(); }

      /* Sector Wardens can never be skipped as a "cleared" transit waypoint */
      if (node.type === 'boss') wasVisited = false;

      /* Revisiting an already-cleared star: safe transit waypoint UNLESS overtaken by the Hunter Fleet! */
      if (wasVisited) {
        if (caughtByPurge && this.Combat && typeof this.Combat.startEncounter === 'function') {
          const ambushIds = r.act >= 2 ? ['e2_navy_frigate', 'dr_archon_node'] : ['e1_picket', 'dr_archon_node'];
          this.Combat.startEncounter('combat', node.bgId, true, ambushIds);
        } else if (wasZeroFuel) {
          this.openModal('ZERO-FUEL OVERLOAD TRANSIT // REACTOR SCORCHED', `
            <div class="kw-box" style="border-left-color:var(--red);color:#fecdd3;">
              <strong>⚠️ ZERO-FUEL REACTOR BURN:</strong> Emergency jump without deuterium cost <strong>-16 Flagship Hull</strong>, <strong>-140 Sleepers</strong>, <strong>-14% Morale</strong>, <strong>-5 All Crew Trust</strong>, and queued <strong>2 Reactor Overheat</strong> cards into your next battle. Use <strong>⏳ DRIFT &amp; SCAVENGE (+2 ⛽)</strong> or visit a Drydock/Market to refuel!
            </div>
          `, `<span></span><button data-action="close-modal" class="btn-cyan">ACKNOWLEDGE</button>`);
        }
        return;
      }

      if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
        if (this.Combat && typeof this.Combat.startEncounter === 'function') {
          this.Combat.startEncounter(node.type, node.bgId, caughtByPurge);
        }
      } else if (this.Missions && typeof this.Missions.openNode === 'function') {
        this.Missions.openNode(node, caughtByPurge);
      }
    },

    /* ===== v3.8 BOND TRACK — loyalty is a narrative minigame you earn over the whole run =====
       Every officer has a count of SHARED MOMENTS (r.bonds[id]): each personal talk, each scene with
       two officers (both count), each personal event or deck scene where they are the one involved.
       Trust can only rise to 62 + 3 per shared moment (max 79) until ★ is allowed:
         • Act III, after 5+ shared moments                       → no limit, ★ possible
         • Act II, after 8+ shared moments, if nobody else has ★ yet (one early bloomer per run)
         • in Act III: 5+, plus 1 more for every other officer already ★ (focus one and the others slow down)
       Existing trust is never lowered by the ceiling; it only stops further gains. */
    bondCount(off, r = this.run) {
      if (!off || !r) return 0;
      return ((r.bonds || {})[cleanCrewId(off.id)]) || 0;
    },
    bondNeed(off, r = this.run) {
      const act = r.act || 1, cid = cleanCrewId(off.id);
      const early = r.earlyEvolver && r.earlyEvolver !== cid;
      const othersEvolved = (r.crew || []).filter(c => cleanCrewId(c.id) !== cid && c.cardState === 'evolved').length;
      if (act >= 3) return 5 + othersEvolved;
      if (act === 2) return (early || othersEvolved) ? Infinity : 8;
      return Infinity;
    },
    evolveAllowed(off, r = this.run) {
      if (!off || !r) return true;
      return this.bondCount(off, r) >= this.bondNeed(off, r);
    },
    trustCeiling(off, r = this.run) {
      if (!off || !r) return 100;
      if (this.evolveAllowed(off, r)) return 100;
      return Math.min(79, 62 + 3 * this.bondCount(off, r));
    },
    /* Records a shared moment (once per scene id). Returns true when it counted. */
    addBond(cid, sceneId, r = this.run) {
      if (!r || !cid) return false;
      cid = cleanCrewId(cid);
      if (!(r.crew || []).some(c => cleanCrewId(c.id) === cid)) return false;
      r.bonds = r.bonds || {};
      r.bondSeen = r.bondSeen || {};
      const key = cid + '|' + (sceneId || ('m' + Date.now()));
      if (r.bondSeen[key]) return false;
      r.bondSeen[key] = 1;
      r.bonds[cid] = (r.bonds[cid] || 0) + 1;
      return true;
    },
    /* Applies a trust change through the bond ceiling. Returns the delta that actually landed. */
    applyTrustDelta(off, delta, r = this.run) {
      if (!off || !delta) return 0;
      const before = off.trust;
      if (delta > 0) {
        const cap = Math.max(this.trustCeiling(off, r), before);
        off.trust = Math.min(100, cap, before + delta);
      } else {
        off.trust = Math.max(0, before + delta);
      }
      if (off.trust >= 80 && before < 80 && (r.act || 1) < 3 && !r.earlyEvolver) r.earlyEvolver = cleanCrewId(off.id);
      return off.trust - before;
    },
    /* Qualitative only — the player feels the relationship instead of reading a meter */
    bondHint(off, r = this.run) {
      if (!off || !r) return '';
      if (off.cardState === 'evolved') return 'Bonded for life.';
      const n = this.bondCount(off, r);
      const know = n <= 1 ? 'You barely know them yet.' : n <= 3 ? 'They are starting to open up to you.' : n <= 5 ? 'There is real history between you now.' : 'You have been through a lot together.';
      if (this.evolveAllowed(off, r)) return know + ' Ready to follow you anywhere, if you keep earning it.';
      if (off.trust < this.trustCeiling(off, r)) return know;
      if ((r.act || 1) < 2) return know + ' Some loyalties take time.';
      if (r.earlyEvolver && r.earlyEvolver !== cleanCrewId(off.id) && (r.act || 1) === 2) return know + ' Your attention has been with someone else.';
      return know + ' Trust like this only grows through what you go through together.';
    },
    /* v3.8: choices show what you can SEE (fuel, hull, souls, credits, morale, a fight) — never how an officer
       will feel, which faction will remember, what card you'll earn, or what story it unlocks */
    hideTrustPreview(preview) { return this.cleanPreview(preview); },
    cleanPreview(preview) {
      if (!preview) return '';
      const hidden = /trust|\brep\b|reputation|standing|archive|\blog\b|unlock|ending|continue|→|^gain\s|\bflag\b|evolve|fracture|bond|vertrauen|ruf\b|archiv|freischalt|schalte|\bende\b|^erhalte\s|^erlerne\s|bindung|entwickel|zerbr/i; /* v3.12: German terms too */
      return String(preview).split('•').map(x => x.trim()).filter(x => x && !hidden.test(x)).join(' • ');
    },
    toast(html, ms = 4200) {
      let el = document.getElementById('sb-toast');
      if (!el) {
        el = document.createElement('div');
        el.id = 'sb-toast';
        el.style.cssText = 'position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:9000;max-width:min(92vw,520px);padding:9px 14px;border-radius:10px;background:rgba(6,13,26,0.95);border:1px solid rgba(251,191,36,0.6);color:#fef3c7;font-size:12.5px;box-shadow:0 8px 26px rgba(0,0,0,0.6);transition:opacity .35s;pointer-events:none;';
        document.body.appendChild(el);
      }
      el.innerHTML = html;
      el.style.opacity = '1';
      clearTimeout(this._toastT);
      this._toastT = setTimeout(() => { el.style.opacity = '0'; }, ms);
    },

    /* v3.5: a combat star you are parked on whose fight was never won (e.g. app closed mid-fight on an older build) */
    unfinishedFightNode(r = this.run) {
      if (!r || !r.map || !r.curNodeId || r.battleSave || r.activeEncounter || r.pendingRoute) return null;
      if (!Array.isArray(r.cleared)) return null;
      const node = r.map.nodes.find(n => n.id === r.curNodeId);
      if (!node || !['combat', 'elite', 'boss'].includes(node.type)) return null;
      return r.cleared.includes(node.id) ? null : node;
    },

    offerUnfinishedFight() {
      const node = this.unfinishedFightNode();
      if (!node) return false;
      const kind = node.type === 'boss' ? 'Sector Warden' : node.type === 'elite' ? 'Elite' : 'hostile';
      this.openModal(`⚔️ UNFINISHED FIGHT // ${(node.starName || 'SECTOR').toUpperCase()}`, `
        <p style="font-size:13px;line-height:1.55;color:#e2e8f0;">The ${kind} fleet at <strong>${node.starName}</strong> was never defeated — the game was closed before the fight ended. Engage it now to finish the fight and earn its salvage, or leave it and keep flying.</p>
      `, `<button data-action="close-modal">LATER</button><button data-action="engage-unfinished" class="btn-red">⚔️ ENGAGE</button>`);
      return true;
    },

    resumeActiveEncounter() {
      const r = this.run;
      if (!r || !r.activeEncounter || !this.Missions) return;
      AudioEngine.playSfx('ui');
      if (typeof this.Missions.resumeEncounter === 'function') {
        this.Missions.resumeEncounter();
      }
    },

    /* MODAL HOST WITH CUSTOM CLOSE/PAUSE HOOKS & CLOSE-LOCK SUPPORT */
    openModal(title, bodyHtml, footerHtml = '', opts = {}) {
      if (typeof this.hideTip === 'function') this.hideTip();
      document.getElementById('modal-title').textContent = title;
      document.getElementById('modal-body').innerHTML = bodyHtml;
      const ftr = document.getElementById('modal-ftr');
      ftr.innerHTML = footerHtml || '';
      ftr.classList.toggle('empty', !footerHtml || !footerHtml.trim());

      const closeBtn = document.getElementById('modal-close-btn');
      this.ui.modalOnClose = typeof opts.onClose === 'function' ? opts.onClose : null;
      this.ui.modalLockClose = !!opts.lockClose;
      if (closeBtn) {
        closeBtn.style.display = opts.lockClose ? 'none' : '';
        closeBtn.textContent = opts.closeLabel || '✕ CLOSE';
      }
      document.getElementById('modal-host').classList.remove('hidden');
    },

    /* v3.11: "are you sure?" step before walking away from rewards */
    askConfirm(o) {
      this._confirm = o;
      this.openModal(o.title || 'ARE YOU SURE?', `<div class="card-box" style="border-color:#f59e0b;"><p style="font-size:13.5px;line-height:1.55;color:#fde68a;">${o.text || ''}</p></div>`,
        `<button data-action="confirm-no" class="btn-cyan">${o.no || '← GO BACK'}</button><button data-action="confirm-yes" style="border-color:#f43f5e;color:#fecdd3;">${o.yes || 'LEAVE IT'}</button>`, { lockClose: true });
    },

    closeModal() {
      this.ui.modalOnClose = null;
      this.ui.modalLockClose = false;
      const closeBtn = document.getElementById('modal-close-btn');
      if (closeBtn) {
        closeBtn.style.display = '';
        closeBtn.textContent = '✕ CLOSE';
      }
      document.getElementById('modal-host').classList.add('hidden');
      if (!document.getElementById('screen-convoy').classList.contains('hidden')) {
        this.renderConvoyHUD();
      }
    },

    /* =========================================================================
       VISUAL ILLUSTRATED OFFICER DOSSIER & SIGNATURE CARD SHOWCASE
       ========================================================================= */
    inspectCrewModal(crewId) {
      this.syncCrewCardsAndArt();
      const cid = cleanCrewId(crewId);
      const r = this.run;
      const inSelectScreen = !document.getElementById('screen-select').classList.contains('hidden');

      const runOfficer = r && Array.isArray(r.crew) ? r.crew.find(x => cleanCrewId(x.id) === cid) : null;
      const storyOfficer = (this.story.crew || []).find(x => cleanCrewId(x.id) === cid);
      const c0 = runOfficer || storyOfficer;
      if (!c0) return;
      /* name, role, bio and traits come from the story in the current language (a saved run keeps the text of
         the language it was started in) */
      const c = (runOfficer && storyOfficer)
        ? Object.assign({}, runOfficer, { name: storyOfficer.name || runOfficer.name, role: storyOfficer.role || runOfficer.role, bio: storyOfficer.bio || runOfficer.bio, traits: storyOfficer.traits || runOfficer.traits })
        : c0;

      const isUnlocked = !!runOfficer || (inSelectScreen && (this.ui.draftPool.includes(cid) || !!c.starter));
      const trustVal = typeof c.trust === 'number' ? c.trust : 65;
      const img = this.getImg(this.getCrewPortraitId(c, isUnlocked ? null : 'neutral'));

      const stateBadge = !isUnlocked
        ? '<span class="pill warn">🔒 UNRECRUITED SPECIALIST</span>'
        : (trustVal >= 80 || c.cardState === 'evolved')
        ? '<span class="pill ok">★ LOYALTY EVOLVED (80+)</span>'
        : (trustVal <= 30 || c.cardState === 'corrupted')
        ? '<span class="pill danger">⚠ TRUST FRACTURED (&le;30)</span>'
        : `<span class="pill">STANDARD PROTOCOL (${80 - trustVal} TRUST TO ★)</span>`;

      let cardsSectionHtml = '';
      if (!isUnlocked) {
        cardsSectionHtml = `
          <div class="card-box" style="margin-top:12px;border-color:rgba(251,191,36,0.45);text-align:center;padding:18px;">
            <strong style="color:var(--gold);font-size:13px;">🔒 SIGNATURE DECK PROTOCOLS CLASSIFIED</strong>
            <p style="font-size:12px;color:var(--muted);margin-top:6px;line-height:1.48;">
              Locate and commission <strong>${c.name}</strong> during a sector Away Mission or Story Event to unlock their 2 signature flagship cards.
            </p>
          </div>`;
      } else {
        const rawIds = (c.cards && c.cards.length) ? c.cards : (storyOfficer && storyOfficer.cards) || [];
        const cardWidgets = rawIds.map((rawCardId) => {
          const idStr = typeof rawCardId === 'object' ? rawCardId.id : String(rawCardId || '');
          const liveCard = this.Data.getCard ? this.Data.getCard(idStr, r) : null;
          if (!liveCard) return '';
          const artImg = this.getImg(liveCard.art);
          const mountLabel = liveCard.mount
            ? liveCard.mount.replace('_turret', ' MOUNT').replace('_mount', ' MOUNT').replace('_bay', ' BAY').toUpperCase()
            : 'BRIDGE SYSTEM';
          const isEvo = trustVal >= 80 || c.cardState === 'evolved';
          const isCor = trustVal <= 30 || c.cardState === 'corrupted';
          const borderCol = isEvo ? 'rgba(52,211,153,0.85)' : isCor ? 'rgba(244,63,94,0.85)' : 'rgba(56,189,248,0.65)';

          return `
            <div class="card-box" style="display:flex;gap:12px;align-items:stretch;flex-wrap:wrap;border-color:${borderCol};background:rgba(10,18,35,0.94);">
              <div style="width:132px;flex:0 0 132px;background:linear-gradient(180deg,#13223d 0%,#091224 100%);border:1.5px solid ${borderCol};border-radius:10px;padding:6px;display:flex;flex-direction:column;gap:4px;box-shadow:0 8px 20px rgba(0,0,0,0.6);">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                  <strong style="font-size:10px;color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${liveCard.name}</strong>
                  <span class="card-cost" style="flex:0 0 auto;">${liveCard.cost}</span>
                </div>
                <img src="${artImg.src}" alt="${liveCard.name}" style="width:100%;height:70px;border-radius:5px;object-fit:cover;border:1px solid rgba(148,163,184,0.25);">
                <div style="font-size:8.5px;color:var(--cyan);font-weight:800;letter-spacing:0.06em;">${liveCard.type.toUpperCase()} • ${mountLabel}</div>
                <div style="font-size:9.5px;line-height:1.25;color:#dbeafe;">${liveCard.desc}</div>
              </div>

              <div style="flex:1;min-width:210px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                    <strong style="font-size:13.5px;color:#f8fafc;">${liveCard.name} (${liveCard.cost}⚡)</strong>
                    <span class="pill ${isEvo ? 'ok' : isCor ? 'danger' : ''}" style="font-size:10px;">${isEvo ? '★ ACTIVE: LOYAL' : isCor ? '⚠ ACTIVE: FRACTURED' : 'ACTIVE: STANDARD'}</span>
                  </div>
                  <p style="font-size:12px;color:#e2e8f0;margin-top:4px;line-height:1.42;">${liveCard.desc}</p>
                </div>

                <div style="display:flex;flex-direction:column;gap:4px;font-size:11px;">
                  ${liveCard.evolvedPreview ? `<div style="padding:5px 8px;border-radius:6px;background:rgba(6,58,44,0.45);border-left:3px solid var(--emerald);color:#d1fae5;">
                    <strong>★ At 80+ Trust (${liveCard.evolvedPreview.name}, ${liveCard.evolvedPreview.cost}⚡):</strong> ${liveCard.evolvedPreview.desc}
                  </div>` : ''}
                  ${liveCard.corruptedPreview ? `<div style="padding:5px 8px;border-radius:6px;background:rgba(76,12,28,0.42);border-left:3px solid var(--red);color:#ffe4e6;">
                    <strong>⚠ At &le;30 Trust (${liveCard.corruptedPreview.name}, ${liveCard.corruptedPreview.cost}⚡):</strong> ${liveCard.corruptedPreview.desc}
                  </div>` : ''}
                </div>
              </div>
            </div>`;
        }).join('');

        cardsSectionHtml = `
          <div style="margin-top:12px;">
            <strong style="font-size:11.5px;color:var(--gold);letter-spacing:0.06em;">OFFICER SIGNATURE FLAGSHIP CARDS (${rawIds.length})</strong>
            <div style="display:flex;flex-direction:column;gap:10px;margin-top:7px;">${cardWidgets}</div>
          </div>`;
      }

      const fromFlagship = !!this.ui.returnToFlagshipAfterInspect;
      this.ui.returnToFlagshipAfterInspect = false;
      const closeHook = fromFlagship && this.Missions
        ? () => { this.Missions.renderFlagshipModal(); }
        : null;

      this.openModal(`BRIDGE OFFICER DOSSIER // ${c.name.toUpperCase()}`, `
        <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;">
          <img src="${img.src}" style="width:96px;height:96px;border-radius:10px;border:2px solid var(--cyan);object-fit:cover;">
          <div style="flex:1;min-width:220px;">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <strong style="font-size:15.5px;color:#f8fafc;">${c.name}</strong> ${stateBadge}
            </div>
            <div style="font-size:12px;color:var(--cyan);margin:4px 0;">${c.role}${isUnlocked ? ` • Trust: <strong>${trustVal}/100</strong>` : ''}</div>
            <div class="pill-row" style="margin:5px 0;">
              <span style="font-size:11px;color:var(--muted);">Away-Team Specializations:</span>
              ${(c.traits || []).map(t => `<span class="pill warn" style="font-size:10.5px;">⚡ ${t}</span>`).join('')}
            </div>
            <p style="font-size:12px;color:#cbd5e1;margin-top:5px;line-height:1.46;">${c.bio}</p>
          </div>
        </div>
        ${cardsSectionHtml}
      `, runOfficer
        ? `${fromFlagship ? `<button data-action="return-to-flagship">← DECKS</button>` : '<span></span>'}<button data-action="talk-crew" data-crew="${cid}" class="btn-gold">💬 TALK WITH ${c.name.toUpperCase()}</button>`
        : (fromFlagship ? `<span></span><button data-action="return-to-flagship" class="btn-cyan">← DECKS</button>` : ''), {
        closeLabel: fromFlagship ? '← FLAGSHIP DECKS' : '✕ CLOSE',
        onClose: closeHook
      });
    },

    openSaveCodeModal() {
      const code = btoa(unescape(encodeURIComponent(JSON.stringify({ archive: this.state.archive, slots: this.state.slots }))));
      this.openModal('PILOT SAVE CODE BACKUP & TRANSFER', `
        <p style="font-size:12px;color:var(--muted);margin-bottom:8px;">Copy this code to back up all 3 Pilot Save Slots &amp; Legacy archive progress across devices or iPhone Home Screen installs:</p>
        <textarea id="save-code-box" rows="5" style="font-family:monospace;font-size:11px;">${code}</textarea>
      `, `<button data-action="copy-save-code" class="btn-cyan">📋 COPY CODE</button>
          <button data-action="import-save-code" class="btn-gold">📥 RESTORE FROM BOX</button>`);
    },

    openSettingsModal(statusNote = '') {
      const inGame = !document.getElementById('screen-convoy').classList.contains('hidden') ||
                     !document.getElementById('screen-combat').classList.contains('hidden') ||
                     !document.getElementById('screen-select').classList.contains('hidden');

      const navBox = inGame ? `
        <div class="card-box" style="margin-bottom:10px;border-color:var(--gold);">
          <strong style="font-size:12px;color:var(--gold);letter-spacing:0.08em;">EXPEDITION COMMAND &amp; NAVIGATION</strong>
          <p style="font-size:11.5px;color:var(--muted);margin:4px 0 10px;">Your progress in <strong>Slot ${this.state.activeSlot + 1} (${this.state.slots[this.state.activeSlot].callsign})</strong> is saved automatically.</p>
          <div class="pill-row">
            <button data-action="exit-to-main-menu" class="btn-gold">🏠 SAVE &amp; EXIT TO MAIN MENU (PILOT SELECT)</button>
            <button data-action="open-tutorial" class="btn-cyan">🎓 HOW TO PLAY / TUTORIAL</button>
            <button data-action="replay-prologue">🎬 REPLAY PROLOGUE</button>
          </div>
        </div>` : '';

      const banner = statusNote ? `<div class="kw-box" style="border-left-color:var(--emerald);color:#a7f3d0;margin-bottom:10px;">${statusNote}</div>` : '';
      const barOn = this.state.showPlayerBar !== false;

      this.openModal('COMMAND MENU, HUD DISPLAY & JSON PACK LOADER', `
        ${banner}
        ${navBox}
        <div class="grid-2">
          <div class="card-box">
            ${this.buildInfoHtml()}
            <strong style="font-size:12px;color:var(--cyan);">AUDIO MIXER &amp; COMBAT HUD PREFERENCES</strong>
            <div style="margin-top:10px;font-size:12px;">Music Volume: <input type="range" id="rng-music" min="0" max="100" value="${Math.round(AudioEngine.musicVol * 100)}"></div>
            <div style="margin-top:8px;font-size:12px;">Weapon &amp; Hyperdrive Foley: <input type="range" id="rng-sfx" min="0" max="100" value="${Math.round(AudioEngine.sfxVol * 100)}"></div>
            <div style="margin-top:8px;font-size:12px;" data-tip-title="Star-Map Ambience" data-tip="Volume of the quiet background soundscape on the star chart. Drag to 0 to silence it.">🌌 Star-Map Ambience: <input type="range" id="rng-amb" min="0" max="100" value="${Math.round(AudioEngine.ambVol * 100)}"></div>
            <div class="pill-row" style="margin-top:10px;">
              <button data-action="toggle-player-bar" class="${barOn ? 'btn-emerald' : ''}">${barOn ? '❤️ SHIP HULL BAR: ON' : '❤️ SHIP HULL BAR: OFF'}</button>
              <button data-action="toggle-tips">${this.state.tipsEnabled !== false ? '🔔 TIPS: ON' : '🔕 TIPS: OFF'}</button>
              <button data-action="toggle-ambience" class="${this.state.ambience !== false ? 'btn-emerald' : ''}" data-tip-title="Star-Map Ambience" data-tip="A quiet background soundscape on the star chart that changes with each Act. Set its volume with the Star-Map Ambience slider.">🌌 AMBIENCE: ${this.state.ambience !== false ? 'ON' : 'OFF'}</button>
              <button data-action="cycle-combat-speed" class="${(this.state.combatSpeed || 'normal') !== 'normal' ? 'btn-emerald' : ''}" data-tip-title="Combat Speed" data-tip="How fast enemy turns and attack animations play. Normal shows every move clearly; Fast and Very Fast shorten the pauses.">⏩ COMBAT SPEED: ${({ normal: 'NORMAL', fast: 'FAST', vfast: 'VERY FAST' })[this.state.combatSpeed || 'normal']}</button>
              <button data-action="test-sfx" data-sfx="warp">🔊 TEST WARP</button>
            </div>
          </div>
          <div class="card-box">
            <strong style="font-size:12px;color:var(--gold);">STORY &amp; ASSET JSON PACK MANAGER</strong>
            <div style="font-size:11.5px;color:#cbd5e1;margin:6px 0;line-height:1.45;">
              Story Source: <strong style="color:var(--cyan);">${this.storySourceLabel}</strong> (${(this.story.cutscenes || []).length} cutscenes, ${(this.story.crew || []).length} crew)<br>
              Art Source: <strong style="color:var(--emerald);">${this.assets.sourceLabel}</strong> (${this.assets.loadedCount} AI images, ${Object.keys(this.assets.rigs).length} rigs)
            </div>
            <div style="font-size:11.5px;margin-top:6px;">Load <code>starbreaker_story.json</code> (App 1): <input type="file" id="file-story-json" accept=".json"></div>
            <div style="font-size:11.5px;margin-top:6px;">Load <code>starbreaker_assets.json</code> (App 2): <input type="file" id="file-assets-json" accept=".json"></div>
            <div class="pill-row" style="margin-top:10px;">
              <button data-action="reload-repo-packs" class="btn-cyan">🔄 RE-FETCH REPO JSON</button>
              <button data-action="clear-pack-cache" class="btn-red">🗑️ CLEAR JSON CACHE</button>
            </div>
          </div>
        </div>
      `);

      const rm = document.getElementById('rng-music'), rs = document.getElementById('rng-sfx'), ra = document.getElementById('rng-amb');
      /* v3.8.2: all three volumes are remembered between sessions */
      if (rm) rm.oninput = (e) => { AudioEngine.musicVol = e.target.value / 100; if (AudioEngine.musicBus) AudioEngine.musicBus.gain.value = AudioEngine.musicVol; };
      if (rs) rs.oninput = (e) => { AudioEngine.sfxVol = e.target.value / 100; if (AudioEngine.sfxBus) AudioEngine.sfxBus.gain.value = AudioEngine.sfxVol; };
      if (ra) ra.oninput = (e) => {
        AudioEngine.ambVol = e.target.value / 100;
        if (AudioEngine.ambBus) AudioEngine.ambBus.gain.value = AudioEngine.ambVol;
      };
      [rm, rs, ra].forEach(el => { if (el) el.onchange = () => this.saveAll(); });

      const fs = document.getElementById('file-story-json'), fa = document.getElementById('file-assets-json');
      if (fs) fs.onchange = async (e) => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const j = JSON.parse(await f.text());
          this.ingestStoryJSON(j, f.name);
          if (this.Data && typeof this.Data.syncStoryData === 'function') this.Data.syncStoryData();
          this.syncCrewCardsAndArt();
          await SafeCacheDB.set('manual_story_json', j);
          this.refreshAllViews();
          this.openSettingsModal(`✅ Loaded Story Pack "${this.story.title}" (${this.story.cutscenes.length} Cutscenes, ${this.story.crew.length} Officers, ${this.story.nodes.length} Nodes)!`);
        } catch (err) { alert('Could not parse Story JSON: ' + err.message); }
      };
      if (fa) fa.onchange = async (e) => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const j = JSON.parse(await f.text());
          this.assets.customImages = {};
          const count = this.ingestAssetsJSON(j, f.name);
          await SafeCacheDB.set('manual_assets_json', j);
          this.refreshAllViews();
          this.openSettingsModal(`✅ Loaded ${count} AI Assets (${this.assets.loadedCount} canonical keys) & ${Object.keys(this.assets.rigs).length} Ship Rigs from ${f.name}!`);
        } catch (err) { alert('Could not parse Assets JSON: ' + err.message); }
      };
    },

    syncMusicBtns() {
      const label = AudioEngine.muted ? '🔇' : '🎵 ON';
      ['btn-music-cv', 'btn-music-cb'].forEach(id => { const b = document.getElementById(id); if (b) b.textContent = label; });
    },

    initBackgroundStars() {
      const cv = document.getElementById('bg-starfield');
      const ctx = cv.getContext('2d');
      const resize = () => { cv.width = window.innerWidth; cv.height = window.innerHeight; };
      window.addEventListener('resize', resize);
      resize();
      const loop = (now) => {
        if (!document.getElementById('screen-title').classList.contains('hidden') ||
            !document.getElementById('screen-select').classList.contains('hidden')) {
          this.drawParallaxSpace(ctx, cv.width, cv.height, now * 0.001, 'bg_act1', 'planet_act1', { bgAlpha: 0.36, planetAlpha: 0.48, sceneMode: 'space' });
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    },

    boot() {
      this.loadSavedState();
      this.syncCrewCardsAndArt();
      this.ensureConvoyDockButtons();
      this.initBackgroundStars();
      this.renderTitle();
      this.loadExternalPacks(false);

      /* Bind Universal Hover / Tap Tooltip System Across All Screens */
      if (!this._tipBound) {
        this._tipBound = true;
        this.showTip = (el, clientX, clientY, customTitle = '', customBody = '') => {
          const box = document.getElementById('sb-tooltip');
          if (!box) return;
          const title = customTitle || (el && el.getAttribute('data-tip-title')) || '';
          const body = customBody || (el && el.getAttribute('data-tip')) || '';
          if (!body && !title) return;
          box.innerHTML = (title ? `<div class="tt-title"><span>${title}</span></div>` : '') + `<div>${body}</div>`;
          box.style.display = 'block';
          const rect = el ? el.getBoundingClientRect() : { left: clientX, top: clientY, bottom: clientY, width: 0 };
          const bw = box.offsetWidth || 260, bh = box.offsetHeight || 72;
          let lx = (clientX || (rect.left + rect.width / 2)) - bw / 2;
          lx = Math.max(8, Math.min(window.innerWidth - bw - 8, lx));
          let ly = (el ? rect.bottom : clientY) + 10;
          if (ly + bh > window.innerHeight - 8) ly = Math.max(8, (el ? rect.top : clientY) - bh - 12);
          box.style.left = Math.round(lx) + 'px';
          box.style.top = Math.round(ly) + 'px';
        };
        this.hideTip = () => {
          const box = document.getElementById('sb-tooltip');
          if (box) box.style.display = 'none';
        };
        document.addEventListener('pointerover', (e) => {
          if (e.pointerType !== 'mouse') return;
          const t = e.target.closest('[data-tip]');
          if (t) this.showTip(t, e.clientX, e.clientY);
        });
        document.addEventListener('pointerout', (e) => {
          if (e.pointerType !== 'mouse') return;
          const t = e.target.closest('[data-tip]');
          if (t && (!e.relatedTarget || !t.contains(e.relatedTarget))) this.hideTip();
        });
        document.addEventListener('pointerdown', (e) => {
          const t = e.target.closest('[data-tip]');
          if (t && !t.hasAttribute('data-action')) this.showTip(t, e.clientX, e.clientY);
          else this.hideTip();
        });
      }

      /* Live Hover Tooltip Over Star-Web Beacons */
      const convoyCv = document.getElementById('convoy-canvas');
      convoyCv.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = this.run;
        if (!r || !convoyCv._posMap) return;
        const rect = convoyCv.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (convoyCv.width / rect.width);
        const y = (e.clientY - rect.top) * (convoyCv.height / rect.height);
        const reach = this.getReachableNodes();
        let hovered = null;
        for (const n of r.map.nodes) {
          const p = convoyCv._posMap[n.id];
          if (p && Math.hypot(x - p.x, y - p.y) <= 25) { hovered = n; break; }
        }
        if (hovered) {
          const m = this.nodeMeta(hovered.type);
          const isCur = r.curNodeId === hovered.id;
          const isReach = reach.includes(hovered.id);
          const isVis = r.visited.includes(hovered.id);
          const inPurge = hovered.nx <= purgeFrontAtY(r.purgeWave, hovered.ny) + 0.008;
          const hops = isCur || isVis ? 0 : this.hopsTo(hovered.id);
          const status = inPurge ? '🚨 HUNTER FLEET HERE' : isCur ? '📍 CURRENT LOCATION' : isReach ? '⚡ REACHABLE (CLICK TO LOCK)' : isVis ? '✓ CLEARED WAYPOINT' : hops === Infinity ? '🔒 NO ROUTE FROM HERE' : `🔭 ${hops} JUMPS AWAY (tap to scout)`;
          this.showTip(null, e.clientX, e.clientY, `${m.icon} ${hovered.starName} — ${m.name}`, `<strong>${status}</strong><br>${m.desc}`);
          convoyCv.style.cursor = (isReach || (isCur && r.activeEncounter)) ? 'pointer' : 'help';
        } else {
          convoyCv.style.cursor = 'default';
          this.hideTip();
        }
      });
      convoyCv.addEventListener('pointerleave', () => { if (this.hideTip) this.hideTip(); });

      /* v3.5: drag the star chart sideways with mouse or finger */
      (() => {
        const wrapEl = document.getElementById('convoy-map-wrap');
        let drag = null;
        convoyCv.addEventListener('pointerdown', (e) => {
          if (e.pointerType === 'touch') return; /* touch already scrolls natively */
          drag = { x: e.clientX, left: wrapEl.scrollLeft, moved: false };
        });
        window.addEventListener('pointermove', (e) => {
          if (!drag) return;
          const dx = e.clientX - drag.x;
          if (Math.abs(dx) > 6) drag.moved = true;
          if (drag.moved) { wrapEl.scrollLeft = drag.left - dx; convoyCv.style.cursor = 'grabbing'; if (this.hideTip) this.hideTip(); }
        });
        window.addEventListener('pointerup', () => {
          if (drag && drag.moved) this.ui._mapDragged = Date.now();
          drag = null; convoyCv.style.cursor = '';
        });
        const mmEl = document.getElementById('map-minimap');
        if (mmEl) mmEl.addEventListener('click', (e) => {
          const rc = mmEl.getBoundingClientRect();
          const fx = (e.clientX - rc.left) / rc.width, fy = (e.clientY - rc.top) / rc.height;
          wrapEl.scrollTo({ left: fx * wrapEl.scrollWidth - wrapEl.clientWidth / 2, top: fy * wrapEl.scrollHeight - wrapEl.clientHeight / 2, behavior: 'smooth' });
          e.stopPropagation();
        });
        wrapEl.addEventListener('wheel', (e) => {
          if (wrapEl.scrollWidth > wrapEl.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX) && !e.ctrlKey) {
            wrapEl.scrollLeft += e.deltaY; e.preventDefault();
          }
        }, { passive: false });
      })();

      document.getElementById('convoy-canvas').addEventListener('click', (e) => {
        const cv = e.currentTarget, r = this.run;
        if (!r || !cv._posMap) return;
        if (this.ui._mapDragged && Date.now() - this.ui._mapDragged < 250) return;
        const rect = cv.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (cv.width / rect.width);
        const y = (e.clientY - rect.top) * (cv.height / rect.height);
        const reach = this.getReachableNodes();
        for (const n of r.map.nodes) {
          const p = cv._posMap[n.id];
          if (!p || Math.hypot(x - p.x, y - p.y) > 28) continue;
          if (r.curNodeId === n.id && r.activeEncounter) {
            this.resumeActiveEncounter();
            break;
          }
          if (r.curNodeId === n.id && this.unfinishedFightNode(r)) {
            this.offerUnfinishedFight();
            break;
          }
          if (reach.includes(n.id)) {
            AudioEngine.playSfx('ui');
            this.ui.selNodeId = n.id;
            this.ui.scoutNodeId = null;
            this.updateNodePreview();
            break;
          }
          /* v3.10: any other star can be scouted — see what it is and how far away, without jumping */
          if (r.curNodeId !== n.id) {
            AudioEngine.playSfx('ui');
            this.ui.scoutNodeId = n.id;
            this.ui.selNodeId = null;
            this.updateNodePreview();
          }
          break;
        }
      });

      document.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        AudioEngine.unlock();
        const act = btn.getAttribute('data-action');
        if (this.actions[act]) this.actions[act](btn, e);
      });
    }
  };

  /* CORE UI & MENU ACTIONS */
  SB.registerActions({
    'confirm-yes': () => { const o = SB._confirm; SB._confirm = null; AudioEngine.playSfx('ui'); SB.closeModal(); if (o && o.onYes) o.onYes(); },
    'confirm-no': () => { const o = SB._confirm; SB._confirm = null; AudioEngine.playSfx('ui'); SB.closeModal(); if (o && o.onNo) o.onNo(); },
    'close-modal': () => {
      if (SB.ui.modalLockClose) return;
      AudioEngine.playSfx('ui');
      const customFn = SB.ui.modalOnClose;
      SB.closeModal();
      if (typeof customFn === 'function') customFn();
    },
    'open-settings': () => { AudioEngine.playSfx('ui'); SB.openSettingsModal(); },
    'toggle-long-jump': () => {
      const r = SB.run;
      if (!r || !(r.longJumps > 0)) return;
      SB.ui.longJump = !SB.ui.longJump;
      SB.ui.selNodeId = null; SB.ui.scoutNodeId = null;
      AudioEngine.playSfx('ui');
      SB.updateNodePreview(); SB.drawConvoyMap();
    },
    'map-zoom': (b) => {
      const dir = b.getAttribute('data-zoom');
      AudioEngine.playSfx('ui');
      if (dir === 'ship') { SB.scrollMapToShip(); return; }
      const order = ['fit', '1', '1.35'];
      const i = order.indexOf(SB.state.mapZoom || '1');
      SB.state.mapZoom = order[Math.max(0, Math.min(order.length - 1, i + (dir === 'in' ? 1 : -1)))];
      SB.saveAll();
      SB.ui._mapScrollKey = null;
      SB.drawConvoyMap();
      requestAnimationFrame(() => SB.scrollMapToShip());
    },
    'toggle-ambience': () => {
      SB.state.ambience = SB.state.ambience === false;
      SB.saveAll();
      AudioEngine.unlock();
      AudioEngine.setAmbience(null);
      if (SB.state.ambience !== false && !document.getElementById('screen-convoy').classList.contains('hidden') && SB.run) AudioEngine.setAmbience(SB.run.act || 1);
      AudioEngine.playSfx('ui');
      SB.openSettingsModal();
    },
    'cycle-combat-speed': () => {
      const order = ['normal', 'fast', 'vfast'];
      SB.state.combatSpeed = order[(order.indexOf(SB.state.combatSpeed || 'normal') + 1) % order.length];
      SB.saveAll();
      AudioEngine.playSfx('ui');
      SB.openSettingsModal();
    },
    'toggle-player-bar': () => {
      SB.state.showPlayerBar = SB.state.showPlayerBar === false;
      SB.saveAll();
      AudioEngine.playSfx('ui');
      SB.openSettingsModal();
    },
    'exit-to-main-menu': () => {
      AudioEngine.playSfx('confirm');
      if (SB.Combat) SB.Combat.active = false;
      SB.saveAll();
      SB.closeModal();
      SB.showScreen('screen-title');
    },
    'reload-repo-packs': async () => {
      AudioEngine.playSfx('confirm');
      await SafeCacheDB.clear();
      SB.assets.customImages = {};
      SB.storyLoaded = false;
      await SB.loadExternalPacks(true);
      SB.openSettingsModal(`🔄 Re-fetched repository JSON packs (${SB.storySourceLabel} • ${SB.assets.loadedCount} AI assets active).`);
    },
    'clear-pack-cache': async () => {
      await SafeCacheDB.clear();
      SB.assets.customImages = {};
      SB.assets.loadedPack = false;
      SB.assets.loadedCount = 0;
      SB.assets.sourceLabel = 'Procedural 2x Fallback';
      SB.story = JSON.parse(JSON.stringify(FALLBACK_STORY));
      SB.storyLoaded = false;
      SB.storySourceLabel = 'Built-in v3.2 Spine';
      SB.syncCrewCardsAndArt();
      SB.refreshAllViews();
      SB.openSettingsModal('🗑️ Cleared cached JSON packs. Click Re-Fetch or upload fresh JSON files.');
    },
    'open-tutorial': () => { AudioEngine.playSfx('ui'); Tutorial.open(0); },
    'tut-prev': () => { AudioEngine.playSfx('ui'); Tutorial.open(Tutorial.slideIdx - 1); },
    'tut-next': () => { AudioEngine.playSfx('ui'); Tutorial.open(Tutorial.slideIdx + 1); },
    'toggle-tips': () => {
      SB.state.tipsEnabled = SB.state.tipsEnabled === false;
      SB.saveAll();
      AudioEngine.playSfx('ui');
      if (document.getElementById('modal-title').textContent.includes('ACADEMY')) Tutorial.render();
      else SB.openSettingsModal();
    },
    'replay-prologue': () => {
      SB.closeModal();
      const ship = SB.run ? { name: SB.run.shipName, sprite: SB.run.sprite } : SB.getShips()[0];
      Cutscene.playTrigger('prologue', { shipName: ship.name, shipSprite: ship.sprite, souls: SB.run ? SB.run.souls : 1200 });
    },
    'cutscene-next': (b, e) => { e.stopPropagation(); Cutscene.advance(); },
    'cutscene-skip': (b, e) => { e.stopPropagation(); AudioEngine.playSfx('ui'); Cutscene.finish(); },
    'open-save-code': () => { AudioEngine.playSfx('ui'); SB.openSaveCodeModal(); },
    'copy-save-code': () => {
      const b = document.getElementById('save-code-box');
      if (b && navigator.clipboard) navigator.clipboard.writeText(b.value);
      AudioEngine.playSfx('confirm');
    },
    'import-save-code': () => {
      try {
        const raw = JSON.parse(decodeURIComponent(escape(atob(document.getElementById('save-code-box').value.trim()))));
        if (Array.isArray(raw.slots)) { SB.state.slots = raw.slots; SB.state.archive = raw.archive || SB.state.archive; SB.saveAll(); SB.loadSavedState(); SB.renderTitle(); SB.closeModal(); AudioEngine.playSfx('confirm'); }
      } catch (_) { alert('Invalid Save Code string.'); }
    },
    'toggle-fullscreen': () => {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
        else if (document.exitFullscreen) document.exitFullscreen();
      } catch (_) {}
    },
    'toggle-music': () => AudioEngine.toggleMute(),
    'test-sfx': (b) => AudioEngine.playSfx(b.getAttribute('data-sfx') || 'railgun'),
    /* v3.10.1: in-game editor (browser prompt() pop-ups are blocked in home-screen apps and some browsers) */
    'rename-slot': (b) => { AudioEngine.playSfx('ui'); SB.openCallsignEditor(+b.getAttribute('data-slot')); },
    'callsign-idea': (b) => {
      const inp = document.getElementById('callsign-input');
      if (inp) { inp.value = b.getAttribute('data-name') || ''; inp.style.borderColor = ''; inp.focus(); }
      AudioEngine.playSfx('ui');
    },
    'callsign-reroll': (b) => {
      const inp = document.getElementById('callsign-input');
      const typed = inp ? inp.value : null;
      SB.openCallsignEditor(+b.getAttribute('data-slot'));
      const inp2 = document.getElementById('callsign-input');
      if (inp2 && typed != null) inp2.value = typed;
    },
    'callsign-save': (b) => SB.saveCallsign(+b.getAttribute('data-slot')),
    'new-slot': (b) => {
      SB.state.activeSlot = +b.getAttribute('data-slot');
      SB.rollCrewDraft(true);
      SB.saveAll(); AudioEngine.playSfx('confirm'); SB.showScreen('screen-select');
    },
    'reroll-crew-draft': () => {
      AudioEngine.playSfx('ui');
      SB.rollCrewDraft(true);
      SB.renderShipSelect();
    },
    'toggle-draft-crew': (b, e) => {
      if (e && e.target && e.target.closest('[data-action="inspect-crew"]')) return;
      const cid = cleanCrewId(b.getAttribute('data-crew'));
      if (!cid) return;
      AudioEngine.playSfx('ui');
      const maxPick = Math.min(3, SB.ui.draftPool.length);
      const idx = SB.ui.draftPicked.indexOf(cid);
      if (idx >= 0) {
        SB.ui.draftPicked.splice(idx, 1);
      } else if (SB.ui.draftPicked.length < maxPick) {
        SB.ui.draftPicked.push(cid);
      } else {
        SB.ui.draftPicked[maxPick - 1] = cid;
      }
      SB.renderShipSelect();
    },
    'talk-crew': (b, e) => {
      if (e) e.stopPropagation();
      const cid = cleanCrewId(b.getAttribute('data-crew'));
      AudioEngine.playSfx('ui');
      if (SB.Missions && typeof SB.Missions.openCrewConversation === 'function') {
        SB.Missions.openCrewConversation(cid);
      }
    },
    'resume-slot': (b) => {
      SB.state.activeSlot = +b.getAttribute('data-slot');
      SB.saveAll(); AudioEngine.playSfx('confirm'); SB.showScreen('screen-convoy');
      const rr = SB.run;
      /* v3.4: an unfinished fight (or one you closed the app during the jump into) is never skipped */
      if (rr && rr.battleSave && SB.Combat && SB.Combat.offerBattleResume) { SB.Combat.offerBattleResume(); }
      else if (rr && rr.pendingRoute) {
        const pr = rr.pendingRoute; rr.pendingRoute = null; SB.saveAll();
        const node = rr.map && rr.map.nodes.find(n => n.id === pr.nodeId);
        if (node) SB.routeEncounter(node, !!pr.caughtByPurge, !!pr.wasVisited, !!pr.isZeroFuel);
      } else if (rr) {
        SB.healRunMap(rr);
        SB.offerUnfinishedFight();
      }
    },
    'engage-unfinished': () => {
      const node = SB.unfinishedFightNode();
      SB.closeModal();
      if (node && SB.Combat) { AudioEngine.playSfx('confirm'); SB.Combat.startEncounter(node.type, node.bgId, false); }
    },
    'battle-continue': () => { AudioEngine.playSfx('confirm'); SB.Combat.resumeSavedBattle('continue'); },
    'battle-restart': () => { AudioEngine.playSfx('confirm'); SB.Combat.resumeSavedBattle('restart'); },
    'open-tachyon': () => { AudioEngine.playSfx('ui'); SB.openTachyonBox(); },
    'buy-tachyon': (b) => {
      const id = b.getAttribute('data-tx');
      const u = SB.TACHYON_UNLOCKS.find(x => x.id === id);
      const t = SB.tachyon();
      if (!u || t.owned[id] || (u.req && !t.owned[u.req]) || t.echoes < u.cost) { AudioEngine.playSfx('error'); return; }
      t.echoes -= u.cost; t.owned[id] = true;
      AudioEngine.playSfx('confirm'); SB.saveAll(); SB.openTachyonBox(); SB.renderTitle();
    },
    'abandon-slot': (b) => {
      const idx = +b.getAttribute('data-slot');
      if (confirm('Abandon active convoy run in Slot ' + (idx + 1) + '? (archive logs are preserved)')) {
        SB.awardEchoes(SB.state.slots[idx].run, false);
        SB.state.slots[idx].run = null; SB.state.archive.loops += 1; SB.saveAll(); SB.renderTitle();
      }
    },
    'pick-diff': (b) => { SB.ui.selDiff = parseFloat(b.getAttribute('data-diff')); AudioEngine.playSfx('ui'); SB.renderShipSelect(); },
    'pick-ship': (b) => { SB.ui.selShip = b.getAttribute('data-ship'); AudioEngine.playSfx('ui'); SB.renderShipSelect(); },
    'back-to-title': () => { AudioEngine.playSfx('ui'); SB.showScreen('screen-title'); },
    'confirm-launch': () => { AudioEngine.playSfx('confirm'); SB.startNewRun(); },
    'engage-jump': () => SB.engageNodeJump(),
    'drift-scavenge': () => SB.driftAndScavenge(),
    'resume-active-encounter': () => SB.resumeActiveEncounter(),
    'launch-purge-ambush': () => {
      const amb = SB._pendingPurgeAmbush;
      SB._pendingPurgeAmbush = null;
      SB.closeModal();
      if (amb && SB.Combat && typeof SB.Combat.startEncounter === 'function') {
        SB.Combat.startEncounter('combat', amb.bgId, true, amb.enemies);
      }
    },
    'inspect-crew': (b) => {
      AudioEngine.playSfx('ui');
      const inFlagshipModal = !document.getElementById('modal-host').classList.contains('hidden') &&
                              document.getElementById('modal-title').textContent.includes('FLAGSHIP INTERIOR');
      SB.ui.returnToFlagshipAfterInspect = inFlagshipModal;
      SB.inspectCrewModal(b.getAttribute('data-crew'));
    },
    'return-to-flagship': () => {
      AudioEngine.playSfx('ui');
      if (SB.Missions && typeof SB.Missions.renderFlagshipModal === 'function') SB.Missions.renderFlagshipModal();
      else SB.closeModal();
    },
    'peek-convoy': () => {
      AudioEngine.playSfx('ui');
      const lead = SB.run ? SB.getPurgeLeadPercent(SB.run) : 0;
      SB.openModal('SECTOR CONVOY TELEMETRY', `<p style="font-size:12.5px;line-height:1.5;">Act ${SB.run ? SB.run.act : 1} • Fuel: ${SB.run ? SB.run.fuel : 0} ⛽ • Sleepers: ${SB.run ? SB.run.souls : 0} 🧬 • Lead over Hunters: ${lead > 0 ? '+' + lead + '%' : 'OVERTAKEN'}. Finish current engagement to plot next jump.</p>`);
    },
    'open-flagship': () => {
      if (SB.Missions && typeof SB.Missions.openFlagshipInterior === 'function') SB.Missions.openFlagshipInterior();
    },
    'open-deck': () => {
      if (SB.Combat && typeof SB.Combat.openPileModal === 'function') SB.Combat.openPileModal('deck');
    },
    'open-glossary': () => {
      const logs = SB.state.archive.unlockedLogs.map(l => `<div class="kw-box">${l}</div>`).join('');
      const kws = (SB.Data && SB.Data.renderGlossaryHtml) ? SB.Data.renderGlossaryHtml() : '';
      const memo = `<div style="font-size:11px;color:#fde68a;margin:4px 0 6px;line-height:1.45;">📼 These logs survive every loop. Some of what you've recorded here opens options you'd never otherwise get — in this run or a future one. When one appears, it's marked 📼.</div>`;
      SB.openModal('RUN ARCHIVE & TACTICAL MANUAL', `<strong style="color:var(--gold);font-size:12px;">RECOVERED LOGS (RUN ${SB.state.archive.loops})</strong>${memo}${logs}${kws}`);
    }
  });
})();
