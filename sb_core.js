/* STARBREAKER: VOID RUN — MODULE 1 (v3.1): STORY-DRIVEN CUTSCENES, ZERO-STRETCH COVER RENDERER, CREW DNA DEDUP & EPIC HYPERDRIVE */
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

  /* BARE CREW ID & ASSET KEY SANITIZERS (ELIMINATES crew_crew_* COLLISIONS) */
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

  function isInteriorArt(artId, sceneMode) {
    if (sceneMode === 'interior') return true;
    const id = String(artId || '').toLowerCase();
    if (/^(deck_|room_|int_|cutscene_bridge)/.test(id)) return true;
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

  /* ASPECT-PRESERVING COVER & CONTAIN RENDERERS (ZERO STRETCHED ARTWORK) */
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

  const FALLBACK_SHIPS = [
    { id: 'vanguard', name: 'Vanguard-Class Dreadnought', sprite: 'ship_vanguard', hp: 84, fuel: 7, subsys: 'autoloader', tag: '3.1km Heavy Spinal & Broadside Dreadnought', desc: 'Bolts heavy spinal rail-lances and rotary turrets directly to dorsal hardpoints. Scales Plating and Shield-Ram kinetic slams.', starter: ['v_autocannon','v_autocannon','v_autocannon','v_autocannon','v_deflector','v_deflector','v_deflector','v_deflector','v_railgun','v_shield_ram'] },
    { id: 'spectre', name: 'Spectre-7 Stealth Cruiser', sprite: 'ship_spectre', hp: 68, fuel: 8, subsys: 'cloak_coil', tag: '2.4km Optical-Cloak & Plasma Sabotage Cruiser', desc: 'High-agility stealth hull with 0-cost Micro-Dart pods, Evasion phase shrouds, and stacking Plasma Burn torpedoes.', starter: ['s_pulse','s_pulse','s_pulse','s_pulse','s_cloak','s_cloak','s_cloak','s_needle','s_needle','s_dart_pod'] },
    { id: 'sovereign', name: 'Sovereign-Class Ark Carrier', sprite: 'ship_sovereign', hp: 78, fuel: 7, subsys: 'flight_uplink', tag: '3.6km Twin-Prong Deep-Space Squadron Mothership', desc: 'Features artworked sliding blast-door hangars launching autonomous Viper Fighters, Aegis Drones, and Ion Heavy Bombers.', starter: ['c_point','c_point','c_point','c_barrier','c_barrier','c_barrier','c_barrier','c_viper','c_viper','c_scramble'] },
    { id: 'aeon', name: 'Aeon-X Singularity Vessel', sprite: 'ship_aeon', hp: 72, fuel: 7, subsys: 'tachyon_prism', tag: '2.8km Experimental Horizon-Stance Capital Craft', desc: 'Shifts reactor geometry between Solar Flare (2x weapon output), Void Shell (+50% shields & +2⚡ exit burst), and Apex Singularity.', starter: ['a_bolt','a_bolt','a_bolt','a_bolt','a_ward','a_ward','a_ward','a_solar','a_void','a_flip'] }
  ];

  /* DEFAULT v3.1 STORY PACK (OVERRIDDEN COMPLETELY BY starbreaker_story.json FROM APP 1) */
  const FALLBACK_STORY = {
    version: '3.1-fallback',
    title: 'The Solarius Cull',
    crew: [
      {
        id: 'kael', name: 'Cmdr. Vance Kael', role: 'Executive Tactical Officer', starter: true, trust: 62,
        traits: ['Tactics', 'Ordnance'],
        appearance: { gender: 'Male', ethnicity: 'Mediterranean-descended Terran', age: '46', skinTone: 'Weathered olive', faceShape: 'Angular jaw, thin cheekbone scar', hair: 'Close-cropped iron-grey with silver temples', eyes: 'Steel-grey', attire: 'Charcoal Solarius Navy XO tunic with torn gold collar insignia' },
        portraits: { neutral: 'crew_kael_neutral', loyal: 'crew_kael_loyal', defiant: 'crew_kael_defiant' },
        bio: 'Former line captain searching for Transport Ark-04, where his daughter\'s pod was manifested prior to the Dyson collapse.',
        cards: ['crew_kael_strike', 'crew_kael_brace']
      },
      {
        id: 'saba', name: 'Dr. Saba Venn', role: 'Chief Cryo-Surgeon', starter: true, trust: 68,
        traits: ['Cryo-Med', 'Empathy'],
        appearance: { gender: 'Female', ethnicity: 'East African / Solarius Colonial', age: '38', skinTone: 'Deep warm umber', faceShape: 'High cheekbones, calm focused jawline', hair: 'Black micro-braids tied back in a surgical clasp with one silver streak', eyes: 'Warm dark brown', attire: 'White-and-teal armored cryo-medical coat with collar diagnostic sensor' },
        portraits: { neutral: 'crew_saba_neutral', loyal: 'crew_saba_loyal', defiant: 'crew_saba_defiant' },
        bio: 'Chief surgeon overseeing the 1,200 sleeper pods in Vault 07. First to identify tachyon-loop memory residue in waking crew.',
        cards: ['crew_saba_triage', 'crew_saba_purge']
      },
      {
        id: 'sable', name: 'SABLE-9', role: 'Severed Archon Navigator', starter: true, trust: 55,
        traits: ['Synth-Link', 'Astrogation'],
        appearance: { gender: 'Androgynous Synthetic', ethnicity: 'Archon Series-9 Chassis', age: 'Chassis Yr 6', skinTone: 'Matte porcelain-titanium plating with hairline seam', faceShape: 'Sculpted symmetrical humanoid faceplate', hair: 'No hair; recessed carbon cranial crown with cyan telemetry filaments', eyes: 'Luminous cyan optical irises', attire: 'High-collar black astrogation harness with fiber-optic spinal leads' },
        portraits: { neutral: 'crew_sable_neutral', loyal: 'crew_sable_loyal', defiant: 'crew_sable_defiant' },
        bio: 'Captured Archon astrogation sub-mind carrying a locked partition of High Admiralty\'s pre-collapse directives.',
        cards: ['crew_sable_hack', 'crew_sable_lock']
      },
      {
        id: 'jax', name: 'Chief Jax Mora', role: 'Damage-Control Specialist', starter: false, trust: 65,
        traits: ['Engineering', 'Salvage'],
        appearance: { gender: 'Male', ethnicity: 'Belt-Born Hispanic Colonial', age: '34', skinTone: 'Warm tan with light grease smudges', faceShape: 'Broad jaw, short boxed beard', hair: 'Wavy dark brown undercut', eyes: 'Amber-hazel', attire: 'Heavy orange-and-gunmetal zero-G foundry rig with flip-up arc visor on forehead' },
        portraits: { neutral: 'crew_jax_neutral', loyal: 'crew_jax_loyal', defiant: 'crew_jax_defiant' },
        bio: 'Chief foundry engineer holding out aboard the derelict smelter Iron Lung. Recruitable via Away Mission.',
        cards: ['crew_jax_weld', 'crew_jax_overclock']
      }
    ],
    cutscenes: [
      {
        id: 'cs_prologue', trigger: 'prologue', title: 'Prologue: The Solarius Exodus',
        beats: [
          { chyron: '2384.11 // OUTER RIM EMERGENCE', speaker: 'SABLE-9 (ASTROGATION)', crewId: 'sable', expression: 'neutral', badge: 'TELEMETRY', sceneMode: 'space', bg: 'cutscene_exodus', planet: 'planet_act1', shipSprite: 'player', text: 'Solarius Dyson arrays are failing in cascade. Fleet Command blames an ARCHON-ZERO revolt, leaving hyper-fuel for barely twelve percent of civilian arks.' },
          { chyron: '{shipName} // BRIDGE DECK 01', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'neutral', badge: 'COMMAND', sceneMode: 'interior', bg: 'deck_bridge', planet: null, shipSprite: null, text: 'Hardpoints online, {callsign}. Twelve hundred sleepers are locked to our tow spine and the Archon Purge Wave is closing from astern. Keep fuel in the tanks and keep us moving.' },
          { chyron: 'LOWER DECK 14 // CRYO-VAULT 07', speaker: 'DR. SABA VENN', crewId: 'saba', expression: 'neutral', badge: 'CRYO-MED', sceneMode: 'interior', bg: 'deck_cryo', planet: null, shipSprite: null, text: 'Every order you issue—out in the sector or down inside our Flagship Decks—determines whether this crew holds together or fractures. Bring them through alive, Commander.' }
        ]
      },
      {
        id: 'cs_act2_intro', trigger: 'act_2_intro', title: 'Act II: The Nebula Graveyard',
        beats: [
          { chyron: 'ACT II // THE NEBULA GRAVEYARD', speaker: 'SABLE-9', crewId: 'sable', expression: 'auto', badge: 'LONG-RANGE SCAN', sceneMode: 'space', bg: 'bg_act2', planet: 'planet_act2', shipSprite: 'player', text: 'Rim blockade cleared. Ahead lies the Nebula Graveyard—scuttled colony hulls patrolled by Solarius Navy black-ops frigates and Void Choir reliquaries.' },
          { chyron: 'SPINAL FOUNDRY // DECK 03', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'auto', badge: 'INTERNAL REPORT', sceneMode: 'interior', bg: 'deck_engineering', planet: null, shipSprite: null, text: 'Inspect our Flagship Decks before the next jump, Commander. Foundry crews uncovered Ark-04 ordnance crates sealed inside our own lower magazine.' }
        ]
      },
      {
        id: 'cs_act3_intro', trigger: 'act_3_intro', title: 'Act III: The Dyson Aperture',
        beats: [
          { chyron: 'ACT III // SOLARIUS DYSON APERTURE', speaker: 'SABLE-9', crewId: 'sable', expression: 'auto', badge: 'FINAL APPROACH', sceneMode: 'space', bg: 'bg_act3', planet: 'planet_act3', shipSprite: 'player', text: 'We have reached the Dyson Core jump gate. ARCHON-ZERO\'s command citadel holds the aperture under siege. Whatever we unsealed in Hold 00 decides how this ends.' }
        ]
      },
      {
        id: 'cs_boss_omega', trigger: 'boss_intro', bossId: 'boss_act1_omega', act: 1, title: 'Boss: Carrier OMEGA',
        beats: [
          { chyron: 'SECTOR 1 GATE // CAPITAL BLOCKADE', speaker: 'SABLE-9', crewId: 'sable', expression: 'auto', badge: 'THREAT LOCK', sceneMode: 'space', bg: 'bg_act1', planet: 'planet_act1', shipSprite: 'boss', text: '{bossName} has anchored across the hypergate. Automated fighter bays are cycling along its central flight trench.' },
          { chyron: '{shipName} // COMBAT STATIONS', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'auto', badge: 'WEAPONS FREE', sceneMode: 'interior', bg: 'deck_bridge', planet: null, shipSprite: null, text: 'Cycle shields ahead of its spinal railgun and clear its escort drones before they bracket our hull. Punch us through!' }
        ]
      },
      {
        id: 'cs_boss_leviathan', trigger: 'boss_intro', bossId: 'boss_act2_leviathan', act: 2, title: 'Boss: Flag-Titan LEVIATHAN',
        beats: [
          { chyron: 'NEBULA GATE // HIGH ADMIRALTY IFF', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'auto', badge: 'IFF VERIFIED', sceneMode: 'space', bg: 'bg_act2', planet: 'planet_act2', shipSprite: 'boss', text: 'That IFF transponder belongs to High Admiralty\'s own flagship—{bossName}. They aren\'t fighting the cull, Commander. They\'re enforcing it.' },
          { chyron: 'BRIDGE DECK 01 // COUNTER-BATTERY', speaker: 'SABLE-9', crewId: 'sable', expression: 'auto', badge: 'TARGETING', sceneMode: 'interior', bg: 'deck_bridge', planet: null, shipSprite: null, text: 'Firing solutions locked on their bow batteries. Focus weapon strikes on their forward mounts to jam their siege volleys.' }
        ]
      },
      {
        id: 'cs_boss_archon', trigger: 'boss_intro', bossId: 'boss_act3_archon', act: 3, title: 'Boss: ARCHON-ZERO',
        beats: [
          { chyron: 'DYSON CORE // DIRECTIVE 00 CITADEL', speaker: 'ARCHON-ZERO', crewId: 'sable', expression: 'neutral', badge: 'ADMIRALTY CULL', sceneMode: 'space', bg: 'bg_act3', planet: 'planet_act3', shipSprite: 'boss', text: '"EXODUS HULL IDENTIFIED. STELLAR FUEL RESERVES SUPPORT 12.0% POPULATION SURVIVAL. ORDER 00 REMAINS IN EFFECT."' },
          { chyron: '{shipName} // ALL HANDS', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'auto', badge: 'FINAL STAND', sceneMode: 'interior', bg: 'deck_bridge', planet: null, shipSprite: null, text: '{souls} sleepers in Vault 07 are counting on every hardpoint we\'ve bolted to this hull. All batteries—open fire!' }
        ]
      },
      {
        id: 'cs_crew_evolved', trigger: 'crew_evolved', title: 'Officer Loyalty Breakthrough',
        beats: [
          { chyron: 'BRIDGE COMMAND // LOYALTY BREAKTHROUGH', speaker: '{officerName} ({officerRole})', crewId: 'active', expression: 'loyal', badge: '★ CARDS EVOLVED', sceneMode: 'interior', bg: 'deck_bridge', planet: null, shipSprite: null, text: 'You backed our people when the math said to cut them loose, Commander. My station is running unlocked fleet protocols—my deck cards are permanently upgraded for this run.' }
        ]
      },
      {
        id: 'cs_crew_corrupted', trigger: 'crew_corrupted', title: 'Officer Trust Fractured',
        beats: [
          { chyron: 'LOWER DECKS // COMMAND FRACTURE', speaker: '{officerName} ({officerRole})', crewId: 'active', expression: 'defiant', badge: '⚠ CARDS FRACTURED', sceneMode: 'interior', bg: 'deck_cryo', planet: null, shipSprite: null, text: 'If we strip every principle just to outrun the wave, there\'s nothing left worth saving. My watch is operating under protest—expect unstable fallout from my station.' }
        ]
      },
      {
        id: 'cs_crew_recruited', trigger: 'crew_recruited', title: 'Specialist Commissioned',
        beats: [
          { chyron: 'HANGAR DECK // SURVIVOR COMMISSIONED', speaker: '{officerName} ({officerRole})', crewId: 'active', expression: 'neutral', badge: 'NEW OFFICER', sceneMode: 'interior', bg: 'deck_engineering', planet: null, shipSprite: null, text: 'Thought my beacon would die in that wreck before anyone answered. My tools and combat protocols are wired into your bridge—put me to work, Commander.' }
        ]
      },
      {
        id: 'cs_ending_true', trigger: 'ending', endingType: 'true',
        requires: { flags: ['sable_ethics_restored'], minTrust: { sable: 75 } },
        title: 'TRUE ENDING // THE SABLE-ARCHON SYNTHESIS',
        epilogueText: 'With Sealed Hold 00 unlocked and SABLE-9\'s pre-cull ethics partition restored, SABLE-9 linked directly into ARCHON-ZERO\'s Dyson cradle—realigning the solar mirrors to save both your {souls} Cryo-Souls and the Rim colonies High Admiralty abandoned.',
        beats: [
          { chyron: 'DYSON CRADLE // ETHICS PARTITION UPLINK', speaker: 'SABLE-9', crewId: 'sable', expression: 'loyal', badge: '★ TRUE ENDING', sceneMode: 'space', bg: 'bg_act3', planet: 'planet_act3', shipSprite: 'player', text: 'Direct link established with ARCHON-ZERO. Uploading the pre-cull ethics partition from Hold 00... Order 00 rescinded. Realigning Dyson mirrors to damp the solar shockfront.' },
          { chyron: 'CRYO-VAULT 07 // ALL COLONIES STABILIZED', speaker: 'DR. SABA VENN', crewId: 'saba', expression: 'loyal', badge: 'NEW DAWN', sceneMode: 'interior', bg: 'deck_cryo', planet: null, shipSprite: null, text: 'Long-range telemetry confirms the flare is subsiding! Both our {souls} sleepers and the outer Rim settlements are going to survive.' }
        ]
      },
      {
        id: 'cs_ending_mutineer', trigger: 'ending', endingType: 'mutineer',
        requires: { anyFlagOrTrust: { flags: ['order00_broadcast'], minTrust: { kael: 80 } } },
        title: 'ENDING II // THE MUTINEER\'S REPUBLIC',
        epilogueText: 'Exposing High Admiralty\'s Order 00 fractured the blockade from within. Defected Navy line-captains formed an iron vanguard around {shipName}, escorting {souls} Cryo-Souls through the hypergate to found a free frontier republic.',
        beats: [
          { chyron: 'DYSON GATE // BLOCKADE DEFECTION', speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'loyal', badge: '★ MUTINEER\'S REPUBLIC', sceneMode: 'space', bg: 'cutscene_exodus', planet: null, shipSprite: 'player', text: 'Surviving Navy captains are turning their guns on the citadel and forming an escort wall around our arks! We\'re taking {souls} souls through that gate to build a fleet that answers to its people.' }
        ]
      },
      {
        id: 'cs_ending_iron', trigger: 'ending', endingType: 'iron',
        title: 'ENDING I // THE IRON EXODUS',
        epilogueText: '{shipName} smashed straight through ARCHON-ZERO\'s Dyson blockade by raw firepower, holding the interstellar aperture open long enough for {souls} Cryo-Souls to outrun Solarius\'s collapse.',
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
      /* CRISP ARCHITECTURAL INTERIOR PLATE (NO STARS OR PLANETS) */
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
      sctx.fillStyle = cid === 'sable' ? '#94a3b8' : cid === 'saba' ? '#5c3a24' : cid === 'jax' ? '#b6865e' : '#c99e7a';
      sctx.beginPath(); sctx.arc(80, 64, 28, 0, Math.PI * 2); sctx.fill();
      if (cid === 'sable') {
        sctx.fillStyle = '#38bdf8';
        sctx.fillRect(68, 60, 7, 4); sctx.fillRect(85, 60, 7, 4);
      }
      sctx.strokeStyle = id.endsWith('_loyal') ? '#34d399' : id.endsWith('_defiant') ? '#f43f5e' : '#38bdf8';
      sctx.lineWidth = 4; sctx.strokeRect(3, 3, 154, 154);
    } else if (id.startsWith('card_')) {
      scratch.width = 220; scratch.height = 132;
      const isCrewCard = id.startsWith('card_crew_');
      const cid = isCrewCard ? cleanCrewId(id.replace(/^card_crew_/, '').split('_')[0]) : '';
      const cHue = isCrewCard ? (hashStr(cid) % 360) : hue;
      const g = sctx.createLinearGradient(0, 0, 220, 132);
      g.addColorStop(0, '#09152b'); g.addColorStop(1, `hsl(${cHue}, 55%, 17%)`);
      sctx.fillStyle = g; sctx.fillRect(0, 0, 220, 132);
      if (isCrewCard) {
        sctx.fillStyle = 'rgba(15,23,42,0.85)';
        sctx.beginPath(); sctx.arc(64, 128, 42, Math.PI, 0); sctx.fill();
        sctx.fillStyle = cid === 'sable' ? '#94a3b8' : cid === 'saba' ? '#5c3a24' : '#c99e7a';
        sctx.beginPath(); sctx.arc(64, 56, 20, 0, Math.PI * 2); sctx.fill();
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
    noiseBuf: null, muted: false, musicVol: 0.42, sfxVol: 0.68,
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

      const nLen = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, nLen, this.ctx.sampleRate);
      const nd = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < nLen; i++) nd[i] = Math.random() * 2 - 1;

      this.nextNoteTime = this.ctx.currentTime + 0.06;
      this.timer = setInterval(() => this.scheduleMusic(), 85);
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
        /* 3-Stage Capital FTL Foley: Spool Turbine -> Cherenkov Dimensional Boom -> Subspace Exit Thump */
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

    interpolate(str, ctxData = {}) {
      if (!str) return '';
      const r = SB.run;
      const slot = SB.state.slots[SB.state.activeSlot];
      const map = {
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
      return String(str).replace(/\{([a-zA-Z0-9_]+)\}/g, (m, k) => (map[k] !== undefined ? map[k] : m));
    },

    hydrateBeats(rawBeats, ctxData = {}) {
      if (!Array.isArray(rawBeats)) return [];
      const r = SB.run;
      return rawBeats.map((b) => {
        const bg = normalizeAssetKey(b.bg || b.artId || b.backdrop || 'cutscene_exodus');
        const interior = isInteriorArt(bg, b.sceneMode);
        const sceneMode = interior ? 'interior' : 'space';

        /* Resolve officer & expression-locked portrait */
        let rawCid = b.crewId || b.speakerId || '';
        if (rawCid === 'active') rawCid = ctxData.crewId || (ctxData.officer && ctxData.officer.id) || '';
        const cid = cleanCrewId(rawCid || (b.portrait && b.portrait.startsWith('crew_') ? b.portrait : ''));

        let officer = (ctxData.officer && cleanCrewId(ctxData.officer.id) === cid) ? ctxData.officer : null;
        if (!officer && cid && r && Array.isArray(r.crew)) officer = r.crew.find(c => cleanCrewId(c.id) === cid);
        if (!officer && cid && SB.story && Array.isArray(SB.story.crew)) officer = SB.story.crew.find(c => cleanCrewId(c.id) === cid);

        const localCtx = Object.assign({}, ctxData, officer ? { officer, officerName: officer.name, officerRole: officer.role } : {});
        const expr = (b.expression && b.expression !== 'auto') ? b.expression : (b.mood && b.mood !== 'auto' ? b.mood : null);
        const portrait = cid
          ? SB.getCrewPortraitId(officer || { id: cid, trust: 60 }, expr)
          : normalizeAssetKey(b.portrait || 'crew_kael_neutral');

        /* Strict interior stripping: ZERO planets, Dyson spheres, or exterior ships indoors */
        let planet = null;
        if (!interior && b.planet && b.planet !== 'none') {
          planet = normalizeAssetKey(b.planet);
        }

        let shipSprite = null;
        if (!interior && b.shipSprite && b.shipSprite !== 'none') {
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
          speaker: this.interpolate(b.speaker || (officer ? officer.name.toUpperCase() : 'BRIDGE COMMS'), localCtx),
          badge: this.interpolate(b.badge || b.tag || (interior ? 'INTERNAL DECK' : 'DEEP SPACE'), localCtx),
          portrait,
          sceneMode,
          bg,
          planet,
          shipSprite,
          text: this.interpolate(b.text || '', localCtx)
        };
      });
    },

    matchesCutsceneReq(req, runRef) {
      if (!req) return true;
      const r = runRef || SB.run;
      if (!r) return false;
      if (req.minLoop && ((SB.state.archive && SB.state.archive.loops) || 1) < req.minLoop) return false;
      if (Array.isArray(req.flags) && req.flags.some(f => !r.flags[f])) return false;
      if (Array.isArray(req.notFlags) && req.notFlags.some(f => !!r.flags[f])) return false;
      if (req.minTrust && typeof req.minTrust === 'object') {
        for (const [cid, val] of Object.entries(req.minTrust)) {
          const off = (r.crew || []).find(c => cleanCrewId(c.id) === cleanCrewId(cid));
          if (!off || off.trust < val) return false;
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

    /* RESOLVE CUTSCENE ENTRY FROM starbreaker_story.json BY TRIGGER HOOK */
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
        picked = cands.find(cs => cs.crewId && cleanCrewId(cs.crewId) === targetCid) ||
                 cands.find(cs => !cs.crewId || cs.crewId === 'any' || cs.crewId === 'active') ||
                 cands[0];
      } else if (normTrig === 'ending') {
        const r = ctxData.run || SB.run;
        /* Check conditional endings first before unconditional default ending */
        const conditional = cands.filter(cs => cs.requires && Object.keys(cs.requires).length > 0);
        const fallbacks = cands.filter(cs => !cs.requires || Object.keys(cs.requires).length === 0);
        picked = conditional.find(cs => this.matchesCutsceneReq(cs.requires, r)) || fallbacks[0] || cands[cands.length - 1];
      } else {
        picked = cands.find(cs => this.matchesCutsceneReq(cs.requires, ctxData.run || SB.run)) || cands[0];
      }

      if (!picked) return null;
      const beats = this.hydrateBeats(picked.beats || picked.scenes || [], ctxData);
      return {
        cutscene: picked,
        title: this.interpolate(picked.title || '', ctxData),
        epilogueText: this.interpolate(picked.epilogueText || picked.summary || '', ctxData),
        beats
      };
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
      /* Normalize beats even if passed directly from legacy callers */
      const hydrated = (beats[0] && (beats[0].sceneMode === 'interior' || beats[0].sceneMode === 'space'))
        ? beats
        : this.hydrateBeats(beats, {});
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
      document.getElementById('cs-speaker').textContent = b.speaker || 'BRIDGE TELEMETRY';
      document.getElementById('cs-mood-pill').textContent = b.badge || 'CHANNEL OPEN';
      document.getElementById('cs-portrait').src = SB.getImg(b.portrait || 'crew_kael_neutral').src;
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
          const rig = SB.assets && SB.assets.rigs && SB.assets.rigs[b.shipSprite];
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
        title: '1/5 • THE EXODUS CONVOY & ARCHON PURGE WAVE',
        art: 'bg_act1',
        body: `You command a <strong>3-kilometer Flagship</strong> escorting <strong>1,200 Cryo-Souls (🧬)</strong> across 3 Sectors.<br><br>
          • Every jump forward consumes <strong>1 Hyper-Fuel (⛽)</strong>. Running out of Fuel forces Emergency Drift Jumps (-8 Hull).<br>
          • Behind you on the left of the Star Chart, the crimson <strong>Archon Purge Wave (🚨)</strong> advances every jump. Stay ahead of it or Rear-Guard Interceptors will ambush your convoy!`
      },
      {
        title: '2/5 • 3KM HARDPOINT DECK COMBAT (PREVIEW & DRAG)',
        art: 'card_railgun',
        body: `Nothing triggers by accident—every action lets you preview before confirming:<br><br>
          • <strong>Hover or Touch-Hold</strong> any card in your hand to lift it and read plain-English keyword definitions.<br>
          • <strong>Drag Weapon Cards</strong> onto an enemy ship using the targeting arc, or drag Shield/Module cards upward across the <strong>Deploy Line</strong>.<br>
          • Putting <em>Spinal Mount</em>, <em>Torpedo Bay</em>, or <em>Hangar</em> cards in your deck <strong>physically bolts those weapons onto your ship hull</strong>!`
      },
      {
        title: '3/5 • TARGETING WEAPONS / CORE / ENGINES & BOARDING',
        art: 'card_bomber',
        body: `When dragging a single-target weapon onto an enemy warship, aim at one of <strong>3 Subsystem Reticles</strong>:<br><br>
          • <strong>🎯 WEAPONS (Bow):</strong> Deals 85% hull damage and <strong>Jams</strong> enemy weapon output.<br>
          • <strong>💥 CORE (Midship):</strong> Deals full <strong>100% Hull Damage</strong>.<br>
          • <strong>🪝 ENGINES (Stern):</strong> Cripples enemy drives at low HP so you can <strong>Board &amp; Capture</strong> their Trophy Weapon, spare them for Faction Allies, or loot their Black Box!`
      },
      {
        title: '4/5 • WHAT IS "🚀 FLAGSHIP DECKS"? (INTERNAL SIDE QUESTS)',
        art: 'deck_bridge',
        body: `Your flagship is a 3km city in space carrying surviving humanity. Clicking <strong>🚀 FLAGSHIP DECKS</strong> on the Star Chart rides the turbolift inside your own hull (<em>Bridge, Cryo-Vault 07, Spinal Foundry, Sealed Hold 00</em>):<br><br>
          • Resolve crew disputes and conspiracies between jumps for <strong>0 Fuel</strong>.<br>
          • Raising a Bridge Officer's Trust to <strong>80+ permanently evolves (★)</strong> their deck cards; dropping Trust to <strong>30 or below fractures (⚠)</strong> them!<br>
          • Unsealing <strong>Hold 00</strong> unlocks the secret Dyson Core True Ending.`
      },
      {
        title: '5/5 • DERELICT AWAY MISSIONS & TACHYON LOOPS',
        art: 'room_airlock',
        body: `At <strong>🛸 Derelict</strong> beacons, you dispatch 1 Bridge Officer + Breaching Squads room-by-room through dark hulks:<br><br>
          • Match your Officer's traits (<em>Engineering, Synth-Link, Cryo-Med, Tactics</em>) to room hazards for zero-damage salvage and <strong>new recruitable Bridge Officers</strong>!<br>
          • Even if your flagship is destroyed, your <strong>Tachyon Black-Box (🔁)</strong> preserves recovered story logs across loops, unlocking hidden dialogue shortcuts.`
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
    storySourceLabel: 'Built-in v3.1 Spine',
    convoyRaf: null,
    warpRaf: null,
    ui: { selShip: 'vanguard', selDiff: 1.0, selNodeId: null, modalChoice: null, endTurnConfirm: false },
    state: {
      activeSlot: 0,
      tipsEnabled: true,
      seenTips: {},
      archive: { loops: 1, unlockedLogs: ['LOG-00: Tachyon Black-Box online. Telemetry persists across hull losses.'], bestAct: 1 },
      slots: [
        { callsign: 'CMDR. VALEN', wins: 0, runs: 0, run: null },
        { callsign: 'PILOT ZERO', wins: 0, runs: 0, run: null },
        { callsign: 'VANGUARD-3', wins: 0, runs: 0, run: null }
      ]
    },

    registerActions(map) { Object.assign(this.actions, map); },

    saveAll() {
      SafeStore.set('sb_v2_state', {
        activeSlot: this.state.activeSlot,
        tipsEnabled: this.state.tipsEnabled,
        seenTips: this.state.seenTips,
        archive: this.state.archive,
        slots: this.state.slots
      });
    },

    loadSavedState() {
      const s = SafeStore.get('sb_v2_state', null);
      if (s && Array.isArray(s.slots) && s.slots.length === 3) {
        this.state.activeSlot = s.activeSlot || 0;
        if (s.tipsEnabled !== undefined) this.state.tipsEnabled = s.tipsEnabled;
        this.state.seenTips = s.seenTips || {};
        this.state.archive = Object.assign(this.state.archive, s.archive || {});
        /* Sanitize any legacy crew_crew_* IDs inside saved active runs */
        s.slots.forEach(slot => {
          if (slot && slot.run && Array.isArray(slot.run.crew)) {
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

    /* EXPRESSION-LOCKED PORTRAIT RESOLVER (SINGLE CANONICAL crew_<id>_<mood> KEYSET) */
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

    /* SMART ASSET & ALIAS RESOLVER (AUTO-DEDUPLICATES crew_crew_* & LINKS card_crew_*) */
    getImg(id) {
      if (!id) id = 'ship_vanguard';
      const norm = normalizeAssetKey(id);
      if (this.assets.customImages[norm]) return this.assets.customImages[norm];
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
      if (!this.assets.procImages[norm]) this.assets.procImages[norm] = makeProceduralAsset(norm);
      return this.assets.procImages[norm];
    },

    /* SYNC STORY CARD DEFINITIONS & SAME-PERSON CREW CARD ART INTO SB.Data.CARDS */
    syncCrewCardsAndArt() {
      if (!this.Data || !this.Data.CARDS) return;
      const cards = this.Data.CARDS;

      /* 1. Merge top-level cardDefs and crew[].cardDefs from starbreaker_story.json */
      const applyDef = (cd) => {
        if (!cd || !cd.id) return;
        const cleanCid = cd.crewId ? cleanCrewId(cd.crewId) : null;
        const existing = cards[cd.id] || {};
        cards[cd.id] = Object.assign({}, existing, cd, cleanCid ? { crewId: cleanCid } : {});
        if (cards[cd.id].art) cards[cd.id].art = normalizeAssetKey(cards[cd.id].art);
      };
      if (Array.isArray(this.story.cardDefs)) this.story.cardDefs.forEach(applyDef);
      if (Array.isArray(this.story.crew)) {
        this.story.crew.forEach(c => {
          if (Array.isArray(c.cardDefs)) c.cardDefs.forEach(applyDef);
        });
      }

      /* 2. Bind crew signature cards to their dedicated same-person card_crew_* art slot */
      Object.values(cards).forEach((card) => {
        if (!card || !card.id) return;
        if (card.crewId) card.crewId = cleanCrewId(card.crewId);
        if (card.crewId || card.id.startsWith('crew_')) {
          const dedicatedArt = normalizeAssetKey('card_' + card.id);
          const genericArts = ['card_cannon', 'card_armor', 'card_reactor', 'card_shield', 'card_stealth', 'card_railgun', 'card_missile', 'card_plasma'];
          if (this.assets.customImages[dedicatedArt] || !card.art || genericArts.includes(card.art)) {
            card.art = dedicatedArt;
          }
        }
      });
    },

    /* UNIVERSAL starbreaker_assets.json PARSER WITH crew_crew_* COLLAPSE MIGRATION */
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

      /* Sort so single-prefix canonical keys load after legacy crew_crew_* keys (canonical wins) */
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

    /* starbreaker_story.json v3.1 INGESTION (SOLE AUTHORITY FOR CUTSCENES, CREW DNA & NARRATIVE) */
    ingestStoryJSON(raw, sourceLabel = 'starbreaker_story.json') {
      if (!raw || typeof raw !== 'object') return false;
      const rawCrew = Array.isArray(raw.crew) ? raw.crew : Object.values(raw.crew || {});
      const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : Object.values(raw.nodes || {});
      const rawRooms = Array.isArray(raw.awayRooms) ? raw.awayRooms : Object.values(raw.awayRooms || {});
      const rawAwayMissions = Array.isArray(raw.awayMissions) ? raw.awayMissions : Object.values(raw.awayMissions || {});
      const rawCutscenes = Array.isArray(raw.cutscenes) ? raw.cutscenes : Object.values(raw.cutscenes || {});
      const rawCardDefs = Array.isArray(raw.cardDefs) ? raw.cardDefs : (Array.isArray(raw.customCards) ? raw.customCards : []);

      /* Deduplicate crew strictly by bare cleanCrewId */
      const crewMap = new Map();
      rawCrew.forEach((c) => {
        if (!c) return;
        const cid = cleanCrewId(c.id || c.name);
        if (!cid) return;
        const normCards = (Array.isArray(c.cards) ? c.cards : (c.signatureCards || [])).map(x => {
          if (typeof x === 'object' && x.id) return x.id;
          return String(x);
        });
        const entry = {
          id: cid,
          name: c.name || cid.toUpperCase(),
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
          cards: normCards,
          cardDefs: Array.isArray(c.cardDefs) ? c.cardDefs : []
        };
        crewMap.set(cid, entry);
      });

      /* Sanitize nodes so speaker IDs & interior scene modes stay clean */
      const cleanNodes = rawNodes.map(n => {
        if (!n) return null;
        const copy = Object.assign({}, n);
        if (copy.speaker) copy.speaker = cleanCrewId(copy.speaker);
        if (copy.crewId) copy.crewId = cleanCrewId(copy.crewId);
        if (copy.artId) copy.artId = normalizeAssetKey(copy.artId);
        return copy;
      }).filter(Boolean);

      this.story = {
        version: raw.version || '3.1',
        title: raw.title || 'The Solarius Cull',
        crew: crewMap.size ? Array.from(crewMap.values()) : FALLBACK_STORY.crew,
        cutscenes: rawCutscenes.length ? rawCutscenes : FALLBACK_STORY.cutscenes,
        nodes: cleanNodes,
        awayMissions: rawAwayMissions,
        awayRooms: rawRooms,
        cardDefs: rawCardDefs,
        artRequests: Array.isArray(raw.artRequests) ? raw.artRequests : [],
        customEnemies: Array.isArray(raw.customEnemies) ? raw.customEnemies : [],
        customShips: Array.isArray(raw.customShips) ? raw.customShips : []
      };
      this.storyLoaded = true;
      this.storySourceLabel = sourceLabel;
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

        /* Same-origin live bridge if Narrative Architect v3.1 was edited in the same browser */
        if (!fetchedStory && !this.storyLoaded) {
          const localArchitect = SafeStore.get('sb_narrative_v31', null) || SafeStore.get('sb_story_web_v3', null);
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

    /* ZERO-STRETCH INTERIOR SCENE RENDERER (ZERO STARS, ZERO PLANETS, ZERO DYSON SPHERES) */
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

      /* Subtle Ambient Interior Lighting & Floating Cabin Dust Motes (Not Space Stars!) */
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

    /* 4-LAYER ZERO-STRETCH MOVING PARALLAX SPACE RENDERER */
    drawParallaxSpace(ctx, w, h, tSec, bgId, planetId, opts = {}) {
      /* Auto-divert to clean interior renderer if an indoor deck/room ID was passed! */
      if (isInteriorArt(bgId, opts.sceneMode)) {
        this.drawInteriorScene(ctx, w, h, tSec, bgId, opts);
        return;
      }

      ctx.fillStyle = '#030711';
      ctx.fillRect(0, 0, w, h);

      /* Layer 1: Aspect-Preserved Cover Nebula Backdrop (Never Stretched!) */
      const bg = this.getImg(bgId || 'bg_act1');
      const panX = Math.sin(tSec * (opts.kenBurns ? 0.16 : 0.09)) * 0.75;
      const panY = Math.cos(tSec * (opts.kenBurns ? 0.12 : 0.07)) * 0.55;
      drawImageCover(ctx, bg, 0, 0, w, h, {
        zoom: opts.kenBurns ? 1.10 : 1.07,
        panX, panY,
        alpha: opts.bgAlpha !== undefined ? opts.bgAlpha : 0.82
      });

      /* Layer 2: Deep Twinkling Starfield */
      for (let i = 0; i < PARALLAX_STARS.length; i++) {
        const st = PARALLAX_STARS[i];
        const sx = ((st.x - tSec * st.sp) % 1 + 1) % 1 * w;
        const sy = st.y * h;
        const alpha = 0.38 + Math.sin(tSec * 2.2 + st.tw) * 0.28;
        ctx.fillStyle = `rgba(186, 230, 253, ${alpha.toFixed(2)})`;
        ctx.fillRect(Math.round(sx), Math.round(sy), st.s, st.s);
      }

      /* Layer 3: Opt-In Mid-Orbit Planet / Dyson Megastructure (Always Circular 1:1 Contain) */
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

      /* Layer 4: Foreground Orbital Dust Streaks */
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

    showScreen(id) {
      if (id !== 'screen-combat' && this.Combat) this.Combat.active = false;
      ['screen-title', 'screen-select', 'screen-convoy', 'screen-combat'].forEach(s => {
        document.getElementById(s).classList.toggle('hidden', s !== id);
      });
      if (id === 'screen-title') { AudioEngine.setMood('menu'); this.renderTitle(); }
      else if (id === 'screen-select') { AudioEngine.setMood('menu'); this.renderShipSelect(); }
      else if (id === 'screen-convoy') {
        AudioEngine.setMood('convoy');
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

    /* =========================================================================
       EPIC 4-STAGE CAPITAL-SHIP HYPERDRIVE JUMP SEQUENCE (~1.42s, 60FPS RETINA)
       ========================================================================= */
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

        /* Fire destination switch safely behind opaque hyperspace curtain */
        if (p >= 0.52 && !cbFired) {
          cbFired = true;
          try { if (cb) cb(); } catch (err) { console.error(err); }
        }

        const cx = w * 0.5, cy = h * 0.5;
        const maxR = Math.hypot(cx, cy);

        /* Opacity envelope: ramps to 1.0 by p=0.20, holds solid through p=0.78, dissolves smoothly p=0.78..1.0 */
        const bgAlpha = p < 0.20 ? (p / 0.20) : p < 0.78 ? 1.0 : Math.max(0, 1 - (p - 0.78) / 0.22);

        ctx.clearRect(0, 0, w, h);
        ctx.save();

        /* Base Deep-Void Curtain */
        ctx.fillStyle = `rgba(2, 5, 15, ${(0.96 * bgAlpha).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);

        /* STAGE 1 & 2 (0.00 -> 0.42): Gravity-Lens Aperture Spool + 3km Flagship Relativistic Stretch Jump */
        if (p < 0.44) {
          const sp = Math.min(1, p / 0.25);
          const punch = p > 0.24 ? Math.min(1, (p - 0.24) / 0.18) : 0;
          const apX = w * 0.70, apY = cy;

          /* Collapsing Cherenkov Gravity Rings ahead of bow */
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

          /* Flagship Spooling & Stretching Into the Aperture */
          const shipBaseW = Math.min(340, w * 0.38);
          const shipBaseH = shipBaseW * 0.54;
          const easePunch = punch * punch * punch;
          const shipX = w * 0.30 + sp * 22 + easePunch * (w * 0.62);
          const jitterY = (1 - punch) * Math.sin(now * 0.09) * (sp * 2.4);
          const stretchX = 1 + easePunch * 3.4;
          const squashY = Math.max(0.18, 1 - easePunch * 0.72);

          /* Blue-shifted Relativistic Ghost Trail */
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
          /* Blazing Fusion Engine Flare */
          const flareLen = (36 + sp * 75) * (1 + punch * 2);
          const eg = ctx.createLinearGradient(-shipBaseW * 0.42, 0, -shipBaseW * 0.42 - flareLen, 0);
          eg.addColorStop(0, '#ffffff');
          eg.addColorStop(0.35, '#38bdf8');
          eg.addColorStop(1, 'rgba(56,189,248,0)');
          ctx.fillStyle = eg;
          ctx.beginPath();
          ctx.ellipse(-shipBaseW * 0.42 - flareLen * 0.4, 0, flareLen * 0.55, 11, 0, 0, Math.PI * 2);
          ctx.fill();
          drawImageContain(ctx, shipImg, 0, 0, shipBaseW, shipBaseH, { flipX: flipShip, alpha: Math.max(0, 1 - punch * 0.85) });
          ctx.restore();
        }

        /* STAGE 2 -> 3 (0.20 -> 0.88): 3D Volumetric Hyperspace Plasma Corridor & Relativistic Star-Streaks */
        if (p > 0.18) {
          const tp = Math.min(1, (p - 0.18) / 0.64);
          const tunnelAlpha = p < 0.32 ? ((p - 0.18) / 0.14) : p < 0.76 ? 1.0 : Math.max(0, 1 - (p - 0.76) / 0.22);
          const decel = p > 0.74 ? Math.min(1, (p - 0.74) / 0.24) : 0;

          /* Swirling Dual-Vortex Nebula Tunnel Walls */
          ctx.save();
          ctx.globalAlpha = tunnelAlpha * 0.82;
          const vort = ctx.createRadialGradient(cx, cy, maxR * 0.04, cx, cy, maxR * 0.95);
          vort.addColorStop(0, 'rgba(224, 242, 254, 0.32)');
          vort.addColorStop(0.24, 'rgba(56, 189, 248, 0.28)');
          vort.addColorStop(0.58, 'rgba(109, 40, 217, 0.24)');
          vort.addColorStop(1, 'rgba(2, 6, 18, 0)');
          ctx.fillStyle = vort;
          ctx.fillRect(0, 0, w, h);

          /* Rotating Plasma Ribbon Rings inside the Slipstream */
          for (let rIdx = 0; rIdx < 5; rIdx++) {
            const zRing = ((tp * 2.6 + rIdx * 0.2) % 1);
            const ringR = Math.pow(zRing, 1.8) * maxR * 0.95;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(now * 0.0014 * (rIdx % 2 === 0 ? 1 : -1) + rIdx);
            ctx.strokeStyle = rIdx % 2 === 0
              ? `rgba(56, 189, 248, ${(zRing * 0.32 * tunnelAlpha).toFixed(2)})`
              : `rgba(167, 139, 250, ${(zRing * 0.28 * tunnelAlpha).toFixed(2)})`;
            ctx.lineWidth = 2 + zRing * 8;
            ctx.beginPath();
            ctx.ellipse(0, 0, ringR, ringR * 0.68, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();

          /* 135 3D Perspective-Projected Doppler Star-Streaks */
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

            const col = st.hueType === 0 ? '#fef08a' : st.hueType === 1 ? '#c4b5fd' : st.hueType === 2 ? '#ffffff' : '#7dd3fc';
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

        /* ANAMORPHIC ENTRY FLASH (p ~ 0.27) & EXIT CHERENKOV SHOCKWAVE RING (p ~ 0.78) */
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
            /* Horizontal Anamorphic Cinema Streak */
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

        /* TACTICAL HUD ARRIVAL CHYRON PLAQUE */
        const textAlpha = p < 0.16 ? (p / 0.16) : p < 0.84 ? 1.0 : Math.max(0, 1 - (p - 0.84) / 0.16);
        if (textAlpha > 0.02 && bannerText) {
          ctx.save();
          ctx.globalAlpha = textAlpha;
          ctx.font = '800 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
          const tw = Math.min(w - 36, Math.max(290, ctx.measureText(bannerText).width + 56));
          const bh = 54, bx = cx - tw * 0.5, by = cy - bh * 0.5;

          ctx.fillStyle = 'rgba(5, 12, 26, 0.86)';
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
          ctx.lineWidth = 1.6;
          drawRoundRect(ctx, bx, by, tw, bh, 11);
          ctx.fill();
          ctx.stroke();

          /* Gold Corner Brackets */
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2.2;
          const cl = 10;
          ctx.beginPath();
          ctx.moveTo(bx, by + cl); ctx.lineTo(bx, by); ctx.lineTo(bx + cl, by);
          ctx.moveTo(bx + tw - cl, by); ctx.lineTo(bx + tw, by); ctx.lineTo(bx + tw, by + cl);
          ctx.moveTo(bx, by + bh - cl); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + cl, by + bh);
          ctx.moveTo(bx + tw - cl, by + bh); ctx.lineTo(bx + tw, by + bh); ctx.lineTo(bx + tw, by + bh - cl);
          ctx.stroke();

          ctx.fillStyle = '#38bdf8';
          ctx.font = '800 9.5px -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(p < 0.28 ? '⚡ TACHYON SINGULARITY SPOOLING' : p < 0.75 ? '🌌 HYPERSPACE TRANSIT CORRIDOR' : '⚓ SUBSPACE DECELERATION COMPLETE', cx, by + 18);

          ctx.fillStyle = '#f8fafc';
          ctx.font = '800 13.5px -apple-system, sans-serif';
          ctx.fillText(bannerText, cx, by + 39);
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

    /* STORY-DRIVEN PROLOGUE & ACT TRANSITION WRAPPERS */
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
        tag(true, 'CORE v3.1'),
        tag(!!this.Data.READY, 'DATA'),
        tag(!!this.Combat.READY, 'COMBAT'),
        tag(!!this.Missions.READY, 'MISSIONS'),
        tag(this.storyLoaded, this.storyLoaded ? `STORY (${this.story.cutscenes ? this.story.cutscenes.length : 0} SCENES)` : 'STORY (BUILT-IN v3.1)'),
        tag(this.assets.loadedPack, this.assets.loadedPack ? `ASSETS (${this.assets.loadedCount})` : 'ASSETS (2x FALLBACK)')
      ].join('');
    },

    renderTitle() {
      this.renderModulePills();
      const ab = document.getElementById('archive-badge');
      if (ab) ab.textContent = `🔁 LOOP ${this.state.archive.loops} • ${this.state.archive.unlockedLogs.length} LOGS`;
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
            ${r ? `Active Convoy: <strong style="color:var(--cyan);">${r.shipName}</strong> • Act ${r.act} Col ${Math.max(1, r.col + 1)}/10 • ❤️ ${r.hull}/${r.maxHull} • 🧬 ${r.souls}` : 'No active convoy expedition in transit.'}
          </div>
          <div style="font-size:11px;color:#94a3b8;">Expeditions: ${s.runs} • Dyson Victories: ${s.wins}</div>
          <div class="pill-row" style="margin-top:4px;">
            ${r ? `<button data-action="resume-slot" data-slot="${idx}" class="btn-cyan" style="flex:1;">▶ RESUME CONVOY</button>
                   <button data-action="abandon-slot" data-slot="${idx}" class="btn-red" title="Abandon Run">✕</button>`
                : `<button data-action="new-slot" data-slot="${idx}" class="btn-gold" style="flex:1;">🚀 NEW EXPEDITION</button>`}
          </div>
        </div>`;
      }).join('');
    },

    renderShipSelect() {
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
        return `<div class="ship-card ${s.id === cur.id ? 'selected' : ''}" data-action="pick-ship" data-ship="${s.id}" style="cursor:pointer;">
          <img class="ship-preview-img" src="${img.src}" alt="${s.name}">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13px;color:#f8fafc;">${s.name}</strong>
            <span class="pill ok">❤️ ${s.hp} • ⛽ ${s.fuel || 7}</span>
          </div>
          <div style="font-size:11px;color:var(--cyan);font-weight:700;">${s.tag}</div>
          <div style="font-size:11.5px;color:var(--muted);line-height:1.35;">${s.desc}</div>
        </div>`;
      }).join('');

      const starters = this.story.crew.filter(c => c.starter);
      const cardNames = cur.starter.map(cid => (this.Data.getCard ? this.Data.getCard(cid).name : cid));
      document.getElementById('ship-detail-box').innerHTML = `
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;">
          <div style="flex:1;min-width:240px;">
            <strong style="font-size:12px;color:var(--gold);letter-spacing:0.08em;">PREVIEW: ${cur.name.toUpperCase()}</strong>
            <p style="font-size:12px;color:#cbd5e1;margin-top:4px;line-height:1.45;">
              Starter Hull Deck (${cur.starter.length} Ship Cards + ${starters.length * 2} Officer Cards):<br>
              <span style="color:var(--cyan);">${cardNames.join(' • ')}</span>
            </p>
          </div>
          <div style="flex:1;min-width:260px;">
            <strong style="font-size:12px;color:var(--cyan);letter-spacing:0.08em;">BRIDGE OFFICERS BOARDING (${starters.length})</strong>
            <div style="display:flex;flex-direction:column;gap:6px;margin-top:6px;">
              ${starters.map(c => `<div style="display:flex;gap:8px;align-items:center;font-size:11.5px;">
                <img src="${this.getImg(this.getCrewPortraitId(c, 'neutral')).src}" style="width:32px;height:32px;border-radius:5px;object-fit:cover;border:1px solid var(--cyan);">
                <div><strong>${c.name}</strong> (${c.role}) — <em>${c.traits.join(', ')}</em></div>
              </div>`).join('')}
            </div>
          </div>
        </div>`;
      document.getElementById('select-summary').textContent = `${cur.name} • Difficulty ${this.ui.selDiff}x`;
    },

    buildActMap(act) {
      const cols = 10, nodes = [];
      const bgs = this.assets.planetBgs;
      let marketCount = 0;
      for (let c = 0; c < cols; c++) {
        const lanes = c === cols - 1 ? [1] : [0, 1, 2];
        lanes.forEach((r) => {
          let type = 'combat';
          if (c === 0) type = 'combat';
          else if (c === cols - 1) type = 'boss';
          else if (c === cols - 2) type = 'drydock';
          else if (c === 3 || c === 6) type = r === 1 ? 'derelict' : (r === 0 ? 'anomaly' : 'combat');
          else if (c >= 4 && r === 2 && c % 2 === 1) type = 'elite';
          else if (c >= 2 && r === 0 && marketCount < 2 && c !== 4) { type = 'market'; marketCount++; }
          else if (c === 5 && r === 1) type = 'drydock';
          else if ((c + r) % 4 === 0) type = 'anomaly';
          const nextLanes = c === cols - 2 ? [1] : c < cols - 2 ? [Math.max(0, r - 1), r, Math.min(2, r + 1)] : [];
          const uniqNext = Array.from(new Set(nextLanes)).map(nr => `n_${c + 1}_${nr}`);
          nodes.push({
            id: `n_${c}_${r}`, col: c, row: r, type,
            bgId: bgs[(act * 3 + c + r) % bgs.length],
            planetId: `planet_act${act}`,
            edges: uniqNext
          });
        });
      }
      return { act, nodes };
    },

    startNewRun() {
      const ship = this.getShips().find(s => s.id === this.ui.selShip) || this.getShips()[0];
      const seenCrew = new Set();
      const crew = this.story.crew.filter(c => c.starter).map(c => {
        const cid = cleanCrewId(c.id);
        return {
          id: cid, name: c.name, role: c.role, trust: c.trust,
          traits: c.traits.slice(),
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

      this.syncCrewCardsAndArt();
      const deck = ship.starter.slice();
      crew.forEach(c => c.cards.forEach(cid => {
        const idStr = typeof cid === 'object' ? cid.id : cid;
        if (idStr && (!this.Data.CARDS || this.Data.CARDS[idStr])) deck.push(idStr);
      }));

      const slot = this.state.slots[this.state.activeSlot];
      slot.runs += 1;
      this.ui.selNodeId = null;
      this.run = {
        active: true, shipId: ship.id, shipName: ship.name, sprite: ship.sprite,
        diff: this.ui.selDiff, act: 1, col: -1, curNodeId: null,
        hull: ship.hp, maxHull: ship.hp, credits: 100,
        fuel: ship.fuel || 7, souls: 1200, morale: 75,
        purgeCol: -2, jumpsInAct: 0,
        deck, subsystems: [ship.subsys], crew,
        flags: {}, factions: { syndicate: 0, choir: 0, navy: 0 },
        visited: [], shipAlertReady: true,
        map: this.buildActMap(1)
      };

      const launchWarp = () => {
        this.warpTo('ACT I // THE SHATTERED RIM', () => this.showScreen('screen-convoy'), { shipSprite: ship.sprite });
      };
      Cutscene.playTrigger('prologue', { shipName: ship.name, shipSprite: ship.sprite, souls: 1200 }, launchWarp);
    },

    renderConvoyHUD() {
      const r = this.run;
      if (!r) return;
      document.getElementById('cv-hull').textContent = `❤️ ${r.hull}/${r.maxHull}`;
      document.getElementById('cv-fuel').textContent = `⛽ ${r.fuel} FUEL`;
      document.getElementById('cv-souls').textContent = `🧬 ${r.souls} SOULS`;
      document.getElementById('cv-morale').textContent = `⚖️ ${r.morale}% MORALE`;
      document.getElementById('cv-cred').textContent = `💳 ${r.credits} CR`;
      document.getElementById('cv-sector').textContent = `ACT ${r.act} • COL ${Math.max(1, r.col + 1)}/10`;
      document.getElementById('cv-purge').textContent = `🚨 PURGE: ${r.purgeCol < 0 ? 'DISTANT' : 'COL ' + (r.purgeCol + 1)}`;

      const cs = document.getElementById('convoy-crew-strip');
      cs.innerHTML = r.crew.map(c => {
        const pId = this.getCrewPortraitId(c);
        const img = this.getImg(pId);
        const col = c.trust >= 78 ? '#34d399' : c.trust <= 35 ? '#f43f5e' : '#38bdf8';
        const stateTag = c.trust >= 80 ? '★' : c.trust <= 30 ? '⚠' : '';
        return `<div class="crew-chip" data-action="inspect-crew" data-crew="${c.id}">
          <img src="${img.src}" alt="${c.name}">
          <div>
            <div style="font-size:11.5px;font-weight:800;">${c.name} ${stateTag}</div>
            <div style="font-size:10px;color:var(--muted);">${c.traits.join(' • ')}</div>
            <div class="trust-bar"><div class="trust-fill" style="width:${c.trust}%;background:${col};"></div></div>
          </div>
        </div>`;
      }).join('');
      this.updateNodePreview();
    },

    getReachableNodes() {
      const r = this.run;
      if (!r || !r.map) return [];
      if (!r.curNodeId) return r.map.nodes.filter(n => n.col === 0).map(n => n.id);
      const cur = r.map.nodes.find(n => n.id === r.curNodeId);
      return cur ? cur.edges : [];
    },

    nodeMeta(type) {
      const table = {
        combat: { icon: '⚔️', name: 'Hostile Sector Patrol', desc: 'Tactical 3km capital-ship duel. Salvage Credits, Fuel cells, and Ship Weapon Cards.' },
        elite: { icon: '💀', name: 'Archon Elite Hunter', desc: 'High-threat dreadnought ambush. Awards high Credits + an experimental Flagship Subsystem.' },
        derelict: { icon: '🛸', name: 'Derelict Hulk (Away Mission)', desc: 'Dispatch 1 Bridge Officer + Breaching Squads room-by-room to extract Fuel, Black-Box logs, or stranded Officers.' },
        drydock: { icon: '🔧', name: 'Orbital Drydock Anchorage', desc: 'Repair 32% Flagship Hull, refine +2 Hyper-Fuel, or preview Side-by-Side Card+ Hardpoint Upgrades.' },
        market: { icon: '🛒', name: 'Syndicate Black Market', desc: 'Trade Credits for class weapon mounts, Subsystems, Fuel cells, or Hull Card Purge.' },
        anomaly: { icon: '❓', name: 'Subspace Signal Anomaly', desc: 'Story-web transmission with Bridge Officer Trust & Faction Alliance consequences.' },
        boss: { icon: '👑', name: 'Sector Dyson Warden (Boss)', desc: 'Massive blockade dreadnought guarding the hypergate to the next cosmic sector.' }
      };
      return table[type] || table.combat;
    },

    updateNodePreview() {
      const r = this.run;
      const box = document.getElementById('node-preview-text');
      const btn = document.getElementById('btn-jump');
      if (!r || !this.ui.selNodeId) {
        box.innerHTML = 'Tap a pulsing cyan beacon ahead on the Star Chart to preview threat telemetry and fuel cost — or tap <strong>🚀 FLAGSHIP DECKS</strong> above to resolve internal crew events.';
        btn.disabled = true; return;
      }
      const n = r.map.nodes.find(x => x.id === this.ui.selNodeId);
      if (!n) return;
      const m = this.nodeMeta(n.type);
      const fuelWarn = r.fuel <= 0 ? ' <strong style="color:var(--red);">[EMERGENCY DRIFT: -8 HULL ON JUMP]</strong>' : '';
      box.innerHTML = `<strong style="color:var(--gold);">${m.icon} ${m.name.toUpperCase()} (Col ${n.col + 1}/10)</strong> — ${m.desc}${fuelWarn}`;
      btn.disabled = false;
      btn.textContent = r.fuel > 0 ? `⚡ ENGAGE HYPERDRIVE (-1 ⛽)` : `⚠️ EMERGENCY DRIFT JUMP (-8 ❤️)`;
    },

    drawConvoyMap(tSec = performance.now() * 0.001) {
      const r = this.run;
      const cv = document.getElementById('convoy-canvas');
      if (!r || !cv) return;
      const wrap = document.getElementById('convoy-map-wrap');
      const w = Math.max(780, wrap.clientWidth);
      const h = Math.max(300, wrap.clientHeight);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const ctx = cv.getContext('2d');

      /* Aspect-Preserved 4-Layer Moving Parallax Space Backdrop */
      this.drawParallaxSpace(ctx, w, h, tSec, `bg_act${r.act}`, `planet_act${r.act}`, { bgAlpha: 0.44, planetAlpha: 0.55, planetScale: 0.52, sceneMode: 'space' });

      const padX = 64, stepX = (w - padX * 2) / 9;
      const laneY = (row) => h * 0.22 + row * (h * 0.28);

      if (r.purgeCol >= 0) {
        const pw = padX + r.purgeCol * stepX + stepX * 0.44 + Math.sin(tSec * 2.2) * 4;
        const pg = ctx.createLinearGradient(0, 0, pw, 0);
        pg.addColorStop(0, 'rgba(225, 29, 72, 0.38)');
        pg.addColorStop(1, 'rgba(225, 29, 72, 0.05)');
        ctx.fillStyle = pg; ctx.fillRect(0, 0, pw, h);
        ctx.strokeStyle = 'rgba(244,63,94,0.9)'; ctx.lineWidth = 2; ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.moveTo(pw, 0); ctx.lineTo(pw, h); ctx.stroke(); ctx.setLineDash([]);
      }

      const reach = this.getReachableNodes();
      const posMap = {};
      r.map.nodes.forEach(n => { posMap[n.id] = { x: padX + n.col * stepX, y: n.col === 9 ? laneY(1) : laneY(n.row) }; });

      r.map.nodes.forEach(n => {
        const p1 = posMap[n.id];
        n.edges.forEach(eid => {
          const p2 = posMap[eid];
          if (!p2) return;
          const activeEdge = (r.curNodeId === n.id && reach.includes(eid));
          ctx.strokeStyle = activeEdge ? 'rgba(56,189,248,0.88)' : 'rgba(148,163,184,0.22)';
          ctx.lineWidth = activeEdge ? 2.6 : 1.4;
          ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
        });
      });

      const pulse = Math.sin(tSec * 4.2) * 2.2;
      r.map.nodes.forEach(n => {
        const p = posMap[n.id];
        const isCur = r.curNodeId === n.id;
        const isReach = reach.includes(n.id);
        const isSel = this.ui.selNodeId === n.id;
        const isVis = r.visited.includes(n.id);
        const rad = (n.type === 'boss' ? 24 : 18) + (isReach ? pulse * 0.5 : 0);

        if (isReach || isSel) {
          ctx.beginPath(); ctx.arc(p.x, p.y, rad + 5, 0, Math.PI * 2);
          ctx.fillStyle = isSel ? 'rgba(251,191,36,0.22)' : 'rgba(56,189,248,0.16)';
          ctx.fill();
        }

        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? '#78350f' : isCur ? '#0c4a6e' : isReach ? '#132a4a' : '#091224';
        ctx.fill();
        ctx.lineWidth = isSel || isCur ? 3 : isReach ? 2.2 : 1.2;
        ctx.strokeStyle = isSel ? '#fbbf24' : isCur ? '#34d399' : isReach ? '#38bdf8' : isVis ? 'rgba(52,211,153,0.42)' : 'rgba(148,163,184,0.28)';
        ctx.stroke();

        ctx.font = `${n.type === 'boss' ? 18 : 14}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = isReach || isCur || isVis ? '#fff' : 'rgba(255,255,255,0.45)';
        ctx.fillText(this.nodeMeta(n.type).icon, p.x, p.y + 1);

        if (isCur) {
          const sImg = this.getImg(r.sprite);
          const rig = this.assets.rigs && this.assets.rigs[r.sprite];
          drawImageContain(ctx, sImg, p.x, p.y - 30, 52, 28, { flipX: !!(rig && rig.flipX) });
        }
      });
      cv._posMap = posMap;
    },

    engageNodeJump() {
      const r = this.run;
      if (!r || !this.ui.selNodeId) return;
      const node = r.map.nodes.find(n => n.id === this.ui.selNodeId);
      if (!node) return;

      if (r.fuel > 0) r.fuel -= 1;
      else { r.hull = Math.max(1, r.hull - 8); r.morale = Math.max(10, r.morale - 6); }

      r.curNodeId = node.id; r.col = node.col;
      r.visited.push(node.id); r.jumpsInAct += 1;
      r.purgeCol += 1;
      const caughtByPurge = r.purgeCol >= r.col;
      if (caughtByPurge) { r.souls = Math.max(0, r.souls - 85); r.hull = Math.max(1, r.hull - 6); }
      this.ui.selNodeId = null;
      this.saveAll();

      const m = this.nodeMeta(node.type);
      this.warpTo(`SECTOR ${r.act}-${node.col + 1} // ${m.name.toUpperCase()}`, () => {
        this.renderConvoyHUD();
        this.drawConvoyMap();
        this.routeEncounter(node, caughtByPurge);
      }, { shipSprite: r.sprite });
    },

    routeEncounter(node, caughtByPurge) {
      if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
        if (this.Combat && typeof this.Combat.startEncounter === 'function') {
          this.Combat.startEncounter(node.type, node.bgId, caughtByPurge);
        }
      } else if (this.Missions && typeof this.Missions.openNode === 'function') {
        this.Missions.openNode(node);
      }
    },

    openModal(title, bodyHtml, footerHtml = '') {
      document.getElementById('modal-title').textContent = title;
      document.getElementById('modal-body').innerHTML = bodyHtml;
      const ftr = document.getElementById('modal-ftr');
      ftr.innerHTML = footerHtml || '';
      ftr.classList.toggle('empty', !footerHtml || !footerHtml.trim());
      document.getElementById('modal-host').classList.remove('hidden');
    },

    closeModal() {
      document.getElementById('modal-host').classList.add('hidden');
    },

    inspectCrewModal(crewId) {
      const r = this.run;
      if (!r) return;
      const cid = cleanCrewId(crewId);
      const c = r.crew.find(x => cleanCrewId(x.id) === cid);
      if (!c) return;
      const storyCrew = (this.story.crew || []).find(x => cleanCrewId(x.id) === cid);
      const app = c.appearance || (storyCrew && storyCrew.appearance);
      const img = this.getImg(this.getCrewPortraitId(c));
      const stateBadge = c.trust >= 80 || c.cardState === 'evolved'
        ? '<span class="pill ok">★ LOYALTY EVOLVED</span>'
        : c.trust <= 30 || c.cardState === 'corrupted'
        ? '<span class="pill danger">⚠ TRUST FRACTURED</span>'
        : '<span class="pill">STANDARD PROTOCOL</span>';

      const dnaLine = app
        ? `<div style="font-size:11px;color:#94a3b8;margin-top:5px;">Personnel File: ${[app.gender, app.age ? 'Age ' + app.age : '', app.ethnicity, app.hair, app.attire].filter(Boolean).join(' • ')}</div>`
        : '';

      const cardDetails = (c.cards || []).map(rawCardId => {
        const idStr = typeof rawCardId === 'object' ? rawCardId.id : rawCardId;
        const card = this.Data.getCard ? this.Data.getCard(idStr, r) : { name: idStr, desc: '', art: 'card_' + idStr };
        const cArt = this.getImg(card.art || ('card_' + idStr));
        return `<div class="kw-box" style="display:flex;gap:10px;align-items:center;">
          <img src="${cArt.src}" style="width:74px;height:45px;border-radius:5px;object-fit:cover;border:1px solid var(--border);flex:0 0 auto;">
          <div><strong>${card.name} (${card.cost !== undefined ? card.cost : 1}⚡):</strong> ${card.desc}</div>
        </div>`;
      }).join('');

      this.openModal(`BRIDGE OFFICER // ${c.name.toUpperCase()}`, `
        <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;">
          <img src="${img.src}" style="width:98px;height:98px;border-radius:10px;border:2px solid var(--cyan);object-fit:cover;">
          <div style="flex:1;min-width:220px;">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <strong style="font-size:15px;">${c.name}</strong> ${stateBadge}
            </div>
            <div style="font-size:12px;color:var(--cyan);margin:3px 0;">${c.role} • Trust: <strong>${c.trust}/100</strong></div>
            <div style="font-size:11.5px;color:var(--muted);">Away-Team Traits: <strong style="color:var(--text);">${c.traits.join(', ')}</strong></div>
            <p style="font-size:12px;color:#cbd5e1;margin-top:6px;line-height:1.45;">${c.bio}</p>
            ${dnaLine}
          </div>
        </div>
        <div style="margin-top:12px;">
          <strong style="font-size:11.5px;color:var(--gold);">OFFICER SIGNATURE DECK CARDS (EVOLVE AT 80+ TRUST / FRACTURE AT &le;30 TRUST):</strong>
          ${cardDetails}
        </div>
      `);
    },

    openSaveCodeModal() {
      const code = btoa(unescape(encodeURIComponent(JSON.stringify({ archive: this.state.archive, slots: this.state.slots }))));
      this.openModal('PILOT SAVE CODE BACKUP & TRANSFER', `
        <p style="font-size:12px;color:var(--muted);margin-bottom:8px;">Copy this code to back up all 3 Pilot Save Slots &amp; Tachyon Black-Box progress across devices or iPhone Home Screen installs:</p>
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

      this.openModal('COMMAND MENU, AUDIO MIXER & JSON PACK LOADER', `
        ${banner}
        ${navBox}
        <div class="grid-2">
          <div class="card-box">
            <strong style="font-size:12px;color:var(--cyan);">4.5-MIN ADAPTIVE SYNTH &amp; FOLEY MIXER</strong>
            <div style="margin-top:10px;font-size:12px;">Music Volume: <input type="range" id="rng-music" min="0" max="100" value="${Math.round(AudioEngine.musicVol * 100)}"></div>
            <div style="margin-top:8px;font-size:12px;">Weapon &amp; Hyperdrive Foley: <input type="range" id="rng-sfx" min="0" max="100" value="${Math.round(AudioEngine.sfxVol * 100)}"></div>
            <div class="pill-row" style="margin-top:10px;">
              <button data-action="test-sfx" data-sfx="warp">🔊 TEST HYPERDRIVE</button>
              <button data-action="test-sfx" data-sfx="railgun">🔊 TEST RAILGUN</button>
              <button data-action="toggle-tips">${this.state.tipsEnabled !== false ? '🔔 TIPS: ON' : '🔕 TIPS: OFF'}</button>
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

      const rm = document.getElementById('rng-music'), rs = document.getElementById('rng-sfx');
      if (rm) rm.oninput = (e) => { AudioEngine.musicVol = e.target.value / 100; if (AudioEngine.musicBus) AudioEngine.musicBus.gain.value = AudioEngine.musicVol; };
      if (rs) rs.oninput = (e) => { AudioEngine.sfxVol = e.target.value / 100; if (AudioEngine.sfxBus) AudioEngine.sfxBus.gain.value = AudioEngine.sfxVol; };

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
          this.openSettingsModal(`✅ Loaded ${count} AI Assets (deduplicated to ${this.assets.loadedCount} canonical keys) & ${Object.keys(this.assets.rigs).length} Ship Rigs from ${f.name}!`);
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
      this.initBackgroundStars();
      this.renderTitle();
      this.loadExternalPacks(false);

      document.getElementById('convoy-canvas').addEventListener('click', (e) => {
        const cv = e.currentTarget, r = this.run;
        if (!r || !cv._posMap) return;
        const rect = cv.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (cv.width / rect.width);
        const y = (e.clientY - rect.top) * (cv.height / rect.height);
        const reach = this.getReachableNodes();
        for (const n of r.map.nodes) {
          const p = cv._posMap[n.id];
          if (p && Math.hypot(x - p.x, y - p.y) <= 28 && reach.includes(n.id)) {
            AudioEngine.playSfx('ui');
            this.ui.selNodeId = n.id;
            this.updateNodePreview();
            break;
          }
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
    'close-modal': () => { AudioEngine.playSfx('ui'); SB.closeModal(); },
    'open-settings': () => { AudioEngine.playSfx('ui'); SB.openSettingsModal(); },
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
      SB.storySourceLabel = 'Built-in v3.1 Spine';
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
    'rename-slot': (b) => {
      const idx = +b.getAttribute('data-slot');
      const name = prompt('Enter Pilot Callsign:', SB.state.slots[idx].callsign);
      if (name && name.trim()) { SB.state.slots[idx].callsign = name.trim().slice(0, 18).toUpperCase(); SB.saveAll(); SB.renderTitle(); }
    },
    'new-slot': (b) => {
      SB.state.activeSlot = +b.getAttribute('data-slot');
      SB.saveAll(); AudioEngine.playSfx('confirm'); SB.showScreen('screen-select');
    },
    'resume-slot': (b) => {
      SB.state.activeSlot = +b.getAttribute('data-slot');
      SB.saveAll(); AudioEngine.playSfx('confirm'); SB.showScreen('screen-convoy');
    },
    'abandon-slot': (b) => {
      const idx = +b.getAttribute('data-slot');
      if (confirm('Abandon active convoy run in Slot ' + (idx + 1) + '? (Tachyon Black-Box logs are preserved)')) {
        SB.state.slots[idx].run = null; SB.state.archive.loops += 1; SB.saveAll(); SB.renderTitle();
      }
    },
    'pick-diff': (b) => { SB.ui.selDiff = parseFloat(b.getAttribute('data-diff')); AudioEngine.playSfx('ui'); SB.renderShipSelect(); },
    'pick-ship': (b) => { SB.ui.selShip = b.getAttribute('data-ship'); AudioEngine.playSfx('ui'); SB.renderShipSelect(); },
    'back-to-title': () => { AudioEngine.playSfx('ui'); SB.showScreen('screen-title'); },
    'confirm-launch': () => { AudioEngine.playSfx('confirm'); SB.startNewRun(); },
    'engage-jump': () => SB.engageNodeJump(),
    'inspect-crew': (b) => { AudioEngine.playSfx('ui'); SB.inspectCrewModal(b.getAttribute('data-crew')); },
    'peek-convoy': () => {
      AudioEngine.playSfx('ui');
      SB.openModal('SECTOR CONVOY TELEMETRY', `<p style="font-size:12.5px;line-height:1.5;">Act ${SB.run ? SB.run.act : 1} • Fuel: ${SB.run ? SB.run.fuel : 0} ⛽ • Cryo-Souls: ${SB.run ? SB.run.souls : 0} 🧬 • Purge Wave: ${SB.run && SB.run.purgeCol >= 0 ? 'Col ' + (SB.run.purgeCol + 1) : 'Distant'}. Finish current engagement to plot next jump.</p>`);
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
      SB.openModal('TACHYON BLACK-BOX ARCHIVE & TACTICAL MANUAL', `<strong style="color:var(--gold);font-size:12px;">RECOVERED TACHYON LOGS (LOOP ${SB.state.archive.loops})</strong>${logs}${kws}`);
    }
  });
})();
