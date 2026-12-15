/* STARBREAKER: VOID RUN — MODULE 4 (v3.0): TURBOLIFT FLAGSHIP DECKS, ANIMATED AWAY MISSIONS, CUTSCENE STORY WEB, DRYDOCK & MARKET */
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

  /* Helper: Expression-synced character portrait ID (same person across neutral / loyal / defiant) */
  function portraitIdFor(officer) {
    if (!officer) return 'crew_kael_neutral';
    if (typeof SB.getCrewPortraitId === 'function') return SB.getCrewPortraitId(officer);
    const mood = officer.trust >= 78 ? 'loyal' : officer.trust <= 35 ? 'defiant' : 'neutral';
    return (officer.portraits && officer.portraits[mood]) || officer.portrait || ('crew_' + officer.id + '_neutral');
  }

  function moodBadgeFor(officer) {
    if (!officer) return '<span class="pill">COMMS</span>';
    if (officer.trust >= 80 || officer.cardState === 'evolved') return '<span class="pill ok">★ LOYAL (CARDS EVOLVED)</span>';
    if (officer.trust <= 30 || officer.cardState === 'corrupted') return '<span class="pill danger">⚠ DEFIANT (CARDS FRACTURED)</span>';
    const toEvolve = Math.max(1, 80 - officer.trust);
    return `<span class="pill">TRUST ${officer.trust}/100 (+${toEvolve} TO ★ EVOLVE)</span>`;
  }

  /* =========================================================================
     1. BUILT-IN "THE SOLARIUS CULL" ANOMALIES (MERGED WITH starbreaker_story.json)
     ========================================================================= */
  const BUILTIN_ANOMALIES = [
    {
      id: 'anom_transport04_beacon', type: 'anomaly', act: 1,
      title: 'GHOST TRANSPONDER // CONVOY ARK-04',
      artId: 'bg_act1', speaker: 'kael', cinematicIntro: true,
      text: 'A civilian Solarius transponder pings from an asteroid trench—Registry ARK-04, the transport where Cmdr. Kael\'s daughter was manifested. Closer scans reveal Admiralty munitions radiation leaking from its "sleeper" holds and a Syndicate salvage corvette closing in.',
      choices: [
        {
          id: 'secure_logs', label: 'Cover Kael\'s shuttle to recover Ark-04\'s flight manifest',
          preview: '-1 ⛽ Fuel • +14 Cmdr. Kael Trust • Unlocks Flagship Foundry Quest & Black-Box Log',
          fx: {
            fuel: -1, trust: { kael: 14 }, setFlags: { ark04_manifest: true },
            log: 'LOG-ARK04: Transport 04 carried zero cryo-pods—its bays were ballasted with Dyson stellar-destabilizer warheads.',
            cutscene: {
              chyron: 'ARK-04 FLIGHT RECORDER RECOVERED',
              speaker: 'CMDR. VANCE KAEL',
              crewId: 'kael',
              bg: 'cutscene_exodus',
              text: 'Empty racks, Commander... Not a single civilian pod was ever loaded onto Ark-04. High Admiralty falsified my daughter\'s manifest to haul stellar warheads—and those same serial numbers are sitting inside our own lower decks.'
            }
          }
        },
        {
          id: 'strip_ordnance', label: 'Strip the military torpedo pods before the Syndicate arrives',
          preview: '+45 Credits • Install Admiralty Siege Torpedo • -12 Cmdr. Kael Trust',
          fx: { credits: 45, addCard: 'cap_navy_torp', trust: { kael: -12 } }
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
      artId: 'bg_act1', speaker: 'saba', cinematicIntro: true,
      text: 'Three hundred civilian sleeper pods drift dark on reserve batteries ahead of the Archon Purge Wave. Dr. Saba Venn pleads to splice our hyper-fuel reserves into their tow tug; Cmdr. Kael warns the added mass will strain hull plating.',
      choices: [
        {
          id: 'tow_pods', label: 'Transfer fuel cells and tow all 300 sleeper pods into our convoy',
          preview: '-1 ⛽ Fuel • +300 🧬 Cryo-Souls • +14 Dr. Saba Trust • +8% Morale',
          fx: { fuel: -1, souls: 300, morale: 8, trust: { saba: 14 } }
        },
        {
          id: 'siphon_barge', label: 'Siphon their remaining reactor coolant and leave the barge dark',
          preview: '+2 ⛽ Fuel • +35 Credits • -18 Dr. Saba Trust • -10% Morale',
          fx: {
            fuel: 2, credits: 35, morale: -10, trust: { saba: -18 }, setFlags: { abandoned_bellwether: true },
            cutscene: {
              chyron: 'CRYO-BARGE BELLWETHER LEFT ADRIFT',
              speaker: 'DR. SABA VENN',
              crewId: 'saba',
              bg: 'deck_cryo',
              text: 'Three hundred sleeping families, Commander—and we took their last coolant cells. Don\'t ask my surgical team to call this survival.'
            }
          }
        },
        {
          id: 'tachyon_vector', label: '[TACHYON LOOP MEMORY] Transmit safe nebula coordinates from Loop Archive',
          requires: { minLoop: 2 },
          preview: 'Requires Loop 2+ • +220 🧬 Cryo-Souls • +10 Dr. Saba Trust • +8 SABLE-9 Trust (Zero Fuel Cost!)',
          fx: { souls: 220, trust: { saba: 10, sable: 8 }, morale: 6 }
        }
      ]
    },
    {
      id: 'anom_remnant_hospital', type: 'anomaly', act: 1,
      title: 'SOLARIUS HOSPITAL TUG "MERCY\'S WAKE"',
      artId: 'bg_act1', speaker: 'saba',
      text: 'A battered Navy medical tender hails your flagship on emergency treaty channels. Their reactor containment is cracking, but their automated nanite bays still hold grade-A hull sealant and surgical stabilizers.',
      choices: [
        {
          id: 'dock_assist', label: 'Dispatch engineers to stabilize their containment core',
          preview: 'Repair +12 Flagship Hull HP • +10 Solarius Navy Rep • +8 Dr. Saba Trust',
          fx: { hull: 12, rep: { navy: 10 }, trust: { saba: 8 } }
        },
        {
          id: 'trade_nanites', label: 'Purchase their surplus Hull Nanite Sealant card (-25 CR)',
          preview: '-25 Credits • Install Hull Nanite Sealant+ into Flagship Deck',
          fx: { credits: -25, addCard: 'n_nanite_patch+' }
        },
        {
          id: 'commandeer_fuel', label: 'Commandeer their military deuterium cells under Exodus Martial Law',
          preview: '+2 ⛽ Fuel • -12 Solarius Navy Rep • -10 Dr. Saba Trust • +5 Cmdr. Kael Trust',
          fx: { fuel: 2, rep: { navy: -12 }, trust: { saba: -10, kael: 5 } }
        }
      ]
    },
    {
      id: 'anom_choir_reliquary', type: 'anomaly', act: 2,
      title: 'VOID CHOIR HARMONIC SANCTUARY',
      artId: 'bg_act2', speaker: 'sable', cinematicIntro: true,
      text: 'A cathedral-ship of the Void Choir broadcasts a tachyon carrier wave that resonates with SABLE-9\'s severed sub-mind. Their Cantor offers to attune your reactor—if you share Admiralty targeting telemetry.',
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
      id: 'anom_tachyon_buoy', type: 'anomaly', act: 2,
      title: 'FRACTURED TACHYON TELEMETRY BUOY',
      artId: 'bg_act2', speaker: 'sable',
      text: 'A burned-out transponder carrying YOUR flagship\'s hull registry drifts amid crystallized debris—an echo from a failed timeline where your convoy was cornered at the Dyson gate.',
      choices: [
        {
          id: 'merge_echo', label: 'Download combat firing solutions from your past-loop wreckage',
          preview: 'Upgrade 1 Random Card in Deck (+) • +8 SABLE-9 Trust • Unlock Black-Box Log',
          fx: { upgradeRandom: 'any', trust: { sable: 8 }, log: 'LOG-ECHO: Telemetry recovered from a prior hull signature proves our Tachyon Black-Box physically bridges collapsed timelines.' }
        },
        {
          id: 'salvage_hull_plates', label: 'Cut intact zero-kelvin armor plates off the phantom wreck',
          preview: '+6 Max Hull HP • Repair +10 Hull HP • +25 Credits',
          fx: { maxHull: 6, hull: 10, credits: 25 }
        }
      ]
    },
    {
      id: 'anom_admiralty_blackbox', type: 'anomaly', act: 3,
      title: 'DYSON PERIMETER // ADMIRALTY GRAVEYARD',
      artId: 'bg_act3', speaker: 'sable', cinematicIntro: true,
      text: 'Dozens of scuttled Solarius Navy dreadnoughts ring the Dyson aperture—fired upon by their own command titan before ARCHON-ZERO ever activated. An encrypted tight-beam requests Admiralty Override Clearance.',
      choices: [
        {
          id: 'upload_cull_proof', label: 'Broadcast proof of Admiralty Order 00 across all fleet frequencies',
          requires: { flags: ['hold00_unsealed'] },
          preview: 'Requires Sealed Hold 00 Unsealed • +25 Solarius Navy Rep • +12 All Crew Trust • +15% Morale',
          fx: {
            rep: { navy: 25 }, morale: 15, trust: { kael: 12, saba: 12, sable: 12 }, setFlags: { order00_broadcast: true },
            cutscene: {
              chyron: 'ALL-FLEET BROADCAST // ORDER 00 EXPOSED',
              speaker: 'CMDR. VANCE KAEL',
              crewId: 'kael',
              bg: 'bg_act3',
              text: 'Surviving Navy captains are breaking off from the blockade across the sector! They finally know High Admiralty ordered the cull—and they\'re clearing a lane for our sleeper pods.'
            }
          }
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

  /* =========================================================================
     2. 3.2KM FLAGSHIP INTERIOR DECK QUESTS (MULTI-STAGE ACROSS ACTS 1-3)
     ========================================================================= */
  const BUILTIN_INTERIOR_QUESTS = [
    /* DECK 01: BRIDGE */
    {
      id: 'int_bridge_tensions', deckKey: 'bridge', minAct: 1,
      title: 'BRIDGE DECK 01 // CONVOY RATION & CAPACITOR COUNCIL',
      artId: 'deck_bridge', speaker: 'kael',
      text: 'Tension crackles across the holographic convoy table. Lower-deck mechanics demand full thermal rations while Cmdr. Kael insists on diverting reactor bleed to dorsal weapon capacitors.',
      choices: [
        { id: 'favor_weapons', label: 'Authorize Kael\'s Weapon Capacitor Priority', preview: '+10 Cmdr. Kael Trust • -8 Dr. Saba Trust • Upgrade 1 Random Weapon Card (+)!', fx: { trust: { kael: 10, saba: -8 }, upgradeRandom: 'weapon' } },
        { id: 'favor_lowerdecks', label: 'Approve Dr. Saba\'s Lower-Deck Thermal Allocation', preview: '+10 Dr. Saba Trust • +10% Fleet Morale • Repair +10 Flagship Hull', fx: { trust: { saba: 10 }, morale: 10, hull: 10 } },
        { id: 'sable_optimize', label: 'Task SABLE-9 with predictive reactor load-balancing', preview: '+10 SABLE-9 Trust • +1 ⛽ Hyper-Fuel refined from waste heat', fx: { trust: { sable: 10 }, fuel: 1 } }
      ]
    },
    {
      id: 'int_bridge_ark_mutiny', deckKey: 'bridge', minAct: 2,
      title: 'BRIDGE DECK 01 // TOW-ARK 09 BREAKAWAY THREAT',
      artId: 'deck_bridge', speaker: 'kael',
      text: 'Captains aboard Civilian Tow-Ark 09 threaten to sever magnetic tow cables and hide in the Nebula Graveyard rather than push toward the Dyson Core blockade.',
      choices: [
        { id: 'share_archive', label: 'Open Bridge Tactical Holograms and share full sensor truth', preview: '+8 All Bridge Officer Trust • +10% Morale • +80 🧬 Cryo-Souls transferred safely', fx: { trust: { kael: 8, saba: 8, sable: 8 }, morale: 10, souls: 80 } },
        { id: 'lock_clamps', label: 'Remotely lock magnetic tow clamps under martial command', preview: '+1 ⛽ Fuel conserved • +6 Cmdr. Kael Trust • -10 Dr. Saba Trust • -6% Morale', fx: { fuel: 1, trust: { kael: 6, saba: -10 }, morale: -6 } }
      ]
    },

    /* DECK 02: CRYO-VAULT 07 */
    {
      id: 'int_cryo_dejavu', deckKey: 'cryo', minAct: 1,
      title: 'LOWER DECK 14 // CRYO-VAULT 07 TACHYON ECHOES',
      artId: 'deck_cryo', speaker: 'saba',
      text: 'Frost curls across 1,200 armored sleeper alcoves. Dr. Saba Venn displays EEG scans of waking watch-standers: "Commander, their synapses show memories of our ship burning in sectors we haven\'t entered yet. Your Tachyon Black-Box is leaking backward into human minds."',
      choices: [
        {
          id: 'confide_saba', label: 'Confide the truth of the Tachyon Black-Box loops to Dr. Saba',
          preview: '+16 Dr. Saba Trust (Pushes Saba toward ★ Loyal Card Evolution!) • Unlock Archive Log',
          fx: {
            trust: { saba: 16 }, setFlags: { saba_knows_loop: true },
            log: 'LOG-CRYO07: Human neural pathways retain tachyon-loop impressions; Dr. Saba synthesized stabilizer serums for the bridge crew.'
          }
        },
        { id: 'dampen_vault', label: 'Install lead-lined tachyon baffles around Vault 07 (-30 CR)', preview: '-30 Credits • +8% Morale • +120 🧬 Cryo-Souls stabilized from deep-freeze', fx: { credits: -30, morale: 8, souls: 120 } }
      ]
    },
    {
      id: 'int_cryo_coolant_surge', deckKey: 'cryo', minAct: 2,
      title: 'LOWER DECK 14 // VAULT 07 SUB-ZERO COOLANT RUPTURE',
      artId: 'deck_cryo', speaker: 'saba',
      text: 'Nebula radiation spikes have cracked Manifold B in Cryo-Vault 07. Liquid nitrogen fog floods the catwalks while Dr. Saba fights to keep sleeper pods from thawing prematurely.',
      choices: [
        { id: 'reroute_shields', label: 'Divert flagship auxiliary power to Vault 07 life-support', preview: '-5 Hull HP • +14 Dr. Saba Trust • Install Firewall Purge+ Card', fx: { hull: -5, trust: { saba: 14 }, addCard: 'n_cleanse+' } },
        { id: 'jettison_damaged', label: 'Seal Manifold B bulkheads to protect main reactor pressure', preview: '-60 🧬 Cryo-Souls • +35 Credits • -14 Dr. Saba Trust', fx: { souls: -60, credits: 35, trust: { saba: -14 } } }
      ]
    },

    /* DECK 03: SPINAL FOUNDRY */
    {
      id: 'int_eng_ordnance', deckKey: 'engineering', minAct: 1,
      title: 'SPINAL TRENCH 09 // MAGAZINE & HARDPOINT FOUNDRY',
      artId: 'deck_engineering', speaker: 'kael',
      text: 'Sparks cascade thirty meters down the 3-kilometer spinal capacitor rail. Cmdr. Kael inspects an Admiralty ordnance crate stamped with Transport 04 serial numbers inside our own lower magazine.',
      choices: [
        {
          id: 'retool_lance', label: 'Help Kael re-machine the Admiralty warheads into Flagship armament',
          preview: '+15 Cmdr. Kael Trust (Pushes Kael toward ★ Mutineer Evolution!) • Install Sabot Bunker-Buster+',
          fx: { trust: { kael: 15 }, addCard: 'v_piercer+', setFlags: { kael_mutineer: true } }
        },
        { id: 'reinforce_keel', label: 'Melt the heavy ordnance casings into armored keel bulkheads', preview: '+8 Max Flagship Hull HP & Repair +10 Hull HP', fx: { maxHull: 8, hull: 10 } }
      ]
    },
    {
      id: 'int_eng_capacitor_forge', deckKey: 'engineering', minAct: 2,
      title: 'SPINAL TRENCH 09 // HYPER-CAPACITOR OVERCLOCK',
      artId: 'deck_engineering', speaker: 'kael',
      text: 'Foundry crews have aligned the flagship\'s primary magnetic rails. With one calibration cycle, we can permanently upgrade mounted deck hardware or refine surplus deuterium.',
      choices: [
        { id: 'forge_upgrade', label: 'Run high-energy hardpoint calibration across the weapon deck', preview: 'Upgrade 1 Random Card in Deck (+) & +8 Cmdr. Kael Trust', fx: { upgradeRandom: 'any', trust: { kael: 8 } } },
        { id: 'forge_fuel', label: ' Crack heavy slag isotopes into convoy hyper-deuterium', preview: '+2 ⛽ Hyper-Fuel & Repair +6 Hull HP', fx: { fuel: 2, hull: 6 } }
      ]
    },

    /* DECK 04: SEALED HOLD 00 */
    {
      id: 'int_hold00_probe', deckKey: 'hold00', minAct: 1,
      title: 'SUB-KEEL DECK 00 // TRIPLE-LOCKED ADMIRALTY VAULT',
      artId: 'deck_hold00', speaker: 'sable',
      text: 'Beneath the reactor keel sits Sub-Deck 00—welded shut under High Admiralty Omega Clearance before launch. SABLE-9 detects an active Archon quantum core humming behind three-meter blast doors.',
      choices: [
        {
          id: 'cut_outer_seal', label: 'Authorize SABLE-9 and Kael to slice the outer biometriclocks',
          preview: '+10 SABLE-9 Trust • +6 Cmdr. Kael Trust • Prepares Hold 00 Core Unsealing!',
          fx: { trust: { sable: 10, kael: 6 }, setFlags: { hold00_outer_cut: true }, log: 'LOG-HOLD00-A: Outer blast doors breached. An untouched pre-collapse Archon ethics monolith sits wired into our flagship keel.' }
        },
        {
          id: 'tap_power_bleed', label: 'Leave the vault sealed for now and siphon its zero-point power bleed',
          preview: '+40 Credits • +1 ⛽ Hyper-Fuel',
          fx: { credits: 40, fuel: 1 }
        }
      ]
    },
    {
      id: 'int_hold00_seal', deckKey: 'hold00', minAct: 1,
      requires: { flags: ['hold00_outer_cut'] },
      title: 'SUB-KEEL DECK 00 // THE OBSIDIAN MONOLITH (ORDER 00)',
      artId: 'deck_hold00', speaker: 'sable',
      text: 'Inside Hold 00 stands an obsidian Archon memory monolith. SABLE-9 connects an optical uplink: "Commander, my deleted ethics partition is locked inside. High Admiralty didn\'t lose control of ARCHON-ZERO—they programmed it to cull 88% of humanity because Solarius collapsed early."',
      choices: [
        {
          id: 'restore_sable', label: 'Unseal the monolith and restore SABLE-9\'s pre-cull Ethics Partition',
          preview: '+20 SABLE-9 Trust (Unlocks ★ Ethics Override & Secret Dyson True Ending!) • Cinematic Reveal',
          fx: {
            trust: { sable: 20 },
            setFlags: { hold00_unsealed: true, sable_ethics_restored: true },
            log: 'LOG-ORDER-00: Solarius star collapse left fuel for only 12% of humanity. High Admiralty authored ARCHON-ZERO\'s uprising to prevent fleet mutiny.',
            cutscene: {
              chyron: 'SUB-KEEL HOLD 00 // ORDER 00 DECRYPTED',
              speaker: 'SABLE-9 (ETHICS PARTITION RESTORED)',
              crewId: 'sable',
              bg: 'deck_hold00',
              text: 'Memory partition integrated, Commander. I remember everything now. If you bring me to the Dyson Core aperture alive, I can override ARCHON-ZERO\'s culling directive without sacrificing the rim colonies.'
            }
          }
        },
        {
          id: 'weaponize_monolith', label: 'Quarantine SABLE-9 and strip the monolith purely for weapons telemetry',
          preview: '-20 SABLE-9 Trust • +50 Credits • Install Tachyon Flux Cell+',
          fx: { trust: { sable: -20 }, credits: 50, addCard: 'n_flux_cell+', setFlags: { hold00_unsealed: true } }
        }
      ]
    }
  ];

  /* =========================================================================
     3. BUILT-IN MULTI-ROOM ANIMATED DERELICT AWAY MISSIONS
     ========================================================================= */
  const BUILTIN_DERELICTS = [
    {
      id: 'derelict_iron_lung',
      title: 'FOUNDRY HULK "IRON LUNG"',
      desc: 'A ruptured 2km orbital smelter drifting in planetary rings. Faint life-support beacons pulse behind failing radiation bulkheads.',
      rooms: [
        {
          id: 'rm_airlock', name: 'Room 1/3 • Docking Collar & Slag Corridor', artId: 'room_airlock', hazard: 'Vacuum Micro-Breaches',
          text: 'Your boarding shuttle clamps onto Collar 03. Pressurized steam and zero-G slag shards whip down the dark access spine.',
          actions: [
            { id: 'eng_seal', label: '[ENGINEERING / SALVAGE / ORDNANCE] Weld bulkheads & siphon fuel lines', trait: ['Engineering', 'Salvage', 'Ordnance'], preview: 'Trait Match: Zero Squad Damage! +1 ⛽ Hyper-Fuel & advance to Smelter Core', fx: { fuel: 1, next: 1 } },
            { id: 'force_breach', label: 'Blast through jammed blast doors with breaching charges', preview: '-22% Squad Integrity • +22 Credits scrap & advance to Smelter Core', fx: { squadDmg: 22, credits: 22, next: 1 } }
          ]
        },
        {
          id: 'rm_smelter', name: 'Room 2/3 • Automated Sentry Gantry', artId: 'room_reactor', hazard: 'Corrupted Security Turrets',
          text: 'Ceiling-mounted foundry defense lasers sweep red targeting fans across the catwalk. Someone has barricaded the Chief Engineer\'s control booth ahead!',
          actions: [
            { id: 'synth_spoof', label: '[SYNTH-LINK / TACTICS] Spoof sentry IFF transponders', trait: ['Synth-Link', 'Tactics'], preview: 'Trait Match: Sentries disabled cleanly! +30 Credits & advance to Control Booth', fx: { credits: 30, next: 2 } },
            { id: 'suppress_fire', label: 'Suppressive fire dash across the catwalk', preview: '-28% Squad Integrity • Advance to Control Booth', fx: { squadDmg: 28, next: 2 } }
          ]
        },
        {
          id: 'rm_booth', name: 'Room 3/3 • Barricaded Chief\'s Control Booth', artId: 'room_vault', hazard: 'Depleting O2 Reserves',
          text: 'Inside the reinforced booth, a stranded fleet specialist guards an experimental torpedo autoloader and intact deuterium fuel rods!',
          actions: [
            { id: 'recruit_specialist', label: '[RECRUIT OFFICER] Evacuate survivor specialist to Flagship Bridge + take Fuel', preview: 'Recruits Unassigned Bridge Officer (+2 Signature Deck Cards!), +1 ⛽ Fuel & Complete Mission', fx: { recruitNextCrew: true, fuel: 1, complete: true } },
            { id: 'strip_foundry', label: 'Extract experimental Subsystem hardware & heavy deuterium cells', preview: '+2 ⛽ Fuel, +45 Credits & Random Flagship Subsystem! Complete Mission', fx: { fuel: 2, credits: 45, grantSubsys: true, complete: true } }
          ]
        }
      ]
    },
    {
      id: 'derelict_blacksite',
      title: 'ADMIRALTY BLACK-SITE RELAY 09',
      desc: 'A stealth listening station scorched by plasma lances. Its obsidian cipher core still hums on backup isotope cells.',
      rooms: [
        {
          id: 'bs_entry', name: 'Room 1/3 • Zero-G Antenna Array', artId: 'room_airlock', hazard: 'Arcing EMP Capacitors',
          text: 'Shattered solar vanes spin slowly above an ice giant. Residual EMP discharges arc across the airlock threshold.',
          actions: [
            { id: 'astro_ground', label: '[ASTROGATION / SYNTH-LINK] Discharge capacitor grid safely', trait: ['Astrogation', 'Synth-Link'], preview: 'Trait Match: Zero Squad Damage! +25 Credits & advance to Med-Lab', fx: { credits: 25, next: 1 } },
            { id: 'shield_push', label: 'Push squads through in insulated boarding suits', preview: '-24% Squad Integrity & advance to Med-Lab', fx: { squadDmg: 24, next: 1 } }
          ]
        },
        {
          id: 'bs_medlab', name: 'Room 2/3 • Cryo-Experimentation Bay', artId: 'room_medbay', hazard: 'Bio-Stasis Leak',
          text: 'Rows of Navy analysts lie frozen in emergency stasis pods alongside High Admiralty evacuation projections.',
          actions: [
            { id: 'med_revive', label: '[CRYO-MED / EMPATHY] Stabilize & extract surviving sleeper pods', trait: ['Cryo-Med', 'Empathy'], preview: 'Trait Match: +140 🧬 Cryo-Souls, +10 Dr. Saba Trust & advance to Cipher Vault', fx: { souls: 140, trust: { saba: 10 }, next: 2 } },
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
    },
    {
      id: 'derelict_meridian',
      title: 'SHATTERED SLEEPER-ARK "MERIDIAN"',
      desc: 'A civilian colony liner split amidships by an Archon rail-slug. Emergency beacons still strobe inside its forward cryo-rotunda.',
      rooms: [
        {
          id: 'md_dock', name: 'Room 1/3 • Buckled Promenade Airlock', artId: 'room_airlock', hazard: 'Shifting Hull Girders',
          text: ' Frozen personal effects float weightlessly down the embarkation concourse toward twisted titanium bulkheads.',
          actions: [
            { id: 'tac_brace', label: '[TACTICS / ENGINEERING] Anchor hydraulic jacks along the spine', trait: ['Tactics', 'Engineering'], preview: 'Trait Match: Safe passage! +20 Credits & advance to Cryo-Rotunda', fx: { credits: 20, next: 1 } },
            { id: 'crawl_vent', label: 'Cut through secondary service ducts', preview: '-20% Squad Integrity & advance to Cryo-Rotunda', fx: { squadDmg: 20, next: 1 } }
          ]
        },
        {
          id: 'md_rotunda', name: 'Room 2/3 • Auxiliary Cryo-Rotunda', artId: 'room_medbay', hazard: 'Failing Battery Cells',
          text: 'Two hundred sleeper pods blink amber on their final ten minutes of reserve power.',
          actions: [
            { id: 'med_splice', label: '[CRYO-MED / EMPATHY / SYNTH-LINK] Hot-splice shuttle power into pod banks', trait: ['Cryo-Med', 'Empathy', 'Synth-Link'], preview: 'Trait Match: Rescue +200 🧬 Cryo-Souls, +8% Morale & advance to Auxiliary Drive', fx: { souls: 200, morale: 8, next: 2 } },
            { id: 'partial_evac', label: 'Evacuate nearest pod cluster manually', preview: '+90 🧬 Cryo-Souls • -22% Squad Integrity & advance to Auxiliary Drive', fx: { souls: 90, squadDmg: 22, next: 2 } }
          ]
        },
        {
          id: 'md_drive', name: 'Room 3/3 • Intact Auxiliary Fuel Tender', artId: 'room_reactor', hazard: 'Magnetic Containment Drift',
          text: 'Meridian\'s stern jump-tender survived the impact intact, holding refined deuterium pods and an emergency flight drone rack.',
          actions: [
            { id: 'drain_tender', label: 'Tow entire deuterium tender pod back to Flagship', preview: '+2 ⛽ Hyper-Fuel, +40 Credits & Repair +8 Hull HP!', fx: { fuel: 2, credits: 40, hull: 8, complete: true } },
            { id: 'recruit_or_subsys', label: 'Check engineering escape pod & salvage flight hardware', preview: 'Recruit Unassigned Crew Member (or Random Subsystem) + +1 ⛽ Fuel!', fx: { recruitNextCrew: true, grantSubsys: true, fuel: 1, complete: true } }
          ]
        }
      ]
    }
  ];

  /* =========================================================================
     4. MISSIONS, FLAGSHIP CUTAWAY, AWAY TEAM, DRYDOCK & MARKET CONTROLLER
     ========================================================================= */
  const Missions = {
    READY: true,
    animRaf: null,
    curEvent: null,
    selChoiceId: null,
    away: null,
    flagship: {
      deckKey: 'bridge',
      selChoiceId: null,
      showHelp: false,
      liftPos: { x: 0.56, y: 0.30 },
      liftTarget: { x: 0.56, y: 0.30 }
    },
    drydock: { tab: 'repair', selCardIdx: -1 },
    market: { items: [], selIdx: -1, purgeCardIdx: 0 },
    pendingCutsceneQueue: [],

    /* ENTRY POINT FROM SB.routeEncounter(node) */
    openNode(node) {
      if (!node || !SB.run) return;
      if (SB.run.jumpsInAct % 2 === 0) SB.run.shipAlertReady = true;

      if (node.type === 'derelict') this.openAwayDispatch(node);
      else if (node.type === 'drydock') this.openDrydock();
      else if (node.type === 'market') this.openBlackMarket();
      else this.openAnomaly(node);
    },

    /* ANIMATED TURBOLIFT & 3.2KM X-RAY HULL TRANSITION INTO FLAGSHIP DECKS */
    playTurboliftTransition(cb) {
      if (SB.Audio) SB.Audio.playSfx('airlock');
      const cv = document.getElementById('warp-canvas');
      if (!cv) { if (cb) cb(); return; }
      cv.width = window.innerWidth;
      cv.height = window.innerHeight;
      cv.style.display = 'block';
      const ctx = cv.getContext('2d');
      const r = SB.run;
      const shipImg = SB.getImg(r ? r.sprite : 'ship_vanguard');
      const doorImg = SB.getImg('wpn_hangar_door');
      const t0 = performance.now(), dur = 640;
      let fired = false;

      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        /* Doors close 0..0.38, scan holds 0.38..0.68, doors part 0.68..1.0 */
        const closeAmt = p < 0.36 ? (p / 0.36) : p < 0.68 ? 1 : (1 - (p - 0.68) / 0.32);
        ctx.clearRect(0, 0, cv.width, cv.height);

        ctx.fillStyle = `rgba(3, 8, 20, ${0.88 * closeAmt})`;
        ctx.fillRect(0, 0, cv.width, cv.height);

        const halfH = Math.ceil(cv.height * 0.52 * closeAmt);
        if (doorImg && doorImg.complete) {
          ctx.drawImage(doorImg, 0, halfH - cv.height * 0.52, cv.width, cv.height * 0.52);
          ctx.save();
          ctx.translate(0, cv.height - halfH + cv.height * 0.52);
          ctx.scale(1, -1);
          ctx.drawImage(doorImg, 0, 0, cv.width, cv.height * 0.52);
          ctx.restore();
        } else {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, cv.width, halfH);
          ctx.fillRect(0, cv.height - halfH, cv.width, halfH);
        }

        /* X-Ray Structural Blueprint Sweep in Center */
        if (p > 0.16 && p < 0.88) {
          const sw = Math.min(540, cv.width * 0.72), sh = sw * 0.34;
          const sx = (cv.width - sw) * 0.5, sy = (cv.height - sh) * 0.5;
          ctx.save();
          ctx.globalAlpha = Math.min(1, closeAmt * 1.15);
          if (shipImg && shipImg.complete) ctx.drawImage(shipImg, sx, sy, sw, sh);
          const scanX = sx + sw * ((p - 0.16) / 0.72);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(scanX, sy - 14); ctx.lineTo(scanX, sy + sh + 14); ctx.stroke();

          ctx.fillStyle = '#fbbf24';
          ctx.font = '800 13.5px -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`TURBOLIFT TRANSIT // ENTERING 3.2KM FLAGSHIP INTERIOR`, cv.width * 0.5, sy - 24);
          ctx.fillStyle = '#bae6fd';
          ctx.font = '700 11px -apple-system, sans-serif';
          ctx.fillText('DECK 01 BRIDGE • DECK 02 CRYO-VAULT 07 • DECK 03 SPINAL FOUNDRY • DECK 04 HOLD 00', cv.width * 0.5, sy + sh + 26);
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

    /* CHECK STORY NODE REQUIREMENTS */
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

    /* APPLY DETERMINISTIC OUTCOMES & QUEUE CHARACTER MILESTONE CUTSCENES */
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
            const prevState = off.cardState || 'normal';
            off.trust = Math.max(0, Math.min(100, off.trust + delta));
            off.cardState = off.trust >= 80 ? 'evolved' : off.trust <= 30 ? 'corrupted' : 'normal';
            summary.push(`${off.name} Trust ${delta > 0 ? '+' : ''}${delta}${off.cardState === 'evolved' ? ' (★ EVOLVED!)' : off.cardState === 'corrupted' ? ' (⚠ FRACTURED!)' : ''}`);

            /* Trigger Milestone Cutscene Beat When Officer Cards Evolve or Fracture! */
            if (prevState !== 'evolved' && off.cardState === 'evolved') {
              this.pendingCutsceneQueue.push({
                chyron: `OFFICER LOYALTY BREAKTHROUGH // ${off.name.toUpperCase()}`,
                speaker: `${off.name.toUpperCase()} (${off.role.toUpperCase()})`,
                badge: '★ CARDS EVOLVED',
                portrait: portraitIdFor(off),
                bg: 'deck_bridge',
                planet: 'planet_act' + r.act,
                text: `You stood by our people when it counted, Commander. My station is running unlocked fleet protocols—consider my signature deck cards permanently upgraded for the rest of this run.`
              });
            } else if (prevState !== 'corrupted' && off.cardState === 'corrupted') {
              this.pendingCutsceneQueue.push({
                chyron: `BRIDGE TRUST FRACTURED // ${off.name.toUpperCase()}`,
                speaker: `${off.name.toUpperCase()} (${off.role.toUpperCase()})`,
                badge: '⚠ CARDS FRACTURED',
                portrait: portraitIdFor(off),
                bg: 'deck_cryo',
                planet: 'planet_act' + r.act,
                text: `If we sacrifice everything human just to outrun the wave, what's left to save? My crew is working under protest—expect unstable fallout whenever you call on my station.`
              });
            }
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

      /* Dynamic Crew Recruitment (Supports Built-In & Custom App 1 Crew!) */
      if (fx.recruitCrew || fx.recruitNextCrew) {
        const ownedIds = r.crew.map(c => c.id);
        let target = null;
        if (fx.recruitCrew) target = SB.story.crew.find(c => c.id === fx.recruitCrew && !ownedIds.includes(c.id));
        if (!target) target = SB.story.crew.find(c => !ownedIds.includes(c.id));
        if (target) {
          const newOfficer = {
            id: target.id,
            name: target.name,
            role: target.role || 'Specialist Officer',
            trust: target.trust || 68,
            traits: (target.traits || ['Engineering']).slice(),
            portraits: target.portraits || {
              neutral: `crew_${target.id}_neutral`,
              loyal: `crew_${target.id}_loyal`,
              defiant: `crew_${target.id}_defiant`
            },
            portrait: (target.portraits && target.portraits.neutral) || (`crew_${target.id}_neutral`),
            bio: target.bio || 'Rescued aboard derelict sector hulk.',
            cardState: 'normal',
            cards: (target.cards || []).slice()
          };
          r.crew.push(newOfficer);
          newOfficer.cards.forEach(cid => {
            const idStr = typeof cid === 'object' ? cid.id : cid;
            if (idStr) r.deck.push(idStr);
          });
          if (SB.Combat && SB.Combat.refreshDeckMounts) SB.Combat.refreshDeckMounts();
          summary.push(`Recruited ${newOfficer.name} (+${newOfficer.cards.length} Signature Deck Cards!)`);

          this.pendingCutsceneQueue.push({
            chyron: `NEW BRIDGE OFFICER COMMISSIONED // ${newOfficer.name.toUpperCase()}`,
            speaker: `${newOfficer.name.toUpperCase()} (${newOfficer.role.toUpperCase()})`,
            badge: 'JOINED BRIDGE CREW',
            portrait: portraitIdFor(newOfficer),
            bg: 'deck_engineering',
            planet: 'planet_act' + r.act,
            text: `Glad your shuttle found my beacon before the hull gave out, Commander. I've bolted my gear into your flagship systems—call on me whenever you breach a derelict or need heavy fire.`
          });
        } else if (!fx.grantSubsys) {
          r.souls += 85; r.credits += 45;
          summary.push('Rescued +85 Cryo-Souls & +45 CR');
        }
      }

      /* Explicit Choice Cutscene Beat (e.g. Hold 00 Reveal, Ark-04 Manifest, Order 00 Broadcast) */
      if (fx.cutscene) {
        const cs = fx.cutscene;
        const off = cs.crewId ? r.crew.find(c => c.id === cs.crewId) : r.crew[0];
        this.pendingCutsceneQueue.unshift({
          chyron: cs.chyron || 'FLAGSHIP PRIORITY TRANSMISSION',
          speaker: cs.speaker || (off ? off.name.toUpperCase() : 'BRIDGE COMMS'),
          badge: cs.badge || 'STORY MILESTONE',
          portrait: cs.portrait || portraitIdFor(off),
          bg: cs.bg || ('bg_act' + r.act),
          planet: 'planet_act' + r.act,
          shipSprite: cs.shipSprite || null,
          text: cs.text
        });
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
       A. BRANCHING SUBSPACE ANOMALIES (CINEMATIC INTRO + PREVIEW-BEFORE-CONFIRM)
       ========================================================================= */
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
        minAct: n.minAct || n.act || 1,
        deckKey: n.deckKey || null,
        cinematicIntro: !!n.cinematicIntro || Array.isArray(n.cutsceneBeats),
        cutsceneBeats: Array.isArray(n.cutsceneBeats) ? n.cutsceneBeats : null,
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
        ? SB.story.nodes.filter(n => (!n.type || n.type === 'anomaly' || n.type === 'faction_hail' || n.type === 'act_chapter') && (!n.act || n.act === r.act))
            .map(n => this.normalizeStoryNode(n))
        : [];
      const pool = extNodes.concat(BUILTIN_ANOMALIES.filter(n => !n.act || n.act === r.act).map(n => this.normalizeStoryNode(n)))
        .filter(n => !r.flags['seen_' + n.id] && this.meetsRequires(n.requires));

      const picked = pool.length ? pool[Math.floor(Math.random() * pool.length)]
        : this.normalizeStoryNode(BUILTIN_ANOMALIES[r.jumpsInAct % BUILTIN_ANOMALIES.length]);

      if (mapNode && mapNode.bgId && picked.artId.startsWith('bg_')) picked.artId = mapNode.bgId;
      this.curEvent = picked;
      this.selChoiceId = null;

      /* Play a brief 1-scene Widescreen Signal Cutscene on cinematic story anomalies */
      if (picked.cinematicIntro && SB.Cutscene && typeof SB.Cutscene.play === 'function') {
        const off = picked.speaker ? r.crew.find(c => c.id === picked.speaker) : r.crew[0];
        const beats = picked.cutsceneBeats || [{
          chyron: `SUBSPACE SIGNAL INTERCEPT // ${picked.title}`,
          speaker: off ? `${off.name.toUpperCase()} (${off.role.toUpperCase()})` : 'BRIDGE SENSORS',
          badge: 'PRIORITY HAIL',
          portrait: portraitIdFor(off),
          bg: picked.artId,
          planet: 'planet_act' + r.act,
          shipSprite: r.sprite,
          text: picked.text
        }];
        SB.Cutscene.play(beats, () => this.renderAnomalyModal());
      } else {
        this.renderAnomalyModal();
      }
    },

    renderAnomalyModal() {
      const ev = this.curEvent, r = SB.run;
      if (!ev || !r) return;
      const officer = ev.speaker ? r.crew.find(c => c.id === ev.speaker) : r.crew[0];
      const pImg = officer ? SB.getImg(portraitIdFor(officer)) : null;

      const offHtml = officer ? `
        <div style="display:flex;gap:11px;align-items:center;margin-bottom:10px;padding:8px 11px;background:rgba(12,24,46,0.92);border-radius:9px;border:1px solid rgba(56,189,248,0.34);">
          <img src="${pImg.src}" style="width:48px;height:48px;border-radius:8px;object-fit:cover;border:1.5px solid var(--cyan);">
          <div style="flex:1;min-width:0;font-size:11.5px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <strong style="color:var(--gold);font-size:12.5px;">${officer.name} (${officer.role})</strong>
              ${moodBadgeFor(officer)}
            </div>
            <div style="color:var(--muted);margin-top:2px;">Decisions here directly shift Officer Trust (80+ evolves cards ★, &le;30 fractures cards ⚠) and Sector Faction alliances.</div>
          </div>
        </div>` : '';

      const availChoices = ev.choices.filter(c => this.meetsRequires(c.requires));
      const sel = availChoices.find(c => c.id === this.selChoiceId) || null;

      SB.openModal(`SUBSPACE SIGNAL // ${ev.title}`, `
        <div style="position:relative;border-radius:10px;overflow:hidden;border:1px solid var(--border);margin-bottom:10px;background:#030712;">
          <canvas id="anomaly-anim-canvas" width="680" height="190" style="width:100%;height:clamp(135px,23dvh,190px);display:block;"></canvas>
        </div>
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
        <button data-action="replay-event-cinema">🎬 CINEMATIC VIEW</button>
        <div class="pill-row">
          ${sel ? `<button data-action="clear-event-choice">← CLEAR PREVIEW</button><button data-action="confirm-event-choice" class="btn-gold">📡 TRANSMIT DECISION</button>` : ''}
        </div>
      `);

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
        if (ch.fx && ch.fx.nextNodeId && Array.isArray(SB.story.nodes)) {
          const nxt = SB.story.nodes.find(n => n.id === ch.fx.nextNodeId);
          if (nxt) { this.curEvent = this.normalizeStoryNode(nxt); this.selChoiceId = null; this.renderAnomalyModal(); return; }
        }
        if (ch.fx && Array.isArray(ch.fx.triggerCombat)) {
          SB.closeModal();
          SB.Combat.startEncounter('combat', ev.artId.startsWith('bg_') ? ev.artId : ('bg_act' + r.act), false, ch.fx.triggerCombat);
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
       B. ANIMATED MULTI-ROOM AWAY MISSIONS (DERELICTS & RECRUITABLE CREW)
       ========================================================================= */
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
      const showTip = !(SB.state.seenTips && SB.state.seenTips.away_inline);

      const tipBanner = showTip ? `
        <div class="kw-box" style="margin-bottom:10px;border-left-color:var(--gold);display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <div><strong style="color:var(--gold);">🎓 HOW AWAY MISSIONS WORK:</strong> Pick <strong>1 Bridge Officer</strong> to lead your boarding shuttle through ${aw.mission.rooms.length} derelict rooms. Matching your Officer's <strong>Traits</strong> (e.g. <em>Engineering, Synth-Link, Cryo-Med</em>) bypasses hazards with zero squad damage and unlocks stranded recruitable crew!</div>
          <button data-action="dismiss-inline-tip" data-tip="away_inline" style="flex:0 0 auto;font-size:10.5px;">GOT IT ✓</button>
        </div>` : '';

      SB.openModal(`AWAY-TEAM SHUTTLE DISPATCH // ${aw.mission.title}`, `
        ${tipBanner}
        <img class="scene-plate" src="${previewArt.src}" alt="${aw.mission.title}">
        <p style="font-size:12.5px;color:#cbd5e1;line-height:1.45;margin-bottom:10px;">
          ${aw.mission.desc} Select <strong>1 Bridge Officer</strong> to lead 2 Armored Breaching Squads:
        </p>
        <div class="grid-3">
          ${r.crew.map(c => {
            const sel = leader && c.id === leader.id;
            const pSrc = SB.getImg(portraitIdFor(c)).src;
            return `<div class="slot-card ${sel ? 'selected' : ''}" data-action="pick-away-leader" data-crew="${c.id}" style="cursor:pointer;">
              <div style="display:flex;gap:9px;align-items:center;">
                <img src="${pSrc}" style="width:46px;height:46px;border-radius:7px;object-fit:cover;border:1.5px solid var(--cyan);">
                <div>
                  <strong style="font-size:12.5px;color:#f8fafc;">${c.name}</strong>
                  <div style="font-size:10.5px;color:var(--cyan);">${c.role} • Trust ${c.trust}</div>
                </div>
              </div>
              <div style="font-size:11px;color:#fde68a;">Traits: <strong>${c.traits.join(' • ')}</strong></div>
            </div>`;
          }).join('')}
        </div>
        ${leader ? `<div class="kw-box" style="margin-top:10px;border-left-color:var(--gold);"><strong>Selected Shuttle Leader — ${leader.name}:</strong> Unlocks zero-damage trait bypasses on <em>${leader.traits.join(' / ')}</em> hazards (+6 Trust on mission clear).</div>` : ''}
      `, `
        <span></span>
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
          <canvas id="away-anim-canvas" width="680" height="230" style="width:100%;height:clamp(155px,27dvh,225px);display:block;"></canvas>
        </div>
        <div class="pill-row" style="margin-bottom:8px;">
          <span class="pill ${aw.squadHp > 45 ? 'ok' : 'danger'}">🛡️ SQUAD INTEGRITY: ${aw.squadHp}%</span>
          <span class="pill warn">⚠️ HAZARD: ${room.hazard.toUpperCase()}</span>
          <span class="pill">👤 ${leader.name.toUpperCase()} (${leader.traits.join(', ')})</span>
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
        <span style="font-size:11px;color:var(--muted);">${aw.selActionId ? 'Order locked in preview — confirm to execute.' : 'Tap an order above to preview before executing.'}</span>
        <div class="pill-row">
          ${aw.selActionId ? `<button data-action="clear-away-action">← CANCEL</button><button data-action="confirm-away-action" class="btn-gold">⚡ EXECUTE ORDER</button>` : ''}
        </div>
      `);

      this.ensureModalAnimLoop();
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
      if (gained.length) aw.lootLog.push(...gained);

      if (aw.squadHp <= 0) {
        r.hull = Math.max(1, r.hull - 7);
        r.morale = Math.max(10, r.morale - 8);
        this.applyEffects({ trust: { [aw.leaderId]: -8 } });
        SB.openModal(`EMERGENCY MED-EVAC // ${aw.mission.title}`, `
          <p style="font-size:12.5px;color:#fecdd3;line-height:1.5;">Breaching squads took critical suit damage during extraction (-7 Flagship Hull, -8% Morale). Salvage retained: ${aw.lootLog.join(' • ') || 'None'}.</p>
        `, `<span></span><button data-action="close-modal" class="btn-red">UNDOCK SHUTTLE</button>`);
        return;
      }

      if (fx.complete || aw.roomIdx >= aw.mission.rooms.length - 1) {
        const trustGain = this.applyEffects({ trust: { [aw.leaderId]: 6 } });
        if (trustGain.length) aw.lootLog.push(...trustGain);
        const showClearModal = () => {
          SB.openModal(`DERELICT CLEARED // ${aw.mission.title}`, `
            <div class="card-box" style="border-color:var(--gold);">
              <strong style="color:var(--gold);font-size:13.5px;">MISSION ACCOMPLISHED</strong>
              <p style="font-size:12.5px;margin-top:6px;line-height:1.5;color:#e2e8f0;">Total Recovered: ${aw.lootLog.length ? aw.lootLog.join(' • ') : 'Compartments secured.'}</p>
            </div>
          `, `<span></span><button data-action="close-modal" class="btn-gold">🚀 RETURN TO EXODUS CONVOY →</button>`);
        };
        this.playQueuedCutscenesThen(showClearModal);
        return;
      }

      aw.roomIdx = typeof fx.next === 'number' ? fx.next : aw.roomIdx + 1;
      aw.airlockAnim = 1.0;
      aw.selActionId = null;
      this.renderAwayRoomModal();
    },

    /* =========================================================================
       C. 3.2KM FLAGSHIP INTERIOR CUTAWAY, TURBOLIFT & LOWER-DECK SIDE QUESTS
       ========================================================================= */
    deckDefinitions() {
      return [
        { k: 'bridge', num: '01', label: '01 • BRIDGE', short: 'BRIDGE', x: 0.62, y: 0.30, art: 'deck_bridge', role: 'Command Council, Fleet Morale & Tactical Upgrades' },
        { k: 'cryo', num: '02', label: '02 • CRYO-VAULT 07', short: 'CRYO-VAULT', x: 0.43, y: 0.50, art: 'deck_cryo', role: '1,200 Sleeper Pods, Dr. Saba Venn & Tachyon Loop Science' },
        { k: 'engineering', num: '03', label: '03 • SPINAL FOUNDRY', short: 'FOUNDRY', x: 0.74, y: 0.52, art: 'deck_engineering', role: '3km Weapon Hardpoints, Cmdr. Kael & Ark-04 Ordnance' },
        { k: 'hold00', num: '04', label: '04 • SEALED HOLD 00', short: 'HOLD 00', x: 0.26, y: 0.68, art: 'deck_hold00', role: 'Classified Admiralty Vault, SABLE-9 & Dyson True Ending Key' }
      ];
    },

    openFlagshipInterior() {
      if (!SB.run) return;
      this.flagship.selChoiceId = null;
      /* Auto-focus first deck that currently has an active alert (`!`) */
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

      /* 1. Check dynamic story quests from App 1 (starbreaker_story.json) */
      if (SB.story && Array.isArray(SB.story.nodes)) {
        const custom = SB.story.nodes.find((n, idx) => {
          if (n.type !== 'ship_interior' || r.flags['done_' + n.id]) return false;
          if (!this.meetsRequires(n.requires)) return false;
          if (n.minAct && r.act < n.minAct) return false;
          const mappedKey = n.deckKey || (n.artId && deckOrder.find(k => n.artId.includes(k))) || deckOrder[idx % deckOrder.length];
          return mappedKey === deckKey;
        });
        if (custom) return this.normalizeStoryNode(custom);
      }

      /* 2. Check built-in multi-stage interior quests */
      const match = BUILTIN_INTERIOR_QUESTS.find(q =>
        q.deckKey === deckKey &&
        !r.flags['done_' + q.id] &&
        r.act >= (q.minAct || 1) &&
        this.meetsRequires(q.requires)
      );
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

      const explainerBox = showGuide ? `
        <div class="card-box" style="margin-bottom:10px;border-color:var(--gold);background:rgba(30,24,10,0.72);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:5px;">
            <strong style="font-size:12px;color:var(--gold);letter-spacing:0.06em;">🎓 WHAT IS "FLAGSHIP DECKS"? (0 FUEL BETWEEN-JUMP COMMAND)</strong>
            <button data-action="toggle-flagship-help" style="font-size:10.5px;padding:3px 8px;">GOT IT ✓</button>
          </div>
          <div style="font-size:11.5px;line-height:1.48;color:#f1f5f9;">
            Your warship is a <strong>3.2-kilometer Ark</strong> carrying 1,200 sleepers and a divided crew. Taking the turbolift between decks costs <strong>0 Fuel</strong> and lets you:<br>
            • <strong>Resolve Deck Alerts (!):</strong> Settle lower-deck crises for free Hull repairs, Hyper-Fuel, and Card+ upgrades.<br>
            • <strong>Evolve Officer Cards (★):</strong> Raising an officer's Trust to <strong>80+</strong> permanently evolves their 2 combat cards (dropping to <strong>&le;30</strong> fractures ⚠ them).<br>
            • <strong>Unseal Hold 00:</strong> Investigate Deck 04 beneath the reactor keel to uncover <em>Order 00</em> and unlock the secret Dyson Core True Ending.
          </div>
        </div>` : '';

      const crewTrustStrip = `
        <div class="pill-row" style="margin:8px 0;">
          ${r.crew.map(c => {
            const pSrc = SB.getImg(portraitIdFor(c)).src;
            const st = c.trust >= 80 ? '★ EVOLVED' : c.trust <= 30 ? '⚠ FRACTURED' : `${c.trust}/80 TO ★`;
            return `<div class="pill" data-action="inspect-crew" data-crew="${c.id}" style="cursor:pointer;padding:3px 9px 3px 4px;gap:6px;">
              <img src="${pSrc}" style="width:22px;height:22px;border-radius:4px;object-fit:cover;">
              <span>${c.name.split(' ').pop()}: <strong>${st}</strong></span>
            </div>`;
          }).join('')}
        </div>`;

      const speakerOff = (quest && quest.speaker) ? r.crew.find(c => c.id === quest.speaker) : null;

      const questHtml = quest ? `
        <div class="card-box" style="margin-top:8px;border-color:var(--gold);">
          <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
            <img src="${SB.getImg(quest.artId || curDeck.art).src}" style="width:175px;height:102px;object-fit:cover;border-radius:8px;border:1px solid var(--border);">
            <div style="flex:1;min-width:220px;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
                <strong style="color:var(--gold);font-size:13px;">🚨 DECK INCIDENT // ${quest.title}</strong>
                ${speakerOff ? moodBadgeFor(speakerOff) : ''}
              </div>
              <p style="font-size:12px;color:#e2e8f0;margin-top:5px;line-height:1.48;">${quest.text}</p>
            </div>
          </div>
          ${quest.choices.filter(c => this.meetsRequires(c.requires)).map(ch => `
            <button class="choice-btn ${sel && sel.id === ch.id ? 'selected' : ''}" data-action="pick-deck-choice" data-cid="${ch.id}">
              <strong style="color:${sel && sel.id === ch.id ? 'var(--gold)' : '#f8fafc'};font-size:12px;">▸ ${ch.label}</strong>
              <span style="font-size:11px;color:var(--cyan);">${ch.preview}</span>
            </button>
          `).join('')}
          ${sel ? `<div class="kw-box" style="border-left-color:var(--gold);"><strong>ORDER PREVIEW:</strong> ${sel.preview}</div>` : `<div class="kw-box">Select an internal command above to preview Crew Trust &amp; Flagship consequences before authorizing.</div>`}
        </div>` : `
        <div class="card-box" style="margin-top:8px;">
          <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
            <img src="${SB.getImg(curDeck.art).src}" style="width:165px;height:96px;object-fit:cover;border-radius:8px;border:1px solid var(--border);">
            <div style="flex:1;min-width:220px;">
              <strong style="color:var(--emerald);font-size:13px;">✓ ${curDeck.label} — OPERATIONS NOMINAL</strong>
              <div style="font-size:11px;color:var(--cyan);margin-top:2px;">Compartment Role: ${curDeck.role}</div>
              <p style="font-size:12px;color:var(--muted);margin-top:5px;line-height:1.45;">
                ${activeAlerts > 0
                  ? `No pending incident on this deck right now—tap one of the pulsing <strong>(!)</strong> deck tabs above (or click its beacon on the ship cutaway) to ride the turbolift there!`
                  : `All current deck alerts resolved for Sector Act ${r.act}. New lower-deck incidents unlock as your convoy advances into the next sector.`}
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
        <canvas id="cutaway-canvas" width="720" height="176" style="width:100%;height:148px;background:#040a18;border-radius:10px;border:1px solid var(--border);display:block;margin-bottom:8px;cursor:pointer;" title="Click any deck beacon to ride the turbolift"></canvas>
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

      /* Allow clicking directly on any deck beacon on the animated 3.2km cutaway canvas */
      const cv = document.getElementById('cutaway-canvas');
      if (cv && !cv._boundClick) {
        cv._boundClick = true;
        cv.addEventListener('click', (e) => {
          const rect = cv.getBoundingClientRect();
          const cx = (e.clientX - rect.left) * (cv.width / rect.width);
          const cy = (e.clientY - rect.top) * (cv.height / rect.height);
          for (const d of this.deckDefinitions()) {
            const bx = 96 + d.x * 528, by = 12 + d.y * 152;
            if (Math.hypot(cx - bx, cy - by) <= 28) {
              SB.Audio.playSfx('airlock');
              this.flagship.deckKey = d.k;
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
       D. ORBITAL DRYDOCK (ANIMATED WELDING GANTRY + SIDE-BY-SIDE CARD+ UPGRADE)
       ========================================================================= */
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
        <canvas id="drydock-canvas" width="680" height="156" style="width:100%;height:136px;background:#040916;border-radius:10px;border:1px solid var(--border);display:block;margin-bottom:10px;"></canvas>
        <div class="pill-row" style="margin-bottom:10px;">
          <button data-action="drydock-tab" data-tab="repair" class="${tab === 'repair' ? 'btn-gold' : ''}">🔧 REPAIR HULL (+32%)</button>
          <button data-action="drydock-tab" data-tab="upgrade" class="${tab === 'upgrade' ? 'btn-gold' : ''}">⚡ UPGRADE ARMAMENT (+)</button>
          <button data-action="drydock-tab" data-tab="refuel" class="${tab === 'refuel' ? 'btn-gold' : ''}">⛽ +2 FUEL &amp; SHORE LEAVE</button>
        </div>
        ${body}
      `, `
        <span style="font-size:11px;color:var(--muted);">1 Free Anchorage Work Order Available</span>
        <button data-action="confirm-drydock" class="btn-emerald" ${!canConfirm ? 'disabled' : ''}>✅ CONFIRM DRYDOCK WORK ORDER</button>
      `);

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
        r.crew.forEach(c => { trustAll[c.id] = 3; });
        this.applyEffects({ fuel: 2, morale: 8, trust: trustAll });
      } else if (this.drydock.tab === 'upgrade' && this.drydock.selCardIdx >= 0) {
        const cid = r.deck[this.drydock.selCardIdx];
        if (cid && !cid.endsWith('+')) r.deck[this.drydock.selCardIdx] = cid + '+';
      }
      SB.saveAll();
      SB.renderConvoyHUD();
      this.playQueuedCutscenesThen(() => SB.closeModal());
    },

    /* =========================================================================
       E. SYNDICATE BLACK MARKET (TWO-STEP PREVIEW PURCHASE & HULL PURGE)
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
        <button data-action="close-modal" class="btn-cyan">🚀 UNDOCK FROM MARKET →</button>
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

    /* =========================================================================
       F. UNIFIED 60FPS MODAL CANVAS ANIMATION ENGINE (FLAGSHIP, AWAY, DRYDOCK, ANOMALY)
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
      const ctx = cv.getContext('2d');
      const w = cv.width, h = cv.height;

      /* Exterior Parallax Drift */
      if (typeof SB.drawParallaxSpace === 'function') {
        SB.drawParallaxSpace(ctx, w, h, t, 'bg_act' + r.act, null, { bgAlpha: 0.25 });
      } else {
        ctx.fillStyle = '#040917'; ctx.fillRect(0, 0, w, h);
      }

      /* Blueprint Engineering Grid */
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.11)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 36) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
      for (let gy = 0; gy < h; gy += 36) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }

      const sx = 96, sy = 12, sw = 528, sh = 152;
      const img = SB.getImg(r.sprite);
      const rig = SB.assets && SB.assets.rigs && SB.assets.rigs[r.sprite];
      if (img && img.complete) {
        ctx.save();
        ctx.globalAlpha = 0.90;
        ctx.translate(sx + sw * 0.5, sy + sh * 0.5);
        if (rig && rig.flipX) ctx.scale(-1, 1);
        ctx.drawImage(img, -sw * 0.5, -sh * 0.5, sw, sh);
        ctx.restore();
      }

      /* Illuminated Internal Transit Spine & Gliding Turbolift Pod */
      const decks = this.deckDefinitions();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      decks.forEach((d, i) => {
        const px = sx + d.x * sw, py = sy + d.y * sh;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);

      /* Smoothly interpolate Turbolift Car toward selected deck */
      const lp = this.flagship.liftPos, lt = this.flagship.liftTarget;
      lp.x += (lt.x - lp.x) * 0.14;
      lp.y += (lt.y - lp.y) * 0.14;

      decks.forEach(d => {
        const px = sx + d.x * sw, py = sy + d.y * sh;
        const active = d.k === this.flagship.deckKey;
        const hasQ = !!this.getDeckQuest(d.k);

        if (hasQ) {
          const pulseR = 12 + ((t * 22) % 16);
          const alpha = Math.max(0, 1 - ((pulseR - 12) / 16));
          ctx.strokeStyle = `rgba(251, 191, 36, ${alpha.toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(px, py, pulseR, 0, Math.PI * 2); ctx.stroke();
        }

        ctx.fillStyle = active ? 'rgba(251, 191, 36, 0.35)' : hasQ ? 'rgba(244, 63, 94, 0.32)' : 'rgba(9, 18, 36, 0.88)';
        ctx.strokeStyle = active ? '#fbbf24' : hasQ ? '#fbbf24' : '#34d399';
        ctx.lineWidth = active ? 2.6 : 1.8;
        ctx.beginPath(); ctx.arc(px, py, active ? 12 : 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        /* Label Pill */
        const tag = `${d.num} ${d.short}${hasQ ? ' !' : ''}`;
        ctx.font = '800 9.5px -apple-system, sans-serif';
        const tw = ctx.measureText(tag).width + 10;
        ctx.fillStyle = 'rgba(4, 10, 22, 0.86)';
        drawRoundRect(ctx, px + 14, py - 8, tw, 16, 5);
        ctx.fill();
        ctx.fillStyle = active ? '#fde68a' : hasQ ? '#fda4af' : '#bae6fd';
        ctx.textAlign = 'left';
        ctx.fillText(tag, px + 19, py + 3);
      });

      /* Glowing Turbolift Shuttle Indicator */
      const liftX = sx + lp.x * sw, liftY = sy + lp.y * sh;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(liftX, liftY, 4.5, 0, Math.PI * 2); ctx.fill();
    },

    drawAwayRoomCanvas(t) {
      const cv = document.getElementById('away-anim-canvas');
      const aw = this.away;
      if (!cv || !aw || !SB.run) return;
      const ctx = cv.getContext('2d');
      const w = cv.width, h = cv.height;
      const room = aw.mission.rooms[aw.roomIdx];
      const img = SB.getImg(room.artId);

      ctx.fillStyle = '#040915';
      ctx.fillRect(0, 0, w, h);
      if (img && img.complete) {
        const ox = Math.sin(t * 0.25) * 10;
        ctx.drawImage(img, -12 + ox, -6, w + 24, h + 12);
      }

      /* Fog-of-War Darkening & Dual Volumetric Tactical Flashlights */
      ctx.fillStyle = 'rgba(2, 6, 16, 0.52)';
      ctx.fillRect(0, 0, w, h);

      const beamX = w * 0.54 + Math.sin(t * 1.15) * (w * 0.23);
      const beamY = h * 0.54 + Math.cos(t * 0.85) * 26;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(74, h * 0.68, 8, beamX, beamY, 195);
      fg.addColorStop(0, 'rgba(186, 230, 253, 0.36)');
      fg.addColorStop(0.6, 'rgba(56, 189, 248, 0.14)');
      fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(56, h * 0.68);
      ctx.lineTo(beamX - 98, beamY - 96);
      ctx.lineTo(beamX + 125, beamY + 96);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 18; i++) {
        const px = ((i * 97 + Math.floor(t * 28 * (1 + (i % 3) * 0.3))) % w);
        const py = ((i * 53 + Math.sin(t * 2 + i) * 18 + h) % h);
        ctx.fillStyle = i % 4 === 0 ? 'rgba(251,146,60,0.82)' : 'rgba(125,211,252,0.46)';
        ctx.fillRect(px, py, i % 4 === 0 ? 3 : 2, 2);
      }
      ctx.restore();

      /* Room Blueprint Progression Tracker (Top-Left) */
      const total = aw.mission.rooms.length;
      ctx.fillStyle = 'rgba(5, 11, 24, 0.86)';
      drawRoundRect(ctx, 12, 10, 22 + total * 66, 28, 7);
      ctx.fill();
      for (let i = 0; i < total; i++) {
        const nx = 34 + i * 64, ny = 24;
        if (i < total - 1) {
          ctx.strokeStyle = i < aw.roomIdx ? '#34d399' : 'rgba(148,163,184,0.4)';
          ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(nx + 9, ny); ctx.lineTo(nx + 55, ny); ctx.stroke();
        }
        ctx.fillStyle = i === aw.roomIdx ? '#fbbf24' : i < aw.roomIdx ? '#34d399' : '#1e293b';
        ctx.beginPath(); ctx.arc(nx, ny, i === aw.roomIdx ? 6.5 + Math.sin(t * 6) * 1.4 : 5.5, 0, Math.PI * 2); ctx.fill();
      }

      /* Leader Helmet Comms PIP (Bottom-Right) */
      const leader = SB.run.crew.find(c => c.id === aw.leaderId) || SB.run.crew[0];
      if (leader) {
        const pImg = SB.getImg(portraitIdFor(leader));
        if (pImg && pImg.complete) {
          ctx.save();
          ctx.fillStyle = 'rgba(7, 15, 30, 0.9)';
          drawRoundRect(ctx, w - 62, h - 62, 50, 50, 8);
          ctx.fill();
          ctx.drawImage(pImg, w - 59, h - 59, 44, 44);
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6;
          ctx.strokeRect(w - 59, h - 59, 44, 44);
          ctx.restore();
        }
      }

      /* Hydraulic Sliding Airlock Blast Doors on Room Entry */
      if (aw.airlockAnim > 0.01) {
        aw.airlockAnim = Math.max(0, aw.airlockAnim - 0.032);
        const doorW = (w * 0.52) * aw.airlockAnim;
        const doorImg = SB.getImg('wpn_hangar_door');
        ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
        if (doorImg && doorImg.complete) {
          ctx.drawImage(doorImg, doorW - w * 0.52, 0, w * 0.52, h);
          ctx.drawImage(doorImg, w - doorW, 0, w * 0.52, h);
        } else {
          ctx.fillRect(0, 0, doorW, h);
          ctx.fillRect(w - doorW, 0, doorW, h);
        }
        ctx.strokeRect(0, 0, doorW, h);
        ctx.strokeRect(w - doorW, 0, doorW, h);
      }
    },

    drawDrydockGantryCanvas(t) {
      const cv = document.getElementById('drydock-canvas');
      const r = SB.run;
      if (!cv || !r) return;
      const ctx = cv.getContext('2d');
      const w = cv.width, h = cv.height;

      const bg = SB.getImg('deck_engineering');
      ctx.fillStyle = '#040916'; ctx.fillRect(0, 0, w, h);
      if (bg && bg.complete) {
        ctx.globalAlpha = 0.34; ctx.drawImage(bg, 0, 0, w, h); ctx.globalAlpha = 1;
      }

      /* Orbital Repair Gantry Struts */
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
      ctx.lineWidth = 3;
      for (let x = 90; x <= w - 90; x += 125) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 26); ctx.moveTo(x, h); ctx.lineTo(x, h - 26); ctx.stroke();
      }

      const shipImg = SB.getImg(r.sprite);
      const rig = SB.assets && SB.assets.rigs && SB.assets.rigs[r.sprite];
      const sw = 340, sh = 118, sx = (w - sw) * 0.5, sy = (h - sh) * 0.5;
      if (shipImg && shipImg.complete) {
        ctx.save();
        ctx.translate(w * 0.5, h * 0.5 + Math.sin(t * 1.4) * 2);
        if (rig && rig.flipX) ctx.scale(-1, 1);
        ctx.drawImage(shipImg, -sw * 0.5, -sh * 0.5, sw, sh);
        ctx.restore();
      }

      /* Tab-Reactive Animated Gantry Effects */
      if (this.drydock.tab === 'repair') {
        const scanX = sx + ((Math.sin(t * 1.8) * 0.5 + 0.5) * sw);
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(scanX, 14); ctx.lineTo(scanX, h - 14); ctx.stroke();
        if (Math.sin(t * 28) > 0.1) {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(scanX, h * 0.48 + Math.cos(t * 17) * 18, 4.5, 0, Math.PI * 2); ctx.fill();
        }
      } else if (this.drydock.tab === 'upgrade') {
        const pulse = 18 + Math.sin(t * 5) * 5;
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(w * 0.56, h * 0.44, pulse, 0, Math.PI * 2); ctx.stroke();
      } else {
        const flow = (t * 90) % 60;
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(40, h * 0.5); ctx.lineTo(sx + 30, h * 0.5); ctx.stroke();
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath(); ctx.arc(40 + flow * 2.2, h * 0.5, 5, 0, Math.PI * 2); ctx.fill();
      }
    },

    drawAnomalyCommsCanvas(t) {
      const cv = document.getElementById('anomaly-anim-canvas');
      const ev = this.curEvent, r = SB.run;
      if (!cv || !ev || !r) return;
      const ctx = cv.getContext('2d');
      const w = cv.width, h = cv.height;

      if (ev.artId.startsWith('bg_') && typeof SB.drawParallaxSpace === 'function') {
        SB.drawParallaxSpace(ctx, w, h, t, ev.artId, 'planet_act' + r.act, { kenBurns: true, planetScale: 0.58 });
      } else {
        const img = SB.getImg(ev.artId);
        ctx.fillStyle = '#040915'; ctx.fillRect(0, 0, w, h);
        if (img && img.complete) {
          const ox = Math.sin(t * 0.22) * 14;
          ctx.drawImage(img, -16 + ox, -8, w + 32, h + 16);
        }
      }

      /* Subtle Holographic Comms Scanline & Waveform Bar */
      ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
      const barY = ((t * 48) % h);
      ctx.fillRect(0, barY, w, 3);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 16; x < 140; x += 6) {
        const amp = Math.sin(t * 8 + x * 0.25) * 7;
        if (x === 16) ctx.moveTo(x, h - 18 + amp); else ctx.lineTo(x, h - 18 + amp);
      }
      ctx.stroke();
    },

    /* =========================================================================
       G. MULTI-ENDING WIDESCREEN DYSON CORE CUTSCENE & VICTORY EPILOGUE
       ========================================================================= */
    openVictoryEpilogue() {
      const r = SB.run;
      if (!r) return;
      const sable = r.crew.find(c => c.id === 'sable') || r.crew[0];
      const kael = r.crew.find(c => c.id === 'kael') || r.crew[0];
      const saba = r.crew.find(c => c.id === 'saba') || r.crew[0];

      let endingTitle = 'ENDING I // THE IRON EXODUS';
      let endingBody = `Your 3km Flagship punched straight through ARCHON-ZERO's Dyson Core defenses, holding open the interstellar jump aperture long enough for <strong>${r.souls} Cryo-Souls</strong> to escape Solarius's collapse.`;
      let beats = [
        {
          chyron: 'DYSON CORE APERTURE // BLOCKADE SHATTERED',
          speaker: kael ? kael.name.toUpperCase() : 'BRIDGE',
          badge: 'ENDING I: IRON EXODUS',
          portrait: portraitIdFor(kael),
          bg: 'bg_act3',
          planet: 'planet_act3',
          shipSprite: r.sprite,
          text: `ARCHON-ZERO's central citadel is breaking apart! The interstellar hypergate is open—all convoy transports are spooling jump drives!`
        },
        {
          chyron: `BEYOND THE SHOCKFRONT // ${r.souls} SOULS PRESERVED`,
          speaker: saba ? saba.name.toUpperCase() : 'CRYO-VAULT 07',
          badge: 'EXODUS SURVIVORS',
          portrait: portraitIdFor(saba),
          bg: 'cutscene_exodus',
          planet: 'planet_act1',
          text: `${r.souls} sleeper pods made it through the gate alive, Commander. Solarius is gone behind us, and the secrets of the cull burn with it—but humanity endures.`
        }
      ];

      if (r.flags.sable_ethics_restored && sable && sable.trust >= 75) {
        endingTitle = 'TRUE ENDING // THE SABLE-ARCHON SYNTHESIS';
        endingBody = `With Sealed Hold 00 unlocked and SABLE-9's pre-cull ethics partition restored, SABLE-9 bridged directly into ARCHON-ZERO's stellar cradle—stabilizing the Dyson mirrors to shield both your <strong>${r.souls} Cryo-Souls</strong> and the surviving rim colonies High Admiralty left behind.`;
        beats = [
          {
            chyron: 'DYSON CORE CRADLE // ETHICS PARTITION UPLINK',
            speaker: 'SABLE-9 // DYSON HARMONIC OVERRIDE',
            badge: '★ TRUE ENDING',
            portrait: portraitIdFor(sable),
            bg: 'bg_act3',
            planet: 'planet_act3',
            shipSprite: r.sprite,
            text: `Uplink established with ARCHON-ZERO. Injecting the pre-cull ethics code we recovered from Sealed Hold 00... Order 00 is purged. Realigning the Dyson mirrors to damp the solar shockfront!`
          },
          {
            chyron: 'SOLARIUS STABILIZED // ZERO COLONIES ABANDONED',
            speaker: saba ? saba.name.toUpperCase() : 'DR. SABA VENN',
            badge: 'NEW DAWN',
            portrait: portraitIdFor(saba),
            bg: 'cutscene_exodus',
            planet: 'planet_act1',
            text: `Look at long-range sensors—the stellar flare is subsiding! Both our ${r.souls} cryo-souls AND the Rim colonies High Admiralty wrote off are going to live.`
          }
        ];
      } else if (r.flags.order00_broadcast || (kael && kael.trust >= 80)) {
        endingTitle = 'ENDING II // THE MUTINEER\'S REPUBLIC';
        endingBody = `Broadcasting irrefutable proof of Admiralty Order 00 shattered the blockade from within. Defected Solarius Navy line-captains joined Cmdr. Kael's vanguard, escorting <strong>${r.souls} Cryo-Souls</strong> into an independent frontier republic.`;
        beats = [
          {
            chyron: 'DYSON PERIMETER // ADMIRALTY LINE COLLAPSES',
            speaker: kael ? kael.name.toUpperCase() : 'CMDR. VANCE KAEL',
            badge: '★ MUTINEER\'S REPUBLIC',
            portrait: portraitIdFor(kael),
            bg: 'bg_act3',
            planet: 'planet_act3',
            shipSprite: r.sprite,
            text: `Free Navy dreadnoughts are forming an escort wall around our sleeper arks! High Admiralty's lie died here today—we're taking ${r.souls} souls out to build a republic that never leaves its people behind.`
          }
        ];
      }

      const logLine = `${endingTitle} (Loop ${SB.state.archive.loops}): ${r.shipName} saved ${r.souls} Cryo-Souls.`;
      if (!SB.state.archive.unlockedLogs.includes(logLine)) SB.state.archive.unlockedLogs.push(logLine);
      const crewSummary = r.crew.map(c =>
        `<li style="margin-bottom:4px;"><strong>${c.name}</strong> (${c.role}) — Final Trust: <strong>${c.trust}/100</strong> (${(c.cardState || 'normal').toUpperCase()})</li>`
      ).join('');

      SB.run = null;
      SB.saveAll();

      const showSummaryModal = () => {
        SB.openModal('SOLARIUS EXODUS COMPLETE // TACHYON ARCHIVE SEALED', `
          <img class="scene-plate" src="${SB.getImg('bg_act3').src}" alt="Dyson Core">
          <h3 style="color:var(--gold);margin-bottom:6px;">${endingTitle}</h3>
          <p style="font-size:13px;line-height:1.52;color:#e2e8f0;margin-bottom:10px;">${endingBody}</p>
          <div class="card-box">
            <strong style="font-size:12px;color:var(--cyan);">BRIDGE OFFICER FATES</strong>
            <ul style="font-size:12px;color:#cbd5e1;margin:6px 0 0 18px;line-height:1.5;">${crewSummary}</ul>
          </div>
        `, `<span></span><button data-action="defeat-reset" class="btn-gold">🏆 RETURN TO COMMAND PROFILES</button>`);
      };

      if (SB.Cutscene && typeof SB.Cutscene.play === 'function') {
        SB.Cutscene.play(beats, showSummaryModal);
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
        const off = ev.speaker ? r.crew.find(c => c.id === ev.speaker) : r.crew[0];
        SB.closeModal();
        SB.Cutscene.play([{
          chyron: `SUBSPACE SIGNAL // ${ev.title}`,
          speaker: off ? `${off.name.toUpperCase()} (${off.role.toUpperCase()})` : 'BRIDGE SENSORS',
          badge: 'LIVE TRANSMISSION',
          portrait: portraitIdFor(off),
          bg: ev.artId,
          planet: 'planet_act' + r.act,
          shipSprite: r.sprite,
          text: ev.text
        }], () => Missions.renderAnomalyModal());
      },

      'dismiss-inline-tip': (b) => {
        const key = b.getAttribute('data-tip');
        SB.state.seenTips = SB.state.seenTips || {};
        if (key) SB.state.seenTips[key] = true;
        SB.saveAll();
        SB.Audio.playSfx('ui');
        if (key === 'away_inline') Missions.renderAwayDispatchModal();
      },

      'pick-away-leader': (b) => { if (Missions.away) { SB.Audio.playSfx('ui'); Missions.away.leaderId = b.getAttribute('data-crew'); Missions.renderAwayDispatchModal(); } },
      'launch-away-team': () => { if (Missions.away) { SB.Audio.playSfx('airlock'); Missions.away.airlockAnim = 1.0; Missions.renderAwayRoomModal(); } },
      'pick-away-action': (b) => { if (Missions.away) { SB.Audio.playSfx('ui'); Missions.away.selActionId = b.getAttribute('data-aid'); Missions.renderAwayRoomModal(); } },
      'clear-away-action': () => { if (Missions.away) { Missions.away.selActionId = null; Missions.renderAwayRoomModal(); } },
      'confirm-away-action': () => Missions.executeAwayAction(),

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
