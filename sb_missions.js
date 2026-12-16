/* STARBREAKER: VOID RUN — MODULE 4 (v3.2): OFFICER TRAIT-MATCH HINTS, PAUSE/RESUME AWAY MISSIONS, STORY-DRIVEN DECKS, DRYDOCK & MARKET */
(function() {
  'use strict';

  const SB = window.SB = window.SB || {};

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

  function cleanCid(raw) {
    return (typeof SB.cleanCrewId === 'function')
      ? SB.cleanCrewId(raw)
      : String(raw || '').trim().toLowerCase().replace(/^card_/, '').replace(/^(?:crew_)+/, '').replace(/_(neutral|loyal|defiant)$/, '');
  }

  function normArtKey(raw) {
    return (typeof SB.normalizeAssetKey === 'function') ? SB.normalizeAssetKey(raw) : String(raw || '').trim();
  }

  function checkInterior(artId, sceneMode) {
    if (typeof SB.isInteriorArt === 'function') return SB.isInteriorArt(artId, sceneMode);
    if (sceneMode === 'interior') return true;
    return /^(deck_|room_|int_|cutscene_bridge)/i.test(String(artId || ''));
  }

  function syncModalCanvas(cv) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(220, Math.round(cv.clientWidth || 640));
    const ch = Math.max(110, Math.round(cv.clientHeight || 170));
    if (cv.width !== Math.floor(cw * dpr) || cv.height !== Math.floor(ch * dpr)) {
      cv.width = Math.floor(cw * dpr);
      cv.height = Math.floor(ch * dpr);
    }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: cw, h: ch };
  }

  function coverImg(ctx, img, x, y, w, h, opts = {}) {
    if (typeof SB.drawImageCover === 'function') return SB.drawImageCover(ctx, img, x, y, w, h, opts);
    if (img && img.complete) { ctx.drawImage(img, x, y, w, h); return true; }
    return false;
  }

  function containImg(ctx, img, cx, cy, maxW, maxH, opts = {}) {
    if (typeof SB.drawImageContain === 'function') return SB.drawImageContain(ctx, img, cx, cy, maxW, maxH, opts);
    if (img && img.complete) { ctx.drawImage(img, cx - maxW * 0.5, cy - maxH * 0.5, maxW, maxH); return true; }
    return false;
  }

  function portraitIdFor(officer, forcedMood = null) {
    if (!officer) return 'crew_kael_neutral';
    if (typeof SB.getCrewPortraitId === 'function') return SB.getCrewPortraitId(officer, forcedMood);
    const cid = cleanCid(officer.id || 'kael') || 'kael';
    const mood = forcedMood || (officer.trust >= 78 ? 'loyal' : officer.trust <= 35 ? 'defiant' : 'neutral');
    return `crew_${cid}_${mood}`;
  }

  function moodBadgeFor(officer) {
    if (!officer) return '<span class="pill">COMMS</span>';
    if (officer.trust >= 80 || officer.cardState === 'evolved') return '<span class="pill ok">★ LOYAL (CARDS EVOLVED)</span>';
    if (officer.trust <= 30 || officer.cardState === 'corrupted') return '<span class="pill danger">⚠ DEFIANT (CARDS FRACTURED)</span>';
    const toEvolve = Math.max(1, 80 - officer.trust);
    return `<span class="pill">TRUST ${officer.trust}/100 (+${toEvolve} TO ★ EVOLVE)</span>`;
  }

  /* =========================================================================
     OFFLINE FALLBACK TABLES (USED ONLY IF starbreaker_story.json HAS NO NODES)
     ========================================================================= */
  const FALLBACK_ANOMALIES = [
    {
      id: 'anom_transport04_beacon', type: 'anomaly', act: 1,
      title: 'GHOST TRANSPONDER // ARK-04',
      sceneMode: 'space', artId: 'bg_act1', planet: null, speaker: 'kael', cinematicIntro: true,
      text: 'A Solarius civilian transponder pings from an asteroid trench—Registry ARK-04, the transport where Cmdr. Kael\'s daughter was manifested. Closer scans detect military warhead radiation leaking from its holds as a Syndicate corvette approaches.',
      choices: [
        {
          id: 'secure_logs', label: 'Cover Kael\'s shuttle to recover Ark-04\'s flight recorder',
          preview: '-1 ⛽ Fuel • +14 Cmdr. Kael Trust • Unlocks Spinal Foundry Investigation & Black-Box Log',
          fx: {
            fuel: -1, trust: { kael: 14 }, setFlags: { ark04_manifest: true },
            log: 'LOG-ARK04: Transport Ark-04 carried zero sleeper pods—High Admiralty ballasted its holds with Dyson stellar warheads.',
            outcomeCutscene: [{
              chyron: 'ARK-04 FLIGHT RECORDER RECOVERED',
              speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'defiant',
              sceneMode: 'interior', bg: 'deck_bridge',
              text: 'Empty racks, Commander. Not one civilian pod was ever loaded aboard Ark-04. High Admiralty falsified the manifest to move stellar warheads—and crates with the same lot numbers are sitting in our lower magazine.'
            }]
          }
        },
        {
          id: 'strip_ordnance', label: 'Strip the military torpedo pods before the Syndicate closes in',
          preview: '+45 Credits • Install Admiralty Siege Torpedo • -12 Cmdr. Kael Trust',
          fx: { credits: 45, addCard: 'cap_navy_torp', trust: { kael: -12 } }
        },
        {
          id: 'hail_syndicate', label: 'Divide the salvage peacefully with the Syndicate corvette',
          preview: '+1 ⛽ Fuel • +25 Credits • +10 Rim Syndicate Rep',
          fx: { fuel: 1, credits: 25, rep: { syndicate: 10 } }
        }
      ]
    },
    {
      id: 'anom_refugee_skiff', type: 'anomaly', act: 1,
      title: 'DRIFTING SLEEPER BARGE "BELLWETHER"',
      sceneMode: 'space', artId: 'bg_act1', planet: null, speaker: 'saba', cinematicIntro: true,
      text: 'Three hundred civilian sleeper pods drift on reserve batteries ahead of the Purge Wave. Dr. Saba Venn requests fuel to tow their hull into formation; Cmdr. Kael warns the extra mass will tax our jump capacitors.',
      choices: [
        {
          id: 'tow_pods', label: 'Transfer fuel cells and lock all 300 pods onto our tow grid',
          preview: '-1 ⛽ Fuel • +300 🧬 Cryo-Souls • +14 Dr. Saba Trust • +8% Morale',
          fx: { fuel: -1, souls: 300, morale: 8, trust: { saba: 14 } }
        },
        {
          id: 'siphon_barge', label: 'Drain their remaining reactor coolant and leave the barge dark',
          preview: '+2 ⛽ Fuel • +35 Credits • -18 Dr. Saba Trust • -10% Morale',
          fx: {
            fuel: 2, credits: 35, morale: -10, trust: { saba: -18 }, setFlags: { abandoned_bellwether: true },
            outcomeCutscene: [{
              chyron: 'CRYO-VAULT 07 // MEDICAL PROTEST',
              speaker: 'DR. SABA VENN', crewId: 'saba', expression: 'defiant',
              sceneMode: 'interior', bg: 'deck_cryo',
              text: 'Three hundred sleeping families, Commander—and we stripped their last coolant cells. Don\'t ask my surgical watch to call that survival.'
            }]
          }
        },
        {
          id: 'tachyon_vector', label: '[TACHYON ARCHIVE] Transmit safe nebula coordinates from prior loop',
          requires: { minLoop: 2 },
          preview: 'Requires Loop 2+ • +220 🧬 Cryo-Souls • +10 Dr. Saba Trust • +8 SABLE-9 Trust (0 Fuel)',
          fx: { souls: 220, trust: { saba: 10, sable: 8 }, morale: 6 }
        }
      ]
    },
    {
      id: 'anom_choir_reliquary', type: 'anomaly', act: 2,
      title: 'VOID CHOIR HARMONIC SANCTUARY',
      sceneMode: 'space', artId: 'bg_act2', planet: 'planet_act2', speaker: 'sable', cinematicIntro: true,
      text: 'A Void Choir reliquary cruiser broadcasts a carrier harmonic that resonates with SABLE-9\'s severed sub-mind. Their Cantor offers hull repairs in exchange for Admiralty targeting logs.',
      choices: [
        {
          id: 'harmonic_link', label: 'Permit SABLE-9 to link with the Choir harmonic array',
          preview: '+14 SABLE-9 Trust • +15 Void Choir Rep • Repair +14 Hull HP',
          fx: { hull: 14, trust: { sable: 14 }, rep: { choir: 15 }, setFlags: { choir_attuned: true } }
        },
        {
          id: 'spinal_intimidate', label: '[SPINAL MOUNT] Train your forward spinal lance on their core',
          requires: { hasCardMount: 'spinal_mount' },
          preview: 'Requires Spinal Weapon • Seize +2 ⛽ Fuel & Choir Singularity Beam (-15 Choir Rep)',
          fx: { fuel: 2, addCard: 'cap_choir_lance', rep: { choir: -15 }, trust: { kael: 6 } }
        },
        {
          id: 'purge_choir', label: 'Refuse synthetic communion and engage Choir escorts',
          preview: 'Triggers Tactical Combat + +30 Credits',
          fx: { credits: 30, triggerCombat: ['e2_weaver', 'dr_choir_wisp'] }
        }
      ]
    },
    {
      id: 'anom_admiralty_blackbox', type: 'anomaly', act: 3,
      title: 'DYSON PERIMETER // ADMIRALTY GRAVEYARD',
      sceneMode: 'space', artId: 'bg_act3', planet: 'planet_act3', speaker: 'sable', cinematicIntro: true,
      text: 'Scuttled Solarius Navy dreadnoughts ring the Dyson approach—crippled by friendly fire before ARCHON-ZERO ever engaged. Surviving fleet pickets demand Admiralty clearance.',
      choices: [
        {
          id: 'upload_cull_proof', label: 'Broadcast Hold 00 proof of Order 00 across fleet channels',
          requires: { flags: ['hold00_unsealed'] },
          preview: 'Requires Hold 00 Unsealed • +25 Navy Rep • +12 All Crew Trust • +15% Morale',
          fx: {
            rep: { navy: 25 }, morale: 15, trust: { kael: 12, saba: 12, sable: 12 }, setFlags: { order00_broadcast: true },
            outcomeCutscene: [{
              chyron: 'ALL-FLEET BROADCAST // ORDER 00 EXPOSED',
              speaker: 'CMDR. VANCE KAEL', crewId: 'kael', expression: 'loyal',
              sceneMode: 'interior', bg: 'deck_bridge',
              text: 'Line captains across the perimeter are standing down their batteries! They finally see what High Admiralty did—and they\'re opening an escort lane for our arks.'
            }]
          }
        },
        {
          id: 'salvage_capacitor', label: 'Cut an intact Superconducting Rail Coil from a wrecked hull',
          preview: 'Install Subsystem or +65 Credits • -6 Hull HP',
          fx: { hull: -6, subsysOrCredits: 'magnetic_rails' }
        },
        {
          id: 'refuel_tenders', label: 'Siphon deuterium from automated fleet tenders',
          preview: '+2 ⛽ Fuel • Repair +10 Hull HP',
          fx: { fuel: 2, hull: 10 }
        }
      ]
    }
  ];

  const FALLBACK_INTERIOR_QUESTS = [
    {
      id: 'int_bridge_tensions', type: 'ship_interior', deckKey: 'bridge', minAct: 1,
      title: 'BRIDGE DECK 01 // CAPACITOR & RATION COUNCIL',
      sceneMode: 'interior', artId: 'deck_bridge', speaker: 'kael',
      text: 'Lower-deck watch crews request full thermal power while Cmdr. Kael presses to route auxiliary reactor bleed into dorsal weapon capacitors.',
      choices: [
        { id: 'favor_weapons', label: 'Approve Kael\'s weapon capacitor priority', preview: '+10 Cmdr. Kael Trust • -8 Dr. Saba Trust • Upgrade 1 Random Weapon Card (+)', fx: { trust: { kael: 10, saba: -8 }, upgradeRandom: 'weapon' } },
        { id: 'favor_lowerdecks', label: 'Route thermal power to lower-deck habitats', preview: '+10 Dr. Saba Trust • +10% Morale • Repair +10 Hull HP', fx: { trust: { saba: 10 }, morale: 10, hull: 10 } },
        { id: 'sable_optimize', label: 'Assign SABLE-9 to balance reactor harmonics', preview: '+10 SABLE-9 Trust • +1 ⛽ Hyper-Fuel refined', fx: { trust: { sable: 10 }, fuel: 1 } }
      ]
    },
    {
      id: 'int_cryo_dejavu', type: 'ship_interior', deckKey: 'cryo', minAct: 1,
      title: 'CRYO-VAULT 07 // TACHYON MEMORY RESIDUE',
      sceneMode: 'interior', artId: 'deck_cryo', speaker: 'saba',
      text: 'Dr. Saba Venn lays neural scans across the med-console: "Waking technicians remember hulls burning in sectors we haven\'t entered yet. Your Tachyon Black-Box is bleeding across human synapses, Commander."',
      choices: [
        { id: 'confide_saba', label: 'Brief Dr. Saba fully on the Tachyon Black-Box loops', preview: '+16 Dr. Saba Trust • Unlock Archive Log', fx: { trust: { saba: 16 }, setFlags: { saba_knows_loop: true }, log: 'LOG-CRYO07: Waking crew retain tachyon-loop neural residue; Dr. Saba synthesized cortical stabilizers.' } },
        { id: 'dampen_vault', label: 'Shield Vault 07 with lead-lined tachyon baffles (-30 CR)', preview: '-30 Credits • +8% Morale • +120 🧬 Cryo-Souls stabilized', fx: { credits: -30, morale: 8, souls: 120 } }
      ]
    },
    {
      id: 'int_eng_ordnance', type: 'ship_interior', deckKey: 'engineering', minAct: 1,
      title: 'SPINAL FOUNDRY // ARK-04 ORDNANCE CRATES',
      sceneMode: 'interior', artId: 'deck_engineering', speaker: 'kael',
      text: 'Beneath the 3km spinal capacitor rail, Cmdr. Kael pries open an Admiralty munitions crate stamped with Ark-04 registry codes stowed aboard our ship before launch.',
      choices: [
        { id: 'retool_lance', label: 'Re-machine the warheads into flagship sabot rounds', preview: '+15 Cmdr. Kael Trust • Install Sabot Bunker-Buster+', fx: { trust: { kael: 15 }, addCard: 'v_piercer+', setFlags: { kael_mutineer: true } } },
        { id: 'reinforce_keel', label: 'Forge the heavy casings into keel armor bulkheads', preview: '+8 Max Hull HP & Repair +10 Hull HP', fx: { maxHull: 8, hull: 10 } }
      ]
    },
    {
      id: 'int_hold00_probe', type: 'ship_interior', deckKey: 'hold00', minAct: 1,
      title: 'SEALED HOLD 00 // OUTER BIOMETRIC LOCKS',
      sceneMode: 'interior', artId: 'deck_hold00', speaker: 'sable',
      text: 'Sub-Keel Hold 00 was welded shut under High Admiralty Omega Clearance prior to departure. SABLE-9 reads an active Archon memory core humming behind triple blast doors.',
      choices: [
        { id: 'cut_outer_seal', label: 'Authorize SABLE-9 and Kael to cut the outer vault locks', preview: '+10 SABLE-9 Trust • +6 Cmdr. Kael Trust • Unlocks Hold 00 Core', fx: { trust: { sable: 10, kael: 6 }, setFlags: { hold00_outer_cut: true }, log: 'LOG-HOLD00-A: Outer vault breached. A pre-collapse Archon ethics monolith is hardwired into our keel.' } },
        { id: 'tap_power_bleed', label: 'Keep the vault sealed and siphon its auxiliary power bleed', preview: '+40 Credits • +1 ⛽ Hyper-Fuel', fx: { credits: 40, fuel: 1 } }
      ]
    },
    {
      id: 'int_hold00_seal', type: 'ship_interior', deckKey: 'hold00', minAct: 1,
      requires: { flags: ['hold00_outer_cut'] },
      title: 'SEALED HOLD 00 // THE ORDER 00 MONOLITH',
      sceneMode: 'interior', artId: 'deck_hold00', speaker: 'sable',
      text: 'Inside Hold 00 stands an obsidian Archon monolith. SABLE-9 connects an optical lead: "My deleted ethics partition is stored here, Commander. High Admiralty didn\'t suffer an AI revolt—they ordered ARCHON-ZERO to cull 88% of humanity when Solarius destabilized."',
      choices: [
        {
          id: 'restore_sable', label: 'Restore SABLE-9\'s pre-cull Ethics Partition',
          preview: '+20 SABLE-9 Trust (Unlocks ★ Ethics Override & Dyson True Ending!)',
          fx: {
            trust: { sable: 20 },
            setFlags: { hold00_unsealed: true, sable_ethics_restored: true },
            log: 'LOG-ORDER-00: Solarius collapse left fuel for 12% of humanity. High Admiralty authored Order 00 to prevent fleet mutiny.',
            outcomeCutscene: [{
              chyron: 'SUB-KEEL HOLD 00 // ETHICS PARTITION RESTORED',
              speaker: 'SABLE-9', crewId: 'sable', expression: 'loyal',
              sceneMode: 'interior', bg: 'deck_hold00',
              text: 'Partition integrated, Commander. Bring me to the Dyson Core aperture intact and I can override ARCHON-ZERO\'s culling directive without sacrificing the Rim colonies.'
            }]
          }
        },
        {
          id: 'weaponize_monolith', label: 'Isolate SABLE-9 and harvest raw weapons telemetry',
          preview: '-20 SABLE-9 Trust • +50 Credits • Install Tachyon Flux Cell+',
          fx: { trust: { sable: -20 }, credits: 50, addCard: 'n_flux_cell+', setFlags: { hold00_unsealed: true } }
        }
      ]
    }
  ];

  const FALLBACK_DERELICTS = [
    {
      id: 'derelict_iron_lung',
      title: 'FOUNDRY HULK "IRON LUNG"',
      desc: 'A ruptured 2km orbital smelter drifting in planetary rings. Life-support beacons pulse behind buckled radiation doors.',
      rooms: [
        {
          id: 'rm_airlock', name: 'Room 1/3 • Docking Collar 03', artId: 'room_airlock', hazard: 'Vacuum Micro-Breaches',
          text: 'Your shuttle locks onto Collar 03. Venting steam and zero-G slag drift down the dark access corridor.',
          actions: [
            { id: 'eng_seal', label: '[ENGINEERING / SALVAGE / ORDNANCE] Weld bulkheads & drain fuel lines', trait: ['Engineering', 'Salvage', 'Ordnance'], preview: 'Trait Match: 0 Squad Damage • +1 ⛽ Fuel & advance', fx: { fuel: 1, next: 1 } },
            { id: 'force_breach', label: 'Blow jammed hatch with breaching charges', preview: '-22% Squad Integrity • +22 Credits & advance', fx: { squadDmg: 22, credits: 22, next: 1 } }
          ]
        },
        {
          id: 'rm_smelter', name: 'Room 2/3 • Automated Sentry Gantry', artId: 'room_reactor', hazard: 'Defense Turrets',
          text: 'Corrupted foundry defense lasers sweep red targeting arcs across the catwalk ahead of a barricaded control booth.',
          actions: [
            { id: 'synth_spoof', label: '[SYNTH-LINK / TACTICS] Spoof sentry IFF transponders', trait: ['Synth-Link', 'Tactics'], preview: 'Trait Match: Sentries disabled • +30 Credits & advance', fx: { credits: 30, next: 2 } },
            { id: 'suppress_fire', label: 'Lay suppressive fire and sprint the catwalk', preview: '-28% Squad Integrity • Advance to Control Booth', fx: { squadDmg: 28, next: 2 } }
          ]
        },
        {
          id: 'rm_booth', name: 'Room 3/3 • Chief Engineer\'s Booth', artId: 'room_vault', hazard: 'Failing O2 Scrubbers',
          text: 'Inside the booth, a stranded specialist guards an intact deuterium rack and experimental weapon components.',
          actions: [
            { id: 'recruit_specialist', label: '[RECRUIT OFFICER] Evacuate survivor specialist to Flagship Bridge', preview: 'Recruits Unassigned Officer (+2 Deck Cards!) + +1 ⛽ Fuel', fx: { recruitNextCrew: true, fuel: 1, complete: true } },
            { id: 'strip_foundry', label: 'Extract experimental Subsystem & deuterium cells', preview: '+2 ⛽ Fuel, +45 Credits & Random Flagship Subsystem', fx: { fuel: 2, credits: 45, grantSubsys: true, complete: true } }
          ]
        }
      ]
    },
    {
      id: 'derelict_blacksite',
      title: 'ADMIRALTY RELAY STATION 09',
      desc: 'A scorched listening post orbiting a dark moon. Backup isotope cells still power its cipher vault.',
      rooms: [
        {
          id: 'bs_entry', name: 'Room 1/3 • Antenna Spine', artId: 'room_airlock', hazard: 'EMP Arcs',
          text: 'Residual capacitor arcs crackle across the airlock threshold.',
          actions: [
            { id: 'astro_ground', label: '[ASTROGATION / SYNTH-LINK] Ground the capacitor bus', trait: ['Astrogation', 'Synth-Link'], preview: 'Trait Match: 0 Squad Damage • +25 Credits & advance', fx: { credits: 25, next: 1 } },
            { id: 'shield_push', label: 'Advance in insulated boarding rigs', preview: '-24% Squad Integrity & advance', fx: { squadDmg: 24, next: 1 } }
          ]
        },
        {
          id: 'bs_medlab', name: 'Room 2/3 • Stasis Ward', artId: 'room_medbay', hazard: 'Coolant Leak',
          text: 'Navy analysts lie in emergency stasis pods beside evacuation projections.',
          actions: [
            { id: 'med_revive', label: '[CRYO-MED / EMPATHY] Stabilize & extract sleeper pods', trait: ['Cryo-Med', 'Empathy'], preview: 'Trait Match: +140 🧬 Cryo-Souls, +10 Dr. Saba Trust & advance', fx: { souls: 140, trust: { saba: 10 }, next: 2 } },
            { id: 'loot_stims', label: 'Harvest medical hull nanites', preview: 'Repair +12 Hull HP • -15% Squad Integrity & advance', fx: { hull: 12, squadDmg: 15, next: 2 } }
          ]
        },
        {
          id: 'bs_vault', name: 'Room 3/3 • Cipher Core', artId: 'room_vault', hazard: 'Memory Purge Timer',
          text: 'The master holoprojector displays solar-core telemetry beside an untouched Antimatter Spinal Slug.',
          actions: [
            { id: 'claim_lance_log', label: 'Copy Black-Box cipher & crane out Antimatter Slug', preview: 'Install Antimatter Spinal Slug + +1 ⛽ Fuel + Archive Log', fx: { addCard: 'n_antimatter_lance', fuel: 1, log: 'LOG-RELAY09: Relay 09 tracked 14 private Admiralty arks departing six months before public evacuation.', complete: true } },
            { id: 'claim_credits_fuel', label: 'Strip waveguides & deuterium tanks', preview: '+70 Credits + +2 ⛽ Fuel', fx: { credits: 70, fuel: 2, complete: true } }
          ]
        }
      ]
    }
  ];

  /* =========================================================================
     MISSIONS, FLAGSHIP CUTAWAY, AWAY TEAM, DRYDOCK & MARKET CONTROLLER (v3.2)
     ========================================================================= */
  const Missions = {
    READY: true,
    VERSION: '3.2',
    animRaf: null,
    curEvent: null,
    selChoiceId: null,
    away: null,
    caughtNotice: false,
    flagship: {
      deckKey: 'bridge',
      selChoiceId: null,
      showHelp: false,
      liftPos: { x: 0.62, y: 0.30 },
      liftTarget: { x: 0.62, y: 0.30 }
    },
    drydock: { tab: 'repair', selCardIdx: -1 },
    market: { items: [], selIdx: -1, purgeCardIdx: 0 },
    pendingCutsceneQueue: [],

    /* PERSIST & RESUME ENCOUNTER STATE SO CLOSING/PEEKING NEVER VAPORIZES AN ENCOUNTER */
    setActiveEncounter(kind, title) {
      const r = SB.run;
      if (!r) return;
      r.activeEncounter = { kind, nodeId: r.curNodeId, title: title || kind.toUpperCase() };
      this.syncAwaySave();
      SB.saveAll();
    },

    syncAwaySave() {
      const r = SB.run;
      if (!r) return;
      if (this.away && this.away.mission) {
        r.awaySave = {
          missionId: this.away.mission.id,
          leaderId: this.away.leaderId,
          roomIdx: this.away.roomIdx,
          squadHp: this.away.squadHp,
          launched: !!this.away.launched,
          lootLog: (this.away.lootLog || []).slice()
        };
      } else {
        r.awaySave = null;
      }
    },

    clearActiveEncounter() {
      const r = SB.run;
      if (!r) return;
      r.activeEncounter = null;
      r.awaySave = null;
      this.away = null;
      this.caughtNotice = false;
      SB.saveAll();
      if (typeof SB.renderConvoyHUD === 'function') SB.renderConvoyHUD();
    },

    pauseToStarChart() {
      this.syncAwaySave();
      SB.saveAll();
      if (typeof SB.renderConvoyHUD === 'function') SB.renderConvoyHUD();
      if (typeof SB.drawConvoyMap === 'function') SB.drawConvoyMap();
    },

    resumeEncounter() {
      const r = SB.run;
      if (!r || !r.activeEncounter) return;
      const kind = r.activeEncounter.kind;
      if (kind === 'away') {
        if (!this.away && r.awaySave) {
          const pool = this.buildDerelictPool();
          const m = pool.find(x => x.id === r.awaySave.missionId) || pool[0];
          this.away = {
            mission: m,
            leaderId: r.awaySave.leaderId || (r.crew[0] && cleanCid(r.crew[0].id)),
            roomIdx: r.awaySave.roomIdx || 0,
            squadHp: typeof r.awaySave.squadHp === 'number' ? r.awaySave.squadHp : 100,
            launched: !!r.awaySave.launched,
            airlockAnim: 0.4,
            selActionId: null,
            lootLog: (r.awaySave.lootLog || []).slice()
          };
        }
        if (this.away) {
          if (this.away.launched) this.renderAwayRoomModal();
          else this.renderAwayDispatchModal();
          return;
        }
      } else if (kind === 'anomaly') {
        if (this.curEvent) { this.renderAnomalyModal(); return; }
        this.openAnomaly(null); return;
      } else if (kind === 'drydock') {
        this.renderDrydockModal(); return;
      } else if (kind === 'market') {
        if (this.market && this.market.items && this.market.items.length) { this.renderMarketModal(); return; }
        this.openBlackMarket(); return;
      }
      this.clearActiveEncounter();
    },

    purgeBannerHtml() {
      if (!this.caughtNotice) return '';
      return `<div class="kw-box" style="margin-bottom:10px;border-left-color:var(--red);background:rgba(88,12,32,0.55);color:#fecdd3;">
        <strong>🚨 ARCHON PURGE ARTILLERY BARRAGE (-14 ❤️ HULL, -160 🧬 SOULS):</strong> This star is inside the Purge Wave! Resolve your business and jump forward out of the shockfront!
      </div>`;
    },

    /* ENTRY POINT FROM SB.routeEncounter(node, caughtByPurge) */
    openNode(node, caughtByPurge = false) {
      if (!node || !SB.run) return;
      if (SB.run.jumpsInAct % 2 === 0) SB.run.shipAlertReady = true;
      this.caughtNotice = !!caughtByPurge;

      if (node.type === 'derelict') this.openAwayDispatch(node);
      else if (node.type === 'drydock') this.openDrydock();
      else if (node.type === 'market') this.openBlackMarket();
      else this.openAnomaly(node);
    },

    /* ZERO-STRETCH HIGH-DPI TURBOLIFT & 3.2KM X-RAY HULL TRANSITION */
    playTurboliftTransition(cb) {
      if (SB.Audio) SB.Audio.playSfx('airlock');
      const cv = document.getElementById('warp-canvas');
      if (!cv) { if (cb) cb(); return; }
      cv.style.display = 'block';
      const ctx = cv.getContext('2d');
      const r = SB.run;
      const shipImg = SB.getImg(r ? r.sprite : 'ship_vanguard');
      const shipRig = SB.assets && SB.assets.rigs && SB.assets.rigs[r ? r.sprite : 'ship_vanguard'];
      const flipShip = !!(shipRig && shipRig.flipX);
      const doorImg = SB.getImg('wpn_hangar_door');
      const t0 = performance.now(), dur = 640;
      let fired = false;

      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = window.innerWidth, h = window.innerHeight;
        if (cv.width !== Math.floor(w * dpr) || cv.height !== Math.floor(h * dpr)) {
          cv.width = Math.floor(w * dpr);
          cv.height = Math.floor(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const closeAmt = p < 0.36 ? (p / 0.36) : p < 0.68 ? 1 : (1 - (p - 0.68) / 0.32);
        ctx.clearRect(0, 0, w, h);

        ctx.fillStyle = `rgba(3, 8, 20, ${(0.90 * closeAmt).toFixed(2)})`;
        ctx.fillRect(0, 0, w, h);

        const panelH = Math.ceil(h * 0.51);
        const topY = Math.round(-panelH * (1 - closeAmt));
        const botY = Math.round(h - panelH * closeAmt);

        ctx.fillStyle = '#0c1629';
        ctx.fillRect(0, topY, w, panelH);
        ctx.fillRect(0, botY, w, panelH);
        if (doorImg && doorImg.complete) {
          coverImg(ctx, doorImg, 0, topY, w, panelH, { alpha: 0.45 });
          coverImg(ctx, doorImg, 0, botY, w, panelH, { alpha: 0.45 });
        }
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, topY + panelH); ctx.lineTo(w, topY + panelH);
        ctx.moveTo(0, botY); ctx.lineTo(w, botY);
        ctx.stroke();

        if (p > 0.16 && p < 0.88) {
          const maxW = Math.min(520, w * 0.74);
          const maxH = Math.min(210, h * 0.34);
          ctx.save();
          ctx.globalAlpha = Math.min(1, closeAmt * 1.15);
          containImg(ctx, shipImg, w * 0.5, h * 0.5, maxW, maxH, { flipX: flipShip });

          const sx = (w - maxW) * 0.5;
          const scanX = sx + maxW * ((p - 0.16) / 0.72);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(scanX, h * 0.5 - maxH * 0.55);
          ctx.lineTo(scanX, h * 0.5 + maxH * 0.55);
          ctx.stroke();

          ctx.fillStyle = '#fbbf24';
          ctx.font = '800 13px -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('TURBOLIFT TRANSIT // 3.2KM FLAGSHIP INTERIOR', w * 0.5, h * 0.5 - maxH * 0.55 - 16);
          ctx.fillStyle = '#bae6fd';
          ctx.font = '700 10.5px -apple-system, sans-serif';
          ctx.fillText('01 BRIDGE • 02 CRYO-VAULT 07 • 03 SPINAL FOUNDRY • 04 SEALED HOLD 00', w * 0.5, h * 0.5 + maxH * 0.55 + 22);
          ctx.restore();
        }

        if (p >= 0.54 && !fired) {
          fired = true;
          if (cb) cb();
        }
        if (p < 1) requestAnimationFrame(step);
        else cv.style.display = 'none';
      };
      requestAnimationFrame(step);
    },

    /* CHECK STORY NODE & CHOICE REQUIREMENTS */
    meetsRequires(req) {
      if (!req) return true;
      const r = SB.run;
      if (!r) return false;
      if (req.minLoop && ((SB.state.archive && SB.state.archive.loops) || 1) < req.minLoop) return false;
      if (req.blackBoxLoopCount && ((SB.state.archive && SB.state.archive.loops) || 1) < req.blackBoxLoopCount) return false;
      if (req.minAct && r.act < req.minAct) return false;
      if (Array.isArray(req.flags) && req.flags.some(f => !r.flags[f])) return false;
      if (Array.isArray(req.notFlags) && req.notFlags.some(f => !!r.flags[f])) return false;
      if (req.officerAlive && !r.crew.some(c => cleanCid(c.id) === cleanCid(req.officerAlive))) return false;
      if (req.hasCardMount) {
        const hasM = r.deck.some(cid => SB.Data.getCard(cid, r).mount === req.hasCardMount);
        if (!hasM) return false;
      }
      if (req.minFactionRep) {
        for (const [fac, val] of Object.entries(req.minFactionRep)) {
          if ((r.factions[fac] || 0) < val) return false;
        }
      }
      if (req.minTrust) {
        for (const [cid, val] of Object.entries(req.minTrust)) {
          const off = r.crew.find(c => cleanCid(c.id) === cleanCid(cid));
          if (!off || off.trust < val) return false;
        }
      }
      return true;
    },

    resolveCustomCutsceneBeats(rawSpec, ctxData = {}) {
      if (!rawSpec || !SB.Cutscene) return [];
      let rawBeats = null;
      if (typeof rawSpec === 'string') {
        const list = (SB.story && Array.isArray(SB.story.cutscenes)) ? SB.story.cutscenes : [];
        const found = list.find(cs => cs.id === rawSpec || cs.trigger === rawSpec);
        if (found) rawBeats = found.beats || found.scenes || [];
      } else if (Array.isArray(rawSpec)) {
        rawBeats = rawSpec;
      } else if (typeof rawSpec === 'object') {
        rawBeats = Array.isArray(rawSpec.beats) ? rawSpec.beats : [rawSpec];
      }
      if (!rawBeats || !rawBeats.length) return [];
      return (typeof SB.Cutscene.hydrateBeats === 'function')
        ? SB.Cutscene.hydrateBeats(rawBeats, ctxData)
        : rawBeats;
    },

    applyEffects(fx = {}) {
      const r = SB.run;
      if (!r) return [];
      const summary = [];
      this.pendingCutsceneQueue = [];

      if (fx.hull) {
        if (fx.maxHull) { r.maxHull += fx.maxHull; summary.push(`+${fx.maxHull} Max Hull`); }
        r.hull = Math.max(1, Math.min(r.maxHull, r.hull + fx.hull));
        summary.push(`${fx.hull > 0 ? '+' : ''}${fx.hull} Hull HP`);
      } else if (fx.maxHull) {
        r.maxHull += fx.maxHull; r.hull += fx.maxHull; summary.push(`+${fx.maxHull} Max Hull`);
      }
      if (fx.fuel) { r.fuel = Math.max(0, r.fuel + fx.fuel); summary.push(`${fx.fuel > 0 ? '+' : ''}${fx.fuel} ⛽ Fuel`); }
      if (fx.souls) { r.souls = Math.max(0, r.souls + fx.souls); summary.push(`${fx.souls > 0 ? '+' : ''}${fx.souls} 🧬 Souls`); }
      if (fx.morale) { r.morale = Math.max(0, Math.min(100, r.morale + fx.morale)); summary.push(`${fx.morale > 0 ? '+' : ''}${fx.morale}% Morale`); }
      if (fx.credits) { r.credits = Math.max(0, r.credits + fx.credits); summary.push(`${fx.credits > 0 ? '+' : ''}${fx.credits} CR`); }

      if (fx.convoyDelta) {
        const cd = fx.convoyDelta;
        if (cd.maxHull) { r.maxHull += cd.maxHull; summary.push(`+${cd.maxHull} Max Hull`); }
        if (cd.fuel) { r.fuel = Math.max(0, r.fuel + cd.fuel); summary.push(`${cd.fuel > 0 ? '+' : ''}${cd.fuel} ⛽ Fuel`); }
        if (cd.hull) { r.hull = Math.max(1, Math.min(r.maxHull, r.hull + cd.hull)); summary.push(`${cd.hull > 0 ? '+' : ''}${cd.hull} Hull`); }
        if (cd.souls) { r.souls = Math.max(0, r.souls + cd.souls); summary.push(`${cd.souls > 0 ? '+' : ''}${cd.souls} 🧬 Souls`); }
        if (cd.morale) { r.morale = Math.max(0, Math.min(100, r.morale + cd.morale)); summary.push(`${cd.morale > 0 ? '+' : ''}${cd.morale}% Morale`); }
        if (cd.credits) { r.credits = Math.max(0, r.credits + cd.credits); summary.push(`${cd.credits > 0 ? '+' : ''}${cd.credits} CR`); }
      }

      const trustMap = fx.trust || fx.officerTrustDelta;
      if (trustMap && typeof trustMap === 'object') {
        Object.entries(trustMap).forEach(([rawId, delta]) => {
          const cid = cleanCid(rawId);
          const off = r.crew.find(c => cleanCid(c.id) === cid);
          if (off && delta) {
            const prevState = off.cardState || 'normal';
            off.trust = Math.max(0, Math.min(100, off.trust + delta));
            off.cardState = off.trust >= 80 ? 'evolved' : off.trust <= 30 ? 'corrupted' : 'normal';
            summary.push(`${off.name} Trust ${delta > 0 ? '+' : ''}${delta}${off.cardState === 'evolved' ? ' (★ EVOLVED!)' : off.cardState === 'corrupted' ? ' (⚠ FRACTURED!)' : ''}`);

            if (prevState !== 'evolved' && off.cardState === 'evolved' && SB.Cutscene && SB.Cutscene.resolveTrigger) {
              const res = SB.Cutscene.resolveTrigger('crew_evolved', { crewId: cid, officer: off, officerName: off.name, officerRole: off.role, run: r });
              if (res && res.beats.length) this.pendingCutsceneQueue.push(...res.beats);
            } else if (prevState !== 'corrupted' && off.cardState === 'corrupted' && SB.Cutscene && SB.Cutscene.resolveTrigger) {
              const res = SB.Cutscene.resolveTrigger('crew_corrupted', { crewId: cid, officer: off, officerName: off.name, officerRole: off.role, run: r });
              if (res && res.beats.length) this.pendingCutsceneQueue.push(...res.beats);
            }
          }
        });
      }

      if (fx.mutateOfficerCard) {
        const m = fx.mutateOfficerCard;
        const off = r.crew.find(c => cleanCid(c.id) === cleanCid(m.crewId));
        if (off && m.state) { off.cardState = m.state; summary.push(`${off.name} Cards -> ${m.state.toUpperCase()}`); }
      }

      const repMap = fx.rep || fx.factionDelta;
      if (repMap && typeof repMap === 'object') {
        Object.entries(repMap).forEach(([fac, delta]) => {
          r.factions[fac] = (r.factions[fac] || 0) + delta;
          summary.push(`${fac.toUpperCase()} Rep ${delta > 0 ? '+' : ''}${delta}`);
        });
      }

      if (fx.setFlags) {
        if (Array.isArray(fx.setFlags)) fx.setFlags.forEach(f => { r.flags[f] = true; });
        else Object.assign(r.flags, fx.setFlags);
      }
      if (Array.isArray(fx.clearFlags)) {
        fx.clearFlags.forEach(f => { delete r.flags[f]; });
      }

      if (fx.addCard) {
        const toAdd = Array.isArray(fx.addCard) ? fx.addCard : [fx.addCard];
        toAdd.forEach(cid => {
          r.deck.push(cid);
          summary.push(`Installed ${SB.Data.getCard(cid, r).name}`);
        });
        if (SB.Combat && SB.Combat.refreshDeckMounts) SB.Combat.refreshDeckMounts();
      }
      if (fx.removeCard) {
        const idx = r.deck.indexOf(fx.removeCard);
        if (idx >= 0 && r.deck.length > 5) {
          r.deck.splice(idx, 1);
          if (SB.Combat && SB.Combat.refreshDeckMounts) SB.Combat.refreshDeckMounts();
          summary.push(`Removed ${fx.removeCard}`);
        }
      }

      if (fx.upgradeRandom) {
        const idxs = r.deck.map((cid, i) => ({ cid, i, c: SB.Data.getCard(cid, r) }))
          .filter(x => !x.cid.endsWith('+') && x.c.type !== 'status' && (fx.upgradeRandom === 'any' || x.c.type === fx.upgradeRandom));
        if (idxs.length) {
          const pick = idxs[Math.floor(Math.random() * idxs.length)];
          r.deck[pick.i] = pick.cid + '+';
          summary.push(`Upgraded ${pick.c.name}+`);
        }
      }

      const explicitSub = fx.subsys || fx.addSubsys;
      if (explicitSub && SB.Data.SUBSYSTEMS[explicitSub] && !r.subsystems.includes(explicitSub)) {
        r.subsystems.push(explicitSub);
        summary.push(`Installed ${SB.Data.SUBSYSTEMS[explicitSub].name}`);
      }

      if (fx.subsysOrCredits) {
        if (!r.subsystems.includes(fx.subsysOrCredits) && SB.Data.SUBSYSTEMS[fx.subsysOrCredits]) {
          r.subsystems.push(fx.subsysOrCredits);
          summary.push(`Installed ${SB.Data.SUBSYSTEMS[fx.subsysOrCredits].name}`);
        } else {
          r.credits += 65; summary.push('+65 Credits');
        }
      }

      if (fx.grantSubsys) {
        const draft = SB.Data.draftSubsystems(r.subsystems, 1, false);
        if (draft.length) { r.subsystems.push(draft[0].id); summary.push(`Installed ${draft[0].name}`); }
        else { r.credits += 55; summary.push('+55 Credits'); }
      }

      if (fx.recruitCrew || fx.recruitNextCrew) {
        const ownedIds = r.crew.map(c => cleanCid(c.id));
        const storyCrew = (SB.story && Array.isArray(SB.story.crew)) ? SB.story.crew : [];
        let target = null;
        if (fx.recruitCrew) {
          const want = cleanCid(fx.recruitCrew);
          target = storyCrew.find(c => cleanCid(c.id) === want && !ownedIds.includes(cleanCid(c.id)));
        }
        if (!target) {
          target = storyCrew.find(c => !ownedIds.includes(cleanCid(c.id)));
        }
        if (target) {
          const cid = cleanCid(target.id);
          const newOfficer = {
            id: cid,
            name: target.name,
            role: target.role || 'Specialist Officer',
            trust: typeof target.trust === 'number' ? target.trust : 68,
            traits: (target.traits || ['Engineering']).slice(),
            appearance: target.appearance || null,
            portraits: {
              neutral: `crew_${cid}_neutral`,
              loyal: `crew_${cid}_loyal`,
              defiant: `crew_${cid}_defiant`
            },
            portrait: `crew_${cid}_neutral`,
            bio: target.bio || 'Commissioned aboard the Exodus Flagship.',
            cardState: 'normal',
            cards: (target.cards || []).map(x => (typeof x === 'object' ? x.id : String(x)))
          };
          r.crew.push(newOfficer);
          if (SB.Data && typeof SB.Data.syncStoryData === 'function') SB.Data.syncStoryData();
          if (typeof SB.syncCrewCardsAndArt === 'function') SB.syncCrewCardsAndArt();
          newOfficer.cards.forEach(cardId => { if (cardId) r.deck.push(cardId); });
          if (SB.Combat && SB.Combat.refreshDeckMounts) SB.Combat.refreshDeckMounts();
          summary.push(`Recruited ${newOfficer.name} (+${newOfficer.cards.length} Signature Deck Cards!)`);

          if (SB.Cutscene && SB.Cutscene.resolveTrigger) {
            const res = SB.Cutscene.resolveTrigger('crew_recruited', {
              crewId: cid, officer: newOfficer, officerName: newOfficer.name, officerRole: newOfficer.role, run: r
            });
            if (res && res.beats.length) this.pendingCutsceneQueue.push(...res.beats);
          }
        } else if (!fx.grantSubsys) {
          r.souls += 85; r.credits += 45;
          summary.push('Rescued +85 Cryo-Souls & +45 CR');
        }
      }

      const customSpec = fx.outcomeCutscene || fx.cutsceneBeats || fx.cutscene || fx.cutsceneId;
      if (customSpec) {
        const beats = this.resolveCustomCutsceneBeats(customSpec, { run: r, shipName: r.shipName, shipSprite: r.sprite, souls: r.souls });
        if (beats.length) this.pendingCutsceneQueue.unshift(...beats);
      }

      const logTxt = fx.log || fx.unlockArchiveEntry;
      if (logTxt && !SB.state.archive.unlockedLogs.includes(logTxt)) {
        SB.state.archive.unlockedLogs.push(logTxt);
        summary.push('Unlocked Tachyon Black-Box Log');
      }

      SB.saveAll();
      SB.renderConvoyHUD();
      return summary;
    },

    playQueuedCutscenesThen(doneFn) {
      const q = (this.pendingCutsceneQueue || []).splice(0);
      if (q.length && SB.Cutscene && typeof SB.Cutscene.play === 'function') {
        SB.closeModal();
        SB.Cutscene.play(q, doneFn);
      } else if (doneFn) {
        doneFn();
      }
    },

    /* =========================================================================
       A. BRANCHING SUBSPACE ANOMALIES (WITH PAUSE/PEEK PROTECTION)
       ========================================================================= */
    normalizeStoryNode(n) {
      const r = SB.run;
      const artRaw = (n.artPlates && n.artPlates.scene) || n.artId || n.bg || n.sceneArt || n.backdropId || ('bg_act' + (r ? r.act : 1));
      const artId = normArtKey(artRaw);
      const interior = checkInterior(artId, n.sceneMode);
      const sceneMode = interior ? 'interior' : 'space';

      const choices = (n.choices || n.options || []).map((ch, idx) => {
        const fxObj = Object.assign({}, ch.outcomes || ch.fx || {});
        if (ch.outcomeCutscene && !fxObj.outcomeCutscene) fxObj.outcomeCutscene = ch.outcomeCutscene;
        if (ch.cutsceneId && !fxObj.cutsceneId) fxObj.cutsceneId = ch.cutsceneId;
        if (ch.nextNodeId && !fxObj.nextNodeId) fxObj.nextNodeId = ch.nextNodeId;
        return {
          id: ch.id || ('ch_' + idx),
          label: ch.label || ch.text || ('Option ' + (idx + 1)),
          preview: ch.preview || ch.hint || 'Preview tactical outcome before transmitting.',
          requires: ch.requires || null,
          fx: fxObj
        };
      });

      return {
        id: n.id,
        type: n.type || 'anomaly',
        act: n.act || null,
        minAct: n.minAct || n.act || 1,
        deckKey: n.deckKey || null,
        sceneMode,
        artId,
        planet: (!interior && n.planet && n.planet !== 'none') ? normArtKey(n.planet) : null,
        shipSprite: (!interior && n.shipSprite && n.shipSprite !== 'none') ? n.shipSprite : null,
        cinematicIntro: !!n.cinematicIntro,
        introSpec: n.introCutscene || n.cutsceneBeats || n.cutsceneId || null,
        title: (n.title || n.name || 'SUBSPACE TRANSMISSION').toUpperCase(),
        speaker: cleanCid(n.speaker || n.crewId || ''),
        text: n.text || n.body || n.desc || '',
        requires: n.requires || null,
        choices: choices.length ? choices : [{ id: 'ack', label: 'Log telemetry and resume convoy formation', preview: '+15 Credits', fx: { credits: 15 } }]
      };
    },

    getStoryAnomalyNodes() {
      const storyNodes = (SB.story && Array.isArray(SB.story.nodes))
        ? SB.story.nodes.filter(n => n && (!n.type || n.type === 'anomaly' || n.type === 'faction_hail' || n.type === 'act_chapter'))
        : [];
      const sourceList = storyNodes.length ? storyNodes : FALLBACK_ANOMALIES;
      return sourceList.map(n => this.normalizeStoryNode(n));
    },

    buildEventIntroBeats(ev, r) {
      const off = ev.speaker ? r.crew.find(c => cleanCid(c.id) === ev.speaker) : r.crew[0];
      const ctxData = {
        run: r, shipName: r.shipName, shipSprite: r.sprite, souls: r.souls,
        crewId: off ? off.id : '', officer: off
      };
      if (ev.introSpec) {
        const customBeats = this.resolveCustomCutsceneBeats(ev.introSpec, ctxData);
        if (customBeats.length) return customBeats;
      }
      const interior = ev.sceneMode === 'interior';
      const rawBeat = [{
        chyron: `${interior ? 'INTERNAL DECK LOG' : 'SUBSPACE SIGNAL'} // ${ev.title}`,
        speaker: off ? `${off.name.toUpperCase()} (${off.role.toUpperCase()})` : 'BRIDGE SENSORS',
        crewId: off ? off.id : '',
        expression: 'auto',
        badge: interior ? 'INTERNAL COMMS' : 'PRIORITY HAIL',
        sceneMode: ev.sceneMode,
        bg: ev.artId,
        planet: interior ? null : (ev.planet || null),
        shipSprite: interior ? null : (ev.shipSprite || 'player'),
        text: ev.text
      }];
      return (SB.Cutscene && SB.Cutscene.hydrateBeats) ? SB.Cutscene.hydrateBeats(rawBeat, ctxData) : rawBeat;
    },

    openAnomaly(mapNode) {
      const r = SB.run;
      if (!r) return;
      const allNodes = this.getStoryAnomalyNodes();
      const actMatches = allNodes.filter(n => (!n.act || +n.act === +r.act) && !r.flags['seen_' + n.id] && this.meetsRequires(n.requires));
      const anyUnseen = allNodes.filter(n => !r.flags['seen_' + n.id] && this.meetsRequires(n.requires));
      const pool = actMatches.length ? actMatches : (anyUnseen.length ? anyUnseen : allNodes);

      const picked = Object.assign({}, pool[r.jumpsInAct % pool.length]);
      if (mapNode && mapNode.bgId && picked.sceneMode === 'space' && /^bg_act[123]$/.test(picked.artId) && !checkInterior(mapNode.bgId)) {
        picked.artId = mapNode.bgId;
      }

      this.curEvent = picked;
      this.selChoiceId = null;
      this.setActiveEncounter('anomaly', picked.title);

      if ((picked.introSpec || picked.cinematicIntro) && SB.Cutscene && typeof SB.Cutscene.play === 'function') {
        const beats = this.buildEventIntroBeats(picked, r);
        if (beats.length) {
          SB.Cutscene.play(beats, () => this.renderAnomalyModal());
          return;
        }
      }
      this.renderAnomalyModal();
    },

    renderAnomalyModal() {
      const ev = this.curEvent, r = SB.run;
      if (!ev || !r) return;
      const officer = ev.speaker ? r.crew.find(c => cleanCid(c.id) === ev.speaker) : r.crew[0];
      const pImg = officer ? SB.getImg(portraitIdFor(officer)) : null;

      const interp = (txt) => (SB.Cutscene && SB.Cutscene.interpolate)
        ? SB.Cutscene.interpolate(txt, { officer, shipName: r.shipName, souls: r.souls })
        : txt;

      const offHtml = officer ? `
        <div style="display:flex;gap:11px;align-items:center;margin-bottom:10px;padding:8px 11px;background:rgba(12,24,46,0.92);border-radius:9px;border:1px solid rgba(56,189,248,0.34);">
          <img src="${pImg.src}" style="width:48px;height:48px;border-radius:8px;object-fit:cover;border:1.5px solid var(--cyan);">
          <div style="flex:1;min-width:0;font-size:11.5px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <strong style="color:var(--gold);font-size:12.5px;">${officer.name} (${officer.role})</strong>
              ${moodBadgeFor(officer)}
            </div>
            <div style="color:var(--muted);margin-top:2px;">Decisions shift Officer Trust (80+ evolves cards ★, &le;30 fractures cards ⚠) and Sector Faction alliances.</div>
          </div>
        </div>` : '';

      const availChoices = ev.choices.filter(c => this.meetsRequires(c.requires));
      const listToShow = availChoices.length ? availChoices : ev.choices.slice(0, 1);
      const sel = listToShow.find(c => c.id === this.selChoiceId) || null;

      SB.openModal(`SUBSPACE SIGNAL // ${interp(ev.title)}`, `
        ${this.purgeBannerHtml()}
        <div style="position:relative;border-radius:10px;overflow:hidden;border:1px solid var(--border);margin-bottom:10px;background:#030712;">
          <canvas id="anomaly-anim-canvas" style="width:100%;height:clamp(140px,24dvh,196px);display:block;"></canvas>
        </div>
        ${offHtml}
        <p style="font-size:12.5px;line-height:1.52;color:#e2e8f0;margin-bottom:12px;">${interp(ev.text)}</p>
        ${listToShow.map(ch => `
          <button class="choice-btn ${sel && sel.id === ch.id ? 'selected' : ''}" data-action="pick-event-choice" data-cid="${ch.id}">
            <strong style="color:${sel && sel.id === ch.id ? 'var(--gold)' : '#f8fafc'};font-size:12.5px;">▸ ${interp(ch.label)}</strong>
            <span style="font-size:11px;color:var(--cyan);">${interp(ch.preview)}</span>
          </button>
        `).join('')}
        ${sel ? `<div class="kw-box" style="border-left-color:var(--gold);"><strong>LOCKED PREVIEW:</strong> ${interp(sel.preview)}</div>${SB.Data.renderKeywordBox(sel.preview)}` : `<div class="kw-box">Tap an option above to preview its Convoy, Officer Trust, and Deck consequences before transmitting.</div>`}
      `, `
        <button data-action="replay-event-cinema">🎬 CINEMATIC VIEW</button>
        <div class="pill-row">
          ${sel ? `<button data-action="clear-event-choice">← CLEAR PREVIEW</button><button data-action="confirm-event-choice" class="btn-gold">📡 TRANSMIT DECISION</button>` : ''}
        </div>
      `, {
        closeLabel: '🗺️ PEEK STAR CHART',
        onClose: () => this.pauseToStarChart()
      });

      this.ensureModalAnimLoop();
    },

    confirmAnomalyChoice() {
      const ev = this.curEvent, r = SB.run;
      if (!ev || !r || !this.selChoiceId) return;
      const ch = ev.choices.find(c => c.id === this.selChoiceId);
      if (!ch) return;
      SB.Audio.playSfx('confirm');
      r.flags['seen_' + ev.id] = true;
      const logSummary = this.applyEffects(ch.fx);

      const afterCinema = () => {
        if (ch.fx && ch.fx.nextNodeId && SB.story && Array.isArray(SB.story.nodes)) {
          const nxt = SB.story.nodes.find(n => n.id === ch.fx.nextNodeId);
          if (nxt) {
            if (nxt.type === 'away_mission') { this.openAwayDispatch(null, nxt.id); return; }
            this.curEvent = this.normalizeStoryNode(nxt);
            this.selChoiceId = null;
            this.setActiveEncounter('anomaly', this.curEvent.title);
            this.renderAnomalyModal();
            return;
          }
        }
        this.clearActiveEncounter();
        if (ch.fx && ch.fx.triggerCombat) {
          SB.closeModal();
          const forced = Array.isArray(ch.fx.triggerCombat) ? ch.fx.triggerCombat : null;
          const spaceBg = ev.sceneMode === 'space' ? ev.artId : ('bg_act' + r.act);
          SB.Combat.startEncounter('combat', spaceBg, false, forced);
          return;
        }
        SB.openModal(`OUTCOME LOGGED // ${ev.title}`, `
          <div class="card-box" style="border-color:var(--emerald);">
            <strong style="color:var(--emerald);font-size:13px;">TRANSMISSION COMPLETE</strong>
            <p style="font-size:12.5px;color:#e2e8f0;margin-top:6px;line-height:1.5;">${logSummary.length ? logSummary.join(' • ') : 'Convoy formation holding steady.'}</p>
          </div>
        `, `<span></span><button data-action="close-modal" class="btn-cyan">🚀 RETURN TO CONVOY STAR CHART →</button>`);
      };

      this.playQueuedCutscenesThen(afterCinema);
    },

    /* =========================================================================
       B. ANIMATED MULTI-ROOM AWAY MISSIONS + OFFICER BIOSCAN HINTS + CLOSE GUARD
       ========================================================================= */
    normalizeAwayMission(m) {
      const roomLookup = (SB.story && Array.isArray(SB.story.awayRooms)) ? SB.story.awayRooms : [];
      const rawRooms = m.rooms || m.awayRoomIds || m.roomIds || [];
      const roomObjs = rawRooms.map((rm, idx) => {
        const rDef = typeof rm === 'object' ? rm : roomLookup.find(ar => ar && ar.id === rm);
        if (!rDef) return null;
        const rawActs = rDef.actions || rDef.choices || rDef.options || [];
        return {
          id: rDef.id || ('rm_' + idx),
          name: rDef.name || rDef.title || `Compartment ${idx + 1}`,
          artId: normArtKey(rDef.artId || rDef.bg || rDef.sceneArt || 'room_airlock'),
          hazard: rDef.hazard || 'Derelict Structural Hazard',
          text: rDef.text || rDef.body || rDef.desc || 'Suit lamps sweep across buckled zero-G bulkheads.',
          actions: rawActs.map((a, ai) => {
            const tr = a.trait || a.traits || a.requiresTrait || null;
            const traitArr = tr ? (Array.isArray(tr) ? tr : [tr]) : null;
            const fxRaw = Object.assign({}, a.outcomes || a.fx || {});
            if (fxRaw.next === undefined && !fxRaw.complete) {
              if (idx >= rawRooms.length - 1) fxRaw.complete = true;
              else fxRaw.next = idx + 1;
            }
            return {
              id: a.id || ('act_' + ai),
              label: a.label || a.text || 'Advance Breaching Team',
              trait: traitArr,
              preview: a.preview || a.hint || 'Advance into next compartment.',
              fx: fxRaw
            };
          })
        };
      }).filter(rObj => rObj && rObj.actions.length > 0);

      if (!roomObjs.length) return null;
      return {
        id: m.id || 'away_custom',
        act: m.act || null,
        requires: m.requires || null,
        title: (m.title || m.name || 'DERELICT HULK').toUpperCase(),
        desc: m.desc || m.text || m.body || 'Boarding shuttle locked onto airlock collar.',
        rooms: roomObjs
      };
    },

    buildDerelictPool() {
      const storyMissions = [];
      if (SB.story) {
        if (Array.isArray(SB.story.awayMissions)) {
          SB.story.awayMissions.forEach(m => {
            const norm = this.normalizeAwayMission(m);
            if (norm) storyMissions.push(norm);
          });
        }
        if (Array.isArray(SB.story.nodes)) {
          SB.story.nodes.filter(n => n && n.type === 'away_mission').forEach(n => {
            if (!storyMissions.some(sm => sm.id === n.id)) {
              const norm = this.normalizeAwayMission(n);
              if (norm) storyMissions.push(norm);
            }
          });
        }
      }
      if (storyMissions.length) return storyMissions;
      return FALLBACK_DERELICTS;
    },

    /* PRE-BREACH HAZARD SCANNER & OFFICER RECOMMENDATION ENGINE */
    analyzeAwayMissionForCrew(mission, crewList) {
      const roomScans = (mission.rooms || []).map((rm, idx) => {
        const reqSet = [];
        let hasRecruit = false;
        (rm.actions || []).forEach(a => {
          if (Array.isArray(a.trait)) {
            a.trait.forEach(t => { if (t && !reqSet.includes(t)) reqSet.push(t); });
          }
          if (a.fx && (a.fx.recruitCrew || a.fx.recruitNextCrew)) hasRecruit = true;
        });
        return { roomNum: idx + 1, hazard: rm.hazard || `Room ${idx + 1}`, traits: reqSet, hasRecruit };
      });

      const traitRoomsTotal = roomScans.filter(rs => rs.traits.length > 0).length;
      let bestScore = -1;
      const crewScores = {};

      (crewList || []).forEach(c => {
        const cid = cleanCid(c.id);
        const offTraitsLower = (c.traits || []).map(t => String(t).toLowerCase());
        const matchedRooms = [];
        const matchedTraitNames = new Set();

        roomScans.forEach(rs => {
          if (!rs.traits.length) return;
          const hits = rs.traits.filter(rt => offTraitsLower.includes(String(rt).toLowerCase()));
          if (hits.length > 0) {
            matchedRooms.push(rs.roomNum);
            hits.forEach(h => matchedTraitNames.add(String(h).toLowerCase()));
          }
        });

        const score = matchedRooms.length;
        if (score > bestScore) bestScore = score;
        crewScores[cid] = {
          score,
          matchedRooms,
          matchedTraitNames
        };
      });

      return { roomScans, traitRoomsTotal, bestScore, crewScores };
    },

    openAwayDispatch(mapNode, forcedMissionId = null) {
      const r = SB.run;
      if (!r) return;
      const all = this.buildDerelictPool();
      let mission = forcedMissionId ? all.find(m => m.id === forcedMissionId) : null;
      if (!mission) {
        const avail = all.filter(m => (!m.act || +m.act === +r.act) && !r.flags['away_done_' + m.id] && this.meetsRequires(m.requires));
        const unseen = all.filter(m => !r.flags['away_done_' + m.id] && this.meetsRequires(m.requires));
        const pool = avail.length ? avail : (unseen.length ? unseen : all);
        mission = pool[r.jumpsInAct % pool.length];
      }

      /* Auto-preselect the highest trait-matching Bridge Officer as recommended shuttle leader */
      const scan = this.analyzeAwayMissionForCrew(mission, r.crew);
      let bestLeaderId = r.crew[0] ? cleanCid(r.crew[0].id) : null;
      if (scan.bestScore > 0) {
        const bestOff = r.crew.find(c => (scan.crewScores[cleanCid(c.id)] || {}).score === scan.bestScore);
        if (bestOff) bestLeaderId = cleanCid(bestOff.id);
      }

      this.away = {
        mission,
        leaderId: bestLeaderId,
        roomIdx: 0,
        squadHp: 100,
        launched: false,
        airlockAnim: 1.0,
        selActionId: null,
        lootLog: []
      };
      this.setActiveEncounter('away', mission.title);
      this.renderAwayDispatchModal();
    },

    renderAwayDispatchModal() {
      const aw = this.away, r = SB.run;
      if (!aw || !r) return;
      const leader = r.crew.find(c => cleanCid(c.id) === cleanCid(aw.leaderId)) || r.crew[0];
      const previewArt = SB.getImg(aw.mission.rooms[0].artId);
      const scan = this.analyzeAwayMissionForCrew(aw.mission, r.crew);

      const scanPills = scan.roomScans.map(rs => {
        const tLabel = rs.traits.length ? rs.traits.join(' / ') : (rs.hasRecruit ? 'Survivor Beacon' : 'Standard Breach');
        return `<span class="pill ${rs.traits.length ? 'warn' : 'ok'}" style="font-size:10.5px;">Rm ${rs.roomNum} (${rs.hazard}): <strong>${tLabel}</strong></span>`;
      }).join('');

      const leaderScore = leader ? (scan.crewScores[cleanCid(leader.id)] || { score: 0, matchedRooms: [] }) : { score: 0, matchedRooms: [] };

      SB.openModal(`AWAY-TEAM SHUTTLE DISPATCH // ${aw.mission.title}`, `
        ${this.purgeBannerHtml()}
        <img class="scene-plate" src="${previewArt.src}" alt="${aw.mission.title}">
        <div class="card-box" style="margin-bottom:10px;padding:9px 12px;border-color:rgba(56,189,248,0.45);background:rgba(8,19,38,0.92);">
          <div style="font-size:11px;font-weight:800;color:var(--cyan);letter-spacing:0.06em;margin-bottom:5px;">📡 LONG-RANGE DERELICT HAZARD &amp; TRAIT BIOSCAN</div>
          <div class="pill-row">${scanPills}</div>
        </div>
        <p style="font-size:12.5px;color:#cbd5e1;line-height:1.45;margin-bottom:10px;">
          ${aw.mission.desc} Select <strong>1 Bridge Officer</strong> to lead 2 Armored Breaching Squads:
        </p>
        <div class="grid-3">
          ${r.crew.map(c => {
            const cid = cleanCid(c.id);
            const sel = leader && cid === cleanCid(leader.id);
            const pSrc = SB.getImg(portraitIdFor(c)).src;
            const info = scan.crewScores[cid] || { score: 0, matchedRooms: [], matchedTraitNames: new Set() };
            const isBest = scan.bestScore > 0 && info.score === scan.bestScore;

            const recBadge = isBest
              ? `<span class="pill ok" style="font-size:10px;">★ BEST MATCH (${info.score}/${Math.max(1, scan.traitRoomsTotal)} ROOMS: RM ${info.matchedRooms.join(', ')})</span>`
              : info.score > 0
              ? `<span class="pill" style="font-size:10px;border-color:var(--cyan);color:#bae6fd;">✓ PARTIAL MATCH (RM ${info.matchedRooms.join(', ')})</span>`
              : `<span class="pill danger" style="font-size:10px;">⚠ 0 TRAIT MATCHES (HIGH BREACH DAMAGE)</span>`;

            const traitChips = (c.traits || []).map(t => {
              const hit = info.matchedTraitNames && info.matchedTraitNames.has(String(t).toLowerCase());
              return `<span class="pill ${hit ? 'ok' : ''}" style="font-size:10px;">${hit ? '✓ ' : ''}${t}</span>`;
            }).join('');

            return `<div class="slot-card ${sel ? 'selected' : ''}" data-action="pick-away-leader" data-crew="${cid}" style="cursor:pointer;${isBest && !sel ? 'border-color:rgba(52,211,153,0.55);' : ''}">
              <div style="display:flex;gap:9px;align-items:center;">
                <img src="${pSrc}" style="width:46px;height:46px;border-radius:7px;object-fit:cover;border:1.5px solid ${isBest ? 'var(--emerald)' : 'var(--cyan)'};">
                <div>
                  <strong style="font-size:12.5px;color:#f8fafc;">${c.name}</strong>
                  <div style="font-size:10.5px;color:var(--cyan);">${c.role} • Trust ${c.trust}</div>
                </div>
              </div>
              <div>${recBadge}</div>
              <div class="pill-row">${traitChips}</div>
            </div>`;
          }).join('')}
        </div>
        ${leader ? `<div class="kw-box" style="margin-top:10px;border-left-color:${leaderScore.score > 0 ? 'var(--emerald)' : 'var(--gold)'};">
          <strong>Selected Shuttle Leader — ${leader.name}:</strong> ${leaderScore.score > 0 ? `Counters detected hazards in <strong>Room ${leaderScore.matchedRooms.join(' &amp; Room ')}</strong> with zero squad damage` : `Has no direct trait match for this hulk's hazards—expect breaching suit damage`} (+6 Trust on mission clear).
        </div>` : ''}
      `, `
        <button data-action="abort-away-dispatch" class="btn-red">← LEAVE DERELICT UNBOARDED</button>
        <button data-action="launch-away-team" class="btn-gold">🚀 CYCLE AIRLOCK &amp; BOARD HULK</button>
      `, {
        closeLabel: '🗺️ PEEK STAR CHART',
        onClose: () => this.pauseToStarChart()
      });
    },

    renderAwayRoomModal() {
      const aw = this.away, r = SB.run;
      if (!aw || !r) return;
      aw.launched = true;
      this.syncAwaySave();
      SB.saveAll();

      const room = aw.mission.rooms[aw.roomIdx];
      const leader = r.crew.find(c => cleanCid(c.id) === cleanCid(aw.leaderId)) || r.crew[0];
      const sel = room.actions.find(a => a.id === aw.selActionId) || null;

      SB.openModal(`AWAY TEAM TELEMETRY // ${aw.mission.title}`, `
        <div style="position:relative;border-radius:10px;overflow:hidden;border:1px solid var(--border);margin-bottom:10px;background:#030712;">
          <canvas id="away-anim-canvas" style="width:100%;height:clamp(155px,27dvh,225px);display:block;"></canvas>
        </div>
        <div class="pill-row" style="margin-bottom:8px;">
          <span class="pill ${aw.squadHp > 45 ? 'ok' : 'danger'}">🛡️ SQUAD INTEGRITY: ${aw.squadHp}%</span>
          <span class="pill warn">⚠️ HAZARD: ${room.hazard.toUpperCase()}</span>
          <span class="pill">👤 ${leader.name.toUpperCase()} (${leader.traits.join(', ')})</span>
        </div>
        <p style="font-size:12.5px;line-height:1.48;color:#e2e8f0;margin-bottom:10px;"><strong>${room.name}:</strong> ${room.text}</p>
        ${room.actions.map(act => {
          const reqTraits = act.trait;
          const hasTrait = !reqTraits || reqTraits.some(t => leader.traits.map(x => x.toLowerCase()).includes(String(t).toLowerCase()));
          const isSel = sel && sel.id === act.id;
          return `<button class="choice-btn ${isSel ? 'selected' : ''}" data-action="pick-away-action" data-aid="${act.id}" ${!hasTrait ? 'disabled' : ''}>
            <strong style="color:${isSel ? 'var(--gold)' : hasTrait ? '#f8fafc' : '#64748b'};font-size:12.5px;">▸ ${act.label} ${!hasTrait ? `(Requires ${reqTraits.join('/')})` : '✓ TRAIT MATCH'}</strong>
            <span style="font-size:11px;color:${hasTrait ? 'var(--cyan)' : '#64748b'};">${act.preview}</span>
          </button>`;
        }).join('')}
        <button class="choice-btn ${aw.selActionId === '__extract__' ? 'selected' : ''}" data-action="pick-away-action" data-aid="__extract__">
          <strong style="color:var(--emerald);font-size:12px;">🛸 EMERGENCY AIRLOCK EXTRACTION (RETURN TO FLAGSHIP)</strong>
          <span style="font-size:11px;color:#a7f3d0;">Extract away team safely right now, keeping all salvage recovered so far (${aw.lootLog.length ? aw.lootLog.join(', ') : 'No losses'}).</span>
        </button>
      `, `
        <span style="font-size:11px;color:var(--muted);">${aw.selActionId ? 'Order locked in preview — confirm to execute.' : 'Tap an order above to preview (or click Peek Star Chart to check map/deck).'}</span>
        <div class="pill-row">
          ${aw.selActionId ? `<button data-action="clear-away-action">← CANCEL</button><button data-action="confirm-away-action" class="btn-gold">⚡ EXECUTE ORDER</button>` : ''}
        </div>
      `, {
        closeLabel: '🗺️ PEEK STAR CHART',
        onClose: () => this.pauseToStarChart()
      });

      this.ensureModalAnimLoop();
    },

    executeAwayAction() {
      const aw = this.away, r = SB.run;
      if (!aw || !r || !aw.selActionId) return;
      if (aw.selActionId === '__extract__') {
        SB.Audio.playSfx('airlock');
        const lootSnap = aw.lootLog.slice();
        const titleSnap = aw.mission.title;
        this.clearActiveEncounter();
        SB.openModal(`SHUTTLE DOCKED // ${titleSnap}`, `
          <div class="card-box" style="border-color:var(--emerald);">
            <strong style="color:var(--emerald);">AWAY TEAM EXTRACTED SAFELY</strong>
            <p style="font-size:12.5px;margin-top:6px;color:#e2e8f0;">Recovered Salvage: ${lootSnap.length ? lootSnap.join(' • ') : 'Team returned intact.'}</p>
          </div>
        `, `<span></span><button data-action="close-modal" class="btn-cyan">🚀 RETURN TO STAR CHART →</button>`);
        return;
      }

      const room = aw.mission.rooms[aw.roomIdx];
      const act = room.actions.find(a => a.id === aw.selActionId);
      if (!act) return;
      const fx = act.fx || {};

      if (fx.squadDmg) {
        aw.squadHp = Math.max(0, aw.squadHp - fx.squadDmg);
        SB.Audio.playSfx('kinetic');
      } else {
        SB.Audio.playSfx('airlock');
      }

      const gained = this.applyEffects(fx);
      const roomScenes = (this.pendingCutsceneQueue || []).splice(0);
      if (gained.length) aw.lootLog.push(...gained);

      if (aw.squadHp <= 0) {
        r.hull = Math.max(1, r.hull - 7);
        r.morale = Math.max(10, r.morale - 8);
        this.applyEffects({ trust: { [aw.leaderId]: -8 } });
        const fracScenes = (this.pendingCutsceneQueue || []).splice(0);
        const allScenes = roomScenes.concat(fracScenes);
        const lootSnap = aw.lootLog.slice();
        const titleSnap = aw.mission.title;
        this.clearActiveEncounter();
        const showMedEvac = () => {
          SB.openModal(`EMERGENCY MED-EVAC // ${titleSnap}`, `
            <p style="font-size:12.5px;color:#fecdd3;line-height:1.5;">Breaching squads sustained critical suit breaches during extraction (-7 Flagship Hull, -8% Morale). Salvage retained: ${lootSnap.join(' • ') || 'None'}.</p>
          `, `<span></span><button data-action="close-modal" class="btn-red">UNDOCK SHUTTLE</button>`);
        };
        if (allScenes.length && SB.Cutscene) { SB.closeModal(); SB.Cutscene.play(allScenes, showMedEvac); }
        else showMedEvac();
        return;
      }

      if (fx.complete || aw.roomIdx >= aw.mission.rooms.length - 1) {
        r.flags['away_done_' + aw.mission.id] = true;
        const trustGain = this.applyEffects({ trust: { [aw.leaderId]: 6 } });
        if (trustGain.length) aw.lootLog.push(...trustGain);
        this.pendingCutsceneQueue = roomScenes.concat(this.pendingCutsceneQueue || []);
        const lootSnap = aw.lootLog.slice();
        const titleSnap = aw.mission.title;
        this.clearActiveEncounter();

        const showClearModal = () => {
          SB.openModal(`DERELICT CLEARED // ${titleSnap}`, `
            <div class="card-box" style="border-color:var(--gold);">
              <strong style="color:var(--gold);font-size:13.5px;">MISSION ACCOMPLISHED</strong>
              <p style="font-size:12.5px;margin-top:6px;line-height:1.5;color:#e2e8f0;">Total Recovered: ${lootSnap.length ? lootSnap.join(' • ') : 'Compartments secured.'}</p>
            </div>
          `, `<span></span><button data-action="close-modal" class="btn-gold">🚀 RETURN TO EXODUS CONVOY →</button>`);
        };
        this.playQueuedCutscenesThen(showClearModal);
        return;
      }

      const advanceRoom = () => {
        aw.roomIdx = typeof fx.next === 'number' ? fx.next : aw.roomIdx + 1;
        aw.airlockAnim = 1.0;
        aw.selActionId = null;
        this.syncAwaySave();
        this.renderAwayRoomModal();
      };
      if (roomScenes.length && SB.Cutscene) {
        SB.closeModal();
        SB.Cutscene.play(roomScenes, advanceRoom);
      } else {
        advanceRoom();
      }
    },

    /* =========================================================================
       C. 3.2KM FLAGSHIP INTERIOR CUTAWAY, TURBOLIFT & STORY-DRIVEN DECK QUESTS
       ========================================================================= */
    deckDefinitions() {
      return [
        { k: 'bridge', num: '01', label: '01 • BRIDGE', short: 'BRIDGE', x: 0.62, y: 0.30, art: 'deck_bridge', role: 'Command Council, Fleet Morale & Tactical Upgrades' },
        { k: 'cryo', num: '02', label: '02 • CRYO-VAULT 07', short: 'CRYO-VAULT', x: 0.43, y: 0.50, art: 'deck_cryo', role: '1,200 Sleeper Pods, Dr. Saba Venn & Tachyon Loop Science' },
        { k: 'engineering', num: '03', label: '03 • SPINAL FOUNDRY', short: 'FOUNDRY', x: 0.74, y: 0.52, art: 'deck_engineering', role: '3km Weapon Hardpoints, Cmdr. Kael & Ark-04 Ordnance' },
        { k: 'hold00', num: '04', label: '04 • SEALED HOLD 00', short: 'HOLD 00', x: 0.26, y: 0.68, art: 'deck_hold00', role: 'Classified Admiralty Vault, SABLE-9 & Dyson True Ending Key' }
      ];
    },

    getStoryInteriorNodes() {
      const storyQuests = (SB.story && Array.isArray(SB.story.nodes))
        ? SB.story.nodes.filter(n => n && n.type === 'ship_interior')
        : [];
      return storyQuests.length ? storyQuests : FALLBACK_INTERIOR_QUESTS;
    },

    openFlagshipInterior() {
      if (!SB.run) return;
      this.flagship.selChoiceId = null;
      const decks = this.deckDefinitions();
      const firstAlert = decks.find(d => !!this.getDeckQuest(d.k));
      if (firstAlert) {
        this.flagship.deckKey = firstAlert.k;
        this.flagship.liftTarget = { x: firstAlert.x, y: firstAlert.y };
      }
      this.playTurboliftTransition(() => {
        this.renderFlagshipModal();
      });
    },

    getDeckQuest(deckKey) {
      const r = SB.run;
      if (!r) return null;
      const deckOrder = ['bridge', 'cryo', 'engineering', 'hold00'];
      const list = this.getStoryInteriorNodes();

      const match = list.find((n, idx) => {
        if (!n || r.flags['done_' + n.id]) return false;
        if (n.minAct && r.act < n.minAct) return false;
        if (n.act && !n.minAct && r.act < n.act) return false;
        if (!this.meetsRequires(n.requires)) return false;
        const artStr = String(n.artId || n.bg || '').toLowerCase();
        const mappedKey = n.deckKey || deckOrder.find(k => artStr.includes(k)) || (artStr.includes('eng') ? 'engineering' : null) || deckOrder[idx % deckOrder.length];
        return mappedKey === deckKey;
      });
      return match ? this.normalizeStoryNode(match) : null;
    },

    countActiveDeckQuests() {
      if (!SB.run) return 0;
      return ['bridge', 'cryo', 'engineering', 'hold00'].filter(k => !!this.getDeckQuest(k)).length;
    },

    renderFlagshipModal() {
      const r = SB.run;
      if (!r) return;
      const decks = this.deckDefinitions();
      const dk = this.flagship.deckKey || 'bridge';
      const curDeck = decks.find(d => d.k === dk) || decks[0];
      this.flagship.liftTarget = { x: curDeck.x, y: curDeck.y };

      const quest = this.getDeckQuest(dk);
      const sel = quest ? quest.choices.find(c => c.id === this.flagship.selChoiceId) : null;
      const activeAlerts = this.countActiveDeckQuests();
      const firstVisit = !(SB.state.seenTips && SB.state.seenTips.flagship_inline);
      const showGuide = firstVisit || this.flagship.showHelp;

      const interp = (txt) => (SB.Cutscene && SB.Cutscene.interpolate)
        ? SB.Cutscene.interpolate(txt, { shipName: r.shipName, souls: r.souls })
        : txt;

      const explainerBox = showGuide ? `
        <div class="card-box" style="margin-bottom:10px;border-color:var(--gold);background:rgba(30,24,10,0.72);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:5px;">
            <strong style="font-size:12px;color:var(--gold);letter-spacing:0.06em;">🎓 WHAT IS "FLAGSHIP DECKS"? (0 FUEL BETWEEN-JUMP COMMAND)</strong>
            <button data-action="toggle-flagship-help" style="font-size:10.5px;padding:3px 8px;">GOT IT ✓</button>
          </div>
          <div style="font-size:11.5px;line-height:1.48;color:#f1f5f9;">
            Your warship is a <strong>3.2-kilometer Ark</strong> carrying 1,200 sleepers and a divided crew. Riding the turbolift between decks costs <strong>0 Fuel</strong> and lets you:<br>
            • <strong>Resolve Deck Alerts (!):</strong> Settle lower-deck crises for Hull repairs, Hyper-Fuel, and Card+ upgrades.<br>
            • <strong>Evolve Officer Cards (★):</strong> Raising an officer's Trust to <strong>80+</strong> permanently evolves their 2 combat cards (dropping to <strong>&le;30</strong> fractures ⚠ them).<br>
            • <strong>Unseal Hold 00:</strong> Investigate Deck 04 beneath the reactor keel to uncover <em>Order 00</em> and unlock the Dyson Core True Ending.
          </div>
        </div>` : '';

      const crewTrustStrip = `
        <div class="pill-row" style="margin:8px 0;">
          ${r.crew.map(c => {
            const pSrc = SB.getImg(portraitIdFor(c)).src;
            const st = c.trust >= 80 ? '★ EVOLVED' : c.trust <= 30 ? '⚠ FRACTURED' : `${c.trust}/80 TO ★`;
            return `<div class="pill" data-action="inspect-crew" data-crew="${cleanCid(c.id)}" style="cursor:pointer;padding:3px 9px 3px 4px;gap:6px;" title="Tap to inspect illustrated Signature Cards">
              <img src="${pSrc}" style="width:22px;height:22px;border-radius:4px;object-fit:cover;">
              <span>${c.name.split(' ').pop()}: <strong>${st}</strong></span>
            </div>`;
          }).join('')}
        </div>`;

      const speakerOff = (quest && quest.speaker) ? r.crew.find(c => cleanCid(c.id) === quest.speaker) : null;

      const questHtml = quest ? `
        <div class="card-box" style="margin-top:8px;border-color:var(--gold);">
          <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
            <img src="${SB.getImg(quest.artId || curDeck.art).src}" style="width:175px;height:102px;object-fit:cover;border-radius:8px;border:1px solid var(--border);">
            <div style="flex:1;min-width:220px;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
                <strong style="color:var(--gold);font-size:13px;">🚨 DECK INCIDENT // ${interp(quest.title)}</strong>
                ${speakerOff ? moodBadgeFor(speakerOff) : ''}
              </div>
              <p style="font-size:12px;color:#e2e8f0;margin-top:5px;line-height:1.48;">${interp(quest.text)}</p>
            </div>
          </div>
          ${quest.choices.filter(c => this.meetsRequires(c.requires)).map(ch => `
            <button class="choice-btn ${sel && sel.id === ch.id ? 'selected' : ''}" data-action="pick-deck-choice" data-cid="${ch.id}">
              <strong style="color:${sel && sel.id === ch.id ? 'var(--gold)' : '#f8fafc'};font-size:12px;">▸ ${interp(ch.label)}</strong>
              <span style="font-size:11px;color:var(--cyan);">${interp(ch.preview)}</span>
            </button>
          `).join('')}
          ${sel ? `<div class="kw-box" style="border-left-color:var(--gold);"><strong>ORDER PREVIEW:</strong> ${interp(sel.preview)}</div>` : `<div class="kw-box">Select an internal command above to preview Crew Trust &amp; Flagship consequences before authorizing.</div>`}
        </div>` : `
        <div class="card-box" style="margin-top:8px;">
          <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
            <img src="${SB.getImg(curDeck.art).src}" style="width:165px;height:96px;object-fit:cover;border-radius:8px;border:1px solid var(--border);">
            <div style="flex:1;min-width:220px;">
              <strong style="color:var(--emerald);font-size:13px;">✓ ${curDeck.label} — OPERATIONS NOMINAL</strong>
              <div style="font-size:11px;color:var(--cyan);margin-top:2px;">Compartment Role: ${curDeck.role}</div>
              <p style="font-size:12px;color:var(--muted);margin-top:5px;line-height:1.45;">
                ${activeAlerts > 0
                  ? `No pending incident on this deck—tap one of the pulsing <strong>(!)</strong> deck tabs above (or click its beacon on the ship cutaway) to ride the turbolift there!`
                  : `All current deck alerts resolved for Sector Act ${r.act}. Additional lower-deck chapters unlock as your convoy advances.`}
              </p>
              <div class="pill-row" style="margin-top:7px;">
                <span class="pill">🏴‍☠️ SYNDICATE REP: ${r.factions.syndicate || 0}</span>
                <span class="pill">🔮 VOID CHOIR REP: ${r.factions.choir || 0}</span>
                <span class="pill">⚓ SOLARIUS NAVY REP: ${r.factions.navy || 0}</span>
              </div>
            </div>
          </div>
        </div>`;

      SB.openModal(`3.2KM FLAGSHIP INTERIOR // ${r.shipName.toUpperCase()} (${activeAlerts} ACTIVE ${activeAlerts === 1 ? 'ALERT' : 'ALERTS'})`, `
        ${explainerBox}
        <canvas id="cutaway-canvas" style="width:100%;height:152px;background:#040a18;border-radius:10px;border:1px solid var(--border);display:block;margin-bottom:8px;cursor:pointer;" title="Click any deck beacon to ride the turbolift"></canvas>
        <div class="pill-row" style="justify-content:space-between;">
          <div class="pill-row">
            ${decks.map(d => {
              const hasQ = !!this.getDeckQuest(d.k);
              return `<button data-action="switch-ship-deck" data-deck="${d.k}" class="${d.k === dk ? 'btn-gold' : hasQ ? 'btn-cyan pulse-alert' : ''}">${d.label}${hasQ ? ' (!)' : ' ✓'}</button>`;
            }).join('')}
          </div>
          <button data-action="toggle-flagship-help" style="font-size:11px;">🎓 DECK GUIDE</button>
        </div>
        ${crewTrustStrip}
        ${questHtml}
      `, `
        <span style="font-size:11px;color:var(--muted);">Turbolift Standing By • Zero Fuel Cost</span>
        <div class="pill-row">
          ${sel ? `<button data-action="clear-deck-choice">← CANCEL</button><button data-action="confirm-deck-choice" class="btn-gold">✅ AUTHORIZE DECK ORDER</button>` : `<button data-action="close-modal" class="btn-cyan">🚀 RETURN TO BRIDGE STAR CHART →</button>`}
        </div>
      `);

      const cv = document.getElementById('cutaway-canvas');
      if (cv && !cv._boundClick) {
        cv._boundClick = true;
        cv.addEventListener('click', (e) => {
          if (!cv._deckHitPoints) return;
          const rect = cv.getBoundingClientRect();
          const cx = e.clientX - rect.left;
          const cy = e.clientY - rect.top;
          for (const pt of cv._deckHitPoints) {
            if (Math.hypot(cx - pt.x, cy - pt.y) <= 28) {
              SB.Audio.playSfx('airlock');
              this.flagship.deckKey = pt.k;
              this.flagship.selChoiceId = null;
              this.renderFlagshipModal();
              break;
            }
          }
        });
      }

      this.ensureModalAnimLoop();
    },

    confirmFlagshipChoice() {
      const r = SB.run;
      const quest = this.getDeckQuest(this.flagship.deckKey);
      if (!r || !quest || !this.flagship.selChoiceId) return;
      const ch = quest.choices.find(c => c.id === this.flagship.selChoiceId);
      if (!ch) return;
      SB.Audio.playSfx('confirm');
      r.flags['done_' + quest.id] = true;
      this.applyEffects(ch.fx);
      r.shipAlertReady = this.countActiveDeckQuests() > 0;
      this.flagship.selChoiceId = null;
      SB.renderConvoyHUD();

      this.playQueuedCutscenesThen(() => {
        this.renderFlagshipModal();
      });
    },

    /* =========================================================================
       D. ORBITAL DRYDOCK (WITH PAUSE/PEEK PROTECTION)
       ========================================================================= */
    openDrydock() {
      if (SB.Data && SB.Data.syncStoryData) SB.Data.syncStoryData();
      if (typeof SB.syncCrewCardsAndArt === 'function') SB.syncCrewCardsAndArt();
      this.drydock = { tab: 'repair', selCardIdx: -1 };
      this.setActiveEncounter('drydock', 'ORBITAL DRYDOCK');
      this.renderDrydockModal();
    },

    renderDrydockModal() {
      const r = SB.run;
      if (!r) return;
      const tab = this.drydock.tab;
      const healAmt = Math.max(12, Math.round(r.maxHull * 0.32));
      const targetHp = Math.min(r.maxHull, r.hull + healAmt);

      let body = '';
      if (tab === 'repair') {
        body = `<div class="card-box" style="border-color:var(--emerald);">
          <strong style="color:var(--emerald);font-size:13.5px;">🔧 AUTOMATED HULL GANTRY WELDING</strong>
          <p style="font-size:12.5px;color:#e2e8f0;margin-top:6px;">Preview Flagship Hull Restoration: <strong>${r.hull}/${r.maxHull} HP &rarr; ${targetHp}/${r.maxHull} HP (+${targetHp - r.hull} HP)</strong></p>
        </div>`;
      } else if (tab === 'refuel') {
        body = `<div class="card-box" style="border-color:var(--cyan);">
          <strong style="color:var(--cyan);font-size:13.5px;">⛽ DEUTERIUM REFINERY &amp; CREW SHORE LEAVE</strong>
          <p style="font-size:12.5px;color:#e2e8f0;margin-top:6px;">Synthesize <strong>+2 ⛽ Hyper-Fuel</strong> (${r.fuel} &rarr; ${r.fuel + 2}), grant <strong>+8% Fleet Morale</strong>, and boost all Bridge Officers by <strong>+3 Trust</strong>.</p>
        </div>`;
      } else {
        const selIdx = this.drydock.selCardIdx;
        let diffBox = `<div class="kw-box">Tap any upgradable card below to preview a Side-by-Side <strong>Current &rarr; Upgraded+</strong> comparison before locking in.</div>`;
        if (selIdx >= 0 && r.deck[selIdx] && !r.deck[selIdx].endsWith('+')) {
          const cur = SB.Data.getCard(r.deck[selIdx], r);
          const upg = SB.Data.getCard(r.deck[selIdx] + '+', r);
          diffBox = `<div class="grid-2" style="margin-bottom:10px;">
            <div class="card-box">
              <div style="font-size:11px;color:var(--muted);">CURRENT INSTALLATION</div>
              <strong style="font-size:13.5px;">${cur.name} (${cur.cost}⚡)</strong>
              <p style="font-size:12px;margin-top:4px;color:#cbd5e1;">${cur.desc}</p>
            </div>
            <div class="card-box" style="border-color:var(--emerald);background:rgba(6,54,40,0.48);">
              <div style="font-size:11px;color:var(--emerald);font-weight:800;">UPGRADED HARDPOINT (+)</div>
              <strong style="font-size:13.5px;color:#a7f3d0;">${upg.name} (${upg.cost}⚡)</strong>
              <p style="font-size:12px;margin-top:4px;color:#ecfdf5;">${upg.desc}</p>
            </div>
          </div>`;
        }
        const upgradable = r.deck.map((cid, idx) => ({ cid, idx, c: SB.Data.getCard(cid, r) })).filter(x => !x.cid.endsWith('+') && x.c.type !== 'status');
        body = `${diffBox}<div class="pill-row">${upgradable.map(x =>
          `<button data-action="pick-drydock-card" data-idx="${x.idx}" class="${x.idx === selIdx ? 'btn-gold' : ''}">${x.c.name} (${x.c.cost}⚡)</button>`
        ).join('')}</div>`;
      }

      const canConfirm = tab === 'repair' || tab === 'refuel' || (tab === 'upgrade' && this.drydock.selCardIdx >= 0);
      SB.openModal('ORBITAL DRYDOCK ANCHORAGE (CHOOSE 1 SERVICE)', `
        ${this.purgeBannerHtml()}
        <canvas id="drydock-canvas" style="width:100%;height:142px;background:#040916;border-radius:10px;border:1px solid var(--border);display:block;margin-bottom:10px;"></canvas>
        <div class="pill-row" style="margin-bottom:10px;">
          <button data-action="drydock-tab" data-tab="repair" class="${tab === 'repair' ? 'btn-gold' : ''}">🔧 REPAIR HULL (+32%)</button>
          <button data-action="drydock-tab" data-tab="upgrade" class="${tab === 'upgrade' ? 'btn-gold' : ''}">⚡ UPGRADE ARMAMENT (+)</button>
          <button data-action="drydock-tab" data-tab="refuel" class="${tab === 'refuel' ? 'btn-gold' : ''}">⛽ +2 FUEL &amp; SHORE LEAVE</button>
        </div>
        ${body}
      `, `
        <button data-action="undock-service">🚀 UNDOCK WITHOUT SERVICE</button>
        <button data-action="confirm-drydock" class="btn-emerald" ${!canConfirm ? 'disabled' : ''}>✅ CONFIRM DRYDOCK WORK ORDER</button>
      `, {
        closeLabel: '🗺️ PEEK STAR CHART',
        onClose: () => this.pauseToStarChart()
      });

      this.ensureModalAnimLoop();
    },

    confirmDrydockService() {
      const r = SB.run;
      if (!r) return;
      SB.Audio.playSfx('confirm');
      if (this.drydock.tab === 'repair') {
        const healAmt = Math.max(12, Math.round(r.maxHull * 0.32));
        r.hull = Math.min(r.maxHull, r.hull + healAmt);
      } else if (this.drydock.tab === 'refuel') {
        const trustAll = {};
        r.crew.forEach(c => { trustAll[cleanCid(c.id)] = 3; });
        this.applyEffects({ fuel: 2, morale: 8, trust: trustAll });
      } else if (this.drydock.tab === 'upgrade' && this.drydock.selCardIdx >= 0) {
        const cid = r.deck[this.drydock.selCardIdx];
        if (cid && !cid.endsWith('+')) r.deck[this.drydock.selCardIdx] = cid + '+';
      }
      this.clearActiveEncounter();
      this.playQueuedCutscenesThen(() => SB.closeModal());
    },

    /* =========================================================================
       E. SYNDICATE BLACK MARKET (WITH PAUSE/PEEK PROTECTION)
       ========================================================================= */
    openBlackMarket() {
      const r = SB.run;
      if (!r) return;
      const cards = SB.Data.draftRewardCards(r.shipId, 4).map(cid => {
        const c = SB.Data.getCard(cid, r);
        const price = c.rarity === 'rare' ? 115 : c.rarity === 'uncommon' ? 75 : 50;
        return { kind: 'card', id: cid, name: c.name, price, desc: `${c.cost}⚡ ${c.type.toUpperCase()}${c.mount ? ' [' + c.mount.replace('_', ' ') + ']' : ''} — ${c.desc}`, art: c.art, sold: false };
      });
      const subs = SB.Data.draftSubsystems(r.subsystems, 2, false).map(s => ({
        kind: 'subsys', id: s.id, name: `${s.icon} ${s.name}`, price: s.price || 145, desc: s.desc, sold: false
      }));
      const util = [
        { kind: 'fuel', id: 'fuel_pack', name: '⛽ +2 Hyper-Deuterium Fuel Cells', price: 42, desc: 'Adds +2 Hyper-Fuel for Convoy Star Chart jumps.', sold: false },
        { kind: 'purge', id: 'hull_purge', name: '🔥 Strip / Purge 1 Card From Deck', price: 60, desc: 'Permanently unbolts 1 selected card (and its weapon mount if last copy) from your Flagship Deck.', sold: false }
      ];
      this.market = { items: [...cards, ...subs, ...util], selIdx: -1, purgeCardIdx: 0 };
      this.setActiveEncounter('market', 'SYNDICATE BLACK MARKET');
      this.renderMarketModal();
    },

    renderMarketModal() {
      const r = SB.run, mk = this.market;
      if (!r) return;
      const sel = mk.items[mk.selIdx] || null;
      const discount = (r.factions.syndicate || 0) >= 20 ? 0.85 : 1.0;
      const priceOf = (it) => Math.round(it.price * discount);

      let preview = `<div class="kw-box">Credits Available: <strong style="color:var(--gold);">${r.credits} CR</strong>${discount < 1 ? ' <span class="pill ok">SYNDICATE ALLY -15% PRICES</span>' : ''}. Tap any item above to preview full details before purchasing.</div>`;
      if (sel && !sel.sold) {
        const p = priceOf(sel);
        const afford = r.credits >= p;
        const purgePicker = sel.kind === 'purge' ? `<div style="margin-top:8px;"><div style="font-size:11px;color:var(--cyan);margin-bottom:4px;">Select Deck Card to Permanently Unbolt:</div><div class="pill-row">${r.deck.map((cid, i) =>
          `<button data-action="pick-purge-target" data-idx="${i}" class="${mk.purgeCardIdx === i ? 'btn-red' : ''}">${SB.Data.getCard(cid, r).name}</button>`
        ).join('')}</div></div>` : '';
        preview = `<div class="card-box" style="margin-top:10px;border-color:var(--gold);">
          <strong style="color:var(--gold);font-size:13.5px;">PREVIEW: ${sel.name} — ${p} CR</strong>
          <div style="font-size:12px;color:#e2e8f0;margin-top:4px;">${sel.desc}</div>
          <div style="font-size:11.5px;color:${afford ? 'var(--emerald)' : 'var(--red)'};margin-top:4px;">
            ${afford ? `Balance after purchase: ${r.credits} CR &rarr; ${r.credits - p} CR` : `Insufficient Credits (Need ${p - r.credits} more CR)`}
          </div>
          ${purgePicker}
          ${SB.Data.renderKeywordBox(sel.desc)}
        </div>`;
      }

      SB.openModal(`SYNDICATE BLACK MARKET ANCHORAGE (💳 ${r.credits} CR)`, `
        ${this.purgeBannerHtml()}
        <div class="grid-2">
          ${mk.items.map((it, idx) => {
            const p = priceOf(it);
            return `<button class="choice-btn ${mk.selIdx === idx ? 'selected' : ''}" data-action="pick-market-item" data-idx="${idx}" ${it.sold ? 'disabled' : ''}>
              <div style="display:flex;justify-content:space-between;width:100%;align-items:center;">
                <strong style="font-size:12.5px;">${it.sold ? '✅ SOLD — ' : ''}${it.name}</strong>
                <span class="pill warn">${p} CR</span>
              </div>
              <span style="font-size:11px;color:#cbd5e1;">${it.desc}</span>
            </button>`;
          }).join('')}
        </div>
        ${preview}
      `, `
        <button data-action="undock-service" class="btn-cyan">🚀 UNDOCK FROM MARKET →</button>
        ${sel && !sel.sold && r.credits >= priceOf(sel) ? `<button data-action="confirm-market-buy" class="btn-gold">💳 CONFIRM PURCHASE (${priceOf(sel)} CR)</button>` : ''}
      `, {
        closeLabel: '🗺️ PEEK STAR CHART',
        onClose: () => this.pauseToStarChart()
      });
    },

    confirmMarketPurchase() {
      const r = SB.run, mk = this.market;
      const sel = mk.items[mk.selIdx];
      if (!r || !sel || sel.sold) return;
      const discount = (r.factions.syndicate || 0) >= 20 ? 0.85 : 1.0;
      const cost = Math.round(sel.price * discount);
      if (r.credits < cost) return;

      SB.Audio.playSfx('confirm');
      r.credits -= cost;
      sel.sold = true;
      if (sel.kind === 'card') {
        r.deck.push(sel.id);
        if (SB.Combat && SB.Combat.refreshDeckMounts) SB.Combat.refreshDeckMounts();
      } else if (sel.kind === 'subsys') {
        r.subsystems.push(sel.id);
      } else if (sel.kind === 'fuel') {
        r.fuel += 2;
      } else if (sel.kind === 'purge' && r.deck.length > 5) {
        r.deck.splice(mk.purgeCardIdx || 0, 1);
        if (SB.Combat && SB.Combat.refreshDeckMounts) SB.Combat.refreshDeckMounts();
      }
      mk.selIdx = -1;
      SB.saveAll();
      SB.renderConvoyHUD();
      this.renderMarketModal();
    },

    /* =========================================================================
       F. ZERO-STRETCH 60FPS MODAL CANVAS ENGINE
       ========================================================================= */
    ensureModalAnimLoop() {
      if (this.animRaf) return;
      const tick = (now) => {
        if (document.getElementById('modal-host').classList.contains('hidden')) {
          this.animRaf = null;
          return;
        }
        const t = now * 0.001;
        this.drawFlagshipCutawayCanvas(t);
        this.drawAwayRoomCanvas(t);
        this.drawDrydockGantryCanvas(t);
        this.drawAnomalyCommsCanvas(t);
        this.animRaf = requestAnimationFrame(tick);
      };
      this.animRaf = requestAnimationFrame(tick);
    },

    drawFlagshipCutawayCanvas(t) {
      const cv = document.getElementById('cutaway-canvas');
      const r = SB.run;
      if (!cv || !r) return;
      const { ctx, w, h } = syncModalCanvas(cv);

      ctx.fillStyle = '#040917';
      ctx.fillRect(0, 0, w, h);
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.6);
      bgGrad.addColorStop(0, 'rgba(14, 42, 78, 0.42)');
      bgGrad.addColorStop(1, 'rgba(3, 7, 18, 0.96)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.11)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 34) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
      for (let gy = 0; gy < h; gy += 34) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }

      const img = SB.getImg(r.sprite);
      const rig = SB.assets && SB.assets.rigs && SB.assets.rigs[r.sprite];
      const maxShipW = Math.min(w * 0.78, 490);
      const maxShipH = h - 20;
      const iw = (img && (img.naturalWidth || img.width)) || 300;
      const ih = (img && (img.naturalHeight || img.height)) || 170;
      const fitS = Math.min(maxShipW / iw, maxShipH / ih);
      const drawW = Math.max(180, iw * fitS);
      const drawH = Math.max(88, ih * fitS);
      const sx = (w - drawW) * 0.5;
      const sy = (h - drawH) * 0.5;

      containImg(ctx, img, w * 0.5, h * 0.5, maxShipW, maxShipH, {
        flipX: !!(rig && rig.flipX),
        alpha: 0.92
      });

      const decks = this.deckDefinitions();
      const hitPts = [];
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      decks.forEach((d, i) => {
        const px = sx + d.x * drawW, py = sy + d.y * drawH;
        hitPts.push({ k: d.k, x: px, y: py });
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      cv._deckHitPoints = hitPts;

      const lp = this.flagship.liftPos, lt = this.flagship.liftTarget;
      lp.x += (lt.x - lp.x) * 0.14;
      lp.y += (lt.y - lp.y) * 0.14;

      decks.forEach((d, idx) => {
        const { x: px, y: py } = hitPts[idx];
        const active = d.k === this.flagship.deckKey;
        const hasQ = !!this.getDeckQuest(d.k);

        if (hasQ) {
          const pulseR = 11 + ((t * 22) % 15);
          const alpha = Math.max(0, 1 - ((pulseR - 11) / 15));
          ctx.strokeStyle = `rgba(251, 191, 36, ${alpha.toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(px, py, pulseR, 0, Math.PI * 2); ctx.stroke();
        }

        ctx.fillStyle = active ? 'rgba(251, 191, 36, 0.36)' : hasQ ? 'rgba(244, 63, 94, 0.34)' : 'rgba(9, 18, 36, 0.90)';
        ctx.strokeStyle = active ? '#fbbf24' : hasQ ? '#fbbf24' : '#34d399';
        ctx.lineWidth = active ? 2.6 : 1.8;
        ctx.beginPath(); ctx.arc(px, py, active ? 11 : 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        const tag = `${d.num} ${d.short}${hasQ ? ' !' : ''}`;
        ctx.font = '800 9.5px -apple-system, sans-serif';
        const tw = ctx.measureText(tag).width + 10;
        const labelX = Math.min(w - tw - 6, px + 13);
        ctx.fillStyle = 'rgba(4, 10, 22, 0.88)';
        drawRoundRect(ctx, labelX, py - 8, tw, 16, 5);
        ctx.fill();
        ctx.fillStyle = active ? '#fde68a' : hasQ ? '#fda4af' : '#bae6fd';
        ctx.textAlign = 'left';
        ctx.fillText(tag, labelX + 5, py + 3);
      });

      const liftX = sx + lp.x * drawW, liftY = sy + lp.y * drawH;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(liftX, liftY, 4.5, 0, Math.PI * 2); ctx.fill();
    },

    drawAwayRoomCanvas(t) {
      const cv = document.getElementById('away-anim-canvas');
      const aw = this.away;
      if (!cv || !aw || !SB.run) return;
      const { ctx, w, h } = syncModalCanvas(cv);
      const room = aw.mission.rooms[aw.roomIdx];
      const img = SB.getImg(room.artId);

      ctx.fillStyle = '#040915';
      ctx.fillRect(0, 0, w, h);
      coverImg(ctx, img, 0, 0, w, h, {
        zoom: 1.07,
        panX: Math.sin(t * 0.22) * 0.65,
        panY: Math.cos(t * 0.16) * 0.35
      });

      ctx.fillStyle = 'rgba(2, 6, 16, 0.50)';
      ctx.fillRect(0, 0, w, h);

      const beamX = w * 0.54 + Math.sin(t * 1.15) * (w * 0.22);
      const beamY = h * 0.54 + Math.cos(t * 0.85) * 24;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(w * 0.11, h * 0.68, 8, beamX, beamY, Math.max(150, w * 0.32));
      fg.addColorStop(0, 'rgba(186, 230, 253, 0.36)');
      fg.addColorStop(0.6, 'rgba(56, 189, 248, 0.14)');
      fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(w * 0.08, h * 0.68);
      ctx.lineTo(beamX - 95, beamY - 92);
      ctx.lineTo(beamX + 120, beamY + 92);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 16; i++) {
        const px = ((i * 97 + Math.floor(t * 26 * (1 + (i % 3) * 0.3))) % w);
        const py = ((i * 53 + Math.sin(t * 2 + i) * 16 + h) % h);
        ctx.fillStyle = i % 4 === 0 ? 'rgba(251,146,60,0.82)' : 'rgba(125,211,252,0.44)';
        ctx.fillRect(px, py, i % 4 === 0 ? 3 : 2, 2);
      }
      ctx.restore();

      const total = aw.mission.rooms.length;
      const stepW = Math.min(58, Math.max(36, (w - 90) / Math.max(1, total)));
      ctx.fillStyle = 'rgba(5, 11, 24, 0.86)';
      drawRoundRect(ctx, 12, 10, 24 + (total - 1) * stepW + 16, 28, 7);
      ctx.fill();
      for (let i = 0; i < total; i++) {
        const nx = 28 + i * stepW, ny = 24;
        if (i < total - 1) {
          ctx.strokeStyle = i < aw.roomIdx ? '#34d399' : 'rgba(148,163,184,0.4)';
          ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(nx + 8, ny); ctx.lineTo(nx + stepW - 8, ny); ctx.stroke();
        }
        ctx.fillStyle = i === aw.roomIdx ? '#fbbf24' : i < aw.roomIdx ? '#34d399' : '#1e293b';
        ctx.beginPath(); ctx.arc(nx, ny, i === aw.roomIdx ? 6.2 + Math.sin(t * 6) * 1.3 : 5.2, 0, Math.PI * 2); ctx.fill();
      }

      const leader = SB.run.crew.find(c => cleanCid(c.id) === cleanCid(aw.leaderId)) || SB.run.crew[0];
      if (leader) {
        const pImg = SB.getImg(portraitIdFor(leader));
        if (pImg && pImg.complete) {
          ctx.save();
          ctx.fillStyle = 'rgba(7, 15, 30, 0.9)';
          drawRoundRect(ctx, w - 60, h - 60, 48, 48, 8);
          ctx.fill();
          coverImg(ctx, pImg, w - 57, h - 57, 42, 42);
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6;
          ctx.strokeRect(w - 57, h - 57, 42, 42);
          ctx.restore();
        }
      }

      if (aw.airlockAnim > 0.01) {
        aw.airlockAnim = Math.max(0, aw.airlockAnim - 0.032);
        const halfW = Math.ceil(w * 0.52);
        const doorW = Math.ceil(halfW * aw.airlockAnim);
        const doorImg = SB.getImg('wpn_hangar_door');
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, doorW, h);
        ctx.fillRect(w - doorW, 0, doorW, h);
        if (doorImg && doorImg.complete && doorW > 4) {
          coverImg(ctx, doorImg, doorW - halfW, 0, halfW, h, { alpha: 0.5 });
          coverImg(ctx, doorImg, w - doorW, 0, halfW, h, { alpha: 0.5 });
        }
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.5;
        ctx.strokeRect(0, 0, doorW, h);
        ctx.strokeRect(w - doorW, 0, doorW, h);
      }
    },

    drawDrydockGantryCanvas(t) {
      const cv = document.getElementById('drydock-canvas');
      const r = SB.run;
      if (!cv || !r) return;
      const { ctx, w, h } = syncModalCanvas(cv);

      const bg = SB.getImg('deck_engineering');
      ctx.fillStyle = '#040916'; ctx.fillRect(0, 0, w, h);
      coverImg(ctx, bg, 0, 0, w, h, { alpha: 0.34, zoom: 1.04 });

      ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
      ctx.lineWidth = 3;
      const stepG = Math.max(95, w * 0.2);
      for (let x = 70; x <= w - 60; x += stepG) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 22); ctx.moveTo(x, h); ctx.lineTo(x, h - 22); ctx.stroke();
      }

      const shipImg = SB.getImg(r.sprite);
      const rig = SB.assets && SB.assets.rigs && SB.assets.rigs[r.sprite];
      const maxW = Math.min(330, w * 0.62), maxH = h - 24;
      containImg(ctx, shipImg, w * 0.5, h * 0.5 + Math.sin(t * 1.4) * 2, maxW, maxH, {
        flipX: !!(rig && rig.flipX)
      });

      const sx = (w - maxW) * 0.5;
      if (this.drydock.tab === 'repair') {
        const scanX = sx + ((Math.sin(t * 1.8) * 0.5 + 0.5) * maxW);
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(scanX, 12); ctx.lineTo(scanX, h - 12); ctx.stroke();
        if (Math.sin(t * 28) > 0.1) {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(scanX, h * 0.48 + Math.cos(t * 17) * 16, 4.2, 0, Math.PI * 2); ctx.fill();
        }
      } else if (this.drydock.tab === 'upgrade') {
        const pulse = 17 + Math.sin(t * 5) * 5;
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(w * 0.55, h * 0.45, pulse, 0, Math.PI * 2); ctx.stroke();
      } else {
        const flow = (t * 85) % 60;
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(28, h * 0.5); ctx.lineTo(sx + 24, h * 0.5); ctx.stroke();
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath(); ctx.arc(28 + (flow / 60) * Math.max(30, sx - 4), h * 0.5, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    },

    drawAnomalyCommsCanvas(t) {
      const cv = document.getElementById('anomaly-anim-canvas');
      const ev = this.curEvent, r = SB.run;
      if (!cv || !ev || !r) return;
      const { ctx, w, h } = syncModalCanvas(cv);

      if (ev.sceneMode === 'interior' || checkInterior(ev.artId, ev.sceneMode)) {
        if (typeof SB.drawInteriorScene === 'function') {
          SB.drawInteriorScene(ctx, w, h, t, ev.artId, { kenBurns: true });
        } else {
          coverImg(ctx, SB.getImg(ev.artId), 0, 0, w, h, { zoom: 1.07, panX: Math.sin(t * 0.18) * 0.6 });
        }
      } else if (typeof SB.drawParallaxSpace === 'function') {
        SB.drawParallaxSpace(ctx, w, h, t, ev.artId, ev.planet || null, {
          kenBurns: true, planetScale: 0.56, sceneMode: 'space'
        });
      } else {
        coverImg(ctx, SB.getImg(ev.artId), 0, 0, w, h, { zoom: 1.07, panX: Math.sin(t * 0.18) * 0.6 });
      }

      ctx.fillStyle = 'rgba(56, 189, 248, 0.07)';
      ctx.fillRect(0, (t * 44) % h, w, 2.5);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 14; x < 134; x += 6) {
        const amp = Math.sin(t * 8 + x * 0.25) * 6;
        if (x === 14) ctx.moveTo(x, h - 16 + amp); else ctx.lineTo(x, h - 16 + amp);
      }
      ctx.stroke();
    },

    /* =========================================================================
       G. STORY-DRIVEN DYSON CORE VICTORY CUTSCENE & EPILOGUE
       ========================================================================= */
    openVictoryEpilogue() {
      const r = SB.run;
      if (!r) return;

      const runSnap = {
        shipName: r.shipName,
        sprite: r.sprite,
        souls: r.souls,
        flags: Object.assign({}, r.flags),
        crew: r.crew.map(c => Object.assign({}, c))
      };

      const ctxData = {
        run: runSnap,
        shipName: runSnap.shipName,
        shipSprite: runSnap.sprite,
        souls: runSnap.souls
      };

      const resolved = (SB.Cutscene && typeof SB.Cutscene.resolveTrigger === 'function')
        ? SB.Cutscene.resolveTrigger('ending', ctxData)
        : null;

      const endingTitle = (resolved && resolved.title) || 'SOLARIUS EXODUS COMPLETE';
      const endingBody = (resolved && resolved.epilogueText)
        || `${runSnap.shipName} broke through ARCHON-ZERO's Dyson blockade, holding the interstellar jump gate open for <strong>${runSnap.souls} Cryo-Souls</strong>.`;
      const endingBg = (resolved && resolved.beats && resolved.beats[0] && resolved.beats[0].bg) || 'cutscene_exodus';

      const customLog = resolved && resolved.cutscene && (resolved.cutscene.log || resolved.cutscene.unlockArchiveEntry);
      const logLine = customLog || `${endingTitle} (Loop ${SB.state.archive.loops}): ${runSnap.shipName} guided ${runSnap.souls} Cryo-Souls beyond Solarius.`;
      if (!SB.state.archive.unlockedLogs.includes(logLine)) SB.state.archive.unlockedLogs.push(logLine);

      const crewSummary = runSnap.crew.map(c => {
        const pSrc = SB.getImg(portraitIdFor(c)).src;
        return `<div style="display:flex;gap:10px;align-items:center;padding:5px 0;">
          <img src="${pSrc}" style="width:36px;height:36px;border-radius:6px;object-fit:cover;border:1px solid var(--cyan);">
          <div style="font-size:12px;color:#cbd5e1;"><strong>${c.name}</strong> (${c.role}) — Final Trust: <strong>${c.trust}/100</strong> (${(c.cardState || 'normal').toUpperCase()})</div>
        </div>`;
      }).join('');

      SB.run = null;
      SB.saveAll();

      const showSummaryModal = () => {
        SB.openModal('SOLARIUS EXODUS COMPLETE // TACHYON ARCHIVE SEALED', `
          <img class="scene-plate" src="${SB.getImg(endingBg).src}" alt="${endingTitle}">
          <h3 style="color:var(--gold);margin-bottom:6px;">${endingTitle}</h3>
          <p style="font-size:13px;line-height:1.52;color:#e2e8f0;margin-bottom:10px;">${endingBody}</p>
          <div class="card-box">
            <strong style="font-size:12px;color:var(--cyan);">BRIDGE OFFICER FATES</strong>
            <div style="margin-top:6px;">${crewSummary}</div>
          </div>
        `, `<span></span><button data-action="defeat-reset" class="btn-gold">🏆 RETURN TO COMMAND PROFILES</button>`, { lockClose: true });
      };

      if (resolved && resolved.beats && resolved.beats.length && SB.Cutscene) {
        SB.Cutscene.play(resolved.beats, showSummaryModal);
      } else {
        showSummaryModal();
      }
    }
  };

  /* PULSE THE FLAGSHIP DECKS BUTTON WITH LIVE ALERT COUNT ON THE CONVOY HUD */
  if (typeof SB.renderConvoyHUD === 'function') {
    const origHUD = SB.renderConvoyHUD.bind(SB);
    SB.renderConvoyHUD = function() {
      origHUD();
      const btn = document.querySelector('[data-action="open-flagship"]');
      if (btn && SB.run) {
        const count = Missions.countActiveDeckQuests();
        btn.textContent = count > 0 ? `🚨 FLAGSHIP DECKS (${count})` : '🚀 FLAGSHIP DECKS';
        btn.classList.toggle('pulse-alert', count > 0);
      }
    };
  }

  /* REGISTER ALL DELEGATED MISSION, FLAGSHIP, AWAY-TEAM, DRYDOCK & MARKET ACTIONS */
  if (typeof SB.registerActions === 'function') {
    SB.registerActions({
      'pick-event-choice': (b) => { SB.Audio.playSfx('ui'); Missions.selChoiceId = b.getAttribute('data-cid'); Missions.renderAnomalyModal(); },
      'clear-event-choice': () => { Missions.selChoiceId = null; Missions.renderAnomalyModal(); },
      'confirm-event-choice': () => Missions.confirmAnomalyChoice(),
      'replay-event-cinema': () => {
        const ev = Missions.curEvent, r = SB.run;
        if (!ev || !r || !SB.Cutscene) return;
        const beats = Missions.buildEventIntroBeats(ev, r);
        SB.closeModal();
        SB.Cutscene.play(beats, () => Missions.renderAnomalyModal());
      },

      'dismiss-inline-tip': (b) => {
        const key = b.getAttribute('data-tip');
        SB.state.seenTips = SB.state.seenTips || {};
        if (key) SB.state.seenTips[key] = true;
        SB.saveAll();
        SB.Audio.playSfx('ui');
        if (key === 'away_inline') Missions.renderAwayDispatchModal();
      },

      'pick-away-leader': (b) => {
        if (Missions.away) {
          SB.Audio.playSfx('ui');
          Missions.away.leaderId = cleanCid(b.getAttribute('data-crew'));
          Missions.syncAwaySave();
          Missions.renderAwayDispatchModal();
        }
      },
      'abort-away-dispatch': () => {
        if (!Missions.away) { SB.closeModal(); return; }
        if (confirm('Leave this derelict hulk without boarding? Once you jump away, its salvage and survivors cannot be recovered.')) {
          SB.Audio.playSfx('ui');
          Missions.clearActiveEncounter();
          SB.closeModal();
        }
      },
      'launch-away-team': () => {
        if (Missions.away) {
          SB.Audio.playSfx('airlock');
          Missions.away.launched = true;
          Missions.away.airlockAnim = 1.0;
          Missions.syncAwaySave();
          Missions.renderAwayRoomModal();
        }
      },
      'pick-away-action': (b) => { if (Missions.away) { SB.Audio.playSfx('ui'); Missions.away.selActionId = b.getAttribute('data-aid'); Missions.renderAwayRoomModal(); } },
      'clear-away-action': () => { if (Missions.away) { Missions.away.selActionId = null; Missions.renderAwayRoomModal(); } },
      'confirm-away-action': () => Missions.executeAwayAction(),

      'undock-service': () => {
        SB.Audio.playSfx('ui');
        Missions.clearActiveEncounter();
        SB.closeModal();
      },

      'switch-ship-deck': (b) => {
        SB.Audio.playSfx('airlock');
        Missions.flagship.deckKey = b.getAttribute('data-deck');
        Missions.flagship.selChoiceId = null;
        Missions.renderFlagshipModal();
      },
      'toggle-flagship-help': () => {
        SB.Audio.playSfx('ui');
        SB.state.seenTips = SB.state.seenTips || {};
        if (!SB.state.seenTips.flagship_inline) {
          SB.state.seenTips.flagship_inline = true;
          Missions.flagship.showHelp = false;
        } else {
          Missions.flagship.showHelp = !Missions.flagship.showHelp;
        }
        SB.saveAll();
        Missions.renderFlagshipModal();
      },
      'pick-deck-choice': (b) => { SB.Audio.playSfx('ui'); Missions.flagship.selChoiceId = b.getAttribute('data-cid'); Missions.renderFlagshipModal(); },
      'clear-deck-choice': () => { Missions.flagship.selChoiceId = null; Missions.renderFlagshipModal(); },
      'confirm-deck-choice': () => Missions.confirmFlagshipChoice(),

      'drydock-tab': (b) => { SB.Audio.playSfx('ui'); Missions.drydock.tab = b.getAttribute('data-tab'); Missions.drydock.selCardIdx = -1; Missions.renderDrydockModal(); },
      'pick-drydock-card': (b) => { SB.Audio.playSfx('ui'); Missions.drydock.selCardIdx = +b.getAttribute('data-idx'); Missions.renderDrydockModal(); },
      'confirm-drydock': () => Missions.confirmDrydockService(),

      'pick-market-item': (b) => { SB.Audio.playSfx('ui'); Missions.market.selIdx = +b.getAttribute('data-idx'); Missions.renderMarketModal(); },
      'pick-purge-target': (b) => { SB.Audio.playSfx('ui'); Missions.market.purgeCardIdx = +b.getAttribute('data-idx'); Missions.renderMarketModal(); },
      'confirm-market-buy': () => Missions.confirmMarketPurchase()
    });
  }

  SB.Missions = Missions;
  if (typeof SB.renderModulePills === 'function') SB.renderModulePills();
})();
