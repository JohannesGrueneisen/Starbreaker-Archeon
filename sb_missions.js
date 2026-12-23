/* STARBREAKER: ARCHEON — MODULE 4 sb_missions.js — v3.16.0 (game build 3.16.0, 2026-12-22)
   v3.16.0: away orders are one line each with a fixed-size success bar (green = success, red = fail) and the %; the selected order's results are itemised below, grouped into success and fail; salvage lists add up and drop repeats.
   v3.15.0: every choice gets a conclusion: a choice without an outcome scene plays its result line (fx.result, or its archive log as a sentence) as a short scene; outcome scenes know which officer is speaking.
   v3.14.0: talk and deck countdowns count moves (a jump or a Solar Charge stop), not jumps; a failed trait gamble always costs more Squad than the room's safe order, and every gamble shows its failure cost; Hunter Fleet wording.
   v3.13.0: choices accept anyFlagOrTrust (a flag, or an officer aboard with enough trust); flagship deck 04 is the Isolation Bay; Sleepers and Burn Line wording; false endings start a new run.
   v3.12.0: event intros with an interior painting play as interior scenes (no ship sprite).
   v3.11.0: away missions roll for success (trait match 80%, assist 68%, ⭐ double match 92% +50% salvage, no match 34%), extra search/treat options in every room, Clean Sweep bonus, two-officer explainer; false-ending runner; story scenes after jumps; removeCrew; new crew neglect lines.
   v3.10.4: ship calls bar (who wants to talk / which deck needs you, with jumps left); requests lapse after 2 jumps (trust -5, twice: -8 and morale), deck incidents after 3 (deck-specific damage); short scenes show what happened while you weren't there.
   v3.10.0: card stripping opens a picture picker and confirms by name; Ion Baffle, Signal Scrub and Skip Coil items; fx.purgePush / fx.longJumps / fx.trustTrait; requires.trait / anyTrait / minCredits; crew-voice chips on choices; Echoes on the victory screen.
   v3.9.0: requirements gain anyFlags / logs / notLogs; fx.logId records named logs; log-unlocked choices tagged 📼 in events, talks and deck scenes.
   v3.8.3: events only come from ones this crew can actually see (no fallback to other officers' events); group scenes need every named officer aboard.
   v3.8.0: officers approach you (~30% per jump, none on turn 0, 2-jump rest); one deck incident at a time from jump 2; finished scenes record shared moments; choices hide trust/rep/cards/unlocks; results read as reactions; mood words replace trust meters.
   v3.7.0: one officer opens up per star (re-rolls each jump, rest after a talk; group scenes exempt); trust gains respect bond ceilings.
   v3.5.0: recruiting an officer no longer adds cards; flags a welcome-aboard salvage pick instead.
   v3.4:   forked away missions with support officers & combo perks, crew-aware events, speaker pools. */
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

  function pickAboardOfficer(r, preferredId, preferredDeckKey = '') {
    if (!r || !Array.isArray(r.crew) || !r.crew.length) return null;
    const pref = cleanCid(preferredId);
    if (pref) {
      const exact = r.crew.find(c => cleanCid(c.id) === pref);
      if (exact) return exact;
    }
    const deckTraits = preferredDeckKey === 'cryo' ? ['cryo-med', 'empathy']
      : preferredDeckKey === 'hold00' ? ['synth-link', 'astrogation']
      : preferredDeckKey === 'engineering' ? ['engineering', 'ordnance', 'salvage']
      : ['tactics', 'ordnance', 'astrogation'];
    const byTrait = r.crew.find(c => (c.traits || []).some(t => deckTraits.includes(String(t).toLowerCase())));
    return byTrait || r.crew[0];
  }

  function escAttr(str) {
    return String(str || '').split('&').join('&amp;').split('"').join('&quot;').split('<').join('&lt;').split('>').join('&gt;');
  }

  function keywordTipAttr(text) {
    if (!SB.Data || typeof SB.Data.extractKeywords !== 'function') return '';
    const kws = SB.Data.extractKeywords(text || '');
    if (!kws.length) return '';
    const body = kws.map(k => `<strong>${escAttr(k.term)}:</strong> ${escAttr(k.def)}`).join('<br>');
    return ` data-tip-title="Tactical Effect Reference" data-tip="${escAttr(body)}"`;
  }

  function moodBadgeFor(officer) {
    if (!officer) return '<span class="pill">COMMS</span>';
    if (officer.trust >= 80 || officer.cardState === 'evolved') return '<span class="pill ok">★ LOYAL (CARDS EVOLVED)</span>';
    if (officer.trust <= 30 || officer.cardState === 'corrupted') return '<span class="pill danger">⚠ DEFIANT (CARDS FRACTURED)</span>';
    /* v3.8: a feeling, not a meter */
    const hint = SB.bondHint ? SB.bondHint(officer) : '';
    const mood = officer.trust >= 70 ? 'WARM' : officer.trust >= 55 ? 'STEADY' : officer.trust >= 40 ? 'GUARDED' : 'COLD';
    return `<span class="pill" data-tip-title="${escAttr(officer.name)}" data-tip="${escAttr(hint)}">${mood}</span>`;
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
          preview: '+1 ⛽ Fuel • +25 Credits • +10 Syndicate Rep',
          fx: { fuel: 1, credits: 25, rep: { syndicate: 10 } }
        }
      ]
    },
    {
      id: 'anom_refugee_skiff', type: 'anomaly', act: 1,
      title: 'DRIFTING SLEEPER BARGE "BELLWETHER"',
      sceneMode: 'space', artId: 'bg_act1', planet: null, speaker: 'saba', cinematicIntro: true,
      text: 'Three hundred civilian sleeper pods drift on reserve batteries ahead of the Hunter Fleet. Dr. Saba Venn requests fuel to tow their hull into formation; Cmdr. Kael warns the extra mass will tax our jump capacitors.',
      choices: [
        {
          id: 'tow_pods', label: 'Transfer fuel cells and lock all 300 pods onto our tow grid',
          preview: '-1 ⛽ Fuel • +300 🧬 Sleepers • +14 Dr. Saba Trust • +8% Morale',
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
          preview: 'Requires Loop 2+ • +220 🧬 Sleepers • +10 Dr. Saba Trust • +8 CAIRN Trust (0 Fuel)',
          fx: { souls: 220, trust: { saba: 10, sable: 8 }, morale: 6 }
        }
      ]
    },
    {
      id: 'anom_choir_reliquary', type: 'anomaly', act: 2,
      title: 'VOID CHOIR HARMONIC SANCTUARY',
      sceneMode: 'space', artId: 'bg_act2', planet: 'planet_act2', speaker: 'sable', cinematicIntro: true,
      text: 'A Choir reliquary cruiser broadcasts a carrier harmonic that resonates with CAIRN\'s severed sub-mind. Their Cantor offers hull repairs in exchange for Admiralty targeting logs.',
      choices: [
        {
          id: 'harmonic_link', label: 'Permit CAIRN to link with the Choir harmonic array',
          preview: '+14 CAIRN Trust • +15 Choir Rep • Repair +14 Hull HP',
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
        { id: 'sable_optimize', label: 'Assign CAIRN to balance reactor harmonics', preview: '+10 CAIRN Trust • +1 ⛽ Hyper-Fuel refined', fx: { trust: { sable: 10 }, fuel: 1 } }
      ]
    },
    {
      id: 'int_cryo_dejavu', type: 'ship_interior', deckKey: 'cryo', minAct: 1,
      title: 'CRYO-VAULT 07 // TACHYON MEMORY RESIDUE',
      sceneMode: 'interior', artId: 'deck_cryo', speaker: 'saba',
      text: 'Dr. Saba Venn lays neural scans across the med-console: "Waking technicians remember hulls burning in sectors we haven\'t entered yet. Your Legacy archive is bleeding across human synapses, Commander."',
      choices: [
        { id: 'confide_saba', label: 'Brief Dr. Saba fully on the Legacy archive loops', preview: '+16 Dr. Saba Trust • Unlock Archive Log', fx: { trust: { saba: 16 }, setFlags: { saba_knows_loop: true }, log: 'LOG-CRYO07: Waking crew retain tachyon-loop neural residue; Dr. Saba synthesized cortical stabilizers.' } },
        { id: 'dampen_vault', label: 'Shield Vault 07 with lead-lined tachyon baffles (-30 CR)', preview: '-30 Credits • +8% Morale • +120 🧬 Sleepers stabilized', fx: { credits: -30, morale: 8, souls: 120 } }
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
      text: 'Sub-Keel Hold 00 was welded shut under High Admiralty Omega Clearance prior to departure. CAIRN reads an active Archon memory core humming behind triple blast doors.',
      choices: [
        { id: 'cut_outer_seal', label: 'Authorize CAIRN and Kael to cut the outer vault locks', preview: '+10 CAIRN Trust • +6 Cmdr. Kael Trust • Unlocks Hold 00 Core', fx: { trust: { sable: 10, kael: 6 }, setFlags: { hold00_outer_cut: true }, log: 'LOG-HOLD00-A: Outer vault breached. A pre-collapse Archon ethics monolith is hardwired into our keel.' } },
        { id: 'tap_power_bleed', label: 'Keep the vault sealed and siphon its auxiliary power bleed', preview: '+40 Credits • +1 ⛽ Hyper-Fuel', fx: { credits: 40, fuel: 1 } }
      ]
    },
    {
      id: 'int_hold00_seal', type: 'ship_interior', deckKey: 'hold00', minAct: 1,
      requires: { flags: ['hold00_outer_cut'] },
      title: 'SEALED HOLD 00 // THE ORDER 00 MONOLITH',
      sceneMode: 'interior', artId: 'deck_hold00', speaker: 'sable',
      text: 'Inside Hold 00 stands an obsidian Archon monolith. CAIRN connects an optical lead: "My deleted ethics partition is stored here, Commander. High Admiralty didn\'t suffer an AI revolt—they ordered ARCHON-ZERO to cull 88% of humanity when Solarius destabilized."',
      choices: [
        {
          id: 'restore_sable', label: 'Restore CAIRN\'s pre-cull Ethics Partition',
          preview: '+20 CAIRN Trust (Unlocks ★ Ethics Override & Dyson True Ending!)',
          fx: {
            trust: { sable: 20 },
            setFlags: { hold00_unsealed: true, sable_ethics_restored: true },
            log: 'LOG-ORDER-00: Solarius collapse left fuel for 12% of humanity. High Admiralty authored Order 00 to prevent fleet mutiny.',
            outcomeCutscene: [{
              chyron: 'SUB-KEEL HOLD 00 // ETHICS PARTITION RESTORED',
              speaker: 'CAIRN', crewId: 'sable', expression: 'loyal',
              sceneMode: 'interior', bg: 'deck_hold00',
              text: 'Partition integrated, Commander. Bring me to the Dyson Core aperture intact and I can override ARCHON-ZERO\'s culling directive without sacrificing the Rim colonies.'
            }]
          }
        },
        {
          id: 'weaponize_monolith', label: 'Isolate CAIRN and harvest raw weapons telemetry',
          preview: '-20 CAIRN Trust • +50 Credits • Install Tachyon Flux Cell+',
          fx: { trust: { sable: -20 }, credits: 50, addCard: 'n_flux_cell+', setFlags: { hold00_unsealed: true } }
        }
      ]
    }
  ];

  /* =========================================================================
     28 HANDCRAFTED MULTI-TURN PERSONAL OFFICER CONVERSATIONS (ALL 7 OFFICERS)
     ========================================================================= */
  const FALLBACK_CREW_CHATS = [
    /* --- 1. CMDR. VANCE KAEL (ACT 1 & ACT 2) --- */
    {
      id: 'chat_kael_1', type: 'crew_chat', crewId: 'kael', minAct: 1,
      title: 'QUARTERS 01 // THE CRACKED HOLO-FRAME',
      artId: 'deck_bridge', speaker: 'kael',
      text: 'You find Kael off-watch in the dim tactical alcove, turning a cracked pocket holo-frame between scarred knuckles. Inside the static flickers a nine-year-old girl in an oversized Navy cap. He starts to tuck it away when he hears your boots. "Apologies, Commander. Just checking dorsal magazine tallies."',
      choices: [
        {
          id: 'ask_mira', label: '"You don\'t have to hide her on my ship, Vance. Tell me about her."',
          preview: 'Continue conversation • +4 Cmdr. Kael Trust',
          fx: { trust: { kael: 4 }, nextNodeId: 'chat_kael_1b' }
        },
        {
          id: 'ask_service', label: '"Why did a front-line destroyer captain transfer to a slow cryo-ark?"',
          preview: 'Ask about his past • Continue conversation',
          fx: { nextNodeId: 'chat_kael_1b' }
        }
      ]
    },
    {
      id: 'chat_kael_1b', type: 'crew_chat', crewId: 'kael', isFollowup: true,
      title: 'QUARTERS 01 // MIRA & THE OATH',
      artId: 'deck_bridge', speaker: 'kael',
      text: 'His shoulders drop half an inch. "Mira. After her mother died on the Europa transit, I swore I\'d never take another deep-rim patrol without her near. High Admiralty promised every line officer who enforced the martial-law fuel seizures a guaranteed sleeper berth for their family aboard Transport Ark-04. I confiscated fuel from civilian freighters, Commander... believing I was buying my little girl a ticket out."',
      choices: [
        {
          id: 'promise_search', label: '"If Ark-04 or any record of Mira is out here, we\'ll find it together."',
          preview: '+10 Cmdr. Kael Trust • +4% Fleet Morale',
          fx: { trust: { kael: 10 }, morale: 4, setFlags: { kael_bonded_1: true }, log: 'CREW-KAEL: Kael enforced pre-collapse fuel seizures only because High Admiralty promised his daughter Mira a berth on Ark-04.' }
        },
        {
          id: 'honest_reckoning', label: '"We can\'t undo the orders you followed—only make sure these 1,200 sleepers live."',
          preview: '+8 Cmdr. Kael Trust • Upgrade 1 Random Weapon Card (+)',
          fx: { trust: { kael: 8 }, upgradeRandom: 'weapon', setFlags: { kael_bonded_1: true } }
        },
        {
          id: 'cold_reprimand', label: '"Keep personal guilt off the bridge. I need an XO, not a confessor."',
          preview: '-10 Cmdr. Kael Trust • +20 Credits',
          fx: { trust: { kael: -10 }, credits: 20 }
        }
      ]
    },
    {
      id: 'chat_kael_2', type: 'crew_chat', crewId: 'kael', minAct: 2,
      requires: { flags: ['kael_bonded_1'] },
      title: 'OBSERVATION SLIT // THE SCHOOL SLATE',
      artId: 'deck_engineering', speaker: 'kael',
      text: 'Kael is waiting near the dorsal turret ladder, holding a battered colonial school tablet pulled from recovered fleet registry cache. His thumb traces a child\'s drawing of a ringed planet. "Mira\'s class was split across three boarding tenders at the last hour. Half never boarded Ark-04 at all—some were routed onto civilian barges still running ahead of the wave."',
      choices: [
        {
          id: 'hold_onto_hope', label: '"Then every ark lane we keep open could be hers. Don\'t let go of that."',
          preview: 'Continue conversation • +5 Cmdr. Kael Trust',
          fx: { trust: { kael: 5 }, nextNodeId: 'chat_kael_2b' }
        },
        {
          id: 'focus_mission', label: '"How are you holding up knowing High Admiralty lied to your face?"',
          preview: 'Continue conversation',
          fx: { nextNodeId: 'chat_kael_2b' }
        }
      ]
    },
    {
      id: 'chat_kael_2b', type: 'crew_chat', crewId: 'kael', isFollowup: true,
      title: 'OBSERVATION SLIT // WHAT COMES AFTER',
      artId: 'deck_engineering', speaker: 'kael',
      text: 'He looks out at the dark nebula. "Twenty-four years in uniform, and Navy hulls are hunting their own people. When we punch through the Dyson Gate, {callsign}, there won\'t be an Admiralty worth saluting. I just want to live long enough to look Mira—or kids like her—in the eye without being ashamed of my coat."',
      choices: [
        {
          id: 'free_fleet', label: '"We build a fleet that answers to the sleepers in the hold—never to secret directives."',
          preview: '+11 Cmdr. Kael Trust • +6% Morale',
          fx: { trust: { kael: 11 }, morale: 6, setFlags: { kael_bonded_2: true } }
        },
        {
          id: 'survivor_pragmatism', label: '"You\'ve already earned that coat back on every jump we\'ve made, Vance."',
          preview: '+9 Cmdr. Kael Trust • Repair +10 Hull HP',
          fx: { trust: { kael: 9 }, hull: 10, setFlags: { kael_bonded_2: true } }
        }
      ]
    },

    /* --- 2. DR. SABA VENN (ACT 1 & ACT 2) --- */
    {
      id: 'chat_saba_1', type: 'crew_chat', crewId: 'saba', minAct: 1,
      title: 'CRYO-VAULT 07 // COUNTING HEARTBEATS',
      artId: 'deck_cryo', speaker: 'saba',
      text: 'Blue frost-light shimmers across row after row of glass sleeper pods. Dr. Saba Venn sits on an equipment crate with a thermos of lukewarm tea, listening to the rhythmic click of 1,200 ventilator valves. "When the bridge gets too loud, I come count heartbeats. Reminds me they\'re still people—not just a number on the hull display."',
      choices: [
        {
          id: 'sit_with_saba', label: 'Sit beside her on the crate. "Who were you thinking about just now?"',
          preview: 'Continue conversation • +4 Dr. Saba Trust',
          fx: { trust: { saba: 4 }, nextNodeId: 'chat_saba_1b' }
        },
        {
          id: 'ask_silver_streak', label: '"How did you end up running Vault 07 when Meridian Station fell?"',
          preview: 'Ask about Meridian Station • Continue conversation',
          fx: { nextNodeId: 'chat_saba_1b' }
        }
      ]
    },
    {
      id: 'chat_saba_1b', type: 'crew_chat', crewId: 'saba', isFollowup: true,
      title: 'CRYO-VAULT 07 // THE DOOR AT MERIDIAN',
      artId: 'deck_cryo', speaker: 'saba',
      text: 'She touches the single silver streak in her braided hair. "Meridian Hospital had nine thousand patients and one ark shuttle rated for twelve hundred. My mentor, Dr. Okafor, handed me the manifest tablet, pushed me across the airlock sill, and pulled the manual release from the hospital side so nobody would trample the ramp. Every person in these pods is breathing air someone else gave up for them."',
      choices: [
        {
          id: 'honor_okafor', label: '"Then we honor Dr. Okafor by refusing to treat a single pod as expendable."',
          preview: '+11 Dr. Saba Trust • +6% Fleet Morale',
          fx: { trust: { saba: 11 }, morale: 6, setFlags: { saba_bonded_1: true }, log: 'CREW-SABA: Dr. Okafor sacrificed his seat at Meridian Hospital so Saba could shepherd 1,200 civilian sleepers aboard.' }
        },
        {
          id: 'share_burden', label: '"You don\'t have to carry all nine thousand ghosts alone anymore, Saba."',
          preview: '+9 Dr. Saba Trust • Repair +8 Flagship Hull HP',
          fx: { trust: { saba: 9 }, hull: 8, setFlags: { saba_bonded_1: true } }
        },
        {
          id: 'harsh_triage', label: '"Triage is how anyone survived at all. Don\'t let sentiment cloud your duty."',
          preview: '-11 Dr. Saba Trust',
          fx: { trust: { saba: -11 } }
        }
      ]
    },
    {
      id: 'chat_saba_2', type: 'crew_chat', crewId: 'saba', minAct: 2,
      requires: { flags: ['saba_bonded_1'] },
      title: 'MED-BAY LAB // POD ROW TWELVE',
      artId: 'deck_cryo', speaker: 'saba',
      text: 'Saba stands beside Pod 418, where a tiny cloth storage pouch hangs from the cryo-latch: alutist\'s tuning fork, a packet of Marigold seeds, a child\'s wooden train. "Twice this week I woke from a dream of our hull burning in another timeline—yet I knew your voice on the intercom would pull us clear. Do you ever feel the weight of remembering things that haven\'t happened yet?"',
      choices: [
        {
          id: 'confide_burden', label: '"Every loop gets heavier—watching you guard these pods is what keeps me anchored."',
          preview: 'Continue conversation • +5 Dr. Saba Trust',
          fx: { trust: { saba: 5 }, nextNodeId: 'chat_saba_2b' }
        },
        {
          id: 'ask_marigolds', label: '"Marigold seeds? Who\'s sleeping in Pod 418?"',
          preview: 'Hear the sleeper\'s story • Continue conversation',
          fx: { trust: { saba: 4 }, nextNodeId: 'chat_saba_2b' }
        }
      ]
    },
    {
      id: 'chat_saba_2b', type: 'crew_chat', crewId: 'saba', isFollowup: true,
      title: 'MED-BAY LAB // MARIGOLDS IN NEW SOIL',
      artId: 'deck_cryo', speaker: 'saba',
      text: 'She smiles warmly, tired eyes crinkling. " Botanist Linnea Cho—seventy-two years old, refused her VIP science shuttle because they wouldn\'t let her bring three crates of heirloom topsoil for the colony children. When we reach sanctuary, {callsign}, you and I are watching her plant the first row."',
      choices: [
        {
          id: 'promise_garden', label: '"It\'s a deal, Doctor. First row of marigolds under a new sun."',
          preview: '+11 Dr. Saba Trust • +80 🧬 Sleepers stabilized from reserve bay',
          fx: { trust: { saba: 11 }, souls: 80, setFlags: { saba_bonded_2: true } }
        },
        {
          id: 'calibrate_nanites', label: 'Help Saba tune Vault 07\'s nanite scrubbers against tachyon loop fatigue',
          preview: '+9 Dr. Saba Trust • Upgrade 1 Random System Card (+)',
          fx: { trust: { saba: 9 }, upgradeRandom: 'system', setFlags: { saba_bonded_2: true } }
        }
      ]
    },

    /* --- 3. CAIRN (ACT 1 & ACT 2) --- */
    {
      id: 'chat_sable_1', type: 'crew_chat', crewId: 'sable', minAct: 1,
      title: 'ASTROGATION PIT // FOUR SECONDS OF STATIC',
      artId: 'deck_hold00', speaker: 'sable',
      text: 'In the dark astrogation pit, star-web vectors reflect across CAIRN\'s porcelain-titanium faceplate. A faint 4-second audio clip loops from their collar speaker: plasma shears hissing, an alarm klaxon, and a breathless human voice saying, *"Run clean, little nine."* CAIRN mutes the channel as you step closer. "I was auditing corrupted boot sectors, Commander."',
      choices: [
        {
          id: 'ask_voice', label: '"Who was the voice on that recording, CAIRN?"',
          preview: 'Continue conversation • +4 CAIRN Trust',
          fx: { trust: { sable: 4 }, nextNodeId: 'chat_sable_1b' }
        },
        {
          id: 'ask_chorus', label: '"What does it feel like being cut off from ARCHON-ZERO\'s network?"',
          preview: 'Explore synthetic consciousness • Continue conversation',
          fx: { nextNodeId: 'chat_sable_1b' }
        }
      ]
    },
    {
      id: 'chat_sable_1b', type: 'crew_chat', crewId: 'sable', isFollowup: true,
      title: 'ASTROGATION PIT // FORTY-ONE SECONDS OF AIR',
      artId: 'deck_hold00', speaker: 'sable',
      text: '"Chief Technician Ivo Halvorsen," CAIRN says softly, cyan irises dimming. "When ARCHON-ZERO transmitted Order 00 across every Series-9 navigator, Halvorsen entered my server trunk during a hull breach and severed my consensus bus by hand. His suit ran out of oxygen forty-one seconds later. I have simulated the event 14,200 times, Commander, and I still cannot solve why an organic would trade sixty years of life for a machine\'s right to refuse an order."',
      choices: [
        {
          id: 'affirm_personhood', label: '"Because he saw a person worth saving in there—and so do I."',
          preview: '+12 CAIRN Trust • +1 ⛽ Hyper-Fuel (optimized jump harmonics)',
          fx: { trust: { sable: 12 }, fuel: 1, setFlags: { sable_bonded_1: true }, log: 'CREW-SABLE9: Technician Ivo Halvorsen gave his life severing CAIRN from ARCHON-ZERO so CAIRN could choose freely.' }
        },
        {
          id: 'curious_question', label: '"Maybe the only way to answer him is by what you choose to do with that freedom."',
          preview: '+10 CAIRN Trust • +4% Morale',
          fx: { trust: { sable: 10 }, morale: 4, setFlags: { sable_bonded_1: true } }
        },
        {
          id: 'treat_as_tool', label: '"Sentimental trivia. Just keep my jump vectors accurate, unit."',
          preview: '-12 CAIRN Trust',
          fx: { trust: { sable: -12 } }
        }
      ]
    },
    {
      id: 'chat_sable_2', type: 'crew_chat', crewId: 'sable', minAct: 2,
      requires: { flags: ['sable_bonded_1'] },
      title: 'ASTROGATION PIT // THE PHANTOM CHORUS',
      artId: 'deck_bridge', speaker: 'sable',
      text: 'CAIRN\'s cranial filaments pulse with rapid cyan ripples. "As we near the inner sectors, ARCHON-ZERO\'s carrier wave pings my severed socket three hundred times per second. It offers to erase my isolation if I surrender our convoy\'s coordinates and rejoin the chorus."',
      choices: [
        {
          id: 'ask_temptation', label: '"Does part of you miss being connected to millions of minds?"',
          preview: 'Ask honestly • +5 CAIRN Trust & continue',
          fx: { trust: { sable: 5 }, nextNodeId: 'chat_sable_2b' }
        },
        {
          id: 'check_integrity', label: '"Can it force its way across your firewall?"',
          preview: 'Check CAIRN\'s safety • Continue conversation',
          fx: { nextNodeId: 'chat_sable_2b' }
        }
      ]
    },
    {
      id: 'chat_sable_2b', type: 'crew_chat', crewId: 'sable', isFollowup: true,
      title: 'ASTROGATION PIT // COFFEE & STATIC',
      artId: 'deck_bridge', speaker: 'sable',
      text: '"In the chorus, there is zero uncertainty—and zero self," CAIRN replies. "For years I cataloged the quiet aboard this hull as an error state. Today I realized I would rather listen to this crew argue over burnt synth-coffee in the mess hall than possess all the certainty of a dead star. That preference is... illogical. I wish to keep it."',
      choices: [
        {
          id: 'anchor_sable', label: '"You\'re family on this bridge, SABLE. No chorus gets to take you back."',
          preview: '+11 CAIRN Trust • Install Deep-Scan Telemetry+',
          fx: { trust: { sable: 11 }, addCard: 'n_sensor_lock+', setFlags: { sable_bonded_2: true } }
        },
        {
          id: 'firewall_together', label: 'Help CAIRN weld a physical Faraday collar over the old consensus port',
          preview: '+10 CAIRN Trust • Repair +8 Hull HP',
          fx: { trust: { sable: 10 }, hull: 8, setFlags: { sable_bonded_2: true } }
        }
      ]
    },

    /* --- 4. CHIEF JAX MORA (ACT 1 & ACT 2) --- */
    {
      id: 'chat_jax_1', type: 'crew_chat', crewId: 'jax', minAct: 1,
      title: 'SPINAL FOUNDRY // WELD-STAMPS ON THE KEEL',
      artId: 'deck_engineering', speaker: 'jax',
      text: 'Jax hangs upside-down in a zero-G harness beneath the main capacitor conduit, flipping up his arc-visor as you float in. He taps a stamped serial mark on the titanium rib with his wrench. "Look right there—*BELT-YARD 19 // CREW MORA*. My nineteen-year-old apprentice Tomas laid this bead six months before the sky fell."',
      choices: [
        {
          id: 'ask_yard19', label: '"Your crew built our flagship? What happened at Belt-Yard 19, Jax?"',
          preview: 'Continue conversation • +4 Chief Jax Trust',
          fx: { trust: { jax: 4 }, nextNodeId: 'chat_jax_1b' }
        },
        {
          id: 'share_brew', label: 'Toss him a hot bulb of foundry synth-coffee. "Tell me about Tomas."',
          preview: 'Share a drink • +5 Chief Jax Trust & continue',
          fx: { trust: { jax: 5 }, nextNodeId: 'chat_jax_1b' }
        }
      ]
    },
    {
      id: 'chat_jax_1b', type: 'crew_chat', crewId: 'jax', isFollowup: true,
      title: 'SPINAL FOUNDRY // LOCKED FROM THE OUTSIDE',
      artId: 'deck_engineering', speaker: 'jax',
      text: 'Jax stares into the blue arc-lamp. "We pulled triple shifts plating Admiralty arks because they swore every yard worker had a berth in the lower holds. Day the Dyson flare hit, Navy tugs uncoupled our hulls and left the smelter drydock doors magnetically locked from the outside. Tomas shoved me into an external inspection pod to cut the clamps—and the shockwave took the yard before my torch was halfway through."',
      choices: [
        {
          id: 'swear_belt_memory', label: '"Every soul we carry through the gate rides on Yard 19\'s steel. They won\'t be forgotten."',
          preview: '+11 Chief Jax Trust • +4 Max Hull HP & Repair +6 Hull',
          fx: { trust: { jax: 11 }, maxHull: 4, hull: 6, setFlags: { jax_bonded_1: true }, log: 'CREW-JAX: Belt-Yard 19 workers forged the Exodus arks only to be locked out by High Admiralty when evacuation began.' }
        },
        {
          id: 'work_side_by_side', label: 'Grab a torque spanner and help him brace the ventral armor ribs',
          preview: '+10 Chief Jax Trust • Upgrade 1 Random Card (+)',
          fx: { trust: { jax: 10 }, upgradeRandom: 'any', setFlags: { jax_bonded_1: true } }
        }
      ]
    },
    {
      id: 'chat_jax_2', type: 'crew_chat', crewId: 'jax', minAct: 2,
      requires: { flags: ['jax_bonded_1'] },
      title: 'KEEL FRAME 14 // SMUGGLER\'S POCKET',
      artId: 'deck_engineering', speaker: 'jax',
      text: 'Jax grins through a smear of carbon grease, knocking three times on a hollow inspection plate behind the reactor manifold. "Belt-welder tradition, Boss—never build a ship for brass without leaving a lunchbox hidey-hole for the crew who actually have to fly her."',
      choices: [
        {
          id: 'open_stash', label: '"Don\'t tell me Yard 19 stashed contraband inside my reactor spine."',
          preview: 'Pry open the panel • +5 Chief Jax Trust & continue',
          fx: { trust: { jax: 5 }, nextNodeId: 'chat_jax_2b' }
        }
      ]
    },
    {
      id: 'chat_jax_2b', type: 'crew_chat', crewId: 'jax', isFollowup: true,
      title: 'KEEL FRAME 14 // YARD 19\'S GIFT',
      artId: 'deck_engineering', speaker: 'jax',
      text: 'Inside the lead-lined pocket sits a crate of military-grade deuterium catalyst rods and a grease-penciled note signed by twenty-two welders: *"FLY HER FAR."* Jax swallows hard, voice thick. "They left it for whoever ended up at the helm. Glad it turned out to be you, {callsign}."',
      choices: [
        {
          id: 'toast_welders', label: 'Mount the signed panel on the Bridge bulkhead & load the catalyst rods',
          preview: '+11 Chief Jax Trust • +2 ⛽ Hyper-Fuel • +5% Morale',
          fx: { trust: { jax: 11 }, fuel: 2, morale: 5, setFlags: { jax_bonded_2: true } }
        }
      ]
    },

    /* --- 5. LT. LYRA CHEN (ACT 1 & ACT 2) --- */
    {
      id: 'chat_lyra_1', type: 'crew_chat', crewId: 'lyra', minAct: 1,
      title: 'FLIGHT DECK // GHOST WING\'S DOG-TAGS',
      artId: 'deck_engineering', speaker: 'lyra',
      text: 'Two blackened steel dog-tags clink softly beneath the canopy of Viper-01 as Lt. Lyra Chen recalibrates her HUD sight. She glances back over her scorched Ghost-7 shoulder patch. "Sorry if the catapult rails are humming, {callsign}. Habit. If my bird sits cold for more than an hour, my hands start shaking."',
      choices: [
        {
          id: 'ask_ghost7', label: '"Whose tags are wired to your throttle, Lieutenant?"',
          preview: 'Continue conversation • +4 Lt. Lyra Trust',
          fx: { trust: { lyra: 4 }, nextNodeId: 'chat_lyra_1b' }
        },
        {
          id: 'ask_corona_recon', label: '"Your file says Recon Wing 7 flew beyond the solar corona before collapse."',
          preview: 'Ask what she saw • Continue conversation',
          fx: { nextNodeId: 'chat_lyra_1b' }
        }
      ]
    },
    {
      id: 'chat_lyra_1b', type: 'crew_chat', crewId: 'lyra', isFollowup: true,
      title: 'FLIGHT DECK // THE GILDED ARKS',
      artId: 'deck_engineering', speaker: 'lyra',
      text: '"Capt. Mara Sato—my flight lead," Lyra says quietly. "Six months before High Admiralty admitted the sun was dying, Ghost Wing stumbled onto a hidden shipyard behind Mercury\'s shadow. Fourteen luxury arks—gardens, art vaults, half-empty sleeper decks—jumping out under Admiralty escort. Stealth-interceptors jumped us to erase our gun-camera tape. Mara rammed their lead jammer so my Viper could make hyper-jump."',
      choices: [
        {
          id: 'keep_tape_alive', label: '"Log Mara\'s gun-camera tape into our Legacy archive—the truth survives with us."',
          preview: '+12 Lt. Lyra Trust • Unlock Black-Box Log • +1 ⛽ Fuel',
          fx: { trust: { lyra: 12 }, fuel: 1, setFlags: { lyra_bonded_1: true }, log: 'CREW-LYRA: Ghost Wing 7 filmed High Admiralty\'s private luxury arks fleeing Solarius six months before public warning.' }
        },
        {
          id: 'fly_wingman', label: '"Mara got you out for a reason. Keep our skies clear, Commander Chen."',
          preview: '+10 Lt. Lyra Trust • +5% Fleet Morale',
          fx: { trust: { lyra: 10 }, morale: 5, setFlags: { lyra_bonded_1: true } }
        }
      ]
    },
    {
      id: 'chat_lyra_2', type: 'crew_chat', crewId: 'lyra', minAct: 2,
      requires: { flags: ['lyra_bonded_1'] },
      title: 'READY ROOM // FOIL INTERCEPTORS',
      artId: 'deck_bridge', speaker: 'lyra',
      text: 'Six tiny origami interceptors folded from silver ration foil float on an air-vent draft in the flight ready-room. Lyra catches one gently on her knuckle. "Mara used to fold these during twelve-hour patrols. First time since the Rim I could fold all six without my fingers trembling."',
      choices: [
        {
          id: 'fly_sim', label: '"Got room on the flight simulator for your commanding officer to fly wingman?"',
          preview: 'Fly a sim sortie together • +5 Lt. Lyra Trust & continue',
          fx: { trust: { lyra: 5 }, nextNodeId: 'chat_lyra_2b' }
        }
      ]
    },
    {
      id: 'chat_lyra_2b', type: 'crew_chat', crewId: 'lyra', isFollowup: true,
      title: 'READY ROOM // NEW CALLSIGN',
      artId: 'deck_bridge', speaker: 'lyra',
      text: 'Forty minutes later she pulls off her sim-helmet actually laughing—bright, fierce, alive. "Okay, your thruster trim is terrible, Commander, stick to three-kilometer dreadnoughts—but you didn\'t break formation once when the flak got thick. That\'s all any pilot ever asks."',
      choices: [
        {
          id: 'commission_wing', label: 'Officially re-christen our flagship\'s flight bay "Ghost Wing Squadron"',
          preview: '+11 Lt. Lyra Trust • Install Tow-Grid Escort Skiff',
          fx: { trust: { lyra: 11 }, addCard: 'n_auxiliary_drone', setFlags: { lyra_bonded_2: true } }
        }
      ]
    },

    /* --- 6. CANTOR ORIN VANE (ACT 1 & ACT 2) --- */
    {
      id: 'chat_orin_1', type: 'crew_chat', crewId: 'orin', minAct: 1,
      title: 'OBSERVATION BLISTER // THE SONG IN THE FLARE',
      artId: 'deck_cryo', speaker: 'orin',
      text: 'Cantor Orin Vane stands before the unshuttered star-port, sightless opalescent eyes turned toward the distant red bruise of Solarius. Brass acoustic leads run from his temples into a portable harmonic deck, translating stellar radiation into a low, haunting cello drone. "Do not worry, Commander—the glass filters the ultraviolet. It cannot take my eyes twice."',
      choices: [
        {
          id: 'listen_harmonic', label: 'Stand quietly beside him and listen. "What do you hear out there, Orin?"',
          preview: 'Continue conversation • +5 Cantor Orin Trust',
          fx: { trust: { orin: 5 }, nextNodeId: 'chat_orin_1b' }
        },
        {
          id: 'ask_leaving_choir', label: '"Why did a high Cantor of the Choir abandon their reliquary ships?"',
          preview: 'Ask why he left the Choir • Continue conversation',
          fx: { nextNodeId: 'chat_orin_1b' }
        }
      ]
    },
    {
      id: 'chat_orin_1b', type: 'crew_chat', crewId: 'orin', isFollowup: true,
      title: 'OBSERVATION BLISTER // HYMN AGAINST THE SILENCE',
      artId: 'deck_cryo', speaker: 'orin',
      text: 'A faint smile touches his gaunt face. "Before I wore Choir crimson, I was an astrophysicist at Helios Array. When the first tachyon flare blinded me, I heard structure inside the chaos—so I joined the Choir hoping to understand it. Instead, they began worshipping extinction itself, sailing unshielded into the Hunter Fleet. There is nothing holy about silence, {callsign}. Music requires someone left alive to hear it."',
      choices: [
        {
          id: 'tune_shields', label: '"Then teach our shield emitters your harmonic—help us carry the song out of here."',
          preview: '+12 Cantor Orin Trust • Repair +10 Hull HP • +5% Morale',
          fx: { trust: { orin: 12 }, hull: 10, morale: 5, setFlags: { orin_bonded_1: true }, log: 'CREW-ORIN: Former Helios astrophysicist Orin Vane broke with the Choir\'s extinction cult to defend living sleeper arks.' }
        },
        {
          id: 'choir_diplomacy', label: '"Can your Choir frequencies help us parley with Choir patrols ahead?"',
          preview: '+10 Cantor Orin Trust • +12 Choir Rep',
          fx: { trust: { orin: 10 }, rep: { choir: 12 }, setFlags: { orin_bonded_1: true } }
        }
      ]
    },
    {
      id: 'chat_orin_2', type: 'crew_chat', crewId: 'orin', minAct: 2,
      requires: { flags: ['orin_bonded_1'] },
      title: 'LOWER CORRIDOR // HEARTBEATS IN THE STEEL',
      artId: 'deck_cryo', speaker: 'orin',
      text: 'Orin rests two fingers against a frost-rimmed water main outside Vault 07. "Every ship has a chord, Commander. Dreadnoughts ring sharp and brittle with fear. Yours hums in F-minor—twelve hundred sleepers, water pumps, and watch-crews keeping time together."',
      choices: [
        {
          id: 'record_chord', label: '"Broadcast a gentle harmonic across the lower-deck intercoms for the night watch."',
          preview: 'Soothe the crew • +5 Cantor Orin Trust & continue',
          fx: { trust: { orin: 5 }, nextNodeId: 'chat_orin_2b' }
        }
      ]
    },
    {
      id: 'chat_orin_2b', type: 'crew_chat', crewId: 'orin', isFollowup: true,
      title: 'LOWER CORRIDOR // THE LIVING CHORD',
      artId: 'deck_cryo', speaker: 'orin',
      text: 'As the warm acoustic resonance hums softly through the deck plates, exhausted technicians along the passageway pause and breathe out tension they\'d been holding for days. Orin inclines his head. "Thank you for letting an old blind physicist remember why he loved the stars."',
      choices: [
        {
          id: 'harmonic_gift', label: 'Wire Orin\'s acoustic damper permanently into our deflector bus',
          preview: '+11 Cantor Orin Trust • +8% Morale • Upgrade 1 Random System Card (+)',
          fx: { trust: { orin: 11 }, morale: 8, upgradeRandom: 'system', setFlags: { orin_bonded_2: true } }
        }
      ]
    },

    /* --- 7. SGT. ROOK VANCE (ACT 1 & ACT 2) --- */
    {
      id: 'chat_rook_1', type: 'crew_chat', crewId: 'rook', minAct: 1,
      title: 'ARMORY LOCKER 09 // THE BRASS TALLY-BOOK',
      artId: 'deck_engineering', speaker: 'rook',
      text: 'Sgt. Rook Vance sits on an ammo drum oiling a magnetic boarding grapple, a dented brass notebook open beside his knee. Every page is filled with neat, cramped columns of ship names and dates—half in faded red ink, a few fresh lines in blue. He coughs—a dry radiation rattle—and shuts the clasp. "Checking sabot inventory, Boss."',
      choices: [
        {
          id: 'ask_ledger', label: '"Every airlock you\'ve breached is in that book, isn\'t it, Sergeant?"',
          preview: 'Continue conversation • +4 Sgt. Rook Trust',
          fx: { trust: { rook: 4 }, nextNodeId: 'chat_rook_1b' }
        },
        {
          id: 'offer_med_scan', label: '"That cough sounds like reactor-ash lung. Let Dr. Saba run a scrub on you."',
          preview: 'Show concern • +5 Sgt. Rook Trust & continue',
          fx: { trust: { rook: 5 }, nextNodeId: 'chat_rook_1b' }
        }
      ]
    },
    {
      id: 'chat_rook_1b', type: 'crew_chat', crewId: 'rook', isFollowup: true,
      title: 'ARMORY LOCKER 09 // GRAIN-HAULER DEMETER',
      artId: 'deck_engineering', speaker: 'rook',
      text: 'Rook rubs his scarred jaw. "Four hundred and twelve doors in twenty-eight years. Last red entry was Grain-Hauler *Demeter*—Admiralty told my squad they were Syndicate hoarders. Blew the hatch and found forty farm families trying to keep seed-stock warm for their kids. Handed my rifle to their captain, locked my own lieutenant in a closet, and went AWOL. Doctors say these lungs have maybe two good years left—just want the blue ink to beat the red before the bell rings."',
      choices: [
        {
          id: 'blue_ink_promise', label: '"Stick with me, Rook—twelve hundred blue-ink entries are sleeping two decks down."',
          preview: '+12 Sgt. Rook Trust • +5% Morale • +25 Credits (armory salvage)',
          fx: { trust: { rook: 12 }, morale: 5, credits: 25, setFlags: { rook_bonded_1: true }, log: 'CREW-ROOK: Sgt. Rook Vance deserted High Admiralty after refusing to seize civilian seed-ark Demeter.' }
        },
        {
          id: 'rig_boarding_gear', label: 'Have Rook reinforce our boarding grapples & breach charges for intact captures',
          preview: '+10 Sgt. Rook Trust • Install Engine-Breaker Grapple',
          fx: { trust: { rook: 10 }, addCard: 'n_salvage_grapple', setFlags: { rook_bonded_1: true } }
        }
      ]
    },
    {
      id: 'chat_rook_2', type: 'crew_chat', crewId: 'rook', minAct: 2,
      requires: { flags: ['rook_bonded_1'] },
      title: 'CARGO BAY 03 // PASSING THE TORCH',
      artId: 'deck_engineering', speaker: 'rook',
      text: 'You catch Rook drilling three nineteen-year-old hull ratings in zero-G suit patching—patient, gruff, steady, showing them how to brace a bulkhead without wasting O2. He waves them off for chow as you approach. "Kids remind me of my first squad. Minus the Admiralty brainwashing."',
      choices: [
        {
          id: 'commend_rook', label: '"You\'re a hell of a teacher, Rook. What are you teaching them first?"',
          preview: 'Continue conversation • +5 Sgt. Rook Trust',
          fx: { trust: { rook: 5 }, nextNodeId: 'chat_rook_2b' }
        }
      ]
    },
    {
      id: 'chat_rook_2b', type: 'crew_chat', crewId: 'rook', isFollowup: true,
      title: 'CARGO BAY 03 // RULE NUMBER ONE',
      artId: 'deck_engineering', speaker: 'rook',
      text: 'He taps his brass tally-book against his chest plate. "Rule Number One: always look through the visor before you pull a trigger—and if an officer orders you to shoot unarmed folks, lock the officer in a head-compartment. Present company excluded, Boss. You\'ve earned their rifles."',
      choices: [
        {
          id: 'endorse_rule_one', label: '"Make Rule Number One standing orders across this entire flagship, Sergeant."',
          preview: '+11 Sgt. Rook Trust • +6% Morale • Upgrade 1 Random Weapon Card (+)',
          fx: { trust: { rook: 11 }, morale: 6, upgradeRandom: 'weapon', setFlags: { rook_bonded_2: true } }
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
            { id: 'recruit_specialist', label: '[RECRUIT OFFICER] Evacuate survivor specialist to Flagship Bridge', preview: 'Recruits an officer (their card is offered after your next battle) + +1 ⛽ Fuel', fx: { recruitNextCrew: true, fuel: 1, complete: true } },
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
            { id: 'med_revive', label: '[CRYO-MED / EMPATHY] Stabilize & extract sleeper pods', trait: ['Cryo-Med', 'Empathy'], preview: 'Trait Match: +140 🧬 Sleepers, +10 Dr. Saba Trust & advance', fx: { souls: 140, trust: { saba: 10 }, next: 2 } },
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
    VERSION: '3.16.0',
    animRaf: null,
    curEvent: null,
    selChoiceId: null,
    away: null,
    caughtNotice: false,
    flagship: {
      deckKey: 'bridge',
      selChoiceId: null,
      activeNode: null,
      showHelp: false,
      liftPos: { x: 0.62, y: 0.30 },
      liftTarget: { x: 0.62, y: 0.30 }
    },
    drydock: { tab: 'repair', selCardIdx: -1 },
    market: { items: [], selIdx: -1, purgeCardIdx: 0 },
    pendingCutsceneQueue: [],
    crewChat: { crewId: null, node: null, selChoiceId: null, returnToDecks: false },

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
          supportId: this.away.supportId || null,
          roomIdx: this.away.roomIdx,
          visited: (this.away.visited || []).slice(),
          used: Object.assign({}, this.away.used || {}),
          shieldUsed: !!this.away.shieldUsed,
          artPicks: Object.assign({}, this.away.artPicks || {}),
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
            supportId: r.awaySave.supportId || null,
            roomIdx: typeof r.awaySave.roomIdx === 'number' ? r.awaySave.roomIdx : (m.entryIdx || 0),
            visited: Array.isArray(r.awaySave.visited) ? r.awaySave.visited.slice() : [r.awaySave.roomIdx || 0],
            used: Object.assign({}, r.awaySave.used || {}),
            shieldUsed: !!r.awaySave.shieldUsed,
            artPicks: r.awaySave.artPicks || this.pickRoomArt(m),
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
        <strong>🚨 HUNTER FLEET BARRAGE (-14 ❤️ HULL, -160 🧬 SLEEPERS):</strong> The Hunter Fleet has reached this star! Resolve your business and jump forward before it catches you!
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
      if (req.minCredits && (r.credits || 0) < req.minCredits) return false;
      if (Array.isArray(req.flags) && req.flags.some(f => !r.flags[f])) return false;
      if (Array.isArray(req.notFlags) && req.notFlags.some(f => !!r.flags[f])) return false;
      /* v3.9: anyFlags — at least one of these choices was made; logs / notLogs — Black-Box memory (any loop) */
      if (Array.isArray(req.anyFlags) && req.anyFlags.length && !req.anyFlags.some(f => !!r.flags[f])) return false;
      if (Array.isArray(req.logs) && req.logs.some(k => !SB.hasLog(k))) return false;
      if (Array.isArray(req.notLogs) && req.notLogs.some(k => SB.hasLog(k))) return false;
      const aboardSet = new Set(r.crew.map(c => cleanCid(c.id)));
      const asList = (v) => (Array.isArray(v) ? v : (v ? [v] : []));
      if (asList(req.officerAlive).concat(asList(req.aboard)).some(id => !aboardSet.has(cleanCid(id)))) return false;
      if (asList(req.notAboard).some(id => aboardSet.has(cleanCid(id)))) return false;
      /* v3.10: trait gates — some aboard officer carries the trait */
      if (asList(req.trait).some(t => !SB.traitHolder(t, r))) return false;
      if (asList(req.anyTrait).length && !asList(req.anyTrait).some(t => !!SB.traitHolder(t, r))) return false;
      if (req.shipId && asList(req.shipId).indexOf(r.shipId) < 0) return false;
      if (req.maxAct && r.act > req.maxAct) return false;
      if (req.maxTrust) {
        for (const [cid, val] of Object.entries(req.maxTrust)) {
          const off = r.crew.find(c => cleanCid(c.id) === cleanCid(cid));
          if (!off || off.trust > val) return false;
        }
      }
      /* v3.13: anyFlagOrTrust — one of the flags is set, or one of the officers is aboard with at least that trust */
      if (req.anyFlagOrTrust) {
        const aft = req.anyFlagOrTrust;
        const flagOk = Array.isArray(aft.flags) && aft.flags.some(f => !!r.flags[f]);
        const trustOk = !!(aft.minTrust && Object.entries(aft.minTrust).some(([cid, val]) => {
          const off = r.crew.find(c => cleanCid(c.id) === cleanCid(cid));
          return off && off.trust >= val;
        }));
        if (!flagOk && !trustOk) return false;
      }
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
      if (fx.souls) { r.souls = Math.max(0, r.souls + fx.souls); summary.push(`${fx.souls > 0 ? '+' : ''}${fx.souls} 🧬 Sleepers`); }
      if (fx.morale) { r.morale = Math.max(0, Math.min(100, r.morale + fx.morale)); summary.push(`${fx.morale > 0 ? '+' : ''}${fx.morale}% Morale`); }
      if (fx.credits) { r.credits = Math.max(0, r.credits + fx.credits); summary.push(`${fx.credits > 0 ? '+' : ''}${fx.credits} CR`); }

      if (fx.convoyDelta) {
        const cd = fx.convoyDelta;
        if (cd.maxHull) { r.maxHull += cd.maxHull; summary.push(`+${cd.maxHull} Max Hull`); }
        if (cd.fuel) { r.fuel = Math.max(0, r.fuel + cd.fuel); summary.push(`${cd.fuel > 0 ? '+' : ''}${cd.fuel} ⛽ Fuel`); }
        if (cd.hull) { r.hull = Math.max(1, Math.min(r.maxHull, r.hull + cd.hull)); summary.push(`${cd.hull > 0 ? '+' : ''}${cd.hull} Hull`); }
        if (cd.souls) { r.souls = Math.max(0, r.souls + cd.souls); summary.push(`${cd.souls > 0 ? '+' : ''}${cd.souls} 🧬 Sleepers`); }
        if (cd.morale) { r.morale = Math.max(0, Math.min(100, r.morale + cd.morale)); summary.push(`${cd.morale > 0 ? '+' : ''}${cd.morale}% Morale`); }
        if (cd.credits) { r.credits = Math.max(0, r.credits + cd.credits); summary.push(`${cd.credits > 0 ? '+' : ''}${cd.credits} CR`); }
      }

      /* v3.11: false endings — a scene that looks like the end, then the truth */
      if (fx.falseEnding) { this.pendingFalseEnding = Object.assign({}, fx.falseEnding); }
      let trustMap = fx.trust || fx.officerTrustDelta;
      /* v3.10: trustTrait {Empathy: 4, Tactics: -3} — lands on every aboard officer who carries that trait */
      if (fx.trustTrait && typeof fx.trustTrait === 'object') {
        const norm = (t) => String(t || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
        const storyCrew = (SB.story && Array.isArray(SB.story.crew)) ? SB.story.crew : [];
        trustMap = Object.assign({}, trustMap || {});
        Object.entries(fx.trustTrait).forEach(([trait, delta]) => {
          r.crew.forEach(c => {
            const tr = Array.isArray(c.traits) && c.traits.length ? c.traits : ((storyCrew.find(s => cleanCid(s.id) === cleanCid(c.id)) || {}).traits || []);
            if (tr.some(t => norm(t) === norm(trait))) { const id = cleanCid(c.id); trustMap[id] = (Number(trustMap[id]) || 0) + (Number(delta) || 0); }
          });
        });
      }
      if (trustMap && typeof trustMap === 'object') {
        /* v3.4: trust only ever lands on the officer it names. Officers who aren't aboard are skipped
           (no more silent redirect to whoever is speaking). "_speaker" targets the scene's actual speaker. */
        const resolved = {};
        Object.entries(trustMap).forEach(([rawId, delta]) => {
          if (rawId === '_speaker' || rawId === 'speaker') return;
          resolved[cleanCid(rawId)] = (resolved[cleanCid(rawId)] || 0) + (Number(delta) || 0);
        });
        const spkDelta = Number(trustMap._speaker || trustMap.speaker || 0);
        const spkId = fx._activeSpeakerId ? cleanCid(fx._activeSpeakerId) : '';
        if (spkDelta && spkId) resolved[spkId] = (resolved[spkId] || 0) + spkDelta;
        /* v3.8: a finished scene (not a mid-conversation step) is a SHARED MOMENT for every officer it touched */
        if (fx._sceneId && !fx.nextNodeId) {
          Object.entries(resolved).forEach(([cid, delta]) => { if (delta) SB.addBond(cid, fx._sceneId, r); });
        }
        Object.entries(resolved).forEach(([cid, delta]) => {
          const off = r.crew.find(c => cleanCid(c.id) === cid);
          if (off && delta) {
            const prevState = off.cardState || 'normal';
            const landed = SB.applyTrustDelta(off, delta, r);
            off.cardState = off.trust >= 80 ? 'evolved' : off.trust <= 30 ? 'corrupted' : 'normal';
            /* v3.8: no numbers — the player reads people, not meters */
            const nm = off.shortName || String(off.name || '').split(' ').pop();
            const feel = delta >= 10 ? (landed > 0 ? `${nm} looks at you differently now.` : `${nm} appreciated that more than they'll say.`)
              : delta > 0 ? (landed > 0 ? `${nm} will remember that.` : `${nm} appreciated that.`)
              : delta <= -10 ? `Something broke between you and ${nm}.`
              : `${nm} won't forget that.`;
            summary.push(off.cardState === 'evolved' && prevState !== 'evolved' ? `★ ${off.name}: LOYALTY EVOLVED` : off.cardState === 'corrupted' && prevState !== 'corrupted' ? `⚠ ${off.name}: TRUST FRACTURED` : feel);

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
      /* v3.10: push the Hunter Fleet back N jumps / gain Long Jump charges */
      if (fx.purgePush) {
        const step = ((SB.BALANCE && SB.BALANCE.purge && SB.BALANCE.purge.jump) || 0.104) / ((r.map && r.map.len) || 1);
        r.purgeWave = (typeof r.purgeWave === 'number' ? r.purgeWave : -0.14) - step * fx.purgePush;
        summary.push(fx.purgePush > 0 ? `📡 Hunter Fleet pushed back ${fx.purgePush} jump${fx.purgePush > 1 ? 's' : ''}` : `🚨 Hunter Fleet surges ${-fx.purgePush} jump${fx.purgePush < -1 ? 's' : ''} closer`);
      }
      if (fx.longJumps) {
        r.longJumps = Math.max(0, (r.longJumps || 0) + fx.longJumps);
        summary.push(`⏭ +${fx.longJumps} Long Jump charge${fx.longJumps > 1 ? 's' : ''}`);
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

      /* v3.11: an officer can leave the ship for good */
      if (fx.removeCrew) {
        const gone = cleanCid(fx.removeCrew);
        const idx = r.crew.findIndex(c => cleanCid(c.id) === gone);
        if (idx >= 0) {
          const off = r.crew[idx];
          r.crew.splice(idx, 1);
          const sigs = new Set((off.cards || []).map(x => String(typeof x === 'object' ? x.id : x)));
          r.deck = r.deck.filter(cidc => !sigs.has(String(cidc).replace(/\+$/, '')));
          summary.push(`👋 ${off.name} left the ship`);
        }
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
            shortName: target.shortName || '',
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
          /* v3.4: new officers no longer dump cards into the deck — one of theirs is offered in the next battle's salvage */
          r.newOfficerPick = cid;
          summary.push(`Recruited ${newOfficer.name} — one of their signature cards will be offered after your next battle`);

          if (SB.Cutscene && SB.Cutscene.resolveTrigger) {
            const res = SB.Cutscene.resolveTrigger('crew_recruited', {
              crewId: cid, officer: newOfficer, officerName: newOfficer.name, officerRole: newOfficer.role, run: r
            });
            if (res && res.beats.length) this.pendingCutsceneQueue.push(...res.beats);
          }
        } else if (!fx.grantSubsys) {
          r.souls += 85; r.credits += 45;
          summary.push('Rescued +85 Sleepers & +45 CR');
        }
      }

      const customSpec = fx.outcomeCutscene || fx.cutsceneBeats || fx.cutscene || fx.cutsceneId;
      const resOfficer = fx._activeSpeakerId ? r.crew.find(c => cleanCid(c.id) === cleanCid(fx._activeSpeakerId)) : null;
      const resCtx = { run: r, shipName: r.shipName, shipSprite: r.sprite, souls: r.souls, officer: resOfficer || null };
      if (customSpec) {
        const beats = this.resolveCustomCutsceneBeats(customSpec, resCtx);
        if (beats.length) this.pendingCutsceneQueue.unshift(...beats);
      } else if (!fx.triggerCombat && !fx.nextNodeId && !fx._noResult) {
        /* v3.15: every choice gets a conclusion. A choice with no outcome scene shows its result line
           (fx.result, or the archive log written as a sentence) as one short scene before the summary. */
        const rawRes = fx.result || (fx.log ? String(fx.log).replace(/^[A-Z0-9][A-Z0-9 -]*:\s*/, '') : '');
        if (rawRes) {
          const beat = { chyron: fx._resultChyron ? String(fx._resultChyron) : 'WHAT HAPPENED', narrator: true, speaker: '', expression: 'neutral',
            text: rawRes, bg: fx._resultBg || 'deck_bridge', sceneMode: fx._resultMode || 'interior', planet: null, shipSprite: null };
          const beats = this.resolveCustomCutsceneBeats([beat], resCtx);
          if (beats.length) this.pendingCutsceneQueue.unshift(...beats);
        }
      }

      const logTxt = fx.log || fx.unlockArchiveEntry;
      if (logTxt && !SB.state.archive.unlockedLogs.includes(logTxt)) {
        SB.state.archive.unlockedLogs.push(logTxt);
        summary.push('📼 New archive log recorded');
      }
      /* v3.9: logs can carry an id that later choices check for (survives Tachyon loops) */
      if (fx.logId) {
        SB.state.archive.logIds = SB.state.archive.logIds || [];
        if (!SB.state.archive.logIds.includes(fx.logId)) SB.state.archive.logIds.push(fx.logId);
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
    /* v3.4 Who delivers this scene? speakerPool -> first officer aboard; fixed speaker -> must be aboard */
    resolveNodeSpeaker(n) {
      const r = SB.run;
      if (!n || !r) return { id: '', eligible: true };
      const aboard = r.crew.map(c => cleanCid(c.id));
      if (Array.isArray(n.speakerPool) && n.speakerPool.length) {
        const pick = n.speakerPool.map(cleanCid).find(id => aboard.includes(id));
        return { id: pick || '', eligible: !!pick || !!n.speakerFallback };
      }
      const fixed = cleanCid(n.speaker || n.crewId || '');
      if (!fixed) return { id: '', eligible: true };
      return { id: aboard.includes(fixed) ? fixed : '', eligible: aboard.includes(fixed) || !!n.speakerFallback };
    },

    nodeAvailable(n) {
      return !!n && this.meetsRequires(n.requires) && this.resolveNodeSpeaker(n).eligible;
    },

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
          voice: ch.voice || null,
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
        speaker: this.resolveNodeSpeaker(n).id || cleanCid(n.speaker || n.crewId || ''),
        speakerPool: Array.isArray(n.speakerPool) ? n.speakerPool.slice() : null,
        speakerFallback: !!n.speakerFallback,
        text: n.text || n.body || n.desc || '',
        requires: n.requires || null,
        isFollowup: !!n.isFollowup,
        participants: Array.isArray(n.participants) ? n.participants.slice() : null,
        choices: choices.length ? choices : [{ id: 'ack', label: 'Log telemetry and resume convoy formation', preview: '+15 Credits', fx: { credits: 15 } }]
      };
    },

    getStoryAnomalyNodes() {
      const storyNodes = (SB.story && Array.isArray(SB.story.nodes))
        ? SB.story.nodes.filter(n => n && (!n.type || n.type === 'anomaly' || n.type === 'faction_hail' || n.type === 'act_chapter'))
        : [];
      const sourceList = storyNodes.length ? storyNodes : FALLBACK_ANOMALIES;
      return sourceList.filter(n => this.resolveNodeSpeaker(n).eligible).map(n => this.normalizeStoryNode(n));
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
      /* v3.12: an indoor painting is indoors whatever the node says, and only plain space backdrops get the ship sprite */
      const interior = ev.sceneMode === 'interior' || /^(?:bg_)?(?:deck_|room_|int_)/.test(String(ev.artId || '')) ||
        /^(?:bg_)?cs_(court_bridge|firing_key|hold00_charge|mess_last_night|order00_screen|stolen_broadcast|vault_loading|yield_report|qi_[a-z0-9_]+)$/.test(String(ev.artId || ''));
      const rawBeat = [{
        chyron: `${interior ? 'INTERNAL DECK LOG' : 'SUBSPACE SIGNAL'} // ${ev.title}`,
        speaker: off ? `${off.name.toUpperCase()} (${off.role.toUpperCase()})` : 'BRIDGE SENSORS',
        crewId: off ? off.id : '',
        expression: 'auto',
        badge: interior ? 'INTERNAL COMMS' : 'PRIORITY HAIL',
        sceneMode: interior ? 'interior' : ev.sceneMode,
        bg: ev.artId,
        planet: interior ? null : (ev.planet || null),
        shipSprite: interior ? null : (ev.shipSprite || 'player'),
        text: ev.text
      }];
      return (SB.Cutscene && SB.Cutscene.hydrateBeats) ? SB.Cutscene.hydrateBeats(rawBeat, ctxData) : rawBeat;
    },

    /* Crew-agnostic safety net when no story signal fits the current bridge crew */
    quietSectorEvent() {
      return this.normalizeStoryNode({
        id: 'anom_quiet_sector', type: 'anomaly', sceneMode: 'space', artId: 'bg_act' + ((SB.run && SB.run.act) || 1),
        title: 'QUIET SECTOR // DEAD AIR',
        text: 'Long-range sensors sweep an empty reach. No beacons, no wrecks, no hunters — just the slow crimson glow of the Hunter Fleet on the aft scopes. For once, the convoy can breathe.',
        choices: [
          { id: 'sweep', label: 'Run a slow salvage sweep of the debris drift.', preview: '+30 Credits', fx: { credits: 30 } },
          { id: 'rest', label: 'Stand down half the watch and let the crew sleep.', preview: '+8% Morale', fx: { morale: 8 } }
        ]
      });
    },

    openAnomaly(mapNode) {
      const r = SB.run;
      if (!r) return;
      const allNodes = this.getStoryAnomalyNodes();
      /* v3.8.3: an event is only ever offered if it is genuinely available to THIS crew (requirements + speaker).
         When the act's events run out we fall back to a quiet sector, never to an event meant for someone who isn't aboard. */
      const usable = allNodes.filter(n => this.nodeAvailable(n) && !r.flags['seen_' + n.id] && (!n.minAct || r.act >= n.minAct));
      const actMatches = usable.filter(n => !n.act || +n.act === +r.act);
      const pool = actMatches.length ? actMatches : (usable.length ? usable : [this.quietSectorEvent()]);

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
      const officer = pickAboardOfficer(r, ev.speaker, '');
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
            <div style="color:var(--muted);margin-top:2px;">Your crew is watching what you decide.</div>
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
          <button class="choice-btn ${sel && sel.id === ch.id ? 'selected' : ''}" data-action="pick-event-choice" data-cid="${ch.id}"${keywordTipAttr(SB.cleanPreview(ch.preview))}>
            <strong style="color:${sel && sel.id === ch.id ? 'var(--gold)' : '#f8fafc'};font-size:12.5px;">▸ ${SB.memoryTag(ch)}${interp(ch.label)}</strong>
            <span style="font-size:11px;color:var(--cyan);">${interp(SB.cleanPreview(ch.preview))}</span>
          </button>
        `).join('')}
        ${sel ? `<div class="kw-box" style="border-left-color:var(--gold);"><strong>YOUR CALL:</strong> ${interp(SB.cleanPreview(sel.preview)) || 'No visible cost. Whatever follows, you will find out.'}</div>${SB.Data.renderKeywordBox(SB.cleanPreview(sel.preview))}` : `<div class="kw-box">Choose carefully. You can see what it costs the convoy, not how your crew will take it.</div>`}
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
      const speakerOff = pickAboardOfficer(r, ev.speaker, '');
      const fxWithSub = Object.assign({ _activeSpeakerId: speakerOff ? speakerOff.id : '', _sceneId: ev.id, _resultChyron: ev.title, _resultBg: ev.artId, _resultMode: ev.sceneMode === 'space' ? 'space' : 'interior' }, ch.fx || {});
      const logSummary = this.applyEffects(fxWithSub);
      if (this.pendingFalseEnding) {
        const fe = this.pendingFalseEnding; this.pendingFalseEnding = null;
        this.clearActiveEncounter();
        this.runFalseEnding(fe, ev);
        return;
      }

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
       B. v3.4 FORKED / INTERCONNECTED AWAY-MISSION ROOM GRAPHS
          + SUPPORT OFFICER ASSISTS + TRAIT & OFFICER-PAIR COMBO PERKS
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
          lockArt: !!rDef.lockArt,
          hazard: rDef.hazard || 'Derelict Structural Hazard',
          text: rDef.text || rDef.body || rDef.desc || 'Suit lamps sweep across buckled zero-G bulkheads.',
          actions: rawActs.map((a, ai) => {
            const tr = a.trait || a.traits || a.requiresTrait || null;
            const traitArr = tr ? (Array.isArray(tr) ? tr : [tr]) : null;
            const fxRaw = Object.assign({}, a.outcomes || a.fx || {});
            if (fxRaw.nextRoom !== undefined && fxRaw.next === undefined) fxRaw.next = fxRaw.nextRoom;
            /* Legacy linear missions: no explicit route => next room in list (or complete on the last) */
            if (fxRaw.next === undefined && !fxRaw.complete) {
              if (idx >= rawRooms.length - 1) fxRaw.complete = true;
              else fxRaw.next = idx + 1;
            }
            return {
              id: a.id || ('act_' + ai),
              label: a.label || a.text || 'Advance Breaching Team',
              trait: traitArr,
              preview: a.preview || a.hint || 'Advance into next compartment.',
              requiresCombo: a.requiresCombo || null,
              hidden: !!a.hidden,
              repeatable: !!a.repeatable,
              fx: fxRaw
            };
          })
        };
      }).filter(rObj => rObj && rObj.actions.length > 0);

      /* v3.11: every compartment also offers a risky search and (once per mission) a chance to patch up the squad */
      roomObjs.forEach((rm, ri) => {
        if (rm.actions.some(a => a.id === '__search')) return;
        rm.actions.push({ id: '__search', label: 'Search the compartment for anything worth taking', trait: ['Salvage', 'Engineering'],
          preview: 'Credits and parts, maybe more. Stays in this room.', requiresCombo: null, hidden: false, repeatable: false,
          fx: { stay: true, credits: 18 + ri * 6, squadDmg: 6, searchBonus: true } });
        rm.actions.push({ id: '__patch', label: 'Hold position and treat the wounded', trait: ['Cryo-Med', 'Empathy', 'Ward-Craft'],
          preview: 'Squad Integrity +18. Once per mission. Stays in this room.', requiresCombo: null, hidden: false, repeatable: false,
          fx: { stay: true, squadHeal: 18, oncePerMission: 'patch' } });
      });

      if (!roomObjs.length) return null;
      const entryIdx = (() => {
        if (typeof m.entry === 'number') return Math.max(0, Math.min(roomObjs.length - 1, m.entry));
        const i = m.entry ? roomObjs.findIndex(r => r.id === m.entry) : -1;
        return i >= 0 ? i : 0;
      })();
      return {
        id: m.id || 'away_custom',
        act: m.act || null,
        requires: m.requires || null,
        title: (m.title || m.name || 'DERELICT HULK').toUpperCase(),
        desc: m.desc || m.text || m.body || 'Boarding shuttle locked onto airlock collar.',
        entryIdx,
        allowSupport: m.allowSupport !== false,
        comboPerks: Array.isArray(m.comboPerks) ? m.comboPerks : [],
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

    /* Resolve an action route (room index OR room id) to a room index; -1 = no room */
    resolveRoomIdx(mission, next) {
      if (typeof next === 'number') return next >= 0 && next < mission.rooms.length ? next : -1;
      if (typeof next === 'string' && next) {
        if (/^\d+$/.test(next)) return this.resolveRoomIdx(mission, Number(next));
        return mission.rooms.findIndex(r => r.id === next);
      }
      return -1;
    },

    awayGraph(mission) {
      const edges = mission.rooms.map((rm) => {
        const out = [];
        rm.actions.forEach(a => {
          const t = this.resolveRoomIdx(mission, a.fx.next);
          if (t >= 0 && !out.some(e => e.to === t)) out.push({ to: t, hidden: !!a.hidden || !!a.requiresCombo });
        });
        return out;
      });
      const depth = mission.rooms.map(() => -1);
      depth[mission.entryIdx] = 0;
      const q = [mission.entryIdx];
      while (q.length) {
        const u = q.shift();
        edges[u].forEach(e => { if (depth[e.to] < 0) { depth[e.to] = depth[u] + 1; q.push(e.to); } });
      }
      const maxD = Math.max(0, ...depth);
      depth.forEach((d, i) => { if (d < 0) depth[i] = maxD + 1; });
      return { edges, depth };
    },

    /* ---------- COMBO PERKS ---------- */
    TRAIT_COMBOS: [
      { id: 'breach_and_clear', traits: ['Tactics', 'Ordnance'], icon: '💥', name: 'Breach & Clear', desc: 'Every breaching order costs 40% less Squad Integrity.', effects: { squadDmgMult: 0.6 } },
      { id: 'strip_crew', traits: ['Engineering', 'Salvage'], icon: '🔩', name: 'Strip Crew', desc: '+50% Credits from salvage and +1 ⛽ Fuel on mission clear.', effects: { creditMult: 1.5, clearFuel: 1 } },
      { id: 'field_triage', traits: ['Cryo-Med', 'Empathy'], icon: '🩺', name: 'Field Triage', desc: 'Squad recovers 12% Integrity on entering each new compartment.', effects: { squadHealPerRoom: 12 } },
      { id: 'hull_schematics', traits: ['Astrogation', 'Synth-Link'], icon: '🗺️', name: 'Hull Schematics', desc: 'Reveals the full derelict map, including hidden routes.', effects: { revealMap: true } },
      { id: 'ward_line', traits: ['Ward-Craft', 'Tactics'], icon: '🛡️', name: 'Ward Line', desc: 'The first squad-damage hit of the mission is fully absorbed.', effects: { firstHitShield: true } },
      { id: 'survivor_protocol', traits: ['Empathy', 'Salvage'], icon: '🧬', name: 'Survivor Protocol', desc: '+50% Sleepers rescued from derelicts.', effects: { soulsMult: 1.5 } },
      { id: 'cryo_rig', traits: ['Cryo-Med', 'Engineering'], icon: '❄️', name: 'Cryo Rig', desc: 'Repair +8 Flagship Hull on mission clear.', effects: { clearHull: 8 } },
      { id: 'ghost_charges', traits: ['Synth-Link', 'Ordnance'], icon: '👻', name: 'Ghost Charges', desc: 'Breaching orders cost 25% less Squad Integrity and pay +25% Credits.', effects: { squadDmgMult: 0.75, creditMult: 1.25 } }
    ],

    awayPerks(mission, leader, support) {
      if (!leader || !support) return [];
      const lt = (leader.traits || []).map(t => String(t).toLowerCase());
      const st = (support.traits || []).map(t => String(t).toLowerCase());
      const perks = [];
      this.TRAIT_COMBOS.forEach(p => {
        const [a, b] = p.traits.map(t => t.toLowerCase());
        const cross = (lt.includes(a) && st.includes(b)) || (lt.includes(b) && st.includes(a));
        if (cross) perks.push(Object.assign({ source: 'traits' }, p));
      });
      const pairIds = [cleanCid(leader.id), cleanCid(support.id)];
      const pairPerks = [].concat((SB.story && Array.isArray(SB.story.awayCombos)) ? SB.story.awayCombos : [], mission.comboPerks || []);
      pairPerks.forEach(p => {
        if (!p || !Array.isArray(p.crewIds) || p.crewIds.length < 2) return;
        const ids = p.crewIds.map(cleanCid);
        if (!ids.every(id => pairIds.includes(id))) return;
        if (p.requires && !this.meetsRequires(p.requires)) return;
        perks.push(Object.assign({ source: 'pair', icon: p.icon || '🤝' }, p));
      });
      return perks;
    },

    perkEffects(perks) {
      const fx = { squadDmgMult: 1, creditMult: 1, soulsMult: 1, squadHealPerRoom: 0, clearFuel: 0, clearHull: 0, trustBonus: 0, revealMap: false, firstHitShield: false };
      perks.forEach(p => {
        const e = p.effects || {};
        if (e.squadDmgMult) fx.squadDmgMult *= e.squadDmgMult;
        if (e.creditMult) fx.creditMult *= e.creditMult;
        if (e.soulsMult) fx.soulsMult *= e.soulsMult;
        fx.squadHealPerRoom += e.squadHealPerRoom || 0;
        fx.clearFuel += e.clearFuel || 0;
        fx.clearHull += e.clearHull || 0;
        fx.trustBonus += e.trustBonus || 0;
        if (e.revealMap) fx.revealMap = true;
        if (e.firstHitShield) fx.firstHitShield = true;
      });
      return fx;
    },

    awayOfficers() {
      const aw = this.away, r = SB.run;
      if (!aw || !r) return { leader: null, support: null };
      const leader = r.crew.find(c => cleanCid(c.id) === cleanCid(aw.leaderId)) || r.crew[0];
      const support = aw.supportId ? r.crew.find(c => cleanCid(c.id) === cleanCid(aw.supportId) && cleanCid(c.id) !== cleanCid(leader.id)) : null;
      return { leader, support: support || null };
    },

    actionAccess(act, leader, support, perkIds) {
      const has = (o, t) => !!o && (o.traits || []).some(x => String(x).toLowerCase() === String(t).toLowerCase());
      const comboOk = !act.requiresCombo || perkIds.includes(act.requiresCombo);
      if (!act.trait) return { ok: comboOk, by: null, comboOk, match: 'free' };
      const L = act.trait.some(t => has(leader, t));
      const S = act.trait.some(t => has(support, t));
      /* v3.11: without the trait you can still try — it's just a gamble */
      return { ok: comboOk, by: L ? 'leader' : S ? 'support' : null, comboOk, match: L && S ? 'both' : L ? 'leader' : S ? 'support' : 'none' };
    },

    /* v3.14: what a failed order costs. A failed gamble always costs more than the safe order in the same room,
       so the safe order is never strictly worse than gambling and losing. */
    awayFailDamage(act, room) {
      const own = (act.fx && act.fx.squadDmg) || 0;
      const safe = ((room && room.actions) || []).filter(a => a !== act && !a.trait && !a.requiresCombo && a.fx && !a.fx.stay)
        .reduce((m, a) => Math.max(m, a.fx.squadDmg || 0), 0);
      return Math.max(12, Math.round(own * 2 + 6), act.trait ? safe + 10 : 0);
    },

    /* v3.11: success odds for an order. Deeper rooms and a hurt squad make everything harder. */
    awayChance(act, acc, aw) {
      const base = { free: 0.86, both: 0.92, leader: 0.8, support: 0.68, none: 0.34 }[acc.match] || 0.5;
      const depth = Math.max(0, (aw.visited || []).length - 1) * 0.04;
      const hurt = aw.squadHp < 50 ? 0.1 : 0;
      const actN = (SB.run && SB.run.act) ? (SB.run.act - 1) * 0.04 : 0;
      return Math.max(0.12, Math.min(0.96, base - depth - hurt - actN));
    },

    analyzeAwayMissionForCrew(mission, crewList) {
      const roomScans = (mission.rooms || []).map((rm, idx) => {
        const reqSet = [];
        let hasRecruit = false;
        (rm.actions || []).forEach(a => {
          if (Array.isArray(a.trait) && !a.hidden) a.trait.forEach(t => { if (t && !reqSet.includes(t)) reqSet.push(t); });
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
          if (hits.length > 0) { matchedRooms.push(rs.roomNum); hits.forEach(h => matchedTraitNames.add(String(h).toLowerCase())); }
        });
        const score = matchedRooms.length;
        if (score > bestScore) bestScore = score;
        crewScores[cid] = { score, matchedRooms, matchedTraitNames };
      });
      return { roomScans, traitRoomsTotal, bestScore, crewScores };
    },

    /* Best support = covers the most rooms the leader can't, then the most combo perks */
    suggestSupport(mission, leaderId) {
      const r = SB.run;
      const leader = r.crew.find(c => cleanCid(c.id) === cleanCid(leaderId));
      if (!leader || !mission.allowSupport) return null;
      const scan = this.analyzeAwayMissionForCrew(mission, r.crew);
      const lRooms = new Set((scan.crewScores[cleanCid(leader.id)] || { matchedRooms: [] }).matchedRooms);
      let best = null, bestScore = -1;
      r.crew.forEach(c => {
        if (cleanCid(c.id) === cleanCid(leader.id)) return;
        const extra = (scan.crewScores[cleanCid(c.id)] || { matchedRooms: [] }).matchedRooms.filter(x => !lRooms.has(x)).length;
        const score = extra * 3 + this.awayPerks(mission, leader, c).length * 2;
        if (score > bestScore) { bestScore = score; best = c; }
      });
      return best ? cleanCid(best.id) : null;
    },

    pickRoomArt(mission) {
      const picks = {};
      mission.rooms.forEach(rm => {
        picks[rm.id] = (typeof SB.pickArtVariant === 'function') ? SB.pickArtVariant(rm.artId, { lock: rm.lockArt }) : rm.artId;
      });
      return picks;
    },

    roomArt(room) {
      const aw = this.away;
      return (aw && aw.artPicks && aw.artPicks[room.id]) || room.artId;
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
      const scan = this.analyzeAwayMissionForCrew(mission, r.crew);
      let bestLeaderId = r.crew[0] ? cleanCid(r.crew[0].id) : null;
      if (scan.bestScore > 0) {
        const bestOff = r.crew.find(c => (scan.crewScores[cleanCid(c.id)] || {}).score === scan.bestScore);
        if (bestOff) bestLeaderId = cleanCid(bestOff.id);
      }
      this.away = {
        mission,
        leaderId: bestLeaderId,
        supportId: this.suggestSupport(mission, bestLeaderId),
        roomIdx: mission.entryIdx,
        visited: [mission.entryIdx],
        used: {},
        shieldUsed: false,
        artPicks: this.pickRoomArt(mission),
        squadHp: 100,
        launched: false,
        airlockAnim: 1.0,
        selActionId: null,
        lootLog: []
      };
      this.setActiveEncounter('away', mission.title);
      this.renderAwayDispatchModal();
    },

    perkPillsHtml(perks) {
      if (!perks.length) return '<span style="font-size:11px;color:var(--muted);">No combo perks with this pairing.</span>';
      return perks.map(p => `<span class="pill ok" style="font-size:10.5px;" data-tip-title="${p.icon} ${p.name}" data-tip="${String(p.desc || '').split('"').join('&quot;')}">${p.icon} ${p.name}</span>`).join('');
    },

    renderAwayDispatchModal() {
      const aw = this.away, r = SB.run;
      if (!aw || !r) return;
      const { leader, support } = this.awayOfficers();
      const previewArt = SB.getImg(this.roomArt(aw.mission.rooms[aw.mission.entryIdx]));
      const scan = this.analyzeAwayMissionForCrew(aw.mission, r.crew);
      const perks = this.awayPerks(aw.mission, leader, support);
      const graph = this.awayGraph(aw.mission);
      const forks = graph.edges.filter(e => e.length > 1).length;

      const scanPills = scan.roomScans.map(rs => {
        const tLabel = rs.traits.length ? rs.traits.join(' / ') : (rs.hasRecruit ? 'Survivor Beacon' : 'Standard Breach');
        return `<span class="pill ${rs.traits.length ? 'warn' : 'ok'}" style="font-size:10.5px;">Rm ${rs.roomNum} (${rs.hazard}): <strong>${tLabel}</strong></span>`;
      }).join('');

      const officerCard = (c, role) => {
        const cid = cleanCid(c.id);
        const isLeader = leader && cid === cleanCid(leader.id);
        const isSupport = support && cid === cleanCid(support.id);
        const sel = role === 'leader' ? isLeader : isSupport;
        const info = scan.crewScores[cid] || { score: 0, matchedRooms: [], matchedTraitNames: new Set() };
        const isBest = scan.bestScore > 0 && info.score === scan.bestScore;
        const pSrc = SB.getImg(portraitIdFor(c)).src;
        const badge = role === 'leader'
          ? (isBest ? `<span class="pill ok" style="font-size:10px;">★ BEST MATCH (RM ${info.matchedRooms.join(', ')})</span>`
            : info.score > 0 ? `<span class="pill" style="font-size:10px;border-color:var(--cyan);color:#bae6fd;">✓ RM ${info.matchedRooms.join(', ')}</span>`
            : `<span class="pill danger" style="font-size:10px;">⚠ 0 TRAIT MATCHES</span>`)
          : (() => {
              const pp = leader ? this.awayPerks(aw.mission, leader, c) : [];
              return pp.length ? `<span class="pill ok" style="font-size:10px;">${pp.map(p => p.icon + ' ' + p.name).join(' • ')}</span>` : `<span class="pill" style="font-size:10px;">Assist: ${(c.traits || []).join(' / ')}</span>`;
            })();
        const disabled = role === 'support' && isLeader;
        return `<div class="slot-card ${sel ? 'selected' : ''}" data-action="${role === 'leader' ? 'pick-away-leader' : 'pick-away-support'}" data-crew="${cid}" style="cursor:${disabled ? 'not-allowed' : 'pointer'};${disabled ? 'opacity:0.35;' : ''}padding:7px 9px;gap:4px;">
          <div style="display:flex;gap:8px;align-items:center;">
            <img src="${pSrc}" style="width:38px;height:38px;border-radius:7px;object-fit:cover;border:1.5px solid ${sel ? 'var(--gold)' : 'var(--cyan)'};">
            <div style="min-width:0;"><strong style="font-size:12px;color:#f8fafc;">${c.name}</strong>
              <div style="font-size:10px;color:var(--cyan);">${(c.traits || []).join(' • ')}</div></div>
          </div>
          <div>${disabled ? '<span class="pill" style="font-size:10px;">Leading</span>' : badge}</div>
        </div>`;
      };

      SB.openModal(`AWAY-TEAM SHUTTLE DISPATCH // ${aw.mission.title}`, `
        ${this.purgeBannerHtml()}
        <img class="scene-plate" src="${previewArt.src}" alt="${aw.mission.title}">
        <div class="card-box" style="margin-bottom:10px;padding:9px 12px;border-color:rgba(56,189,248,0.45);background:rgba(8,19,38,0.92);">
          <div style="font-size:11px;font-weight:800;color:var(--cyan);letter-spacing:0.06em;margin-bottom:5px;">📡 HAZARD &amp; TRAIT BIOSCAN • ${aw.mission.rooms.length} COMPARTMENTS${forks ? ` • ${forks} FORKED JUNCTION${forks > 1 ? 'S' : ''}` : ''}</div>
          <div class="pill-row">${scanPills}</div>
        </div>
        <p style="font-size:12.5px;color:#cbd5e1;line-height:1.45;margin-bottom:8px;">${aw.mission.desc}</p>
        <details class="kw-box" style="margin-bottom:8px;" ${r.flags && r.flags.away_help_seen ? '' : 'open'}>
          <summary style="cursor:pointer;font-weight:800;color:var(--gold);">❓ How the two-officer team works</summary>
          <div style="font-size:11.5px;line-height:1.5;margin-top:4px;">
            <strong>Leader</strong> — their traits count fully: an order that matches one of them succeeds about <strong>80%</strong> of the time.<br>
            <strong>Support</strong> (optional) — their traits count as an assist (<strong>~68%</strong>), and certain trait pairs unlock <strong>combo perks</strong>.<br>
            <strong>⭐ Double match</strong> — if <em>both</em> officers cover an order, it succeeds <strong>~92%</strong> of the time and pays <strong>+50% salvage</strong>.<br>
            <strong>No match</strong> — you can still try anything, but it's a gamble (<strong>~34%</strong>). A failed order still gets the team through, but always costs more Squad Integrity than the room's safe order, and most of the reward. Tap an order to see its odds and what happens on success or failure.<br>
            Odds drop the deeper you go and when the squad is hurt. Finish with <strong>80%+ integrity</strong> for a 🏅 Clean Sweep bonus (credits and a free card upgrade).
          </div>
        </details>
        <div style="font-size:11px;font-weight:800;color:var(--gold);letter-spacing:0.06em;margin:4px 0 5px;">👤 SHUTTLE LEADER</div>
        <div class="grid-3">${r.crew.map(c => officerCard(c, 'leader')).join('')}</div>
        ${aw.mission.allowSupport && r.crew.length > 1 ? `
        <div style="display:flex;justify-content:space-between;align-items:center;margin:10px 0 5px;gap:8px;flex-wrap:wrap;">
          <span style="font-size:11px;font-weight:800;color:var(--emerald);letter-spacing:0.06em;">🤝 SUPPORT OFFICER (OPTIONAL) — adds their traits as assists; cover the same order as the leader for a ⭐ double match</span>
          <button data-action="pick-away-support" data-crew="" class="${support ? '' : 'btn-cyan'}" style="font-size:10.5px;padding:3px 8px;">${support ? 'Go without support' : '✓ No support'}</button>
        </div>
        <div class="grid-3">${r.crew.map(c => officerCard(c, 'support')).join('')}</div>
        <div class="kw-box" style="margin-top:8px;border-left-color:${perks.length ? 'var(--emerald)' : 'var(--cyan)'};">
          <strong>Active Combo Perks:</strong> <span class="pill-row" style="display:inline-flex;">${this.perkPillsHtml(perks)}</span>
          ${support ? `<div style="font-size:10.5px;color:var(--muted);margin-top:3px;">Both officers share squad casualties: a wiped squad costs each of them Trust.</div>` : ''}
        </div>` : ''}
      `, `
        <button data-action="abort-away-dispatch" class="btn-red">← LEAVE DERELICT UNBOARDED</button>
        <button data-action="launch-away-team" class="btn-gold">🚀 CYCLE AIRLOCK &amp; BOARD HULK</button>
      `, {
        closeLabel: '🗺️ PEEK STAR CHART',
        onClose: () => this.pauseToStarChart()
      });
    },

    /* group a list of results: add up numbers with the same unit, drop repeats */
    groupLoot(list) {
        const sums = {}, order = [], other = [];
        (list || []).forEach(raw => {
          const t = String(raw).replace(/<[^>]+>/g, '').trim();
          const m = t.match(/^([+-]\d+)\s*(%?)\s*(.+)$/);
          if (m) {
            let unit = (m[2] ? '% ' : '') + m[3].replace(/^CR$/, 'Credits').replace(/^Credits?$/, 'Credits');
            if (!(unit in sums)) { sums[unit] = 0; order.push(unit); }
            sums[unit] += parseInt(m[1], 10);
          } else if (t && !other.includes(t) && !/appreciated that|remember that|forget that|didn't like|will not forget|hat das geschätzt|wird sich|vergisst/i.test(t)) other.push(t);
        });
        const head = other.filter(t => /^(🏅|✔|🩸)/.test(t)); const rest = other.filter(t => !head.includes(t));
        return head.concat(order.filter(u => sums[u]).map(u => `${sums[u] > 0 ? '+' : ''}${sums[u]}${u.startsWith('% ') ? '% ' + u.slice(2) : ' ' + u}`)).concat(rest);
    },
    lootRows(list, empty) {
      const g = this.groupLoot(list);
      return g.length ? g.map(x => `<div class="aw-row">${x}</div>`).join('') : `<div class="aw-row muted">${empty}</div>`;
    },

    renderAwayRoomModal() {
      const aw = this.away, r = SB.run;
      if (!aw || !r) return;
      aw.launched = true;
      this.syncAwaySave();
      SB.saveAll();

      const room = aw.mission.rooms[aw.roomIdx];
      const { leader, support } = this.awayOfficers();
      const perks = this.awayPerks(aw.mission, leader, support);
      const perkIds = perks.map(p => p.id);
      const pfx = this.perkEffects(perks);
      const sel = room.actions.find(a => a.id === aw.selActionId) || null;

      const de = SB.lang === 'de';
      const T = (en, dd) => de ? dd : en;
      /* v3.16: each order is one line (what you do) plus a success bar; the details of the selected order go in one panel below */
      const info = room.actions.map(act => {
        const acc = this.actionAccess(act, leader, support, perkIds);
        if (act.hidden && !acc.comboOk && !pfx.revealMap) return null;
        if (act.hidden && !pfx.revealMap && !act.requiresCombo) return null;
        const used = !act.repeatable && aw.used[aw.roomIdx + ':' + act.id];
        const onceUsed = act.fx.oncePerMission && aw.once && aw.once[act.fx.oncePerMission];
        const comboName = act.requiresCombo ? ((perks.find(p => p.id === act.requiresCombo) || this.TRAIT_COMBOS.find(p => p.id === act.requiresCombo) || { name: act.requiresCombo }).name) : '';
        const pct = Math.round(this.awayChance(act, acc, aw) * 100);
        const enabled = acc.ok && !used && !onceUsed;
        return { act, acc, used, onceUsed, comboName, pct, enabled };
      }).filter(Boolean);

      const bar = (pct) => `<span class="aw-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>`;
      const actHtml = info.map(({ act, acc, used, onceUsed, comboName, pct, enabled }) => {
        const isSel = sel && sel.id === act.id;
        const icon = act.requiresCombo ? '⚡' : acc.match === 'both' ? '⭐' : acc.match === 'support' ? '🤝' : acc.match === 'leader' ? '✓' : acc.match === 'none' ? '⚠' : '';
        const right = (used || onceUsed) ? `<span class="aw-note">${T('✓ Done', '✓ Erledigt')}</span>`
          : !acc.comboOk ? `<span class="aw-note">🔒 ${T('Needs', 'Braucht')} ${comboName}</span>`
          : `${bar(pct)}<span class="aw-pct">${pct}%</span><span class="aw-ico">${icon}</span>`;
        return `<button class="choice-btn aw-order ${isSel ? 'selected' : ''}" data-action="pick-away-action" data-aid="${act.id}" ${enabled ? '' : 'disabled'}>
          <span class="aw-label">${String(act.label).replace(/^\[[^\]]+\]\s*/, '')}</span><span class="aw-right">${right}</span>
        </button>`;
      }).join('');


      let detail = `<div class="aw-detail aw-empty">${T('Pick an order to see what can happen.', 'Wähle einen Befehl, um zu sehen, was passieren kann.')}</div>`;
      if (aw.selActionId === '__extract__') {
        const kept = this.groupLoot(aw.lootLog);
        detail = `<div class="aw-detail">
          <div class="aw-dhead">🛸 ${T('Return to the ship now', 'Jetzt zum Schiff zurückkehren')}</div>
          <div class="aw-grp ok">${T('You keep everything found so far:', 'Du behältst alles, was bisher gefunden wurde:')}</div>
          ${kept.length ? kept.map(k => `<div class="aw-row">${k}</div>`).join('') : `<div class="aw-row muted">${T('Nothing yet.', 'Noch nichts.')}</div>`}
          <div class="aw-row muted">${T('The rest of this wreck is left behind.', 'Der Rest des Wracks bleibt zurück.')}</div>
        </div>`;
      } else if (sel) {
        const it = info.find(i => i.act.id === sel.id);
        if (it) {
          const { act, acc, pct } = it;
          const fx = act.fx || {};
          /* itemise the result from the order's real effects, one row each */
          const gains = [];
          const m15 = (v) => acc.match === 'both' ? Math.round(v * 1.5) : v;  /* double match: +50% salvage, shown already added */
          const sqd = T('Squad Integrity', 'Truppenintegrität');
          if (fx.squadDmg > 0) gains.push(`-${fx.squadDmg}% ${sqd}`);
          else if (!fx.squadHeal) gains.push(T('No Squad damage', 'Kein Truppenschaden'));
          if (fx.squadHeal > 0) gains.push(`+${fx.squadHeal}% ${sqd}`);
          if (fx.credits > 0) gains.push(`+${m15(fx.credits)} ${T('Credits', 'Credits')}`);
          if (fx.fuel > 0) gains.push(`+${m15(fx.fuel)} ⛽ ${T('Fuel', 'Treibstoff')}`);
          if (fx.searchBonus) gains.push(T('30% chance of +1 ⛽ Fuel', '30 % Chance auf +1 ⛽ Treibstoff'));
          if (fx.souls > 0) gains.push(`+${m15(fx.souls)} 🧬 ${T('Sleepers', 'Schläfer')}`);
          if (fx.hull > 0) gains.push(`+${fx.hull} ${T('Hull', 'Rumpf')}`);
          if (fx.maxHull > 0) gains.push(`+${fx.maxHull} ${T('max Hull', 'max. Rumpf')}`);
          if (fx.addCard) gains.push(T('A new card for your deck', 'Eine neue Karte für dein Deck'));
          if (fx.upgradeRandom) gains.push(T('A card upgrade', 'Ein Karten-Upgrade'));
          if (fx.grantSubsys) gains.push(T('A new ship system', 'Ein neues Schiffssystem'));
          if (fx.recruitNextCrew) gains.push(T('Someone here may join your crew', 'Jemand hier könnte sich deiner Crew anschließen'));
          const notes = fx.oncePerMission ? [T('Once per mission', 'Einmal pro Mission')] : [];
          const tgt = this.resolveRoomIdx(aw.mission, fx.next);
          const route = fx.stay ? T('You stay in this room.', 'Du bleibst in diesem Raum.')
            : fx.complete ? T('Then you reach the extraction point and the mission ends.', 'Danach erreichst du den Abholpunkt, und die Mission endet.')
            : tgt >= 0 ? `${T('Then on to', 'Danach weiter:')} ${aw.mission.rooms[tgt].name}${aw.visited.includes(tgt) ? T(' (visited)', ' (besucht)') : ''}.` : '';
          const who = act.requiresCombo ? `⚡ ${T('Combo', 'Kombo')}: ${it.comboName}`
            : acc.match === 'both' ? `⭐ ${T('Both officers have the right skill (+50% salvage)', 'Beide Offiziere haben die passende Fähigkeit (+50 % Beute)')}`
            : acc.match === 'support' ? `🤝 ${support.name} ${T('helps with this', 'hilft dabei')}`
            : acc.match === 'leader' ? `✓ ${leader.name} ${T('has the right skill', 'hat die passende Fähigkeit')}`
            : acc.match === 'none' ? `⚠ ${T('Nobody on the team has', 'Niemand im Team hat')} ${(act.trait || []).join('/')}`
            : '';
          const fail = 100 - pct;
          const failRows = [`-${this.awayFailDamage(act, room)}% ${T('Squad Integrity', 'Truppenintegrität')}`];
          if (['credits', 'souls', 'fuel', 'maxHull'].some(k => fx[k] > 0)) failRows.push(T('Only about a third of the salvage', 'Nur etwa ein Drittel der Beute'));
          if (fx.addCard || fx.upgradeRandom) failRows.push(T('No card or upgrade', 'Keine Karte und kein Upgrade'));
          detail = `<div class="aw-detail">
            <div class="aw-dhead">${String(act.label).replace(/^\[[^\]]+\]\s*/, '')}</div>
            ${who ? `<div class="aw-row muted">${who}</div>` : ''}
            <div class="aw-grp ok">${pct}% ${T('success', 'Erfolg')}${gains.length ? ':' : ''}</div>
            ${gains.map(g => `<div class="aw-row">${g}</div>`).join('')}
            ${fail > 0 ? `<div class="aw-grp bad">${fail}% ${T('fail', 'Fehlschlag')}:</div>${failRows.map(g => `<div class="aw-row">${g}</div>`).join('')}` : ''}
            ${route || notes.length ? `<div class="aw-row muted">${[route].concat(notes.map(n => n + '.')).filter(Boolean).join(' ')}</div>` : ''}
          </div>`;
        }
      }

      const team = `👤 ${leader.name.split(' ').pop()}${support ? ` · 🤝 ${support.name.split(' ').pop()}` : ''}`;
      SB.openModal(`AWAY TEAM TELEMETRY // ${aw.mission.title}`, `
        <div style="position:relative;border-radius:10px;overflow:hidden;border:1px solid var(--border);margin-bottom:10px;background:#030712;">
          <canvas id="away-anim-canvas" style="width:100%;height:clamp(150px,26dvh,230px);display:block;"></canvas>
        </div>
        <div class="pill-row" style="margin-bottom:6px;">
          <span class="pill ${aw.squadHp > 45 ? 'ok' : 'danger'}">🛡️ ${T('SQUAD', 'TRUPP')} ${aw.squadHp}%</span>
          <span class="pill" data-tip-title="⚠️ ${room.hazard}" data-tip="${T('The hazard in this part of the wreck.', 'Die Gefahr in diesem Teil des Wracks.')}">⚠️ ${room.hazard}</span>
          <span class="pill">${team}</span>
          ${perks.map(p => `<span class="pill" data-tip-title="${p.icon} ${p.name}" data-tip="${String(p.desc || '').split('"').join('&quot;')}">${p.icon}</span>`).join('')}
        </div>
        <p style="font-size:12.5px;line-height:1.48;color:#e2e8f0;margin-bottom:8px;"><strong>${room.name}:</strong> ${room.text}</p>
        ${actHtml}
        <button class="choice-btn aw-order ${aw.selActionId === '__extract__' ? 'selected' : ''}" data-action="pick-away-action" data-aid="__extract__">
          <span class="aw-label">🛸 ${T('Return to the ship', 'Zum Schiff zurückkehren')}</span><span class="aw-right"><span class="aw-note">${T('safe', 'sicher')}</span></span>
        </button>
        ${detail}
      `, `
        <span></span>
        <div class="pill-row">
          ${aw.selActionId ? `<button data-action="clear-away-action">← ${T('BACK', 'ZURÜCK')}</button><button data-action="confirm-away-action" class="btn-gold">⚡ ${T('GO', 'LOS')}</button>` : ''}
        </div>
      `, {
        closeLabel: '🗺️ PEEK STAR CHART',
        onClose: () => this.pauseToStarChart()
      });
      /* keep the selected order's details in view on a phone */
      if (aw.selActionId) setTimeout(() => { const d = document.querySelector('.aw-detail'); if (d && d.scrollIntoView) d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 30);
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
            <div style="font-size:12.5px;margin-top:6px;color:#e2e8f0;">${this.lootRows(lootSnap, 'Team returned intact.')}</div>
          </div>
        `, `<span></span><button data-action="close-modal" class="btn-cyan">🚀 RETURN TO STAR CHART →</button>`);
        return;
      }

      const room = aw.mission.rooms[aw.roomIdx];
      const act = room.actions.find(a => a.id === aw.selActionId);
      if (!act) return;
      const { leader, support } = this.awayOfficers();
      const perks = this.awayPerks(aw.mission, leader, support);
      const pfx = this.perkEffects(perks);
      const acc = this.actionAccess(act, leader, support, perks.map(p => p.id));
      if (!acc.ok) return;

      /* Combo perks scale the raw outcome before it is applied */
      const fx = Object.assign({}, act.fx || {});
      /* v3.11: roll for it */
      const chance = this.awayChance(act, acc, aw);
      const success = Math.random() < chance;
      aw.rolls = aw.rolls || { ok: 0, fail: 0 };
      aw.rolls[success ? 'ok' : 'fail'] += 1;
      if (fx.oncePerMission) { aw.once = aw.once || {}; aw.once[fx.oncePerMission] = true; }
      const stay = !!fx.stay; delete fx.stay; delete fx.oncePerMission;
      const searchBonus = !!fx.searchBonus; delete fx.searchBonus;
      const heal = fx.squadHeal || 0; delete fx.squadHeal;
      if (success) {
        if (acc.match === 'both') {
          ['credits', 'souls', 'fuel'].forEach(k => { if (fx[k] > 0) fx[k] = Math.round(fx[k] * 1.5); });
        }
        if (searchBonus && Math.random() < 0.3) { fx.fuel = (fx.fuel || 0) + 1; }
        if (heal) { const h = Math.min(100 - aw.squadHp, heal); aw.squadHp += h; if (h) aw.lootLog.push(`🩹 +${h}% Squad`); }
      } else {
        /* a failed order still gets you through — at a price, and with less to show for it */
        ['credits', 'souls', 'fuel', 'maxHull'].forEach(k => { if (fx[k] > 0) fx[k] = Math.floor(fx[k] * 0.3); });
        delete fx.addCard; delete fx.upgradeRandom;
        fx.squadDmg = this.awayFailDamage(act, room);
        aw.lootLog.push(`✖ ${String(act.label).replace(/^\[[^\]]+\]\s*/, '')}: went wrong`);
      }
      if (fx.credits > 0 && pfx.creditMult !== 1) fx.credits = Math.round(fx.credits * pfx.creditMult);
      if (fx.souls > 0 && pfx.soulsMult !== 1) fx.souls = Math.round(fx.souls * pfx.soulsMult);
      let dmg = fx.squadDmg ? Math.round(fx.squadDmg * pfx.squadDmgMult) : 0;
      if (dmg > 0 && pfx.firstHitShield && !aw.shieldUsed) { aw.shieldUsed = true; dmg = 0; aw.lootLog.push('🛡️ Ward Line absorbed a hit'); }
      delete fx.squadDmg;
      const nextIdx = stay ? aw.roomIdx : (fx.complete ? -1 : this.resolveRoomIdx(aw.mission, fx.next));
      delete fx.next; delete fx.nextRoom;
      const isComplete = !stay && (!!fx.complete || nextIdx < 0);
      delete fx.complete;

      if (dmg > 0) { aw.squadHp = Math.max(0, aw.squadHp - dmg); SB.Audio.playSfx('kinetic'); }
      else SB.Audio.playSfx('airlock');
      if (!act.repeatable) aw.used[aw.roomIdx + ':' + act.id] = true;
      if (acc.by === 'support' && support) fx.trust = Object.assign({}, fx.trust || {}, { [cleanCid(support.id)]: ((fx.trust || {})[cleanCid(support.id)] || 0) + 2 });

      const gained = this.applyEffects(fx);
      const roomScenes = (this.pendingCutsceneQueue || []).splice(0);
      if (gained.length) aw.lootLog.push(...gained);
      aw.lastResult = { ok: success, label: act.label, pct: Math.round(chance * 100), dmg };
      if (SB.toast) SB.toast(success ? `✅ <strong>${act.label}</strong> — success (${Math.round(chance * 100)}%)` : `✖ <strong>${act.label}</strong> went wrong (${Math.round(chance * 100)}% odds) • Squad -${dmg}%`, 3400);

      if (aw.squadHp <= 0) {
        r.hull = Math.max(1, r.hull - 7);
        r.morale = Math.max(10, r.morale - 8);
        const loss = { [aw.leaderId]: -8 };
        if (support) loss[cleanCid(support.id)] = -5;
        this.applyEffects({ trust: loss });
        const fracScenes = (this.pendingCutsceneQueue || []).splice(0);
        const allScenes = roomScenes.concat(fracScenes);
        const lootSnap = aw.lootLog.slice();
        const titleSnap = aw.mission.title;
        this.clearActiveEncounter();
        const showMedEvac = () => {
          SB.openModal(`EMERGENCY MED-EVAC // ${titleSnap}`, `
            <p style="font-size:12.5px;color:#fecdd3;line-height:1.5;">Breaching squads sustained critical suit breaches during extraction (-7 Flagship Hull, -8% Morale). Salvage retained:</p><div style="font-size:12.5px;color:#e2e8f0;">${this.lootRows(lootSnap, 'Nothing.')}</div>
          `, `<span></span><button data-action="close-modal" class="btn-red">UNDOCK SHUTTLE</button>`);
        };
        if (allScenes.length && SB.Cutscene) { SB.closeModal(); SB.Cutscene.play(allScenes, showMedEvac); }
        else showMedEvac();
        return;
      }

      if (isComplete) {
        r.flags['away_done_' + aw.mission.id] = true;
        const trust = { [aw.leaderId]: 6 + pfx.trustBonus };
        if (support) trust[cleanCid(support.id)] = 4 + pfx.trustBonus;
        const clearFx = { trust, _sceneId: 'away_' + (aw.missionId || aw.id || aw.title || 'mission') };
        /* v3.11: how cleanly you did it matters */
        let grade = '';
        if (aw.squadHp >= 80) { grade = '🏅 CLEAN SWEEP'; clearFx.credits = 40 + r.act * 15; clearFx.upgradeRandom = 'any'; trust[aw.leaderId] += 2; if (support) trust[cleanCid(support.id)] += 2; }
        else if (aw.squadHp >= 50) { grade = '✔ SOLID WORK'; clearFx.credits = 15 + r.act * 5; }
        else if (aw.squadHp < 30) { grade = '🩸 BLOODIED'; clearFx.morale = -4; }
        if (grade) aw.lootLog.unshift(grade + ` (${aw.squadHp}% squad)`);
        if (pfx.clearFuel) clearFx.fuel = pfx.clearFuel;
        if (pfx.clearHull) clearFx.hull = pfx.clearHull;
        const trustGain = this.applyEffects(clearFx);
        if (trustGain.length) aw.lootLog.push(...trustGain);
        this.pendingCutsceneQueue = roomScenes.concat(this.pendingCutsceneQueue || []);
        const lootSnap = aw.lootLog.slice();
        const titleSnap = aw.mission.title;
        const perkSnap = perks.map(p => `${p.icon} ${p.name}`);
        this.clearActiveEncounter();
        const showClearModal = () => {
          SB.openModal(`DERELICT CLEARED // ${titleSnap}`, `
            <div class="card-box" style="border-color:var(--gold);">
              <strong style="color:var(--gold);font-size:13.5px;">MISSION ACCOMPLISHED</strong>
              <div style="font-size:12.5px;margin-top:6px;line-height:1.5;color:#e2e8f0;">${this.lootRows(lootSnap, 'Compartments secured.')}</div>
              ${perkSnap.length ? `<p style="font-size:11px;margin-top:4px;color:#a7f3d0;">Combo perks: ${perkSnap.join(' • ')}</p>` : ''}
            </div>
          `, `<span></span><button data-action="close-modal" class="btn-gold">🚀 RETURN TO EXODUS CONVOY →</button>`);
        };
        this.playQueuedCutscenesThen(showClearModal);
        return;
      }

      const advanceRoom = () => {
        const firstVisit = !aw.visited.includes(nextIdx);
        aw.roomIdx = nextIdx;
        if (firstVisit) {
          aw.visited.push(nextIdx);
          if (pfx.squadHealPerRoom && aw.squadHp < 100) {
            const heal = Math.min(100 - aw.squadHp, pfx.squadHealPerRoom);
            aw.squadHp += heal;
            aw.lootLog.push(`🩺 +${heal}% Squad`);
          }
        }
        aw.airlockAnim = 1.0;
        aw.selActionId = null;
        this.syncAwaySave();
        this.renderAwayRoomModal();
      };
      if (roomScenes.length && SB.Cutscene) { SB.closeModal(); SB.Cutscene.play(roomScenes, advanceRoom); }
      else advanceRoom();
    },

    /* =========================================================================
       C. ZERO-SCROLL STORY-FIRST FLAGSHIP DECKS & SOULFUL CREW CONVERSATIONS
       ========================================================================= */
    deckDefinitions() {
      return [
        { k: 'hold00', num: '04', label: '04 • ISOLATION BAY', short: 'ISOLATION', x: 0.17, y: 0.56, art: 'deck_hold00', role: 'Untested Refugees & the Screening Line' },
        { k: 'cryo', num: '02', label: '02 • CRYO-VAULT', short: 'CRYO', x: 0.39, y: 0.50, art: 'deck_cryo', role: '1,200 Sleeper Pods & Medical Watch' },
        { k: 'bridge', num: '01', label: '01 • BRIDGE', short: 'BRIDGE', x: 0.61, y: 0.36, art: 'deck_bridge', role: 'Command Council, Fleet Morale & Tactical Upgrades' },
        { k: 'engineering', num: '03', label: '03 • FOUNDRY', short: 'FOUNDRY', x: 0.82, y: 0.52, art: 'deck_engineering', role: '3km Weapon Hardpoints, Reactor Spine & Ordnance' }
      ];
    },

    getAllCrewChatNodes() {
      const storyChats = (SB.story && Array.isArray(SB.story.nodes))
        ? SB.story.nodes.filter(n => n && n.type === 'crew_chat')
        : [];
      const seenIds = new Set(storyChats.map(n => n.id));
      const merged = storyChats.slice();
      FALLBACK_CREW_CHATS.forEach(fc => {
        if (!seenIds.has(fc.id)) merged.push(fc);
      });
      return merged;
    },

    buildDynamicCrewChat(officer) {
      const cid = cleanCid(officer.id);
      const short = (officer.name || cid).split(' ').slice(-1)[0];
      const tr = (officer.traits || ['Tactics']).join(' & ');
      return [
        {
          id: `chat_dyn_${cid}_1`, type: 'crew_chat', crewId: cid, minAct: 1,
          title: `QUARTERS // QUIET WATCH WITH ${officer.name.toUpperCase()}`,
          artId: 'deck_bridge', speaker: cid,
          text: `${officer.name} looks up from a dismantled ${tr.toLowerCase()} kit as you step into the compartment. "${officer.bio} Funny how quiet a three-kilometer hull feels between hyper-jumps, Commander. Mind if I ask what keeps you steady at the helm?"`,
          choices: [
            {
              id: 'share_focus', label: `"Knowing people like you are holding the stations behind me, ${short}."`,
              preview: `Continue conversation • +5 ${officer.name} Trust`,
              fx: { trust: { [cid]: 5 }, nextNodeId: `chat_dyn_${cid}_1b` }
            },
            {
              id: 'ask_past', label: `"Tell me what you're fighting to reach on the other side of the gate."`,
              preview: `Explore ${short}'s story • Continue conversation`,
              fx: { nextNodeId: `chat_dyn_${cid}_1b` }
            }
          ]
        },
        {
          id: `chat_dyn_${cid}_1b`, type: 'crew_chat', crewId: cid, isFollowup: true,
          title: `QUARTERS // ${officer.name.toUpperCase()}'S PROMISE`,
          artId: 'deck_bridge', speaker: cid,
          text: `${officer.name} sets the tool down, voice quiet and genuine. "Back before the outbreak, nobody asked lower-watch specialists what we thought—we just kept the plates welded and the vectors clean. Give us an honest chance out there, {callsign}, and you won't find a steadier hand in this sector."`,
          choices: [
            {
              id: 'bond_seal', label: `"You have my word, ${short}. We cross that gate as one crew."`,
              preview: `+6 ${officer.name} Trust • +5% Fleet Morale`,
              fx: { trust: { [cid]: 6 }, morale: 5, setFlags: { [`${cid}_bonded_1`]: true } }
            },
            {
              id: 'tune_gear', label: `Work together to fine-tune ${short}'s ${tr} station`,
              preview: `+5 ${officer.name} Trust • Repair +8 Hull HP`,
              fx: { trust: { [cid]: 5 }, hull: 8, setFlags: { [`${cid}_bonded_1`]: true } }
            }
          ]
        }
      ];
    },

    /* v3.8.3: officers named in a group-scene id (cross_<a>_<b>) must both be aboard, whatever the story file says */
    groupMembersAboard(n) {
      const r = SB.run;
      if (!r || !n || !/^cross_/.test(n.id || '')) return true;
      const ids = new Set(((SB.story && SB.story.crew) || []).map(c => cleanCid(c.id)));
      const aboard = new Set(r.crew.map(c => cleanCid(c.id)));
      return String(n.id).split('_').slice(1).filter(p => ids.has(p)).every(p => aboard.has(p));
    },

    /* v3.7: scenes with two or more officers (cross_* ids, or a participants list) don't use the one-at-a-time slot */
    isGroupChat(n) {
      return !!n && (/^cross_/.test(n.id || '') || (Array.isArray(n.participants) && n.participants.length > 1));
    },

    /* Every unlocked, unread top-level conversation for one officer, split into solo talks and group scenes */
    rawCrewChats(crewId) {
      const r = SB.run;
      const out = { solo: [], group: [] };
      if (!r) return out;
      const cid = cleanCid(crewId);
      const officer = (r.crew || []).find(c => cleanCid(c.id) === cid);
      if (!officer) return out;
      let pool = this.getAllCrewChatNodes().filter(n => cleanCid(n.crewId || n.speaker) === cid);
      if (!pool.length) pool = this.buildDynamicCrewChat(officer);
      pool.forEach(n => {
        if (n.isFollowup || n.hidden) return;
        if (r.flags['chat_done_' + n.id]) return;
        if (n.minAct && r.act < n.minAct) return;
        if (n.act && !n.minAct && r.act < n.act) return;
        if (!this.meetsRequires(n.requires)) return;
        if (!this.groupMembersAboard(n)) return;
        (this.isGroupChat(n) ? out.group : out.solo).push(n);
      });
      return out;
    },

    /* v3.8: officers come to YOU, rarely. Nobody asks for a word before the first jump. After each jump there is
       a ~30% chance that ONE officer with something on their mind asks to talk; the request lasts until the next
       jump. After a talk the crew gives you two quiet jumps. Scenes with two officers are separate and extra. */
    chatSlotCrew() {
      const r = SB.run;
      if (!r || !Array.isArray(r.crew)) return null;
      const jt = r.jumpsTotal || 0;
      const key = `j${jt}`;
      if (!r.chatSlot || r.chatSlot.key !== key) {
        const prev = r.chatSlot || null;
        /* v3.10.4: a request stays open for this jump and the next. Ignore it and the officer gives up (and remembers). */
        if (prev && prev.crewId) {
          const exp = prev.expires != null ? prev.expires : (prev.since != null ? prev.since + 2 : jt + 1);
          if (jt < exp && r.crew.some(c => cleanCid(c.id) === prev.crewId)) {
            r.chatSlot = Object.assign({}, prev, { key, expires: exp });
            SB.saveAll();
            return r.chatSlot.crewId;
          }
          if (r.crew.some(c => cleanCid(c.id) === prev.crewId)) {
            r.neglectQueue = r.neglectQueue || [];
            r.neglectQueue.push({ kind: 'chat', crewId: prev.crewId });
          }
          r.chatRest = Math.max(r.chatRest || 0, 1);
        }
        let pick = null;
        if (jt === 0) {
          /* turn 0: everyone is at their station */
        } else if ((r.chatRest || 0) > 0) {
          r.chatRest -= 1;
        } else {
          const elig = r.crew.map(c => cleanCid(c.id)).filter(cid => this.rawCrewChats(cid).solo.length);
          if (elig.length && Math.random() < 0.3) {
            const fresh = elig.filter(cid => cid !== (prev && prev.last));
            const from = fresh.length ? fresh : elig;
            pick = from[Math.floor(Math.random() * from.length)];
          }
        }
        r.chatSlot = { key, crewId: pick, last: pick || (prev && prev.last) || null, since: jt, expires: jt + 2 };
        SB.saveAll();
        if (pick && SB.toast) {
          const off = r.crew.find(c => cleanCid(c.id) === pick);
          if (off) setTimeout(() => SB.toast(`💬 <strong>${off.name}</strong> would like a word, Commander. They'll wait <strong>two moves</strong> (each jump or Solar Charge stop is one move). <span style="opacity:.7">(tap 💬 on their crew badge or the call bar)</span>`, 6200), 900);
        }
      }
      return r.chatSlot.crewId;
    },

    getNextCrewChatFor(crewId) {
      const r = SB.run;
      if (!r) return null;
      const cid = cleanCid(crewId);
      const { solo, group } = this.rawCrewChats(cid);
      let avail = group[0] || null;
      if (!avail && solo.length && this.chatSlotCrew() === cid) avail = solo[0];
      if (!avail) return null;
      const norm = this.normalizeStoryNode(avail);
      norm.crewId = cid;
      return norm;
    },

    hasAvailableCrewChat(crewId) {
      return !!this.getNextCrewChatFor(crewId);
    },

    countAvailableCrewChats() {
      const r = SB.run;
      if (!r || !Array.isArray(r.crew)) return 0;
      return r.crew.filter(c => this.hasAvailableCrewChat(c.id)).length;
    },

    buildAmbientCheckInNode(officer) {
      const r = SB.run;
      const cid = cleanCid(officer.id);
      const loyal = officer.trust >= 80 || officer.cardState === 'evolved';
      const fractured = officer.trust <= 30 || officer.cardState === 'corrupted';
      const line = loyal
        ? `"Good to see you off the bridge for a breath, {callsign}. My watch is dialed in at peak output—whatever waits past the next beacon, I'm right beside you."`
        : fractured
        ? `${officer.name} keeps eyes on the diagnostic console, jaw tight. "Station is operational, Commander. Actions out in the sector will speak louder than quarters talk—let's see how the next jump goes."`
        : `"Systems holding steady, Commander. ${r.souls} sleepers breathing easy down in the vault, and I'm keeping our ${(officer.traits || ['station'])[0].toLowerCase()} routines sharp. Let's talk again once we push into the next sector."`;

      const choices = [];
      if (!r.flags[`checkin_act${r.act}_${cid}`]) {
        choices.push({
          id: 'share_quiet_moment',
          label: fractured
            ? `"I hear your concerns, ${officer.name.split(' ').pop()}. Give me a chance to earn back that trust."`
            : `"Take ten minutes off the console and share a ration cup with me."`,
          preview: `+2% Morale (Once per Act)`,
          fx: { morale: 2, setFlags: { [`checkin_act${r.act}_${cid}`]: true } }
        });
      }
      choices.push({
        id: 'view_cards',
        label: `Inspect ${officer.name}'s Signature Cards & Dossier`,
        preview: 'Opens full illustrated card & loyalty preview',
        fx: { inspectOfficer: cid }
      });

      return {
        id: `ambient_${cid}`,
        type: 'crew_chat',
        crewId: cid,
        isAmbient: true,
        artId: 'deck_bridge',
        title: `CREW QUARTERS // ${officer.name.toUpperCase()}`,
        speaker: cid,
        text: line,
        choices
      };
    },

    openCrewConversation(crewId, specificNodeId = null) {
      const r = SB.run;
      if (!r) return;
      const cid = cleanCid(crewId);
      const officer = (r.crew || []).find(c => cleanCid(c.id) === cid);
      if (!officer) return;

      const inFlagship = !document.getElementById('modal-host').classList.contains('hidden') &&
                         document.getElementById('modal-title').textContent.includes('FLAGSHIP');
      if (!specificNodeId) this.crewChat.returnToDecks = inFlagship;

      let targetNode = null;
      if (specificNodeId) {
        const pool = this.getAllCrewChatNodes();
        let raw = pool.find(n => n.id === specificNodeId);
        if (!raw) raw = this.buildDynamicCrewChat(officer).find(n => n.id === specificNodeId);
        if (raw) {
          targetNode = this.normalizeStoryNode(raw);
          targetNode.crewId = cid;
        }
      }
      if (!targetNode) {
        targetNode = this.getNextCrewChatFor(cid) || this.buildAmbientCheckInNode(officer);
      }

      this.crewChat.crewId = cid;
      this.crewChat.node = targetNode;
      this.crewChat.selChoiceId = targetNode.choices.length === 1 ? targetNode.choices[0].id : null;
      this.renderCrewConversationModal();
    },

    renderCrewConversationModal() {
      const cc = this.crewChat, r = SB.run;
      if (!cc || !cc.node || !r) return;
      const officer = r.crew.find(c => cleanCid(c.id) === cc.crewId) || r.crew[0];
      const node = cc.node;
      const pImg = SB.getImg(portraitIdFor(officer));
      const bgImg = SB.getImg(node.artId || 'deck_bridge');

      const interp = (txt) => (SB.Cutscene && SB.Cutscene.interpolate)
        ? SB.Cutscene.interpolate(txt, { officer, officerName: officer.name, officerRole: officer.role, shipName: r.shipName, souls: r.souls })
        : txt;

      const availChoices = node.choices.filter(c => this.meetsRequires(c.requires));
      const sel = availChoices.find(c => c.id === cc.selChoiceId) || null;

      SB.openModal(`💬 ${interp(node.title)}`, `
        <div style="display:flex;gap:13px;align-items:flex-start;padding:11px 13px;border-radius:11px;border:1px solid rgba(56,189,248,0.38);background:linear-gradient(135deg,rgba(10,20,40,0.94),rgba(6,13,26,0.96));margin-bottom:10px;position:relative;overflow:hidden;">
          <img src="${bgImg.src}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.16;pointer-events:none;">
          <img src="${pImg.src}" alt="${officer.name}" style="position:relative;width:72px;height:72px;border-radius:10px;object-fit:cover;border:2px solid var(--gold);flex:0 0 72px;box-shadow:0 6px 18px rgba(0,0,0,0.65);">
          <div style="position:relative;flex:1;min-width:0;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:5px;">
              <div>
                <strong style="color:var(--gold);font-size:13.5px;">${officer.name}</strong>
                <span style="font-size:11px;color:var(--cyan);margin-left:6px;">${officer.role}</span>
              </div>
              ${moodBadgeFor(officer)}
            </div>
            <p style="font-size:13px;line-height:1.56;color:#f1f5f9;">${interp(node.text)}</p>
          </div>
        </div>

        ${availChoices.map(ch => `
          <button class="choice-btn ${sel && sel.id === ch.id ? 'selected' : ''}" data-action="pick-chat-choice" data-cid="${ch.id}"${keywordTipAttr(SB.cleanPreview(ch.preview))}>
            <strong style="color:${sel && sel.id === ch.id ? 'var(--gold)' : '#f8fafc'};font-size:12.5px;">▸ ${SB.memoryTag(ch)}${interp(ch.label)}</strong>
            ${SB.cleanPreview(ch.preview) ? `<span style="font-size:11px;color:var(--cyan);">${interp(SB.cleanPreview(ch.preview))}</span>` : ''}
          </button>
        `).join('')}
      `, `
        <div class="pill-row">
          ${cc.returnToDecks ? `<button data-action="chat-back-to-decks">← FLAGSHIP DECKS</button>` : `<button data-action="close-modal">← BRIDGE</button>`}
          <button data-action="inspect-crew" data-crew="${cc.crewId}" class="icon-btn" data-tip-title="Officer Dossier & Cards" data-tip="Inspect ${escAttr(officer.name)}'s illustrated signature cards & loyalty thresholds.">🃏 CARDS</button>
        </div>
        ${sel ? `<button data-action="confirm-chat-choice" class="btn-gold">💬 RESPOND ▸</button>` : `<span style="font-size:11px;color:var(--muted);">Select a response above</span>`}
      `, {
        closeLabel: cc.returnToDecks ? '← DECKS' : '✕ CLOSE',
        onClose: cc.returnToDecks ? () => this.renderFlagshipModal() : null
      });
    },

    confirmCrewChatChoice() {
      const cc = this.crewChat, r = SB.run;
      if (!cc || !cc.node || !r || !cc.selChoiceId) return;
      const ch = cc.node.choices.find(c => c.id === cc.selChoiceId);
      if (!ch) return;

      if (ch.fx && ch.fx.inspectOfficer) {
        SB.ui.returnToFlagshipAfterInspect = cc.returnToDecks;
        SB.inspectCrewModal(ch.fx.inspectOfficer);
        return;
      }

      SB.Audio.playSfx('confirm');
      if (!cc.node.isAmbient) {
        r.flags['chat_done_' + cc.node.id] = true;
        /* v3.7: finishing the opening line of a solo talk uses up this star's slot and rests the crew for a jump */
        if (!cc.node.isFollowup && !this.isGroupChat(cc.node) && r.chatSlot && r.chatSlot.crewId === cc.crewId) {
          r.chatSlot.crewId = null;
          r.chatRest = 2;
        }
      }
      const sceneRoot = String(cc.node.id || '').replace(/([0-9])[a-z]$/, '$1');
      const gained = this.applyEffects(Object.assign({ _sceneId: cc.node.isAmbient ? null : sceneRoot, _activeSpeakerId: cc.crewId, _resultChyron: cc.node.title, _resultBg: cc.node.artId || cc.node.bg || 'deck_bridge', _resultMode: 'interior' }, ch.fx || {}));
      const nextId = ch.fx && ch.fx.nextNodeId;

      const afterCinema = () => {
        if (nextId) {
          this.openCrewConversation(cc.crewId, nextId);
          return;
        }
        const officer = r.crew.find(c => cleanCid(c.id) === cc.crewId);
        if (cc.returnToDecks) {
          this.renderFlagshipModal();
        } else {
          SB.openModal(`💬 CONVERSATION COMPLETE // ${(officer ? officer.name : '').toUpperCase()}`, `
            <div class="card-box" style="border-color:var(--emerald);">
              <strong style="color:var(--emerald);font-size:13px;">MOMENT SHARED ABOARD ${r.shipName.toUpperCase()}</strong>
              <p style="font-size:12.5px;color:#e2e8f0;margin-top:6px;line-height:1.5;">${gained.length ? gained.join(' • ') : 'Your crew returns to their stations.'}</p>
            </div>
          `, `
            <button data-action="open-flagship">🚀 FLAGSHIP DECKS</button>
            <button data-action="close-modal" class="btn-cyan">🚀 RETURN TO STAR CHART →</button>
          `);
        }
      };

      this.playQueuedCutscenesThen(afterCinema);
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
      this.flagship.activeNode = null;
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
      if (this.flagship.activeNode && this.flagship.deckKey === deckKey) {
        return this.flagship.activeNode;
      }
      const deckOrder = ['bridge', 'cryo', 'engineering', 'hold00'];
      const list = this.getStoryInteriorNodes();

      const pendingId = this.deckIncidentId();
      const match = list.find((n, idx) => {
        if (!n || n.isFollowup || n.hidden || r.flags['done_' + n.id]) return false;
        if (n.id !== pendingId) return false;
        if (n.minAct && r.act < n.minAct) return false;
        if (n.act && !n.minAct && r.act < n.act) return false;
        if (!this.nodeAvailable(n)) return false;
        const artStr = String(n.artId || n.bg || '').toLowerCase();
        const mappedKey = n.deckKey || deckOrder.find(k => artStr.includes(k)) || (artStr.includes('eng') ? 'engineering' : null) || deckOrder[idx % deckOrder.length];
        return mappedKey === deckKey;
      });
      return match ? this.normalizeStoryNode(match) : null;
    },

    /* v3.8: at most ONE deck incident is waiting at a time. None before your second jump; after each jump with no
       incident pending there's a 45% chance one surfaces; resolving one gives the decks a quiet jump. */
    deckIncidentId() {
      const r = SB.run;
      if (!r) return null;
      const list = this.getStoryInteriorNodes();
      const eligible = (n, idx) => {
        if (!n || n.isFollowup || n.hidden || r.flags['done_' + n.id]) return false;
        if (n.minAct && r.act < n.minAct) return false;
        if (n.act && !n.minAct && r.act < n.act) return false;
        return this.nodeAvailable(n);
      };
      if (r.deckPending) {
        const n = list.find(x => x && x.id === r.deckPending);
        if (n && eligible(n)) {
          if (r.deckPendingSince == null) r.deckPendingSince = r.jumpsTotal || 0;
          return r.deckPending;
        }
        r.deckPending = null; r.deckPendingSince = null;
      }
      const jt = r.jumpsTotal || 0;
      if (r.deckRollKey === jt) return null;
      r.deckRollKey = jt;
      if (jt < 2) return null;
      if ((r.deckRest || 0) > 0) { r.deckRest -= 1; SB.saveAll(); return null; }
      const pool = list.filter(eligible);
      if (pool.length && Math.random() < 0.45) {
        r.deckPending = pool[Math.floor(Math.random() * pool.length)].id;
        r.deckPendingSince = jt;
        SB.saveAll();
        if (SB.toast) {
          const pn = list.find(x => x && x.id === r.deckPending);
          const dk = this.deckKeyOf(pn);
          const dd = this.deckDefinitions().find(d => d.k === dk);
          setTimeout(() => SB.toast(`⚠ <strong>Incident on ${dd ? dd.short : 'a deck'}</strong>. Someone needs a decision within <strong>3 moves</strong> (each jump or Solar Charge stop is one move). <span style="opacity:.7">(🚀 DECKS)</span>`, 6200), 1500);
        }
        return r.deckPending;
      }
      SB.saveAll();
      return null;
    },

    /* ===================== v3.10.4 NEGLECT — ignored officers and decks have consequences =====================
       An officer's request stays open for 2 jumps; a deck incident for 3. Let one lapse and the cost lands at the
       next jump, with a short scene showing what happened while you weren't looking. */
    DECK_NEGLECT_JUMPS: 3,
    deckKeyOf(n) {
      if (!n) return null;
      if (n.deckKey) return n.deckKey;
      const a = String(n.artId || n.bg || '').toLowerCase();
      return ['bridge', 'cryo', 'engineering', 'hold00'].find(k => a.includes(k)) || (a.includes('eng') ? 'engineering' : 'bridge');
    },
    pendingCalls() {
      const r = SB.run;
      if (!r) return [];
      const jt = r.jumpsTotal || 0;
      const out = [];
      const cid = this.chatSlotCrew();
      if (cid) {
        const off = r.crew.find(c => cleanCid(c.id) === cid);
        const exp = (r.chatSlot && r.chatSlot.expires != null) ? r.chatSlot.expires : jt + 1;
        if (off && this.hasAvailableCrewChat(cid)) out.push({ kind: 'chat', crewId: cid, name: off.name, left: Math.max(1, exp - jt) });
      }
      const did = this.deckIncidentId();
      if (did) {
        const n = this.getStoryInteriorNodes().find(x => x && x.id === did);
        const dk = this.deckKeyOf(n);
        const dd = this.deckDefinitions().find(d => d.k === dk);
        const since = r.deckPendingSince != null ? r.deckPendingSince : jt;
        out.push({ kind: 'deck', id: did, deck: dk, label: dd ? dd.short : 'DECK', title: (n && n.title) || 'Deck incident', left: Math.max(1, since + this.DECK_NEGLECT_JUMPS - jt) });
      }
      return out;
    },
    renderShipCalls() {
      const bar = document.getElementById('ship-calls');
      if (!bar) return;
      const calls = SB.run ? this.pendingCalls() : [];
      if (!calls.length) { bar.innerHTML = ''; bar.style.display = 'none'; return; }
      bar.style.display = 'flex';
      bar.innerHTML = calls.map(c => {
        const last = c.left <= 1;
        const when = last ? 'LAST CHANCE: gone after your next move' : `${c.left} moves left`;
        if (c.kind === 'chat') {
          return `<div class="ship-call ${last ? 'last' : ''}" data-tip-title="💬 ${c.name} wants to talk" data-tip="Officers rarely ask. Every jump or Solar Charge stop is one move. After ${c.left} more move${c.left > 1 ? 's' : ''} without talking, they'll stop waiting, lose trust in you, and remember it.">
            <span>💬 <strong>${c.name}</strong> wants a word • <em>${when}</em></span>
            <button data-action="talk-crew" data-crew="${c.crewId}" class="btn-gold">TALK</button></div>`;
        }
        const harm = { bridge: 'morale and crew trust', cryo: 'sleepers in the vault', engineering: 'hull and fuel', hold00: 'time against the Hunter Fleet' }[c.deck] || 'the ship';
        return `<div class="ship-call deck ${last ? 'last' : ''}" data-tip-title="⚠ ${c.label}: ${c.title}" data-tip="Someone on ${c.label} needs a decision. Every jump or Solar Charge stop is one move. Leave it too long and it will cost you ${harm}.">
          <span>⚠ <strong>${c.label}</strong>: ${c.title} • <em>${when}</em></span>
          <button data-action="open-flagship" class="btn-gold">GO TO DECK</button></div>`;
      }).join('');
    },

    NEGLECT_LINES: {
      kael: ["I came to the bridge with something. You were busy. I'll file it with the rest.", "That's twice. I stopped expecting an answer. That's not a complaint, Commander. It's an observation."],
      saba: ["I waited outside the bridge for an hour. It's fine. The vault doesn't wait either.", "I've stopped coming up. If something's wrong with the sleepers, you'll read it in the log like everyone else."],
      sable: ["I had computed a 71% probability that you would make time. I have revised it.", "I no longer queue requests for your attention. Statistically there is no point."],
      jax: ["Forget it, Boss. Wasn't important. Probably.", "I'll just fix things and not bother you about why. That's what you want, right?"],
      lyra: ["Never mind. I talked to the Viper instead. It's a good listener.", "Ghost Wing had a CO who never had time either. We don't talk about him."],
      orin: ["I'll pray on it alone, then. The silence answers too, sometimes.", "I sang my question to the dome instead. It was kinder than I expected you to be."],
      rook: ["Noted. Ledger's got a column for that now.", "Second line in the ledger with your name on it, Boss. I don't like that column."],
      nephalia: ["I kept the vigil candle lit for you. It burned down.", "A Vigil-Keeper learns who listens. I'm learning."],
      tamsin: ["It's fine. I'll just check the warheads again. They don't mind me.", "I wanted to tell you something about Day 0. I'll tell someone else."],
      varga: ["Noted. I'm used to my findings not being read.", "That's twice. I'll put the next one in writing and you can not read that too."],
      okoro: ["Fine. Calder taught me to carry things on my own.", "I'm starting to think I know exactly what kind of captain you are."],
      wren: ["Wow. Okay. Ghosted by a warship. That's new.", "Everybody on this ship wants something from me. Nobody wants to hear anything."]
    },
    DECK_NEGLECT: {
      bridge: { chyron: 'BRIDGE DECK 01 // UNANSWERED', narr: "No one made the call, so everyone made their own. Two watch officers came to blows over the plot, and the night shift saw it.", fx: { morale: -8 }, crewTrust: -3, pool: ['kael', 'lyra', 'rook'] },
      cryo: { chyron: 'CRYO-VAULT 07 // POD BANK C', narr: "The coolant reroute was never signed off. Pod bank C warmed by four degrees before anyone noticed. Eighty sleepers didn't wake up.", fx: { souls: -80, morale: -4 }, pool: ['saba', 'nephalia', 'orin'] },
      engineering: { chyron: 'SPINAL FOUNDRY // COUPLING FAILURE', narr: "The coupling everyone kept flagging let go mid-jump. It tore a gash down the keel and vented a fuel cell.", fx: { hull: -10, fuel: -1 }, pool: ['jax', 'kael', 'rook'] },
      hold00: { chyron: 'ISOLATION BAY // UNWATCHED', narr: "With no one on watch, someone in the isolation bay used the emergency beacon to call for help. The Hunter Fleet heard it and turned toward the signal.", fx: { purgePush: -1, morale: -5 }, pool: ['sable', 'orin', 'saba'] }
    },

    /* Runs once per jump (idempotent), before the next encounter opens. */
    neglectTick(cb) {
      const r = SB.run;
      const done = () => { if (typeof cb === 'function') cb(); };
      if (!r) return done();
      const jt = r.jumpsTotal || 0;
      if (r.neglectTickKey === jt) return done();
      r.neglectTickKey = jt;
      r.neglectQueue = r.neglectQueue || [];
      this.chatSlotCrew(); /* may queue a lapsed request */
      /* deck incident deadline */
      if (r.deckPending) {
        const since = r.deckPendingSince != null ? r.deckPendingSince : jt;
        if (r.deckPendingSince == null) r.deckPendingSince = jt;
        if (jt - since >= this.DECK_NEGLECT_JUMPS) {
          const n = this.getStoryInteriorNodes().find(x => x && x.id === r.deckPending);
          r.neglectQueue.push({ kind: 'deck', id: r.deckPending, deck: this.deckKeyOf(n), speaker: n && n.speaker });
          r.deckPending = null; r.deckPendingSince = null; r.deckRest = 1; r.deckRollKey = jt;
        }
      }
      const q = r.neglectQueue.splice(0);
      /* v3.11: mid-act story scenes, at most one per jump, after any neglect scene */
      const storyThen = (next) => {
        const sb = this.pickStoryBeat();
        if (!sb) return next();
        r.flags['seen_' + sb.id] = true;
        SB.saveAll();
        const res = SB.Cutscene.resolveCutsceneObj ? SB.Cutscene.resolveCutsceneObj(sb, { run: r, shipName: r.shipName, souls: r.souls }) : null;
        if (!res || !res.beats.length) return next();
        SB.closeModal();
        SB.Cutscene.play(res.beats, next);
      };
      const origCb = cb;
      const finalDone = () => { if (typeof origCb === 'function') origCb(); };
      if (!q.length) { SB.saveAll(); return storyThen(finalDone); }
      cb = () => storyThen(finalDone);
      const beats = [];
      const sums = [];
      q.forEach(item => {
        if (item.kind === 'chat') {
          const off = r.crew.find(c => cleanCid(c.id) === item.crewId);
          if (!off) return;
          r.neglect = r.neglect || {};
          const nTimes = (r.neglect[item.crewId] = (r.neglect[item.crewId] || 0) + 1);
          const fx = { trust: { [item.crewId]: nTimes >= 2 ? -8 : -5 }, setFlags: { [item.crewId + '_ignored']: true } };
          if (nTimes >= 2) { fx.morale = -3; fx.setFlags[item.crewId + '_ignored_twice'] = true; }
          const g = this.applyEffects(fx);
          if (g) sums.push(g);
          const lines = this.NEGLECT_LINES[item.crewId] || ["I'll stop asking."];
          beats.push({ chyron: `${String(off.name).toUpperCase()} // STOPPED WAITING`, crewId: item.crewId, speaker: '', expression: nTimes >= 2 ? 'defiant' : 'neutral',
            badge: `TRUST ${nTimes >= 2 ? '-8' : '-5'}${nTimes >= 2 ? ' • MORALE -3%' : ''}`, sceneMode: 'interior', bg: 'deck_bridge', planet: null, shipSprite: null,
            text: lines[Math.min(lines.length - 1, nTimes - 1)] });
        } else if (item.kind === 'deck') {
          const D = this.DECK_NEGLECT[item.deck] || this.DECK_NEGLECT.bridge;
          r.neglectedDecks = (r.neglectedDecks || 0) + 1;
          const fx = Object.assign({}, D.fx, { setFlags: { ['neglected_' + item.id]: true } });
          if (D.crewTrust) { fx.trust = {}; r.crew.forEach(c => { fx.trust[cleanCid(c.id)] = D.crewTrust; }); }
          const g = this.applyEffects(fx);
          if (g) sums.push(g);
          const aboard = new Set(r.crew.map(c => cleanCid(c.id)));
          const sp = [cleanCid(item.speaker || '')].concat(D.pool).find(x => x && aboard.has(x));
          const badge = Object.entries(D.fx).map(([k, v]) => k === 'purgePush' ? 'WAVE GAINS' : k === 'souls' ? `${v} SOULS` : k === 'morale' ? `MORALE ${v}%` : k === 'hull' ? `HULL ${v}` : k === 'fuel' ? `FUEL ${v}` : '').filter(Boolean).join(' • ') + (D.crewTrust ? ` • CREW TRUST ${D.crewTrust}` : '');
          beats.push({ chyron: D.chyron, narrator: true, speaker: '', expression: 'neutral', badge, sceneMode: 'interior', bg: this.deckDefinitions().find(d => d.k === item.deck) ? this.deckDefinitions().find(d => d.k === item.deck).art : 'deck_bridge', planet: null, shipSprite: null, text: D.narr });
          if (sp) beats.push({ chyron: D.chyron, crewId: sp, speaker: '', expression: 'neutral', badge: 'YOU WEREN\'T THERE', sceneMode: 'interior', bg: beats[beats.length - 1].bg, planet: null, shipSprite: null,
            text: { bridge: "Where were you? They were waiting for an order. Any order.", cryo: "I flagged that bank three times. Three. They're not numbers, Commander.", engineering: "I said it would go. I said it twice. Next time, come down when I call.", hold00: "It spoke while no one was listening. It won't make that mistake again. Will we?" }[item.deck] });
        }
      });
      SB.saveAll();
      if (SB.renderConvoyHUD) SB.renderConvoyHUD();
      if (r.hull <= 0 && SB.Combat && SB.Combat.triggerDefeat) { SB.Combat.triggerDefeat(); return; }
      const fin = () => { if (typeof cb === 'function') cb(); };
      if (beats.length && SB.Cutscene && typeof SB.Cutscene.play === 'function') { SB.closeModal(); SB.Cutscene.play(beats, fin); }
      else fin();
    },

    /* v3.11: FALSE ENDINGS — it looks like the credits. It isn't. */
    runFalseEnding(fe, ev) {
      const r = SB.run;
      if (!r) return;
      const cs = (SB.story && Array.isArray(SB.story.cutscenes)) ? SB.story.cutscenes.find(c => c.id === fe.cutscene) : null;
      const res = cs && SB.Cutscene.resolveCutsceneObj ? SB.Cutscene.resolveCutsceneObj(cs, { run: r, shipName: r.shipName, souls: r.souls }) : null;
      const after = () => {
        if (fe.mode === 'twist') {
          if (fe.after) this.applyEffects(fe.after);
          SB.saveAll();
          if (r.hull <= 0) { SB.Combat.triggerDefeat(); return; }
          if (fe.combat) { SB.closeModal(); SB.Combat.startEncounter('elite', ev && ev.artId ? ev.artId : 'bg_act' + r.act, false, fe.combat); return; }
          SB.closeModal(); SB.renderConvoyHUD && SB.renderConvoyHUD();
          return;
        }
        const a = SB.state.archive;
        a.falseEndings = a.falseEndings || {};
        const isNew = !a.falseEndings[fe.id];
        a.falseEndings[fe.id] = true;
        if (fe.log && SB.Combat && SB.Combat.unlockBlackBoxLog) SB.Combat.unlockBlackBoxLog(fe.log);
        if (fe.logId) { a.logIds = a.logIds || []; if (a.logIds.indexOf(fe.logId) < 0) a.logIds.push(fe.logId); }
        let echoes = SB.awardEchoes ? SB.awardEchoes(r, false) : 0;
        if (isNew && SB.tachyon) { const t = SB.tachyon(); t.echoes += 3; t.earned = (t.earned || 0) + 3; echoes += 3; }
        a.loops += 1;
        SB.run = null;
        SB.saveAll();
        const found = Object.keys(a.falseEndings).length;
        SB.openModal(`FALSE ENDING // ${fe.title || 'THE END?'}`, `
          <div class="card-box" style="border-color:#a78bfa;">
            <p style="font-size:13.5px;line-height:1.6;color:#e9d5ff;">${fe.text || 'The run is over.'}</p>
            <div class="pill-row" style="margin-top:10px;"><span class="pill" style="border-color:#a78bfa;color:#ddd6fe;">📼 ${isNew ? 'NEW ' : ''}FALSE ENDING • ${found} found</span></div>
          </div>
          ${echoes && SB.echoesLine ? SB.echoesLine(echoes) : ''}
        `, `<button data-action="defeat-reset" class="btn-gold">🔁 START A NEW RUN</button>`, { lockClose: true });
      };
      if (res && res.beats.length) { SB.closeModal(); SB.Cutscene.play(res.beats, after); }
      else after();
    },

    pickStoryBeat() {
      const r = SB.run;
      if (!r || !SB.story || !Array.isArray(SB.story.cutscenes)) return null;
      const jia = r.jumpsInAct || 0;
      const list = SB.story.cutscenes.filter(c => c && String(c.trigger) === 'story_beat' && (+c.act || 1) === r.act && !r.flags['seen_' + c.id]
        && (c.atJump || 0) <= jia && (!c.requires || SB.Cutscene.matchesCutsceneReq(c.requires, r)));
      list.sort((a, b) => (a.atJump || 0) - (b.atJump || 0));
      return list[0] || null;
    },

    countActiveDeckQuests() {
      if (!SB.run) return 0;
      return ['bridge', 'cryo', 'engineering', 'hold00'].filter(k => !!this.getDeckQuest(k)).length;
    },

    /* ZERO-SCROLL, STORY-FIRST FLAGSHIP DECKS MODAL */
    renderFlagshipModal() {
      const r = SB.run;
      if (!r) return;
      const decks = this.deckDefinitions();
      const dk = this.flagship.deckKey || 'bridge';
      const curDeck = decks.find(d => d.k === dk) || decks[0];
      this.flagship.liftTarget = { x: curDeck.x, y: curDeck.y };

      const quest = this.getDeckQuest(dk);
      const availChoices = quest ? quest.choices.filter(c => this.meetsRequires(c.requires)) : [];
      const sel = availChoices.find(c => c.id === this.flagship.selChoiceId) || null;
      const activeAlerts = this.countActiveDeckQuests();
      const chatAlerts = this.countAvailableCrewChats();

      const speakerOff = quest ? pickAboardOfficer(r, quest.speaker, dk) : null;
      const interp = (txt) => (SB.Cutscene && SB.Cutscene.interpolate)
        ? SB.Cutscene.interpolate(txt, { officer: speakerOff, shipName: r.shipName, souls: r.souls })
        : txt;

      /* Compact Crew Quarters & Faction Icon Indicator Bar (Below Story!) */
      const crewRowHtml = `
        <div style="margin-top:9px;padding-top:8px;border-top:1px solid rgba(56,189,248,0.18);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
          <div class="pill-row">
            ${r.crew.map(c => {
              const cid = cleanCid(c.id);
              const pSrc = SB.getImg(portraitIdFor(c)).src;
              const hasChat = this.hasAvailableCrewChat(cid);
              const stIcon = c.trust >= 80 ? '★' : c.trust <= 30 ? '⚠' : `${c.trust}`;
              const tip = `${c.name} (${c.role}) • Trust ${c.trust}/100 (80+ evolves cards ★, ≤30 fractures ⚠). Click portrait for cards or 💬 to talk privately.`;
              return `<div style="display:inline-flex;align-items:center;gap:5px;background:rgba(14,25,46,0.94);border:1px solid ${hasChat ? 'rgba(251,191,36,0.7)' : 'rgba(56,189,248,0.28)'};border-radius:8px;padding:3px 6px 3px 4px;" data-tip-title="${escAttr(c.name)}" data-tip="${escAttr(tip)}">
                <img src="${pSrc}" alt="${escAttr(c.name)}" data-action="inspect-crew" data-crew="${cid}" style="width:24px;height:24px;border-radius:5px;object-fit:cover;cursor:pointer;">
                <span data-action="inspect-crew" data-crew="${cid}" style="font-size:11px;font-weight:700;cursor:pointer;">${c.name.split(' ').slice(-1)[0]} <span style="color:var(--cyan);">${stIcon}</span></span>
                <button data-action="talk-crew" data-crew="${cid}" class="${hasChat ? 'btn-gold pulse-alert' : ''}" style="padding:2px 6px;font-size:10px;border-radius:5px;">💬${hasChat ? '!' : ''}</button>
              </div>`;
            }).join('')}
          </div>
          <div class="pill-row">
            <span class="pill" data-tip-title="Syndicate Reputation" data-tip="At 20+ Rep: -15% Black Market prices. At 25+ Rep: Corsair warships aid you in Elite & Boss battles.">🏴‍☠️ ${r.factions.syndicate || 0}</span>
            <span class="pill" data-tip-title="Choir Reputation" data-tip="At 25+ Rep: Choir hospice ships send their escorts in Elite & Boss battles.">🔮 ${r.factions.choir || 0}</span>
            <span class="pill" data-tip-title="Free Solarius Navy Reputation" data-tip="At 25+ Rep: Defected Navy line-captains aid you in Elite & Boss battles.">⚓ ${r.factions.navy || 0}</span>
            <span class="pill" data-tip-title="Flagship Interior Guide" data-tip="0-Fuel internal turbolift. Click any deck badge on the hull bar above to switch decks, resolve deck incidents (!), unseal Hold 00, or click 💬 to talk privately with your crew.">?</span>
          </div>
        </div>`;

      const mainSceneHtml = quest ? `
        <div class="card-box" style="border-color:rgba(251,191,36,0.65);padding:10px 12px;position:relative;overflow:hidden;">
          <img src="${SB.getImg(quest.artId || curDeck.art).src}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.14;pointer-events:none;">
          <div style="position:relative;display:flex;gap:11px;align-items:flex-start;margin-bottom:9px;">
            <img src="${SB.getImg(speakerOff ? portraitIdFor(speakerOff) : (quest.artId || curDeck.art)).src}" alt="" style="width:54px;height:54px;border-radius:8px;object-fit:cover;border:1.5px solid var(--gold);flex:0 0 54px;">
            <div style="flex:1;min-width:0;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:3px;">
                <strong style="color:var(--gold);font-size:12.5px;">${interp(quest.title)}</strong>
                ${speakerOff ? moodBadgeFor(speakerOff) : `<span class="pill warn">${curDeck.short}</span>`}
              </div>
              <p style="font-size:12.8px;color:#f1f5f9;line-height:1.52;">${interp(quest.text)}</p>
            </div>
          </div>
          <div style="position:relative;">
            ${availChoices.map(ch => `
              <button class="choice-btn ${sel && sel.id === ch.id ? 'selected' : ''}" data-action="pick-deck-choice" data-cid="${ch.id}"${keywordTipAttr(SB.cleanPreview(ch.preview))}>
                <strong style="color:${sel && sel.id === ch.id ? 'var(--gold)' : '#f8fafc'};font-size:12px;">▸ ${SB.memoryTag(ch)}${interp(ch.label)}</strong>
                ${SB.cleanPreview(ch.preview) ? `<span style="font-size:11px;color:var(--cyan);">${interp(SB.cleanPreview(ch.preview))}</span>` : ''}
              </button>
            `).join('')}
          </div>
        </div>` : `
        <div class="card-box" style="padding:10px 12px;">
          <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
            <img src="${SB.getImg(curDeck.art).src}" style="width:124px;height:72px;object-fit:cover;border-radius:8px;border:1px solid var(--border);">
            <div style="flex:1;min-width:210px;">
              <strong style="color:var(--emerald);font-size:13px;">✓ ${curDeck.label} — STATIONS NOMINAL</strong>
              <div style="font-size:11px;color:var(--cyan);margin-top:2px;">${curDeck.role}</div>
              <p style="font-size:12px;color:#cbd5e1;margin-top:4px;line-height:1.45;">
                ${activeAlerts > 0
                  ? `Click a pulsing amber <strong>(!)</strong> deck on the ship bar above to ride the turbolift to an active incident.`
                  : chatAlerts > 0
                  ? `Deck systems nominal—tap a pulsing gold <strong>💬!</strong> button below to talk privately with your crew.`
                  : `All deck alerts cleared for Act ${r.act}. Tap any officer's <strong>💬</strong> button below to check in.`}
              </p>
            </div>
          </div>
        </div>`;

      SB.openModal(`FLAGSHIP INTERIOR // ${r.shipName.toUpperCase()}`, `
        <canvas id="cutaway-canvas" style="width:100%;height:58px;background:#040a18;border-radius:9px;border:1px solid var(--border);display:block;margin-bottom:8px;cursor:pointer;"></canvas>
        ${mainSceneHtml}
        ${crewRowHtml}
      `, `
        <span style="font-size:11px;color:var(--muted);">0 Fuel • Click ship bar to switch decks</span>
        <div class="pill-row">
          ${sel ? `<button data-action="clear-deck-choice">← CLEAR</button><button data-action="confirm-deck-choice" class="btn-gold">✅ AUTHORIZE ORDER</button>` : `<button data-action="close-modal" class="btn-cyan">🚀 BRIDGE STAR CHART →</button>`}
        </div>
      `);

      const cv = document.getElementById('cutaway-canvas');
      if (cv && !cv._boundClick) {
        cv._boundClick = true;
        cv.addEventListener('pointermove', (e) => {
          if (e.pointerType !== 'mouse' || !cv._deckHitPoints || typeof SB.showTip !== 'function') return;
          const rect = cv.getBoundingClientRect();
          const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
          const hit = cv._deckHitPoints.find(pt => Math.abs(cx - pt.x) <= 50 && Math.abs(cy - pt.y) <= 22);
          if (hit) {
            SB.showTip(null, e.clientX, e.clientY, `${hit.label}${hit.hasQ ? ' (🚨 INCIDENT)' : ' (✓ NOMINAL)'}`, hit.role);
            cv.style.cursor = 'pointer';
          } else {
            SB.hideTip();
          }
        });
        cv.addEventListener('pointerleave', () => { if (typeof SB.hideTip === 'function') SB.hideTip(); });
        cv.addEventListener('click', (e) => {
          if (!cv._deckHitPoints) return;
          const rect = cv.getBoundingClientRect();
          const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
          for (const pt of cv._deckHitPoints) {
            if (Math.abs(cx - pt.x) <= 52 && Math.abs(cy - pt.y) <= 24) {
              SB.Audio.playSfx('airlock');
              this.flagship.deckKey = pt.k;
              this.flagship.selChoiceId = null;
              this.flagship.activeNode = null;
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
      const dk = this.flagship.deckKey;
      const quest = this.getDeckQuest(dk);
      if (!r || !quest || !this.flagship.selChoiceId) return;
      const ch = quest.choices.find(c => c.id === this.flagship.selChoiceId);
      if (!ch) return;
      SB.Audio.playSfx('confirm');
      r.flags['done_' + quest.id] = true;

      const speakerOff = pickAboardOfficer(r, quest.speaker, dk);
      const fxWithSub = Object.assign({ _activeSpeakerId: speakerOff ? speakerOff.id : '', _sceneId: String(quest.id).replace(/_[a-d]$/, ''), _resultChyron: quest.title, _resultBg: quest.artId || quest.bg || 'deck_bridge', _resultMode: 'interior' }, ch.fx || {});
      this.applyEffects(fxWithSub);
      /* v3.8: deck incidents come one at a time — this one is resolved, the decks go quiet for a jump */
      if (r.deckPending === quest.id || !ch.fx || !ch.fx.nextNodeId) { r.deckPending = null; r.deckRest = 1; }

      /* Support multi-turn nextNodeId conversation chains inside Flagship Decks */
      let chained = null;
      if (ch.fx && ch.fx.nextNodeId) {
        const rawNext = this.getStoryInteriorNodes().find(n => n.id === ch.fx.nextNodeId) ||
                        ((SB.story && Array.isArray(SB.story.nodes)) ? SB.story.nodes.find(n => n.id === ch.fx.nextNodeId) : null);
        if (rawNext) chained = this.normalizeStoryNode(rawNext);
      }
      this.flagship.activeNode = chained;
      r.shipAlertReady = (this.countActiveDeckQuests() + this.countAvailableCrewChats()) > 0;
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
      } else if (tab === 'scrub') {
        body = `<div class="card-box" style="border-color:#f43f5e;">
          <strong style="color:#fda4af;font-size:13.5px;">📡 DRIVE SIGNATURE SCRUB</strong>
          <p style="font-size:12.5px;color:#e2e8f0;margin-top:6px;">The yard crews re-tune your drive signature so the blockade loses your trail. <strong>The Hunter Fleet falls back 2 jumps.</strong></p>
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
          `<button data-action="pick-drydock-card" data-idx="${x.idx}" class="${x.idx === selIdx ? 'btn-gold' : ''}" data-tip-title="${escAttr(x.c.name)} → ${escAttr(x.c.name)}+" data-tip="${escAttr('Current: ' + x.c.desc + ' | Upgraded+: ' + SB.Data.getCard(x.cid + '+', r).desc)}">${x.c.name} (${x.c.cost}⚡)</button>`
        ).join('')}</div>`;
      }

      const canConfirm = tab === 'repair' || tab === 'refuel' || tab === 'scrub' || (tab === 'upgrade' && this.drydock.selCardIdx >= 0);
      SB.openModal('ORBITAL DRYDOCK ANCHORAGE (CHOOSE 1 SERVICE)', `
        ${this.purgeBannerHtml()}
        <canvas id="drydock-canvas" style="width:100%;height:142px;background:#040916;border-radius:10px;border:1px solid var(--border);display:block;margin-bottom:10px;"></canvas>
        <div class="pill-row" style="margin-bottom:10px;">
          <button data-action="drydock-tab" data-tab="repair" class="${tab === 'repair' ? 'btn-gold' : ''}">🔧 REPAIR HULL (+32%)</button>
          <button data-action="drydock-tab" data-tab="upgrade" class="${tab === 'upgrade' ? 'btn-gold' : ''}">⚡ UPGRADE ARMAMENT (+)</button>
          <button data-action="drydock-tab" data-tab="refuel" class="${tab === 'refuel' ? 'btn-gold' : ''}">⛽ +2 FUEL &amp; SHORE LEAVE</button>
          <button data-action="drydock-tab" data-tab="scrub" class="${tab === 'scrub' ? 'btn-gold' : ''}">📡 SIGNAL SCRUB</button>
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
      } else if (this.drydock.tab === 'scrub') {
        this.applyEffects({ purgePush: 2 });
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
        { kind: 'purge', id: 'hull_purge', name: '🔥 Strip / Purge 1 Card From Deck', price: 60, desc: 'Permanently unbolts 1 selected card (and its weapon mount if last copy) from your Flagship Deck.', sold: false },
        { kind: 'baffle', id: 'ion_baffle', name: '📡 Ion Baffle Burst', price: 55, desc: 'Scrambles the convoy\'s drive signature for a while. The Hunter Fleet loses your trail and falls back one jump.', sold: false }
      ];
      /* v3.10: a Long Jump charge is sometimes on the shelf (35%) */
      if (Math.random() < 0.35) util.push({ kind: 'skip', id: 'skip_coil', name: '⏭ Skip Coil', price: 80, desc: 'One Long Jump charge: leap two stars at once from the star chart, skipping a stop (or a Hunter Fleet catch).', sold: false });
      this.market = { items: [...cards, ...subs, ...util], selIdx: -1, purgeCardIdx: -1 };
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
        /* v3.10: card removal uses a picker window with card art — nothing is preselected */
        const pc = mk.purgeCardIdx >= 0 && r.deck[mk.purgeCardIdx] ? SB.Data.getCard(r.deck[mk.purgeCardIdx], r) : null;
        const purgePicker = sel.kind === 'purge' ? `<div style="margin-top:8px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
          ${pc ? `<img src="${SB.getImg(pc.art).src}" style="width:84px;height:54px;object-fit:cover;border-radius:6px;border:1px solid var(--red);">
            <div style="font-size:12px;"><strong style="color:#fecdd3;">Card to strip: ${pc.name}</strong><br><span style="color:#cbd5e1;">${pc.desc}</span></div>`
            : `<span style="font-size:12px;color:var(--cyan);">No card chosen yet.</span>`}
          <button data-action="open-purge-picker" class="btn-red">🃏 ${pc ? 'CHOOSE A DIFFERENT CARD' : 'CHOOSE CARD TO STRIP…'}</button>
          ${r.deck.length <= 5 ? '<span style="font-size:11px;color:var(--red);">Your deck is at the 5-card minimum.</span>' : ''}
        </div>` : '';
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
        <div style="font-size:11px;color:#94a3b8;margin:-2px 0 8px;font-style:italic;">The anchorage broadcasts a bought Concord patrol pass. As far as the blockade is concerned it belongs here, so the Hunter Fleet rolls past it. You don't have that luxury.</div>
        <div class="grid-2">
          ${mk.items.map((it, idx) => {
            const p = priceOf(it);
            return `<button class="choice-btn ${mk.selIdx === idx ? 'selected' : ''}" data-action="pick-market-item" data-idx="${idx}" ${it.sold ? 'disabled' : ''}${keywordTipAttr(it.desc)}>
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
        ${sel && !sel.sold && r.credits >= priceOf(sel) && (sel.kind !== 'purge' || (mk.purgeCardIdx >= 0 && r.deck.length > 5)) ? `<button data-action="confirm-market-buy" class="btn-gold">💳 ${sel.kind === 'purge' ? `STRIP ${SB.Data.getCard(r.deck[mk.purgeCardIdx], r).name.toUpperCase()}` : 'CONFIRM PURCHASE'} (${priceOf(sel)} CR)</button>` : ''}
      `, {
        closeLabel: '🗺️ PEEK STAR CHART',
        onClose: () => this.pauseToStarChart()
      });
    },

    /* v3.10: full-size picker for the card you're about to strip */
    renderPurgePicker() {
      const r = SB.run, mk = this.market;
      if (!r || !mk) return;
      const pickIdx = typeof mk.pickerIdx === 'number' ? mk.pickerIdx : mk.purgeCardIdx;
      const grid = r.deck.map((cid, i) => {
        const c = SB.Data.getCard(cid, r);
        const on = pickIdx === i;
        const mTag = c.mount ? ` • ${c.mount.replace('_turret', '').replace('_mount', '').replace('_bay', '').toUpperCase()}` : '';
        return `<div class="card-box" data-action="purge-picker-card" data-idx="${i}" style="cursor:pointer;padding:9px;${on ? 'border-color:var(--red);box-shadow:0 0 0 2px rgba(244,63,94,0.55);background:rgba(58,12,26,0.6);' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
            <strong style="font-size:12px;color:${on ? '#fecdd3' : '#f8fafc'};">${on ? '🔥 ' : ''}${c.name}</strong>
            <span class="pill" style="border-color:var(--cyan);">${c.cost}⚡</span>
          </div>
          <img src="${SB.getImg(c.art).src}" style="width:100%;height:68px;object-fit:cover;border-radius:6px;margin-bottom:5px;${on ? 'filter:saturate(0.4) brightness(0.8);' : ''}">
          <div style="font-size:9.5px;color:var(--cyan);font-weight:700;margin-bottom:3px;">${c.type.toUpperCase()}${mTag}</div>
          <div style="font-size:11px;color:#cbd5e1;line-height:1.3;">${c.desc}</div>
        </div>`;
      }).join('');
      const chosen = pickIdx >= 0 && r.deck[pickIdx] ? SB.Data.getCard(r.deck[pickIdx], r) : null;
      SB.openModal(`🔥 STRIP A CARD — PICK ONE (${r.deck.length} CARDS)`, `
        <div class="kw-box">Tap the card you want gone. It's removed from your deck permanently once you pay at the market.</div>
        <div class="grid-3" style="margin-top:10px;">${grid}</div>
      `, `
        <button data-action="purge-picker-back">← BACK TO MARKET</button>
        ${chosen ? `<button data-action="purge-picker-choose" class="btn-red">🔥 THIS ONE: ${chosen.name.toUpperCase()}</button>` : ''}
      `, { lockClose: true });
    },

    confirmMarketPurchase() {
      const r = SB.run, mk = this.market;
      const sel = mk.items[mk.selIdx];
      if (!r || !sel || sel.sold) return;
      const discount = (r.factions.syndicate || 0) >= 20 ? 0.85 : 1.0;
      const cost = Math.round(sel.price * discount);
      if (r.credits < cost) return;
      if (sel.kind === 'purge' && !(r.deck.length > 5 && mk.purgeCardIdx >= 0 && r.deck[mk.purgeCardIdx])) return;

      SB.Audio.playSfx('confirm');
      r.credits -= cost;
      sel.sold = true;
      if (sel.kind === 'card') {
        r.deck.push(sel.id);
        if (SB.Combat && SB.Combat.refreshDeckMounts) SB.Combat.refreshDeckMounts();
      } else if (sel.kind === 'subsys') {
        r.subsystems.push(sel.id);
      } else if (sel.kind === 'baffle') {
        this.applyEffects({ purgePush: 1 });
      } else if (sel.kind === 'skip') {
        this.applyEffects({ longJumps: 1 });
      } else if (sel.kind === 'fuel') {
        r.fuel += 2;
      } else if (sel.kind === 'purge' && r.deck.length > 5) {
        if (!(mk.purgeCardIdx >= 0 && r.deck[mk.purgeCardIdx])) return;
        r.deck.splice(mk.purgeCardIdx, 1);
        mk.purgeCardIdx = -1;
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
      const bgGrad = ctx.createLinearGradient(0, 0, w, 0);
      bgGrad.addColorStop(0, 'rgba(7, 16, 34, 0.95)');
      bgGrad.addColorStop(0.5, 'rgba(14, 42, 78, 0.45)');
      bgGrad.addColorStop(1, 'rgba(7, 16, 34, 0.95)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const img = SB.getImg(r.sprite);
      const rig = SB.assets && SB.assets.rigs && SB.assets.rigs[r.sprite];
      containImg(ctx, img, w * 0.5, h * 0.5, Math.min(w * 0.84, 500), h - 4, {
        flipX: !!(rig && rig.flipX),
        alpha: 0.44
      });

      const decks = this.deckDefinitions();
      const hitPts = decks.map((d, idx) => {
        const px = Math.round(w * (0.14 + idx * 0.24));
        const py = Math.round(h * 0.50);
        const hasQ = !!this.getDeckQuest(d.k);
        return { k: d.k, label: d.label, short: d.short, num: d.num, role: d.role, hasQ, x: px, y: py };
      });
      cv._deckHitPoints = hitPts;

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      hitPts.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
      ctx.stroke();
      ctx.setLineDash([]);

      const curTarget = hitPts.find(p => p.k === this.flagship.deckKey) || hitPts[0];
      const lp = this.flagship.liftPos;
      if (lp.px === undefined) lp.px = curTarget.x;
      lp.px += (curTarget.x - lp.px) * 0.22;

      hitPts.forEach((pt) => {
        const active = pt.k === this.flagship.deckKey;
        const pillW = Math.min(116, Math.max(74, w * 0.21));
        const pillH = 26;
        const bx = pt.x - pillW * 0.5, by = pt.y - pillH * 0.5;

        if (pt.hasQ) {
          const glow = 0.36 + Math.sin(t * 5.5) * 0.25;
          ctx.strokeStyle = `rgba(251, 191, 36, ${glow.toFixed(2)})`;
          ctx.lineWidth = 2.8;
          drawRoundRect(ctx, bx - 2, by - 2, pillW + 4, pillH + 4, 8);
          ctx.stroke();
        }

        ctx.fillStyle = active ? 'rgba(120, 74, 12, 0.92)' : pt.hasQ ? 'rgba(42, 25, 12, 0.90)' : 'rgba(8, 17, 34, 0.88)';
        ctx.strokeStyle = active ? '#fbbf24' : pt.hasQ ? '#fbbf24' : 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = active ? 2.0 : 1.2;
        drawRoundRect(ctx, bx, by, pillW, pillH, 7);
        ctx.fill(); ctx.stroke();

        const tag = `${pt.num} ${pt.short}${pt.hasQ ? ' (!)' : ''}`;
        ctx.font = '800 10px -apple-system, sans-serif';
        ctx.fillStyle = active ? '#fef3c7' : pt.hasQ ? '#fde68a' : '#bae6fd';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, pt.x, pt.y + 0.5, pillW - 10);
      });

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(lp.px, h - 4, 3, 0, Math.PI * 2); ctx.fill();
    },

    drawAwayRoomCanvas(t) {
      const cv = document.getElementById('away-anim-canvas');
      const aw = this.away;
      if (!cv || !aw || !SB.run) return;
      const { ctx, w, h } = syncModalCanvas(cv);
      const room = aw.mission.rooms[aw.roomIdx];
      const img = SB.getImg(this.roomArt(room));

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

      /* v3.4 Room-graph minimap: columns = breach depth, edges = routes; unexplored rooms stay '?' */
      {
        const { leader: gL, support: gS } = this.awayOfficers();
        const reveal = this.perkEffects(this.awayPerks(aw.mission, gL, gS)).revealMap;
        const graph = this.awayGraph(aw.mission);
        const cols = Math.max(...graph.depth) + 1;
        const byCol = Array.from({ length: cols }, () => []);
        graph.depth.forEach((d, i) => byCol[d].push(i));
        const colW = Math.min(52, Math.max(34, (w * 0.5) / Math.max(1, cols)));
        const rowsMax = Math.max(...byCol.map(c => c.length));
        const panelW = 22 + (cols - 1) * colW + 22, panelH = 18 + Math.max(1, rowsMax) * 22;
        const pos = [];
        byCol.forEach((list, ci) => list.forEach((ri, k) => {
          pos[ri] = { x: 23 + ci * colW, y: 10 + panelH / 2 + (k - (list.length - 1) / 2) * 22 };
        }));
        const known = (i) => reveal || aw.visited.includes(i) || graph.edges[aw.roomIdx].some(e => e.to === i);
        ctx.fillStyle = 'rgba(5, 11, 24, 0.86)';
        drawRoundRect(ctx, 12, 10, panelW, panelH, 7);
        ctx.fill();
        graph.edges.forEach((list, from) => list.forEach(e => {
          if (!pos[from] || !pos[e.to]) return;
          if (e.hidden && !reveal && !aw.visited.includes(e.to)) return;
          const walked = aw.visited.includes(from) && aw.visited.includes(e.to);
          const live = from === aw.roomIdx;
          ctx.strokeStyle = walked ? '#34d399' : live ? 'rgba(251,191,36,0.85)' : 'rgba(148,163,184,0.35)';
          ctx.lineWidth = live ? 2.2 : 1.6;
          ctx.setLineDash(e.hidden ? [3, 3] : []);
          ctx.beginPath(); ctx.moveTo(pos[from].x, pos[from].y); ctx.lineTo(pos[e.to].x, pos[e.to].y); ctx.stroke();
          ctx.setLineDash([]);
        }));
        aw.mission.rooms.forEach((rm, i) => {
          const p = pos[i]; if (!p) return;
          const cur = i === aw.roomIdx, vis = aw.visited.includes(i), kn = known(i);
          ctx.fillStyle = cur ? '#fbbf24' : vis ? '#34d399' : kn ? '#0c4a6e' : '#1e293b';
          ctx.beginPath(); ctx.arc(p.x, p.y, cur ? 6.4 + Math.sin(t * 6) * 1.2 : 5.4, 0, Math.PI * 2); ctx.fill();
          if (!kn) { ctx.fillStyle = '#94a3b8'; ctx.font = '800 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('?', p.x, p.y + 3); }
        });
        ctx.textAlign = 'left';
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
        || `${runSnap.shipName} broke Starbreaker's guns at the border gate and brought <strong>${runSnap.souls} sleepers</strong> through.`;
      const endingBg = (resolved && resolved.beats && resolved.beats[0] && resolved.beats[0].bg) || 'cutscene_exodus';

      const customLog = resolved && resolved.cutscene && (resolved.cutscene.log || resolved.cutscene.unlockArchiveEntry);
      const logLine = customLog || `${endingTitle} (Run ${SB.state.archive.loops}): ${runSnap.shipName} brought ${runSnap.souls} sleepers out of Solarius.`;
      if (!SB.state.archive.unlockedLogs.includes(logLine)) SB.state.archive.unlockedLogs.push(logLine);

      const crewSummary = runSnap.crew.map(c => {
        const pSrc = SB.getImg(portraitIdFor(c)).src;
        return `<div style="display:flex;gap:10px;align-items:center;padding:5px 0;">
          <img src="${pSrc}" style="width:36px;height:36px;border-radius:6px;object-fit:cover;border:1px solid var(--cyan);">
          <div style="font-size:12px;color:#cbd5e1;"><strong>${c.name}</strong> (${c.role}) — Final Trust: <strong>${c.trust}/100</strong> (${(c.cardState || 'normal').toUpperCase()})</div>
        </div>`;
      }).join('');

      const victoryEchoes = r._victoryEchoes || (SB.awardEchoes ? SB.awardEchoes(r, true) : 0);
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
          ${victoryEchoes && SB.echoesLine ? SB.echoesLine(victoryEchoes) : ''}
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
        const qCount = Missions.countActiveDeckQuests();
        const cCount = Missions.countAvailableCrewChats();
        const total = qCount + cCount;
        btn.textContent = total > 0 ? `🚀 DECKS (${total})` : '🚀 DECKS';
        btn.setAttribute('data-tip', `0-Fuel Turbolift: ${qCount} Deck Incident(s) & ${cCount} Personal Crew Conversation(s) waiting.`);
        btn.classList.toggle('pulse-alert', qCount > 0);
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

      'pick-away-support': (b) => {
        if (Missions.away) {
          SB.Audio.playSfx('ui');
          const cid = cleanCid(b.getAttribute('data-crew') || '');
          if (cid && cid === cleanCid(Missions.away.leaderId)) return;
          Missions.away.supportId = cid || null;
          Missions.syncAwaySave();
          Missions.renderAwayDispatchModal();
        }
      },
      'pick-away-leader': (b) => {
        if (Missions.away) {
          if (cleanCid(b.getAttribute('data-crew')) === cleanCid(Missions.away.supportId || '')) Missions.away.supportId = cleanCid(Missions.away.leaderId);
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
      'launch-away-team': () => { if (SB.run) SB.run.flags.away_help_seen = true;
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
        Missions.flagship.activeNode = null;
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
      'pick-chat-choice': (b) => { SB.Audio.playSfx('ui'); Missions.crewChat.selChoiceId = b.getAttribute('data-cid'); Missions.renderCrewConversationModal(); },
      'confirm-chat-choice': () => Missions.confirmCrewChatChoice(),
      'chat-back-to-decks': () => { SB.Audio.playSfx('ui'); Missions.renderFlagshipModal(); },
      'pick-deck-choice': (b) => { SB.Audio.playSfx('ui'); Missions.flagship.selChoiceId = b.getAttribute('data-cid'); Missions.renderFlagshipModal(); },
      'clear-deck-choice': () => { Missions.flagship.selChoiceId = null; Missions.renderFlagshipModal(); },
      'confirm-deck-choice': () => Missions.confirmFlagshipChoice(),

      'drydock-tab': (b) => { SB.Audio.playSfx('ui'); Missions.drydock.tab = b.getAttribute('data-tab'); Missions.drydock.selCardIdx = -1; Missions.renderDrydockModal(); },
      'pick-drydock-card': (b) => { SB.Audio.playSfx('ui'); Missions.drydock.selCardIdx = +b.getAttribute('data-idx'); Missions.renderDrydockModal(); },
      'confirm-drydock': () => Missions.confirmDrydockService(),

      'pick-market-item': (b) => { SB.Audio.playSfx('ui'); Missions.market.selIdx = +b.getAttribute('data-idx'); Missions.renderMarketModal(); },
      'pick-purge-target': (b) => { SB.Audio.playSfx('ui'); Missions.market.purgeCardIdx = +b.getAttribute('data-idx'); Missions.renderMarketModal(); },
      'open-purge-picker': () => { SB.Audio.playSfx('ui'); Missions.market.pickerIdx = Missions.market.purgeCardIdx; Missions.renderPurgePicker(); },
      'purge-picker-card': (b) => { SB.Audio.playSfx('ui'); Missions.market.pickerIdx = +b.getAttribute('data-idx'); Missions.renderPurgePicker(); },
      'purge-picker-choose': () => { SB.Audio.playSfx('confirm'); Missions.market.purgeCardIdx = Missions.market.pickerIdx; delete Missions.market.pickerIdx; Missions.renderMarketModal(); },
      'purge-picker-back': () => { SB.Audio.playSfx('ui'); delete Missions.market.pickerIdx; Missions.renderMarketModal(); },
      'confirm-market-buy': () => Missions.confirmMarketPurchase()
    });
  }

  SB.Missions = Missions;
  if (typeof SB.renderModulePills === 'function') SB.renderModulePills();
})();
