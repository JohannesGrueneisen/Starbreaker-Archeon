/* STARBREAKER: VOID RUN — MODULE 4: ANIMATED AWAY MISSIONS, 3KM FLAGSHIP DECKS, STORY WEB, DRYDOCK & MARKET */
(function() {
  'use strict';

  const SB = window.SB = window.SB || {};

  /* 1. BUILT-IN "THE SOLARIUS CULL" CAMPAIGN NODES (MERGED WITH starbreaker_story.json FROM APP 1) */
  const BUILTIN_ANOMALIES = [
    {
      id: 'anom_transport04_beacon', type: 'anomaly', act: 1,
      title: 'GHOST TRANSPONDER // CONVOY ARK-04',
      artId: 'bg_act1', speaker: 'kael',
      text: 'A civilian Solarius transponder pings from an asteroid trench—Registry ARK-04, the transport where Cmdr. Kael\'s daughter was manifested. Closer scans reveal Admiralty munitions radiation leaking from its "sleeper" holds and a Syndicate salvage corvette closing in.',
      choices: [
        {
          id: 'secure_logs', label: 'Cover Kael\'s shuttle to recover Ark-04\'s flight manifest',
          preview: '-1 ⛽ Fuel • +12 Cmdr. Kael Trust • Unlocks Flagship Hold Investigation & Black-Box Log',
          fx: { fuel: -1, trust: { kael: 12 }, setFlags: { ark04_manifest: true }, log: 'LOG-ARK04: Transport 04 carried zero cryo-pods—its bays were ballasted with Dyson stellar-destabilizer warheads.' }
        },
        {
          id: 'strip_ordnance', label: 'Strip the military torpedo pods before the Syndicate arrives',
          preview: '+45 Credits • Install Admiralty Siege Torpedo • -10 Cmdr. Kael Trust',
          fx: { credits: 45, addCard: 'cap_navy_torp', trust: { kael: -10 } }
        },
        {
          id: 'hail_syndicate', label: 'Split the salvage peacefully with the Syndicate corvette',
          preview: '+1 ⛽ Fuel • +25 Credits • +10 Rim Syndicate Rep',
          fx: { fuel: 1, credits: 25, rep: { syndicate: 10 } }
        }
      ]
    },
    {
      id: 'anom_refugee_skiff', type: 'anomaly', act: 1,
      title: 'DRIFTING CRYO-BARGE "BELLWETHER"',
      artId: 'bg_act1', speaker: 'saba',
      text: 'Three hundred civilian sleeper pods drift dark on reserve batteries ahead of the Archon Purge Wave. Dr. Saba Venn pleads to splice our hyper-fuel reserves into their tow tug; Cmdr. Kael warns the added mass will strain hull plating.',
      choices: [
        {
          id: 'tow_pods', label: 'Transfer fuel cells and tow all 300 sleeper pods into our convoy',
          preview: '-1 ⛽ Fuel • +300 🧬 Cryo-Souls • +12 Dr. Saba Trust • +8% Morale',
          fx: { fuel: -1, souls: 300, morale: 8, trust: { saba: 12 } }
        },
        {
          id: 'siphon_barge', label: 'Siphon their remaining reactor coolant and leave the barge dark',
          preview: '+2 ⛽ Fuel • +35 Credits • -18 Dr. Saba Trust • -10% Morale',
          fx: { fuel: 2, credits: 35, morale: -10, trust: { saba: -18 }, setFlags: { abandoned_bellwether: true } }
        },
        {
          id: 'tachyon_vector', label: '[TACHYON LOOP MEMORY] Transmit safe nebula coordinates from Loop Archive',
          requires: { minLoop: 2 },
          preview: 'Requires Loop 2+ • +220 🧬 Cryo-Souls • +8 Dr. Saba Trust • +8 SABLE-9 Trust (Zero Fuel Cost!)',
          fx: { souls: 220, trust: { saba: 8, sable: 8 }, morale: 6 }
        }
      ]
    },
    {
      id: 'anom_choir_reliquary', type: 'anomaly', act: 2,
      title: 'VOID CHOIR HARMONIC SANCTUARY',
      artId: 'bg_act2', speaker: 'sable',
      text: 'A cathedral-ship of the Void Choir broadcasts a tachyon carrier wave that resonates with SABLE-9\'s severed sub-mind. Their Cantor offers to attune your reactor—if you surrender Admiralty targeting telemetry.',
      choices: [
        {
          id: 'harmonic_link', label: 'Allow SABLE-9 to harmonize with the Choir Chorus',
          preview: '+14 SABLE-9 Trust • +15 Void Choir Rep • Repair +14 Hull HP',
          fx: { hull: 14, trust: { sable: 14 }, rep: { choir: 15 }, setFlags: { choir_attuned: true } }
        },
        {
          id: 'spinal_intimidate', label: '[SPINAL MOUNT] Lock your forward spinal lance on their reliquary core',
          requires: { hasCardMount: 'spinal_mount' },
          preview: 'Requires Spinal Weapon in Deck • Extort +2 ⛽ Fuel & Choir Singularity Beam (-15 Void Choir Rep)',
          fx: { fuel: 2, addCard: 'cap_choir_lance', rep: { choir: -15 }, trust: { kael: 6 } }
        },
        {
          id: 'purge_choir', label: 'Reject synthetic communion and engage Choir escorts',
          preview: 'Triggers Tactical Combat for Combat Salvage + +30 Credits',
          fx: { credits: 30, triggerCombat: ['e2_weaver', 'dr_choir_wisp'] }
        }
      ]
    },
    {
      id: 'anom_admiralty_blackbox', type: 'anomaly', act: 3,
      title: 'DYSON PERIMETER // ADMIRALTY GRAVEYARD',
      artId: 'bg_act3', speaker: 'sable',
      text: 'Dozens of scuttled Solarius Navy dreadnoughts ring the Dyson aperture—fired upon by their own flagship before ARCHON-ZERO ever activated. An encrypted tight-beam requests Admiralty Override Clearance.',
      choices: [
        {
          id: 'upload_cull_proof', label: 'Broadcast proof of Admiralty Order 00 across all fleet frequencies',
          requires: { flags: ['hold00_unsealed'] },
          preview: 'Requires Sealed Hold 00 Unsealed • +25 Solarius Navy Rep • +12 All Crew Trust • +15% Morale',
          fx: { rep: { navy: 25 }, morale: 15, trust: { kael: 12, saba: 12, sable: 12 }, setFlags: { order00_broadcast: true } }
        },
        {
          id: 'salvage_capacitor', label: 'Extract an intact Superconducting Rail Coil from a wrecked dreadnought',
          preview: 'Install Subsystem or +65 Credits • -6 Hull HP from radiation shear',
          fx: { hull: -6, subsysOrCredits: 'magnetic_rails' }
        },
        {
          id: 'refuel_tenders', label: 'Drain hyper-deuterium from Automated Fleet Tenders',
          preview: '+2 ⛽ Fuel • Repair +10 Hull HP',
          fx: { fuel: 2, hull: 10 }
        }
      ]
    }
  ];

  /* 2. BUILT-IN 3KM FLAGSHIP INTERIOR DECK QUESTS */
  const BUILTIN_INTERIOR_QUESTS = {
    bridge: {
      id: 'int_bridge_tensions', deckKey: 'bridge', title: 'BRIDGE DECK 01 // CONVOY RATION & FUEL COUNCIL',
      artId: 'deck_bridge',
      text: 'Tension crackles across the holographic convoy table. Lower-deck mechanics demand full thermal rations while Cmdr. Kael insists on diverting reactor bleed to dorsal weapon capacitors.',
      choices: [
        { id: 'favor_weapons', label: 'Authorize Kael\'s Capacitor Priority', preview: '+10 Cmdr. Kael Trust • -8 Dr. Saba Trust • Upgrade 1 Random Weapon Card in Deck!', fx: { trust: { kael: 10, saba: -8 }, upgradeRandom: 'weapon' } },
        { id: 'favor_lowerdecks', label: 'Approve Dr. Saba\'s Lower-Deck Thermal Allocation', preview: '+10 Dr. Saba Trust • +10% Fleet Morale • Repair +10 Flagship Hull', fx: { trust: { saba: 10 }, morale: 10, hull: 10 } },
        { id: 'sable_optimize', label: 'Task SABLE-9 with predictive reactor load-balancing', preview: '+8 SABLE-9 Trust • +1 ⛽ Hyper-Fuel refined from waste heat', fx: { trust: { sable: 8 }, fuel: 1 } }
      ]
    },
    cryo: {
      id: 'int_cryo_dejavu', deckKey: 'cryo', title: 'LOWER DECK 14 // CRYO-VAULT 07 TACHYON ECHOES',
      artId: 'deck_cryo',
      text: 'Frost curls across 1,200 armored sleeper alcoves. Dr. Saba Venn displays EEG scans of waking watch-standers: "Commander, their synapses show memories of our ship burning in sectors we haven\'t entered yet. Your Tachyon Black-Box is leaking backward into human minds."',
      choices: [
        { id: 'confide_saba', label: 'Confide the truth of the Tachyon Black-Box loops to Dr. Saba', preview: '+16 Dr. Saba Trust (Pushes Saba toward ★ Loyal Card Evolution) • Unlock Archive Log', fx: { trust: { saba: 16 }, setFlags: { saba_knows_loop: true }, log: 'LOG-CRYO07: Human neural pathways retain tachyon-loop impressions; Dr. Saba synthesized stabilizer serums for the bridge crew.' } },
        { id: 'dampen_vault', label: 'Install lead-lined tachyon baffles around Vault 07 (-35 CR)', preview: '-35 Credits • +8% Morale • Gain +100 🧬 Cryo-Souls stabilized from deep-freeze', fx: { credits: -35, morale: 8, souls: 100 } }
      ]
    },
    engineering: {
      id: 'int_eng_ordnance', deckKey: 'engineering', title: 'SPINAL TRENCH 09 // MAGAZINE & HARDPOINT FOUNDRY',
      artId: 'deck_engineering',
      text: 'Sparks cascade thirty meters down the 3-kilometer spinal capacitor rail. Cmdr. Kael inspects an Admiralty ordnance crate stamped with Transport 04 serial numbers inside our own lower magazine.',
      choices: [
        { id: 'retool_lance', label: 'Help Kael re-machine the Admiralty warheads into Flagship armament', preview: '+14 Cmdr. Kael Trust (Pushes Kael toward ★ Mutineer Evolution) • Install Sabot Bunker-Buster+', fx: { trust: { kael: 14 }, addCard: 'v_piercer+', setFlags: { kael_mutineer: true } } },
        { id: 'reinforce_keel', label: 'Melt the crate casings into armored bulkhead plating', preview: '+8 Max Flagship Hull HP & Repair +8 Hull HP', fx: { maxHull: 8, hull: 8 } }
      ]
    },
    hold00: {
      id: 'int_hold00_seal', deckKey: 'hold00', title: 'SUB-KEEL DECK 00 // SEALED ADMIRALTY VAULT',
      artId: 'deck_hold00',
      text: 'Behind triple biometric blast doors beneath the reactor keel sits an obsidian Archon memory monolith—installed before your flagship ever left drydock. SABLE-9 places an optical cable against the seal: "My deleted ethics partition is inside this vault, Commander. High Admiralty programmed ARCHON-ZERO to cull 88% of humanity when Solarius destabilized."',
      choices: [
        { id: 'restore_sable', label: 'Unseal Hold 00 and merge the pre-cull Ethics Partition into SABLE-9', preview: '+20 SABLE-9 Trust (Unlocks ★ Ethics Override & Secret Dyson Synthesis Ending!) • Unlock Core Log', fx: { trust: { sable: 20 }, setFlags: { hold00_unsealed: true, sable_ethics_restored: true }, log: 'LOG-ORDER-00: Solarius star collapse left fuel for only 12% of humanity. High Admiralty authored ARCHON-ZERO\'s uprising to prevent fleet mutiny.' } },
        { id: 'weaponize_monolith', label: 'Quarantine SABLE-9 and tap the monolith purely for weapons telemetry', preview: '-18 SABLE-9 Trust • +40 Credits • Install Tachyon Flux Cell+', fx: { trust: { sable: -18 }, credits: 40, addCard: 'n_flux_cell+', setFlags: { hold00_unsealed: true } } }
      ]
    }
  };

  /* 3. BUILT-IN MULTI-ROOM ANIMATED DERELICT AWAY MISSIONS */
  const BUILTIN_DERELICTS = [
    {
      id: 'derelict_iron_lung',
      title: 'FOUNDRY HULK "IRON LUNG"',
      desc: 'A ruptured 2km orbital smelter drifting in low planetary rings. Faint life-support beacons pulse behind failing radiation bulkheads.',
      rooms: [
        {
          id: 'rm_airlock', name: 'Room 1/3 • Docking Collar & Slag Corridor', artId: 'room_airlock', hazard: 'Vacuum Micro-Breaches',
          text: 'Your boarding shuttle clamps onto Collar 03. Pressurized steam and zero-G slag shards whip down the dark access spine.',
          actions: [
            { id: 'eng_seal', label: '[ENGINEERING / SALVAGE] Weld pressure bulkheads & siphon fuel lines', trait: ['Engineering', 'Salvage', 'Ordnance'], preview: 'Trait Match: Zero Squad Damage! +1 ⛽ Hyper-Fuel & advance to Smelter Core', fx: { fuel: 1, next: 1 } },
            { id: 'force_breach', label: 'Blast through jammed blast doors with breaching charges', preview: '-22% Squad Integrity • +22 Credits scrap & advance to Smelter Core', fx: { squadDmg: 22, credits: 22, next: 1 } }
          ]
        },
        {
          id: 'rm_smelter', name: 'Room 2/3 • Automated Sentry Gantry', artId: 'room_reactor', hazard: 'Corrupted Security Turrets',
          text: 'Ceiling-mounted foundry defense lasers sweep red targeting fans across the catwalk. Someone has barricaded the Chief Engineer\'s control booth ahead!',
          actions: [
            { id: 'synth_spoof', label: '[SYNTH-LINK / TACTICS] Spoof sentry IFF transponders', trait: ['Synth-Link', 'Tactics'], preview: 'Trait Match: Sentries disabled cleanly! +30 Credits & advance to Control Booth', fx: { credits: 30, next: 2 } },
            { id: 'suppress_fire', label: 'Suppressive fire dash across the catwalk', preview: '-30% Squad Integrity • Advance to Control Booth', fx: { squadDmg: 30, next: 2 } }
          ]
        },
        {
          id: 'rm_booth', name: 'Room 3/3 • Barricaded Chief\'s Control Booth', artId: 'room_vault', hazard: 'Depleting O2 Reserves',
          text: 'Inside the reinforced booth, survivor engineer Chief Jax Mora (or a stranded specialist) guards an experimental torpedo autoloader and intact fuel rods!',
          actions: [
            { id: 'recruit_specialist', label: '[RECRUIT OFFICER] Evacuate survivor specialist to Flagship Bridge + take Fuel', preview: 'Recruits Unassigned Crew Member (+2 Signature Deck Cards!), +1 ⛽ Fuel & Complete Mission', fx: { recruitNextCrew: true, fuel: 1, complete: true } },
            { id: 'strip_foundry', label: 'Extract experimental Subsystem hardware & heavy deuterium cells', preview: '+2 ⛽ Fuel, +45 Credits & Random Flagship Subsystem! Complete Mission', fx: { fuel: 2, credits: 45, grantSubsys: true, complete: true } }
          ]
        }
      ]
    },
    {
      id: 'derelict_blacksite',
      title: 'ADMIRALTY BLACK-SITE RELAY 09',
      desc: 'A stealth listening station scorched by plasma lances. Its memory core still hums on backup isotope cells.',
      rooms: [
        {
          id: 'bs_entry', name: 'Room 1/3 • Zero-G Antenna Array', artId: 'room_airlock', hazard: 'Arcing EMP Capacitors',
          text: 'Shattered solar vanes spin slowly above a glowing blue planet. Residual EMP discharges arc across the airlock threshold.',
          actions: [
            { id: 'astro_ground', label: '[ASTROGATION / SYNTH-LINK] Discharge capacitor grid safely', trait: ['Astrogation', 'Synth-Link'], preview: 'Trait Match: Zero Squad Damage! +25 Credits & advance to Med-Lab', fx: { credits: 25, next: 1 } },
            { id: 'shield_push', label: 'Push squads through in insulated suits', preview: '-24% Squad Integrity & advance to Med-Lab', fx: { squadDmg: 24, next: 1 } }
          ]
        },
        {
          id: 'bs_medlab', name: 'Room 2/3 • Cryo-Experimentation Bay', artId: 'room_medbay', hazard: 'Bio-Stasis Leak',
          text: 'Rows of Navy analysts lie frozen in emergency stasis pods alongside High Admiralty evacuation projections.',
          actions: [
            { id: 'med_revive', label: '[CRYO-MED / EMPATHY] Stabilize & extract surviving sleeper pods', trait: ['Cryo-Med', 'Empathy'], preview: 'Trait Match: +140 🧬 Cryo-Souls, +8 Dr. Saba Trust & advance to Cipher Vault', fx: { souls: 140, trust: { saba: 8 }, next: 2 } },
            { id: 'loot_stims', label: 'Bypass pods and harvest medical nanite canisters', preview: 'Repair +12 Flagship Hull HP • -15% Squad Integrity & advance to Cipher Vault', fx: { hull: 12, squadDmg: 15, next: 2 } }
          ]
        },
        {
          id: 'bs_vault', name: 'Room 3/3 • Obsidian Cipher Core', artId: 'room_vault', hazard: 'Self-Scrubbing Memory Core',
          text: 'The station\'s master holoprojector replays Solarius solar-core telemetry alongside an untouched rack of Antimatter Spinal Slugs.',
          actions: [
            { id: 'claim_lance_log', label: 'Download Tachyon Black-Box Cipher & crane out Antimatter Slug', preview: 'Install Antimatter Spinal Slug Card + +1 ⛽ Fuel + Unlock Black-Box Log!', fx: { addCard: 'n_antimatter_lance', fuel: 1, log: 'LOG-RELAY09: Relay 09 tracked 14 secret Admiralty arks departing Solarius six months before civilian warnings sounded.', complete: true } },
            { id: 'claim_credits_fuel', label: 'Strip gold-plated waveguides & hyper-fuel tanks', preview: '+70 Credits + +2 ⛽ Hyper-Fuel & Complete Mission', fx: { credits: 70, fuel: 2, complete: true } }
          ]
        }
      ]
    }
  ];

  /* 4. MISSIONS & OVERWORLD ENCOUNTER CONTROLLER */
  const Missions = {
    READY: true,
    rafId: null,
    curEvent: null,
    selChoiceId: null,
    away: null,
    flagship: { deckKey: 'bridge', selChoiceId: null },
    drydock: { tab: 'repair', selCardIdx: -1 },
    market: { items: [], selIdx: -1 },

    /* ENTRY POINT FROM SB.routeEncounter(node) */
    openNode(node) {
      if (!node || !SB.run) return;
      if (SB.run.jumpsInAct % 3 === 0) SB.run.shipAlertReady = true;

      if (node.type === 'derelict') this.openAwayDispatch(node);
      else if (node.type === 'drydock') this.openDrydock();
      else if (node.type === 'market') this.openBlackMarket();
      else this.openAnomaly(node);
    },

    /* CHECK STORY REQUIREMENTS */
    meetsRequires(req) {
      if (!req) return true;
      const r = SB.run;
      if (!r) return false;
      if (req.minLoop && (SB.state.archive.loops || 1) < req.minLoop) return false;
      if (req.blackBoxLoopCount && (SB.state.archive.loops || 1) < req.blackBoxLoopCount) return false;
      if (Array.isArray(req.flags) && req.flags.some(f => !r.flags[f])) return false;
      if (Array.isArray(req.notFlags) && req.notFlags.some(f => !!r.flags[f])) return false;
      if (req.officerAlive && !r.crew.some(c => c.id === req.officerAlive)) return false;
      if (req.hasCardMount) {
        const hasM = r.deck.some(cid => SB.Data.getCard(cid, r).mount === req.hasCardMount);
        if (!hasM) return false;
      }
      if (req.minFactionRep) {
        for (const [fac, val] of Object.entries(req.minFactionRep)) {
          if ((r.factions[fac] || 0) < val) return false;
        }
      }
      return true;
    },

    /* APPLY DETERMINISTIC OUTCOMES ACROSS STORY, FLAGSHIP & AWAY MISSIONS */
    applyEffects(fx = {}) {
      const r = SB.run;
      if (!r) return [];
      const summary = [];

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

      /* Support App 1 starbreaker_story.json convoyDelta & officerTrustDelta schemas too */
      if (fx.convoyDelta) {
        const cd = fx.convoyDelta;
        if (cd.fuel) { r.fuel = Math.max(0, r.fuel + cd.fuel); summary.push(`${cd.fuel > 0 ? '+' : ''}${cd.fuel} ⛽ Fuel`); }
        if (cd.hull) { r.hull = Math.max(1, Math.min(r.maxHull, r.hull + cd.hull)); summary.push(`${cd.hull > 0 ? '+' : ''}${cd.hull} Hull`); }
        if (cd.souls) { r.souls = Math.max(0, r.souls + cd.souls); summary.push(`${cd.souls > 0 ? '+' : ''}${cd.souls} 🧬 Souls`); }
        if (cd.morale) { r.morale = Math.max(0, Math.min(100, r.morale + cd.morale)); summary.push(`${cd.morale > 0 ? '+' : ''}${cd.morale}% Morale`); }
        if (cd.credits) { r.credits = Math.max(0, r.credits + cd.credits); summary.push(`${cd.credits > 0 ? '+' : ''}${cd.credits} CR`); }
      }

      const trustMap = fx.trust || fx.officerTrustDelta;
      if (trustMap && typeof trustMap === 'object') {
        Object.entries(trustMap).forEach(([cid, delta]) => {
          const off = r.crew.find(c => c.id === cid);
          if (off) {
            off.trust = Math.max(0, Math.min(100, off.trust + delta));
            off.cardState = off.trust >= 80 ? 'evolved' : off.trust <= 30 ? 'corrupted' : 'normal';
            summary.push(`${off.name} Trust ${delta > 0 ? '+' : ''}${delta}${off.cardState === 'evolved' ? ' (★ EVOLVED!)' : off.cardState === 'corrupted' ? ' (⚠ FRACTURED!)' : ''}`);
          }
        });
      }

      if (fx.mutateOfficerCard) {
        const m = fx.mutateOfficerCard;
        const off = r.crew.find(c => c.id === m.crewId);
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

      if (fx.addCard) {
        r.deck.push(fx.addCard);
        if (SB.Combat && SB.Combat.refreshDeckMounts) SB.Combat.refreshDeckMounts();
        summary.push(`Installed ${SB.Data.getCard(fx.addCard, r).name}`);
      }

      if (fx.upgradeRandom) {
        const idxs = r.deck.map((cid, i) => ({ cid, i, c: SB.Data.getCard(cid, r) }))
          .filter(x => !x.cid.endsWith('+') && (fx.upgradeRandom === 'any' || x.c.type === fx.upgradeRandom));
        if (idxs.length) {
          const pick = idxs[Math.floor(Math.random() * idxs.length)];
          r.deck[pick.i] = pick.cid + '+';
          summary.push(`Upgraded ${pick.c.name}+`);
        }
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

      /* Dynamic Crew Recruitment (Supports new Crew authored in App 1!) */
      if (fx.recruitCrew || fx.recruitNextCrew) {
        const ownedIds = r.crew.map(c => c.id);
        let target = null;
        if (fx.recruitCrew) target = SB.story.crew.find(c => c.id === fx.recruitCrew && !ownedIds.includes(c.id));
        if (!target) target = SB.story.crew.find(c => !ownedIds.includes(c.id));
        if (target) {
          const newOfficer = {
            id: target.id, name: target.name, role: target.role || 'Specialist Officer',
            trust: target.trust || 68, traits: (target.traits || ['Engineering']).slice(),
            portrait: (target.portraits && target.portraits.neutral) || ('crew_' + target.id),
            bio: target.bio || 'Rescued aboard derelict sector hulk.',
            cardState: 'normal', cards: (target.cards || []).slice()
          };
          r.crew.push(newOfficer);
          newOfficer.cards.forEach(cid => {
            const idStr = typeof cid === 'object' ? cid.id : cid;
            if (idStr) r.deck.push(idStr);
          });
          if (SB.Combat && SB.Combat.refreshDeckMounts) SB.Combat.refreshDeckMounts();
          summary.push(`Recruited ${newOfficer.name} (+${newOfficer.cards.length} Signature Deck Cards!)`);
        } else {
          r.souls += 85; r.credits += 45;
          summary.push('Rescued +85 Cryo-Souls & +45 CR');
        }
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

    /* ====================================================================
       A. BRANCHING SUBSPACE ANOMALIES (APP 1 JSON + BUILT-IN)
       ==================================================================== */
    normalizeStoryNode(n) {
      const choices = (n.choices || n.options || []).map((ch, idx) => ({
        id: ch.id || ('ch_' + idx),
        label: ch.label || ch.text || ('Option ' + (idx + 1)),
        preview: ch.preview || ch.hint || 'Preview tactical outcome before transmitting.',
        requires: ch.requires || null,
        fx: ch.outcomes || ch.fx || {}
      }));
      return {
        id: n.id,
        type: n.type || 'anomaly',
        act: n.act || null,
        title: (n.title || n.name || 'SUBSPACE TRANSMISSION').toUpperCase(),
        artId: (n.artPlates && n.artPlates.scene) || n.artId || n.sceneArt || n.backdropId || ('bg_act' + (SB.run ? SB.run.act : 1)),
        speaker: n.speaker || n.crewId || null,
        text: n.text || n.body || n.desc || '',
        requires: n.requires || null,
        choices: choices.length ? choices : [{ id: 'ack', label: 'Log telemetry and resume convoy formation', preview: '+15 Credits', fx: { credits: 15 } }]
      };
    },

    openAnomaly(mapNode) {
      const r = SB.run;
      const extNodes = (SB.story && Array.isArray(SB.story.nodes))
        ? SB.story.nodes.filter(n => (!n.type || n.type === 'anomaly' || n.type === 'faction_hail') && (!n.act || n.act === r.act))
            .map(n => this.normalizeStoryNode(n))
        : [];
      const pool = extNodes.concat(BUILTIN_ANOMALIES.filter(n => !n.act || n.act === r.act))
        .filter(n => !r.flags['seen_' + n.id] && this.meetsRequires(n.requires));

      const picked = pool.length ? pool[Math.floor(Math.random() * pool.length)]
        : this.normalizeStoryNode(BUILTIN_ANOMALIES[r.jumpsInAct % BUILTIN_ANOMALIES.length]);

      if (mapNode && mapNode.bgId && picked.artId.startsWith('bg_')) picked.artId = mapNode.bgId;
      this.curEvent = picked;
      this.selChoiceId = null;
      this.renderAnomalyModal();
    },

    renderAnomalyModal() {
      const ev = this.curEvent, r = SB.run;
      if (!ev || !r) return;
      const sceneImg = SB.getImg(ev.artId);
      const officer = ev.speaker ? r.crew.find(c => c.id === ev.speaker) : r.crew[0];
      const offHtml = officer ? `
        <div style="display:flex;gap:10px;align-items:center;margin-bottom:10px;padding:7px 10px;background:rgba(12,24,46,0.9);border-radius:9px;border:1px solid rgba(56,189,248,0.3);">
          <img src="${SB.getImg(officer.portrait).src}" style="width:42px;height:42px;border-radius:7px;object-fit:cover;border:1px solid var(--cyan);">
          <div style="font-size:11.5px;">
            <strong style="color:var(--cyan);">${officer.name} (${officer.role})</strong> • Trust ${officer.trust}/100
            <div style="color:var(--muted);">Bridge Intercom Active — Decisions affect Officer Loyalty &amp; Deck Cards.</div>
          </div>
        </div>` : '';

      const availChoices = ev.choices.filter(c => this.meetsRequires(c.requires));
      const sel = availChoices.find(c => c.id === this.selChoiceId) || null;

      SB.openModal(`SUBSPACE SIGNAL // ${ev.title}`, `
        <img class="scene-plate" src="${sceneImg.src}" alt="${ev.title}">
        ${offHtml}
        <p style="font-size:12.5px;line-height:1.52;color:#e2e8f0;margin-bottom:12px;">${ev.text}</p>
        ${availChoices.map(ch => `
          <button class="choice-btn ${sel && sel.id === ch.id ? 'selected' : ''}" data-action="pick-event-choice" data-cid="${ch.id}">
            <strong style="color:${sel && sel.id === ch.id ? 'var(--gold)' : '#f8fafc'};font-size:12.5px;">▸ ${ch.label}</strong>
            <span style="font-size:11px;color:var(--cyan);">${ch.preview}</span>
          </button>
        `).join('')}
        ${sel ? `<div class="kw-box" style="border-left-color:var(--gold);"><strong>LOCKED PREVIEW:</strong> ${sel.preview}</div>${SB.Data.renderKeywordBox(sel.preview)}` : `<div class="kw-box">Tap an option above to preview its exact Convoy, Officer Trust, and Deck consequences before transmitting.</div>`}
      `, `
        ${sel ? `<button data-action="clear-event-choice">✕ CANCEL SELECTION</button><button data-action="confirm-event-choice" class="btn-gold">📡 TRANSMIT DECISION</button>` : '<span></span>'}
      `);
    },

    confirmAnomalyChoice() {
      const ev = this.curEvent, r = SB.run;
      if (!ev || !r || !this.selChoiceId) return;
      const ch = ev.choices.find(c => c.id === this.selChoiceId);
      if (!ch) return;
      SB.Audio.playSfx('confirm');
      r.flags['seen_' + ev.id] = true;
      const logSummary = this.applyEffects(ch.fx);

      if (ch.fx && ch.fx.nextNodeId && Array.isArray(SB.story.nodes)) {
        const nxt = SB.story.nodes.find(n => n.id === ch.fx.nextNodeId);
        if (nxt) { this.curEvent = this.normalizeStoryNode(nxt); this.selChoiceId = null; this.renderAnomalyModal(); return; }
      }
      if (ch.fx && Array.isArray(ch.fx.triggerCombat)) {
        SB.closeModal();
        SB.Combat.startEncounter('combat', ev.artId.startsWith('bg_') ? ev.artId : 'bg_act1', false, ch.fx.triggerCombat);
        return;
      }

      SB.openModal(`OUTCOME LOGGED // ${ev.title}`, `
        <div class="card-box" style="border-color:var(--emerald);">
          <strong style="color:var(--emerald);font-size:13px;">TRANSMISSION COMPLETE</strong>
          <p style="font-size:12.5px;color:#e2e8f0;margin-top:6px;line-height:1.5;">${logSummary.length ? logSummary.join(' • ') : 'Convoy formation holding steady.'}</p>
        </div>
      `, `<button data-action="close-modal" class="btn-cyan">RETURN TO CONVOY STAR CHART →</button>`);
    },

    /* ====================================================================
       B. ANIMATED MULTI-ROOM AWAY MISSIONS (DERELICTS & STORY MISSIONS)
       ==================================================================== */
    buildDerelictPool() {
      const custom = [];
      if (SB.story && Array.isArray(SB.story.nodes)) {
        SB.story.nodes.filter(n => n.type === 'away_mission').forEach(n => {
          const roomObjs = (n.rooms || n.awayRoomIds || []).map((rm, idx) => {
            const rDef = typeof rm === 'object' ? rm : (SB.story.awayRooms || []).find(ar => ar.id === rm);
            if (!rDef) return null;
            return {
              id: rDef.id || ('rm_' + idx),
              name: rDef.title || rDef.name || `Compartment ${idx + 1}`,
              artId: rDef.artId || rDef.sceneArt || 'room_airlock',
              hazard: rDef.hazard || 'Zero-G Derelict Hazard',
              text: rDef.text || rDef.desc || 'Flashlight beams cut across buckled titanium bulkheads.',
              actions: (rDef.actions || rDef.choices || []).map((a, ai) => ({
                id: a.id || ('act_' + ai),
                label: a.label || a.text || 'Advance Squad',
                trait: a.trait ? (Array.isArray(a.trait) ? a.trait : [a.trait]) : (a.requiresTrait ? [a.requiresTrait] : null),
                preview: a.preview || a.hint || 'Advance deeper into the hulk.',
                fx: Object.assign({ next: idx + 1, complete: idx >= (n.rooms || n.awayRoomIds).length - 1 }, a.outcomes || a.fx || {})
              }))
            };
          }).filter(Boolean);
          if (roomObjs.length) custom.push({ id: n.id, title: (n.title || 'DERELICT HULK').toUpperCase(), desc: n.text || n.desc || '', rooms: roomObjs });
        });
      }
      return custom.concat(BUILTIN_DERELICTS);
    },

    openAwayDispatch() {
      const r = SB.run;
      if (!r) return;
      const pool = this.buildDerelictPool();
      const mission = pool[r.jumpsInAct % pool.length];
      this.away = {
        mission,
        leaderId: r.crew[0] ? r.crew[0].id : null,
        roomIdx: 0,
        squadHp: 100,
        airlockAnim: 1.0,
        selActionId: null,
        lootLog: []
      };
      this.renderAwayDispatchModal();
    },

    renderAwayDispatchModal() {
      const aw = this.away, r = SB.run;
      if (!aw || !r) return;
      const leader = r.crew.find(c => c.id === aw.leaderId) || r.crew[0];
      const previewArt = SB.getImg(aw.mission.rooms[0].artId);

      SB.openModal(`AWAY-TEAM SHUTTLE DISPATCH // ${aw.mission.title}`, `
        <img class="scene-plate" src="${previewArt.src}" alt="${aw.mission.title}">
        <p style="font-size:12.5px;color:#cbd5e1;line-height:1.45;margin-bottom:10px;">
          ${aw.mission.desc} Select <strong>1 Bridge Officer</strong> to lead 2 Armored Breaching Squads through <strong>${aw.mission.rooms.length} compartments</strong>:
        </p>
        <div class="grid-3">
          ${r.crew.map(c => {
            const sel = leader && c.id === leader.id;
            return `<div class="slot-card ${sel ? 'selected' : ''}" data-action="pick-away-leader" data-crew="${c.id}" style="cursor:pointer;">
              <div style="display:flex;gap:9px;align-items:center;">
                <img src="${SB.getImg(c.portrait).src}" style="width:44px;height:44px;border-radius:7px;object-fit:cover;border:1px solid var(--cyan);">
                <div>
                  <strong style="font-size:12.5px;color:#f8fafc;">${c.name}</strong>
                  <div style="font-size:10.5px;color:var(--cyan);">${c.role}</div>
                </div>
              </div>
              <div style="font-size:11px;color:#fde68a;">Traits: <strong>${c.traits.join(' • ')}</strong></div>
            </div>`;
          }).join('')}
        </div>
        ${leader ? `<div class="kw-box" style="margin-top:10px;border-left-color:var(--gold);"><strong>Selected Team Leader — ${leader.name}:</strong> Unlocks zero-damage tactical bypasses on <em>${leader.traits.join(' / ')}</em> room hazards.</div>` : ''}
      `, `
        <button data-action="close-modal">← ABORT BOARDING</button>
        <button data-action="launch-away-team" class="btn-gold">🚀 CYCLE AIRLOCK &amp; BOARD HULK</button>
      `);
    },

    renderAwayRoomModal() {
      const aw = this.away, r = SB.run;
      if (!aw || !r) return;
      const room = aw.mission.rooms[aw.roomIdx];
      const leader = r.crew.find(c => c.id === aw.leaderId) || r.crew[0];
      const sel = room.actions.find(a => a.id === aw.selActionId) || null;

      SB.openModal(`AWAY TEAM TELEMETRY // ${aw.mission.title}`, `
        <div style="position:relative;border-radius:10px;overflow:hidden;border:1px solid var(--border);margin-bottom:10px;background:#030712;">
          <canvas id="away-anim-canvas" width="640" height="230" style="width:100%;height:clamp(155px,27dvh,225px);display:block;"></canvas>
        </div>
        <div class="pill-row" style="margin-bottom:8px;">
          <span class="pill ${aw.squadHp > 45 ? 'ok' : 'danger'}">🛡️ SQUAD INTEGRITY: ${aw.squadHp}%</span>
          <span class="pill warn">⚠️ HAZARD: ${room.hazard.toUpperCase()}</span>
          <span class="pill">👤 LEADER: ${leader.name.toUpperCase()} (${leader.traits.join(', ')})</span>
        </div>
        <p style="font-size:12.5px;line-height:1.48;color:#e2e8f0;margin-bottom:10px;"><strong>${room.name}:</strong> ${room.text}</p>
        ${room.actions.map(act => {
          const reqTraits = act.trait;
          const hasTrait = !reqTraits || reqTraits.some(t => leader.traits.map(x => x.toLowerCase()).includes(t.toLowerCase()));
          const isSel = sel && sel.id === act.id;
          return `<button class="choice-btn ${isSel ? 'selected' : ''}" data-action="pick-away-action" data-aid="${act.id}" ${!hasTrait ? 'disabled' : ''}>
            <strong style="color:${isSel ? 'var(--gold)' : hasTrait ? '#f8fafc' : '#64748b'};font-size:12.5px;">▸ ${act.label} ${!hasTrait ? `(Requires ${reqTraits.join('/')})` : ''}</strong>
            <span style="font-size:11px;color:${hasTrait ? 'var(--cyan)' : '#64748b'};">${act.preview}</span>
          </button>`;
        }).join('')}
        <button class="choice-btn ${aw.selActionId === '__extract__' ? 'selected' : ''}" data-action="pick-away-action" data-aid="__extract__">
          <strong style="color:var(--emerald);font-size:12px;">🛸 EMERGENCY AIRLOCK EXTRACTION (RETURN TO FLAGSHIP)</strong>
          <span style="font-size:11px;color:#a7f3d0;">Extract away team safely right now, keeping all salvage recovered so far (${aw.lootLog.length ? aw.lootLog.join(', ') : 'No losses'}).</span>
        </button>
      `, `
        ${aw.selActionId ? `<button data-action="clear-away-action">✕ CANCEL</button><button data-action="confirm-away-action" class="btn-gold">⚡ EXECUTE ORDER</button>` : '<span style="font-size:11px;color:var(--muted);">Select an action to preview before executing.</span>'}
      `);

      this.startAwayCanvasLoop();
    },

    startAwayCanvasLoop() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      const step = (now) => {
        const cv = document.getElementById('away-anim-canvas');
        const aw = this.away;
        if (!cv || !cv.isConnected || !aw || document.getElementById('modal-host').classList.contains('hidden')) return;
        const ctx = cv.getContext('2d');
        const w = cv.width, h = cv.height;
        const t = now * 0.001;
        const room = aw.mission.rooms[aw.roomIdx];
        const img = SB.getImg(room.artId);

        ctx.fillStyle = '#040915'; ctx.fillRect(0, 0, w, h);
        if (img && img.complete) ctx.drawImage(img, 0, 0, w, h);

        /* Sweeping Tactical Flashlight Cone & Fog-of-War Vignette */
        const beamX = w * 0.52 + Math.sin(t * 1.15) * (w * 0.24);
        const beamY = h * 0.54 + Math.cos(t * 0.85) * 28;
        ctx.fillStyle = 'rgba(2, 6, 16, 0.54)';
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(70, h * 0.65, 8, beamX, beamY, 185);
        fg.addColorStop(0, 'rgba(186, 230, 253, 0.34)');
        fg.addColorStop(0.6, 'rgba(56, 189, 248, 0.14)');
        fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(54, h * 0.65);
        ctx.lineTo(beamX - 95, beamY - 95);
        ctx.lineTo(beamX + 120, beamY + 95);
        ctx.closePath(); ctx.fill();

        /* Zero-G Sparks & Dust Motes */
        for (let i = 0; i < 16; i++) {
          const px = ((i * 97 + Math.floor(t * 28 * (1 + (i % 3) * 0.3))) % w);
          const py = ((i * 53 + Math.sin(t * 2 + i) * 18 + h) % h);
          ctx.fillStyle = i % 4 === 0 ? 'rgba(251,146,60,0.8)' : 'rgba(125,211,252,0.45)';
          ctx.fillRect(px, py, i % 4 === 0 ? 3 : 2, 2);
        }
        ctx.restore();

        /* Room Progression Blueprint Nodes (Top Overlay) */
        const total = aw.mission.rooms.length;
        ctx.fillStyle = 'rgba(5, 11, 24, 0.82)';
        ctx.fillRect(14, 10, 230, 28);
        for (let i = 0; i < total; i++) {
          const nx = 36 + i * 68, ny = 24;
          if (i < total - 1) {
            ctx.strokeStyle = i < aw.roomIdx ? '#34d399' : 'rgba(148,163,184,0.4)';
            ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(nx + 10, ny); ctx.lineTo(nx + 58, ny); ctx.stroke();
          }
          ctx.fillStyle = i === aw.roomIdx ? '#fbbf24' : i < aw.roomIdx ? '#34d399' : '#1e293b';
          ctx.beginPath(); ctx.arc(nx, ny, i === aw.roomIdx ? 7 + Math.sin(t * 6) * 1.5 : 6, 0, Math.PI * 2); ctx.fill();
        }

        /* Animated Sliding Airlock Blast Doors on Room Entry */
        if (aw.airlockAnim > 0.01) {
          aw.airlockAnim = Math.max(0, aw.airlockAnim - 0.032);
          const doorW = (w * 0.52) * aw.airlockAnim;
          ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
          ctx.fillRect(0, 0, doorW, h); ctx.strokeRect(0, 0, doorW, h);
          ctx.fillRect(w - doorW, 0, doorW, h); ctx.strokeRect(w - doorW, 0, doorW, h);
          ctx.fillStyle = `rgba(226, 232, 240, ${aw.airlockAnim * 0.35})`;
          ctx.fillRect(w * 0.35, 0, w * 0.3, h);
        }

        this.rafId = requestAnimationFrame(step);
      };
      this.rafId = requestAnimationFrame(step);
    },

    executeAwayAction() {
      const aw = this.away, r = SB.run;
      if (!aw || !r || !aw.selActionId) return;
      if (aw.selActionId === '__extract__') {
        SB.Audio.playSfx('airlock');
        SB.openModal(`SHUTTLE DOCKED // ${aw.mission.title}`, `
          <div class="card-box" style="border-color:var(--emerald);">
            <strong style="color:var(--emerald);">AWAY TEAM EXTRACTED SAFELY</strong>
            <p style="font-size:12.5px;margin-top:6px;color:#e2e8f0;">Recovered Salvage: ${aw.lootLog.length ? aw.lootLog.join(' • ') : 'Team returned intact.'}</p>
          </div>
        `, `<button data-action="close-modal" class="btn-cyan">RETURN TO STAR CHART →</button>`);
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
      if (gained.length) aw.lootLog.push(...gained);

      if (aw.squadHp <= 0) {
        r.hull = Math.max(1, r.hull - 7);
        r.morale = Math.max(10, r.morale - 8);
        this.applyEffects({ trust: { [aw.leaderId]: -8 } });
        SB.openModal(`EMERGENCY MED-EVAC // ${aw.mission.title}`, `
          <p style="font-size:12.5px;color:#fecdd3;line-height:1.5;">Breaching squads took critical suit damage during extraction (-7 Flagship Hull, -8% Morale). Salvage retained: ${aw.lootLog.join(' • ') || 'None'}.</p>
        `, `<button data-action="close-modal" class="btn-red">UNDOCK SHUTTLE</button>`);
        return;
      }

      if (fx.complete || aw.roomIdx >= aw.mission.rooms.length - 1) {
        this.applyEffects({ trust: { [aw.leaderId]: 6 } });
        SB.openModal(`DERELICT CLEARED // ${aw.mission.title}`, `
          <div class="card-box" style="border-color:var(--gold);">
            <strong style="color:var(--gold);font-size:13.5px;">MISSION ACCOMPLISHED (+6 LEADER TRUST)</strong>
            <p style="font-size:12.5px;margin-top:6px;line-height:1.5;color:#e2e8f0;">Total Recovered: ${aw.lootLog.length ? aw.lootLog.join(' • ') : 'Compartments secured.'}</p>
          </div>
        `, `<button data-action="close-modal" class="btn-gold">🚀 RETURN TO EXODUS CONVOY</button>`);
        return;
      }

      aw.roomIdx = typeof fx.next === 'number' ? fx.next : aw.roomIdx + 1;
      aw.airlockAnim = 1.0;
      aw.selActionId = null;
      this.renderAwayRoomModal();
    },

    /* ====================================================================
       C. 3KM FLAGSHIP INTERIOR CUTAWAY & LOWER-DECK SIDE QUESTS
       ==================================================================== */
    openFlagshipInterior() {
      if (!SB.run) return;
      this.flagship.selChoiceId = null;
      this.renderFlagshipModal();
    },

    getDeckQuest(deckKey) {
      const r = SB.run;
      if (SB.story && Array.isArray(SB.story.nodes)) {
        const custom = SB.story.nodes.find(n =>
          n.type === 'ship_interior' &&
          !r.flags['done_' + n.id] &&
          ((n.deckKey && n.deckKey === deckKey) || (n.artId && n.artId.includes(deckKey))) &&
          this.meetsRequires(n.requires)
        );
        if (custom) return this.normalizeStoryNode(custom);
      }
      const b = BUILTIN_INTERIOR_QUESTS[deckKey];
      return (b && !r.flags['done_' + b.id]) ? this.normalizeStoryNode(b) : null;
    },

    renderFlagshipModal() {
      const r = SB.run;
      if (!r) return;
      const dk = this.flagship.deckKey || 'bridge';
      const decks = [
        { k: 'bridge', label: '01 • BRIDGE', x: 0.56, y: 0.30, art: 'deck_bridge' },
        { k: 'cryo', label: '02 • CRYO-VAULT 07', x: 0.42, y: 0.52, art: 'deck_cryo' },
        { k: 'engineering', label: '03 • SPINAL FOUNDRY', x: 0.72, y: 0.48, art: 'deck_engineering' },
        { k: 'hold00', label: '04 • SEALED HOLD 00', x: 0.28, y: 0.66, art: 'deck_hold00' }
      ];
      const curDeck = decks.find(d => d.k === dk) || decks[0];
      const quest = this.getDeckQuest(dk);
      const sel = quest ? quest.choices.find(c => c.id === this.flagship.selChoiceId) : null;

      const facHtml = `<div class="pill-row" style="margin-top:6px;">
        <span class="pill">🏴‍☠️ SYNDICATE REP: ${r.factions.syndicate || 0}</span>
        <span class="pill">🔮 VOID CHOIR REP: ${r.factions.choir || 0}</span>
        <span class="pill">⚓ SOLARIUS NAVY REP: ${r.factions.navy || 0}</span>
      </div>`;

      const questHtml = quest ? `
        <div class="card-box" style="margin-top:10px;border-color:var(--gold);">
          <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">
            <img src="${SB.getImg(quest.artId || curDeck.art).src}" style="width:170px;height:96px;object-fit:cover;border-radius:8px;border:1px solid var(--border);">
            <div style="flex:1;min-width:220px;">
              <strong style="color:var(--gold);font-size:13px;">🚨 INTERNAL ALERT // ${quest.title}</strong>
              <p style="font-size:12px;color:#e2e8f0;margin-top:4px;line-height:1.45;">${quest.text}</p>
            </div>
          </div>
          ${quest.choices.filter(c => this.meetsRequires(c.requires)).map(ch => `
            <button class="choice-btn ${sel && sel.id === ch.id ? 'selected' : ''}" data-action="pick-deck-choice" data-cid="${ch.id}">
              <strong style="color:${sel && sel.id === ch.id ? 'var(--gold)' : '#f8fafc'};font-size:12px;">▸ ${ch.label}</strong>
              <span style="font-size:11px;color:var(--cyan);">${ch.preview}</span>
            </button>
          `).join('')}
        </div>` : `
        <div class="card-box" style="margin-top:10px;">
          <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
            <img src="${SB.getImg(curDeck.art).src}" style="width:160px;height:90px;object-fit:cover;border-radius:8px;border:1px solid var(--border);">
            <div style="flex:1;">
              <strong style="color:var(--cyan);font-size:13px;">${curDeck.label} — ALL SYSTEMS NOMINAL</strong>
              <p style="font-size:12px;color:var(--muted);margin-top:4px;">Sector deck incident resolved. Check adjacent compartments along the 3km hull cutaway above or continue convoy navigation.</p>
              ${facHtml}
            </div>
          </div>
        </div>`;

      SB.openModal(`3.2KM FLAGSHIP STRUCTURAL CUTAWAY // ${r.shipName.toUpperCase()}`, `
        <canvas id="cutaway-canvas" width="700" height="175" style="width:100%;height:145px;background:#040a18;border-radius:10px;border:1px solid var(--border);display:block;margin-bottom:8px;"></canvas>
        <div class="pill-row">
          ${decks.map(d => {
            const hasQ = !!this.getDeckQuest(d.k);
            return `<button data-action="switch-ship-deck" data-deck="${d.k}" class="${d.k === dk ? 'btn-gold' : hasQ ? 'btn-cyan' : ''}">${d.label}${hasQ ? ' (!)' : ' ✓'}</button>`;
          }).join('')}
        </div>
        ${questHtml}
      `, `
        ${sel ? `<button data-action="confirm-deck-choice" class="btn-gold">✅ AUTHORIZE DECK ORDER</button>` : '<span></span>'}
        <button data-action="close-modal" class="btn-cyan">RETURN TO BRIDGE CHART</button>
      `);

      /* Draw 3km Cutaway Hull Silhouette + Deck Beacons */
      const cv = document.getElementById('cutaway-canvas');
      if (cv) {
        const ctx = cv.getContext('2d');
        const img = SB.getImg(r.sprite);
        ctx.fillStyle = '#040917'; ctx.fillRect(0, 0, 700, 175);
        ctx.strokeStyle = 'rgba(56,189,248,0.12)';
        for (let gx = 0; gx < 700; gx += 35) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, 175); ctx.stroke(); }
        if (img && img.complete) {
          ctx.globalAlpha = 0.85;
          ctx.drawImage(img, 95, 10, 510, 155);
          ctx.globalAlpha = 1;
        }
        decks.forEach(d => {
          const px = 95 + d.x * 510, py = 10 + d.y * 155;
          const active = d.k === dk, hasQ = !!this.getDeckQuest(d.k);
          ctx.strokeStyle = active ? '#fbbf24' : hasQ ? '#f43f5e' : '#34d399';
          ctx.fillStyle = active ? 'rgba(251,191,36,0.35)' : 'rgba(9,18,36,0.85)';
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(px, py, active ? 13 : 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#f8fafc'; ctx.font = '700 10px -apple-system, sans-serif';
          ctx.fillText(d.label.split('•')[1].trim(), px + 16, py + 4);
        });
      }
    },

    confirmFlagshipChoice() {
      const r = SB.run;
      const quest = this.getDeckQuest(this.flagship.deckKey);
      if (!r || !quest || !this.flagship.selChoiceId) return;
      const ch = quest.choices.find(c => c.id === this.flagship.selChoiceId);
      if (!ch) return;
      SB.Audio.playSfx('confirm');
      r.flags['done_' + quest.id] = true;
      r.shipAlertReady = ['bridge', 'cryo', 'engineering', 'hold00'].some(k => !!this.getDeckQuest(k));
      this.applyEffects(ch.fx);
      this.flagship.selChoiceId = null;
      this.renderFlagshipModal();
    },

    /* ====================================================================
       D. ORBITAL DRYDOCK (REPAIR, SIDE-BY-SIDE CARD+ UPGRADE, FUEL)
       ==================================================================== */
    openDrydock() {
      this.drydock = { tab: 'repair', selCardIdx: -1 };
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
          <p style="font-size:12.5px;color:#e2e8f0;margin-top:6px;">Synthesize <strong>+2 ⛽ Hyper-Fuel</strong> (${r.fuel} &rarr; ${r.fuel + 2}) and grant <strong>+8% Fleet Morale</strong>.</p>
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
            <div class="card-box" style="border-color:var(--emerald);background:rgba(6,54,40,0.45);">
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
        <img class="scene-plate" src="${SB.getImg('deck_engineering').src}" alt="Orbital Drydock">
        <div class="pill-row" style="margin-bottom:10px;">
          <button data-action="drydock-tab" data-tab="repair" class="${tab === 'repair' ? 'btn-gold' : ''}">🔧 REPAIR HULL (+32%)</button>
          <button data-action="drydock-tab" data-tab="upgrade" class="${tab === 'upgrade' ? 'btn-gold' : ''}">⚡ UPGRADE ARMAMENT (+)</button>
          <button data-action="drydock-tab" data-tab="refuel" class="${tab === 'refuel' ? 'btn-gold' : ''}">⛽ REFINE +2 FUEL &amp; MORALE</button>
        </div>
        ${body}
      `, `
        <button data-action="close-modal">UNDOCK WITHOUT SERVICE</button>
        <button data-action="confirm-drydock" class="btn-emerald" ${!canConfirm ? 'disabled' : ''}>✅ CONFIRM DRYDOCK WORK ORDER</button>
      `);
    },

    confirmDrydockService() {
      const r = SB.run;
      if (!r) return;
      SB.Audio.playSfx('confirm');
      if (this.drydock.tab === 'repair') {
        const healAmt = Math.max(12, Math.round(r.maxHull * 0.32));
        r.hull = Math.min(r.maxHull, r.hull + healAmt);
      } else if (this.drydock.tab === 'refuel') {
        r.fuel += 2; r.morale = Math.min(100, r.morale + 8);
      } else if (this.drydock.tab === 'upgrade' && this.drydock.selCardIdx >= 0) {
        const cid = r.deck[this.drydock.selCardIdx];
        if (cid && !cid.endsWith('+')) r.deck[this.drydock.selCardIdx] = cid + '+';
      }
      SB.saveAll();
      SB.renderConvoyHUD();
      SB.closeModal();
    },

    /* ====================================================================
       E. SYNDICATE BLACK MARKET (TWO-STEP PREVIEW PURCHASE & HULL PURGE)
       ==================================================================== */
    openBlackMarket() {
      const r = SB.run;
      if (!r) return;
      const cards = SB.Data.draftRewardCards(r.shipId, 4).map(cid => {
        const c = SB.Data.getCard(cid, r);
        const price = c.rarity === 'rare' ? 115 : c.rarity === 'uncommon' ? 75 : 50;
        return { kind: 'card', id: cid, name: c.name, price, desc: `${c.cost}⚡ ${c.type.toUpperCase()}${c.mount ? ' [' + c.mount + ']' : ''} — ${c.desc}`, art: c.art, sold: false };
      });
      const subs = SB.Data.draftSubsystems(r.subsystems, 2, false).map(s => ({
        kind: 'subsys', id: s.id, name: `${s.icon} ${s.name}`, price: s.price || 145, desc: s.desc, sold: false
      }));
      const util = [
        { kind: 'fuel', id: 'fuel_pack', name: '⛽ +2 Hyper-Deuterium Fuel Cells', price: 42, desc: 'Adds +2 Hyper-Fuel for Convoy Star Chart jumps.', sold: false },
        { kind: 'purge', id: 'hull_purge', name: '🔥 Strip / Purge 1 Card From Deck', price: 60, desc: 'Permanently unbolts 1 selected card from your Flagship Deck.', sold: false, purgeIdx: 0 }
      ];
      this.market = { items: [...cards, ...subs, ...util], selIdx: -1, purgeCardIdx: 0 };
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
        const purgePicker = sel.kind === 'purge' ? `<div class="pill-row" style="margin-top:8px;">${r.deck.map((cid, i) =>
          `<button data-action="pick-purge-target" data-idx="${i}" class="${mk.purgeCardIdx === i ? 'btn-red' : ''}">${SB.Data.getCard(cid, r).name}</button>`
        ).join('')}</div>` : '';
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
        <button data-action="close-modal" class="btn-cyan">UNDOCK FROM MARKET →</button>
        ${sel && !sel.sold && r.credits >= priceOf(sel) ? `<button data-action="confirm-market-buy" class="btn-gold">💳 CONFIRM PURCHASE (${priceOf(sel)} CR)</button>` : ''}
      `);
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

    /* ====================================================================
       F. MULTI-ENDING DYSON CORE VICTORY EPILOGUE
       ==================================================================== */
    openVictoryEpilogue() {
      const r = SB.run;
      if (!r) return;
      const sable = r.crew.find(c => c.id === 'sable');
      const kael = r.crew.find(c => c.id === 'kael');

      let endingTitle = 'ENDING I // THE IRON EXODUS';
      let endingBody = `Your 3km Flagship punched straight through ARCHON-ZERO's Dyson Core defenses, holding open the interstellar jump aperture long enough for <strong>${r.souls} Cryo-Souls</strong> to escape Solarius's collapse.`;
      if (r.flags.sable_ethics_restored && sable && sable.trust >= 75) {
        endingTitle = 'TRUE ENDING // THE SABLE-ARCHON SYNTHESIS';
        endingBody = `With Sealed Hold 00 unlocked and SABLE-9's pre-cull ethics partition restored, SABLE-9 bridged directly into ARCHON-ZERO's stellar cradle—stabilizing the Dyson mirrors to shield both your <strong>${r.souls} Cryo-Souls</strong> and the surviving rim colonies High Admiralty left behind.`;
      } else if (r.flags.order00_broadcast || (kael && kael.trust >= 80)) {
        endingTitle = 'ENDING II // THE MUTINEER\'S REPUBLIC';
        endingBody = `Broadcasting irrefutable proof of Admiralty Order 00 shattered the blockade from within. Defected Solarius Navy line-captains joined Cmdr. Kael's vanguard, escorting <strong>${r.souls} Cryo-Souls</strong> into an independent frontier republic.`;
      }

      const logLine = `${endingTitle} (Loop ${SB.state.archive.loops}): ${r.shipName} saved ${r.souls} Cryo-Souls.`;
      if (!SB.state.archive.unlockedLogs.includes(logLine)) SB.state.archive.unlockedLogs.push(logLine);
      const crewSummary = r.crew.map(c => `<li><strong>${c.name}</strong> (${c.role}) — Final Trust: ${c.trust}/100 (${c.cardState.toUpperCase()})</li>`).join('');

      SB.run = null;
      SB.saveAll();
      SB.openModal('SOLARIUS EXODUS COMPLETE // TACHYON ARCHIVE SEALED', `
        <img class="scene-plate" src="${SB.getImg('bg_act3').src}" alt="Dyson Core">
        <h3 style="color:var(--gold);margin-bottom:6px;">${endingTitle}</h3>
        <p style="font-size:13px;line-height:1.52;color:#e2e8f0;margin-bottom:10px;">${endingBody}</p>
        <div class="card-box">
          <strong style="font-size:12px;color:var(--cyan);">BRIDGE OFFICER FATES</strong>
          <ul style="font-size:12px;color:#cbd5e1;margin:6px 0 0 18px;line-height:1.5;">${crewSummary}</ul>
        </div>
      `, `<button data-action="defeat-reset" class="btn-gold">🏆 RETURN TO COMMAND PROFILES</button>`);
    }
  };

  /* PULSE THE FLAGSHIP DECKS BUTTON WHEN AN INTERNAL ALERT IS ACTIVE */
  if (typeof SB.renderConvoyHUD === 'function') {
    const origHUD = SB.renderConvoyHUD.bind(SB);
    SB.renderConvoyHUD = function() {
      origHUD();
      const btn = document.querySelector('[data-action="open-flagship"]');
      if (btn && SB.run) {
        const hasAny = ['bridge', 'cryo', 'engineering', 'hold00'].some(k => !!Missions.getDeckQuest(k));
        btn.textContent = hasAny && SB.run.shipAlertReady ? '🚨 FLAGSHIP DECKS (!)' : '🚀 FLAGSHIP DECKS';
      }
    };
  }

  /* REGISTER ALL DELEGATED MISSION, AWAY-TEAM, DRYDOCK & MARKET ACTIONS */
  if (typeof SB.registerActions === 'function') {
    SB.registerActions({
      'pick-event-choice': (b) => { SB.Audio.playSfx('ui'); Missions.selChoiceId = b.getAttribute('data-cid'); Missions.renderAnomalyModal(); },
      'clear-event-choice': () => { Missions.selChoiceId = null; Missions.renderAnomalyModal(); },
      'confirm-event-choice': () => Missions.confirmAnomalyChoice(),

      'pick-away-leader': (b) => { if (Missions.away) { SB.Audio.playSfx('ui'); Missions.away.leaderId = b.getAttribute('data-crew'); Missions.renderAwayDispatchModal(); } },
      'launch-away-team': () => { if (Missions.away) { SB.Audio.playSfx('airlock'); Missions.away.airlockAnim = 1.0; Missions.renderAwayRoomModal(); } },
      'pick-away-action': (b) => { if (Missions.away) { SB.Audio.playSfx('ui'); Missions.away.selActionId = b.getAttribute('data-aid'); Missions.renderAwayRoomModal(); } },
      'clear-away-action': () => { if (Missions.away) { Missions.away.selActionId = null; Missions.renderAwayRoomModal(); } },
      'confirm-away-action': () => Missions.executeAwayAction(),

      'switch-ship-deck': (b) => { SB.Audio.playSfx('ui'); Missions.flagship.deckKey = b.getAttribute('data-deck'); Missions.flagship.selChoiceId = null; Missions.renderFlagshipModal(); },
      'pick-deck-choice': (b) => { SB.Audio.playSfx('ui'); Missions.flagship.selChoiceId = b.getAttribute('data-cid'); Missions.renderFlagshipModal(); },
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