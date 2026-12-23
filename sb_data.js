/* STARBREAKER: ARCHEON — MODULE 2 sb_data.js — v3.16.0 (game build 3.16.0, 2026-12-22)
   v3.16.0: build bump.
   v3.15.0: Automated Flight Foundry description says what it launches (Viper, then Aegis, then Bomber) and where to see it.
   v3.14.0: glossary: Hunter Fleet replaces the Burn Line, with what it is and how to outrun it.
   v3.13.0: glossary rewritten for story v7 (Burn Line, Sleepers, Clean Papers, Legacy Echoes, Starbreaker, archive, hunches); enemies are Concord blockade, Consortium security, Syndicate and Choir escorts (bosses VIGIL, LEDGER, STARBREAKER); renamed Concord/Consortium items and CAIRN cards.
   v3.12.0: syncStoryData calls SB.afterStorySync (German card text is applied after effects are parsed from English); glossary: engine zone 60%, Crippled at 12% Hull, Boarding explains scuttle risk; Boarding Grapples cripple at 18% and cut scuttle risk.
   v3.11.0: Plating renamed Shield Regen (🔋); card cost audit (Rolling Broadside 2⚡, Choir Beam 2⚡, Siege Torpedo 2⚡, Entropy Beam, Recovery Dock, Coolant Vent, Jax Scrap Rig trimmed); officer card offers rotate; Vanguard Deflector 8; glossary: Starbreaker, Threat rises, Solar Charge.
   v3.10.3: STATUS_ICONS (one icon per status; Jammed is now 📵, Plating 🔩); new 🔣 Battle Icons glossary section.
   v3.10.2: Plating keyword explains the cap (8) and wear; Autoloader built-in Plating 3; Twin Flak 5×2, Capacitor Bank 8 shields, Rolling Broadside 8 dmg / 5 shields.
   v3.10.0: enemyScale() (per-act HP/damage from SB.BALANCE); ship balance (Vanguard 96 hull, 7-shield Deflector, 7-damage PDC, Autoloader +2 Plating; Spectre cloak 2 shields + Evasion, 3 cloaks); Evasion fades each turn; manual: Burn Line lore, Berth Codes, Hyperlanes, Long Jump, Legacy Echoes, Crew Voices.
   v3.9.0: manual entry for Archive Logs 📼.
   v3.8.0: Trust manual/keyword entries rewritten for earned loyalty.
   v3.7.0: Trust manual/keyword entries explain bonds and the one-talk-at-a-time rule.
   v3.5.0: new recruits guarantee a welcome-aboard salvage pick (no instant cards); manual entry updated.
   v3.4:   searchable GLOSSARY manual, Morale/Trust keywords, 10-card starters, art variants, officer salvage picks. */
(function() {
  'use strict';

  const SB = window.SB = window.SB || {};

  function cleanCid(raw) {
    if (typeof SB.cleanCrewId === 'function') return SB.cleanCrewId(raw);
    return String(raw || '').trim().toLowerCase()
      .replace(/^card_/, '')
      .replace(/^(?:crew_|sig_)+/, '')
      .replace(/_(neutral|loyal|defiant)$/, '')
      .replace(/[^a-z0-9_]/g, '');
  }

  function normArtKey(raw) {
    if (typeof SB.normalizeAssetKey === 'function') return SB.normalizeAssetKey(raw);
    return String(raw || '').trim().replace(/^card_(?:crew_){2,}/i, 'card_crew_').replace(/^(?:crew_){2,}/i, 'crew_');
  }

  /* 1. TACTICAL KEYWORD GLOSSARY */
  const KEYWORDS = {
    'Shields': 'Temporary hexagonal energy barrier that absorbs incoming damage until the start of your next turn.',
    'Power': 'Boosts damage dealt by every Weapon card hit by +X for the rest of combat.',
    'Shield Regen': 'Reinforced hull bulkheads: grants +X Shields at the end of each of your turns, then wears down by 1. Maximum 8. Shield Regen built into your ship (Reactive Hull, Autoloader) never wears below its starting value.',
    'Exposed': 'Target takes +50% extra weapon damage from hits. Decreases by 1 each turn.',
    'Jammed': 'Target deals 25% less weapon damage with attacks (📵). Decreases by 1 each turn.',
    'Plasma Burn': 'Superheated hull fire: deals X damage directly to Hull at start of enemy turn, then decreases by 1.',
    'Evasion': 'Optical phase shroud: completely dodges the next incoming enemy hit (consumes 1 stack per dodge). Unused Evasion fades when your next turn begins.',
    'Single-Use': 'Burns out into the Exhaust pile for the rest of this battle after being played.',
    'Solar Flare': 'Aeon-X Stance: Your Weapon cards deal 2x damage, but you take 1.5x damage from attacks.',
    'Void Shell': 'Aeon-X Stance: Cards grant +50% more Shields. Exiting Void Shell bursts +2⚡ Reactor Energy.',
    'Apex Singularity': 'Aeon-X Ultimate Stance: Grants +2⚡ on entry and 3x Weapon damage! Collapses to Neutral at end of turn.',
    'Viper Fighter': 'Autonomous spacecraft: fires rapid pulse cannons at an enemy at end of turn (or on Scramble).',
    'Aegis Drone': 'Autonomous defense craft: projects +4 Shields onto your Flagship at end of turn (or on Scramble).',
    'Ion Bomber': 'Heavy torpedo spacecraft: drops AoE Ion Warheads across ALL enemies at end of turn (or on Scramble).',
    'Wing Focus': 'Carrier Uplink: adds +X bonus damage/shields to every Viper Fighter, Aegis Drone, and Ion Bomber.',
    'Crippled': 'Enemy Engines disabled. Happens when an Engines-zone hit leaves a warship at 12% Hull or less. Allows Boarding, which can capture its trophy weapon but risks the crew scuttling it.',
    'Dorsal Mount': 'Fires from upper-superstructure dorsal turret batteries on your 3km Flagship.',
    'Ventral Mount': 'Fires from lower-belly ventral turret batteries beneath your 3km Flagship.',
    'Spinal Mount': 'Bolts a massive forward spinal lance directly onto your Flagship bow while present in your deck.',
    'Torpedo Bay': 'Installs armored cold-launch torpedo shutters onto your Flagship hull while present in your deck.',
    'Dual-Arc': 'Fires synchronized volleys from BOTH upper Dorsal and lower Ventral turret mounts.',
    'Hangar Bay': 'Slides open armored carrier blast doors to launch or command autonomous squadron craft.',
    'Draw': 'Pulls additional cards from your Draw Pile into your active hand (reshuffling Discard if needed).',
    'Hull': 'Structural hit points of a warship. If Flagship Hull reaches 0, the run ends.',
    'Energy': 'Reactor Energy (⚡) pays for cards. Refills to full (normally 3) at the start of every turn; unspent Energy is lost unless a card says otherwise.',
    'Overheat': 'Junk status card that clogs your hand. Spend 1⚡ to vent it (removes it for this battle). Added by 0-fuel jumps, some enemy attacks and risky cards.',
    'Thorns': 'Counter-damage: every time an enemy hits you, it takes this much damage back.',
    'Carry-Over Energy': 'Unspent ⚡ Energy is kept for your next turn instead of being lost.',
    'Delayed Shields': 'Shields that arrive at the start of your NEXT turn, so they protect you through the following enemy attack.',
    'Morale': 'How the crew and civilians are holding up (0–100%). 75%+ Inspired: draw +1 card at the start of every battle. 30% or less Shaken: start every battle with 1 less ⚡ Energy.',
    'Trust': 'Each officer\'s faith in you (0–100). It grows only as far as your shared history allows. ★ Evolve takes many shared moments, usually by Act III; at 30 or less cards Fracture ⚠.'
  };

  /* v3.10.3: one icon per battle status, used everywhere in combat (bars, pills, inspectors, glossary) */
  const STATUS_ICONS = {
    'Energy': '⚡', 'Shields': '🛡', 'Shield Regen': '🔋', 'Power': '⚔', 'Evasion': '👻', 'Exposed': '🎯', 'Jammed': '📵',
    'Plasma Burn': '🔥', 'Crippled': '🪝', 'Wing Focus': '🚀', 'Morale': '⚖️', 'Thorns': '🌵', 'Hull': '❤️',
    'Solar Flare': '⚛️', 'Void Shell': '⚛️', 'Apex Singularity': '⚛️'
  };

  /* v3.4 FULL PLAYER MANUAL — every resource, system and keyword, grouped for the ? glossary */
  const GLOSSARY = [
    { title: '🔣 Battle Icons (tap any ship or icon in a fight for details)', items: {
      '❤️ Hull': 'The number inside the big bar under a ship. At 0 that ship is destroyed. The bar turns amber below 50% and red below 25%.',
      '🛡 Shields': 'The thin blue bar above the hull bar. Absorbs damage before Hull. Yours reset at the start of each of your turns.',
      '⚡ Energy': 'Shown as ⚡ 2/3 above your hand. Pays for cards; refills every turn. Only ever used for Energy.',
      '🔋 Shield Regen': 'Gives that many Shields at the end of each of your turns, then wears down by 1 (max 8). Built-in Shield Regen never wears away.',
      '⚔ Power': 'Every weapon hit deals this much extra damage for the rest of the fight.',
      '👻 Evasion': 'Each stack completely dodges one incoming hit. Fades when your next turn begins.',
      '🎯 Exposed': 'Takes +50% weapon damage. Counts down by 1 each turn.',
      '📵 Jammed': 'Deals 25% less weapon damage. Counts down by 1 each turn. Aim at an enemy\'s bow WEAPONS reticle to jam it.',
      '🔥 Plasma Burn': 'Takes that much Hull damage at the start of its turn, then drops by 1.',
      '🪝 Crippled': 'An enemy whose engines are out. Tap it to board and capture its trophy weapon.',
      '🌵 Thorns': 'Enemies that hit you take this much damage back.',
      '🚀 Squadron / Wing Focus': 'Your carrier craft (Vipers, Aegis drones, Ion bombers) and the bonus every one of them gets.',
      '⚛️ Stance': 'The Aeon-X reactor stance: Solar Flare, Void Shell or Apex Singularity.',
      '★ ⚖️ ⚠ Morale': 'The morale pill above your hand shows your crew\'s morale in %. ★ = Inspired (75%+): +1 card at the start of every battle. ⚖️ = Steady. ⚠ = Shaken (30% or less): 1 less Energy on turn 1.',
      'Enemy intent badge': 'The badge above each enemy says what it will do on its turn: ⚔ 12 = attack for 12 (x2 = twice), 🛡 = shields up, 🚀 = launches a drone.'
    } },
    { title: '🚀 Convoy & Resources (top bar on the Star Chart)', items: {
      'Hull ❤️': 'Your flagship\'s health. Enemies, the Hunter Fleet and 0-fuel jumps damage it. If it reaches 0 the run ends. Repair at 🔧 Drydocks (+32%), through Flagship Deck events, with repair cards, with Solar Charge (+5) and automatically (+25%) after each boss.',
      'Fuel ⛽': 'Every jump to a new star costs 1 Fuel. Jumping with 0 Fuel overloads the reactor: -16 Hull, -140 Sleepers, -14% Morale, -5 Trust with every officer and 2 Overheat cards in your next battle. Earn Fuel from Elites, bosses (+2), boarding, events and Solar Charge (+2).',
      'Sleepers 🧬': 'The people asleep in your vault: tested-clean civilians you are carrying to Haven, plus anyone you rescue on the way (untested). The Hunter Fleet and 0-fuel jumps kill them; rescues add more. Your ending tells you how many made it, so treat it as your score.',
      'Morale ⚖️': 'How the crew and civilians are holding up (0–100%). 75%+ = Inspired: draw +1 card at the start of every battle. 30% or less = Shaken: start every battle with 1 less ⚡ Energy. It rises with mercy, shore leave at Drydocks and kind choices, and falls when the Hunter Fleet hits, on 0-fuel jumps and after harsh decisions.',
      'Credits 💳': 'Money. Spend it at 🛒 Black Markets on cards, subsystems and fuel, or to remove cards you don\'t want. Earned from battles, boarding, salvage and events.',
      'Sector 🌌': 'Which Act you are in (1–3) and how far across that Act\'s star chart you have travelled. Beat the 👑 Sector Warden at the far end to move to the next Act.',
      'Hunter Fleet 🚨': 'When the Concord sealed Solarius, Starbreaker sent a hunter squadron after every ship that ran. One of them is following your drive trail: it jumps every time you jump. Each jump it gets a little closer (more on 0-fuel jumps); detours and Solar Charge let it gain, Hyperlanes and Long Jumps pull you ahead. If it catches you: -14 Hull, -160 Sleepers, -10% Morale and a Concord Hunter joins the next fight. The red line on the star chart shows how far it has come.',
      'Clean Papers': 'Certificates saying a ship\'s passengers scanned clean. Haven checks them at the border; the Concord checks the blood. The Syndicate sells forged ones, and the freighter that broke the blockade on Day -2 was flying on them.',
      'Hyperlane ✦': 'A long gold lane on the star chart that skips over a column of stars. Costs 2 ⛽ instead of 1, but the Hunter Fleet only advances one step — the best way to pull ahead of it on the map.',
      'Long Jump ⏭': 'Skip a stop: jump to any star exactly two jumps away for 2 ⛽ while the Hunter Fleet advances only one step. Limited charges per run: the ⏳ Skip Drive upgrade, a Skip Coil at some Black Markets, and a few salvaged jump cores.',
      'Legacy Echoes ⏳': 'Earned every time a run ends: 1 per run, +2 per act reached, +1 per elite, +2 per boss, +5 for a victory. Spend them in ⏳ Legacy on the title screen for permanent upgrades: more fuel, hull, Long Jumps, a head start on the Hunter Fleet and more. Most first runs end in failure; each one makes the next one stronger.',
      'Crew Voices 🗣': 'Some choices only appear because a particular officer (or someone with a particular trait) is aboard. Taking one sides with them, and an officer who sees it differently will remember. Different crews see different options in the same crisis.',
      'Starbreaker': 'The Concord\'s sterilisation dreadnought. Under the Cordon Law it burns any world with the Bloom on it, and it is burning Solarius now. It waits at the border gate, scanning every ship that tries to leave.',
      'Threat rises': 'Enemies get tougher the deeper you push into each act, and again in each new act. Rushing straight for the boss leaves you too weak for it: take detours, fight, upgrade and recruit to keep up.',
      'Solar Charge ☀️': 'Stop for one cycle instead of jumping and unfurl the solar sails: you charge +2 Fuel while drones weld +5 Hull. The Hunter Fleet gains on you while you sit still.',
      'Faction Reputation': 'Your standing with the Syndicate, the Choir and the Free Fleet. At 25+ a faction sends a ship to strike every enemy (12 damage) and shield you (+10) at the start of Elite and Boss battles. Showing mercy when boarding raises it; scuttling ships lowers it.'
    } },
    { title: '👥 Crew', items: {
      'Bridge Officers': 'You pick 3 of 5 officers at the start of a run, and can rescue more on derelicts. Each has two traits, a personal story, crew talks on the Flagship Decks and signature cards.',
      'Archive Logs 📼': 'Records your archive keeps across every run: discoveries, confessions, things you witnessed. Some choices and events only exist if a particular log is in your archive, even one from an earlier run. Those options are marked 📼 and read as hunches.',
      'Trust': 'Each officer\'s faith in you (0–100), shaped by your choices — choices never tell you how someone will take them. Trust only grows as far as your shared history allows: every finished conversation, deck incident, personal event or hard call you go through with an officer is a shared moment. Evolving ★ takes many of them and usually happens in Act III; at most one officer can bloom early, in Act II, and every officer already ★ makes the next one take longer. Officers come to you when they want to talk, and not often. At 30 or less their cards Fracture ⚠.',
      'Signature Cards 👤': 'Officers\' personal cards. They are not in your starting deck: after each battle the salvage offers one from an officer aboard (marked 👤), alongside the normal picks. Newly recruited officers bring no cards on arrival — instead, the very next salvage is guaranteed to offer one of theirs.',
      'Traits': 'Each officer\'s specialities (Tactics, Ordnance, Cryo-Med, Empathy, Synth-Link, Astrogation, Engineering, Salvage, Ward-Craft). Away-mission orders marked with a trait need an officer who has it.',
      'Flagship Decks 🚀': 'Walk your own ship between jumps (free, no Fuel). Talk with officers, resolve shipboard incidents and check on the people in the isolation bay.'
    } },
    { title: '⚔️ Combat Basics', items: {
      'Energy ⚡': 'Pays for cards. Refills to full (normally 3) at the start of each of your turns. Unspent Energy is lost unless a card says it carries over.',
      'Hand, Draw, Discard & Burned piles': 'You draw 5 cards each turn. Played and unplayed cards go to the Discard pile; when the Draw pile runs out the Discard is shuffled back in. Single-Use cards go to the Burned pile for the rest of the battle.',
      'Playing a card': 'Drag a weapon card up onto an enemy to fire it; drag any other card above the dotted line to use it. Greyed-out cards show why they cannot be played (not enough ⚡, or a condition is missing).',
      'Enemy Intent': 'The badge above each enemy shows what it will do on its next turn (⚔ attack and damage, 🛡 shields, 🚀 launch a drone). Plan your shields around it.',
      'Target Zones': 'When aiming, each warship has three reticles. WEAPONS (front): 85% damage + Jams the ship (-25% on its next attack). CORE (middle): full damage. ENGINES (rear): 60% damage, and a hit that leaves the ship at 12% Hull or less Cripples it so you can board it.',
      'Boarding 🪝': 'A Crippled enemy can be boarded instead of destroyed: seize its trophy weapon card (+1 Fuel), spare its crew for faction reputation and trust, or strip it for credits, fuel and a log. Every boarding has a scuttle risk (shown before you commit): the crew blows their reactor, the prize is lost and the blast hits you. The risk drops the closer the ship is to 0 Hull, with Sgt. Rook or a Tactics officer aboard, with Boarding Grapples, and when you spare the crew.',
      'Squadron Craft': 'Carrier fighters (Viper, Aegis, Bomber) orbit your ship and act automatically at the end of every turn. Launching past your bay limit fires the oldest craft twice before replacing it.',
      'Subsystems': 'Permanent ship upgrades (icons in the combat bar) won from Elites, bosses and markets. Tap an icon to read what it does.',
      'Salvage': 'After every win: claim credits, sometimes fuel, and pick ONE card (or an officer card 👤). Elites and bosses also offer a subsystem.',
      'Stances (Aeon-X)': 'The Aeon-X switches between Solar Flare (2x weapon damage, take 1.5x damage), Void Shell (+50% shields, +2⚡ when you leave it) and Apex Singularity (3x damage for one turn).'
    } },
    { title: '✨ Status Effects & Card Keywords', items: KEYWORDS },
    { title: '🗺️ Star Chart Beacons', items: {
      '⚔️ Patrol': 'A standard fight.',
      '💀 Elite': 'A harder fight with better salvage: extra fuel and a subsystem pick.',
      '🛸 Derelict': 'An away mission: send an officer (and an optional support officer) through a boarded wreck room by room.',
      '🔧 Drydock': 'A free stop. Choose one service: repair 32% Hull, upgrade one card (+), or take +2 Fuel and shore leave (+8% Morale and trust with the crew).',
      '🛒 Black Market': 'Buy cards, subsystems and fuel; remove cards you don\'t want.',
      '❓ Signal': 'A story event: a distress call, a discovery or a hard choice.',
      '👑 Sector Warden': 'The boss at the end of each Act. Beating it repairs 25% hull, gives +2 fuel and opens the next Act.',
      'Lanes & Jumps': 'You can only jump along lit lanes to connected stars. Already-cleared stars can be crossed safely unless the Hunter Fleet has reached them.'
    } },
    { title: '🛸 Away Missions', items: {
      'Squad Integrity': 'Your boarding team\'s health. Risky orders cost Integrity; at 0 the team is evacuated (-7 Hull, -8% Morale, trust loss) but keeps what it found.',
      'Leader & Support Officer': 'The leader\'s traits unlock trait-marked orders. A support officer adds their traits as 🤝 Assists and can trigger Combo Perks.',
      'Combo Perks': 'Bonuses for sending the right pair: matching traits (e.g. Tactics + Ordnance = Breach & Clear) or specific officers who have bonded in their crew talks.',
      'Forked Routes': 'Many wrecks branch. Hidden routes appear with the Hull Schematics perk or the right combo; the room map shows unexplored rooms as ?.',
      'Emergency Extraction': 'Leave at any time and keep everything recovered so far.'
    } },
    { title: '🔁 Story & Runs', items: {
      'The Archive': 'Everything your crews have learned across runs. When a run ends, the logs you recovered stay for the next one.',
      'Archive Logs': 'Story evidence recovered from wrecks, boarding and choices. Logs carry over between runs and are listed at the top of this archive.',
      'Hunches': 'Some choices only appear on a later run, once you know something you have no way of knowing. They are marked [HUNCH].',
      'Endings': 'Where you end up depends on what you uncovered, who you trusted and what you declared at the border. Officers aboard with high or low trust get their own final words.'
    } }
  ];

  /* 2. PLAYABLE 3KM EXODUS FLAGSHIPS */
  const SHIPS = [
    {
      id: 'vanguard', name: 'Vanguard-Class Dreadnought', sprite: 'ship_vanguard',
      hp: 96, fuel: 7, subsys: 'autoloader', maxBays: 2,
      tag: '3.1km Heavy Spinal & Dorsal/Ventral Broadside Dreadnought',
      desc: 'Bolts heavy spinal rail-lances, dorsal PDCs, and ventral siege batteries to armored hardpoints. Excels at Shield Regen fortification and kinetic Shield-Ram slams.',
      starter: ['v_autocannon','v_autocannon','v_autocannon','v_autocannon','v_autocannon','v_deflector','v_deflector','v_deflector','v_deflector','v_railgun']
    },
    {
      id: 'spectre', name: 'Spectre-7 Stealth Cruiser', sprite: 'ship_spectre',
      hp: 68, fuel: 8, subsys: 'cloak_coil', maxBays: 2,
      tag: '2.4km Optical-Cloak & Plasma Sabotage Cruiser',
      desc: 'Agile black-ops cruiser pairing dorsal pulse lasers with ventral plasma needles, 0-cost Micro-Dart swarms, and Evasion ambush multipliers.',
      starter: ['s_pulse','s_pulse','s_pulse','s_pulse','s_pulse','s_cloak','s_cloak','s_cloak','s_belly_laser','s_needle']
    },
    {
      id: 'sovereign', name: 'Sovereign-Class Ark Carrier', sprite: 'ship_sovereign',
      hp: 78, fuel: 7, subsys: 'flight_uplink', maxBays: 4,
      tag: '3.6km Twin-Prong Deep-Space Squadron Mothership',
      desc: 'Deep-space carrier with hydraulically sliding blast-door hangars, dorsal/ventral CIWS turrets, Viper Fighters, Aegis Drones & Ion Heavy Bombers.',
      starter: ['c_point','c_point','c_point','c_point','c_point','c_barrier','c_barrier','c_barrier','c_barrier','c_viper']
    },
    {
      id: 'aeon', name: 'Aeon-X Singularity Vessel', sprite: 'ship_aeon',
      hp: 72, fuel: 7, subsys: 'tachyon_prism', maxBays: 2,
      tag: '2.8km Experimental Horizon-Stance Capital Craft',
      desc: 'Cycles dorsal solar emitters and ventral void projectors between Solar Flare (2x weapon output), Void Shell (+50% Shields & +2⚡ exit burst), and 3x Apex Singularity.',
      starter: ['a_bolt','a_bolt','a_bolt','a_bolt','a_bolt','a_ward','a_ward','a_ward','a_ward','a_solar']
    }
  ];

  /* 3. DEFAULT NORMALIZED (0..1) ARTICULATED HARDPOINT & HANGAR RIGS (DISTINCT DORSAL TOP & VENTRAL BELLY MOUNTS) */
  const DEFAULT_RIGS = {
    ship_vanguard: {
      spinal: { x: 0.86, y: 0.50, sprite: 'wpn_spinal_lance' },
      turrets: [
        { id: 't1', x: 0.44, y: 0.31, mount: 'dorsal_turret', sprite: 'wpn_turret_kinetic' },
        { id: 't2', x: 0.63, y: 0.34, mount: 'dorsal_turret', sprite: 'wpn_turret_rail' },
        { id: 't3', x: 0.50, y: 0.69, mount: 'ventral_turret', sprite: 'wpn_turret_kinetic' },
        { id: 't4', x: 0.67, y: 0.66, mount: 'ventral_turret', sprite: 'wpn_turret_rail' }
      ],
      torpedoes: [{ id: 'tp1', x: 0.72, y: 0.54 }, { id: 'tp2', x: 0.57, y: 0.57 }],
      hangars: [{ id: 'h1', x: 0.35, y: 0.50, w: 0.13, h: 0.10 }],
      thrusters: [{ x: 0.08, y: 0.42, r: 1.1, col: '#38bdf8' }, { x: 0.08, y: 0.58, r: 1.1, col: '#38bdf8' }]
    },
    ship_spectre: {
      spinal: { x: 0.89, y: 0.50, sprite: 'wpn_spinal_lance' },
      turrets: [
        { id: 't1', x: 0.52, y: 0.34, mount: 'dorsal_turret', sprite: 'wpn_turret_beam' },
        { id: 't2', x: 0.64, y: 0.66, mount: 'ventral_turret', sprite: 'wpn_turret_beam' }
      ],
      torpedoes: [{ id: 'tp1', x: 0.73, y: 0.52 }, { id: 'tp2', x: 0.59, y: 0.55 }],
      hangars: [{ id: 'h1', x: 0.39, y: 0.50, w: 0.11, h: 0.09 }],
      thrusters: [{ x: 0.09, y: 0.50, r: 1.25, col: '#a78bfa' }]
    },
    ship_sovereign: {
      spinal: { x: 0.84, y: 0.50, sprite: 'wpn_spinal_lance' },
      turrets: [
        { id: 't1', x: 0.49, y: 0.25, mount: 'dorsal_turret', sprite: 'wpn_turret_kinetic' },
        { id: 't2', x: 0.49, y: 0.75, mount: 'ventral_turret', sprite: 'wpn_turret_kinetic' }
      ],
      torpedoes: [{ id: 'tp1', x: 0.67, y: 0.31 }, { id: 'tp2', x: 0.67, y: 0.69 }],
      hangars: [
        { id: 'h1', x: 0.64, y: 0.44, w: 0.18, h: 0.11 },
        { id: 'h2', x: 0.44, y: 0.56, w: 0.16, h: 0.10 }
      ],
      thrusters: [
        { x: 0.08, y: 0.36, r: 1.0, col: '#fbbf24' },
        { x: 0.07, y: 0.50, r: 1.3, col: '#38bdf8' },
        { x: 0.08, y: 0.64, r: 1.0, col: '#fbbf24' }
      ]
    },
    ship_aeon: {
      spinal: { x: 0.87, y: 0.50, sprite: 'wpn_spinal_lance' },
      turrets: [
        { id: 't1', x: 0.51, y: 0.32, mount: 'dorsal_turret', sprite: 'wpn_turret_beam' },
        { id: 't2', x: 0.56, y: 0.68, mount: 'ventral_turret', sprite: 'wpn_turret_beam' }
      ],
      torpedoes: [{ id: 'tp1', x: 0.69, y: 0.50 }],
      hangars: [{ id: 'h1', x: 0.38, y: 0.50, w: 0.11, h: 0.09 }],
      thrusters: [{ x: 0.10, y: 0.44, r: 1.05, col: '#fbbf24' }, { x: 0.10, y: 0.56, r: 1.05, col: '#a78bfa' }]
    }
  };

  /* Guarantees imported custom shipRigs from art_foundry always have distinct dorsal (top) and ventral (belly) turrets */
  function normalizeRigTurrets(rawRig, isEnemy) {
    const rig = Object.assign({}, rawRig);
    const list = Array.isArray(rig.turrets) ? rig.turrets.map(t => Object.assign({}, t)) : [];
    if (!list.length) {
      list.push(
        { id: 't_dorsal', x: isEnemy ? 0.45 : 0.50, y: 0.33, mount: 'dorsal_turret', sprite: 'wpn_turret_kinetic' },
        { id: 't_ventral', x: isEnemy ? 0.38 : 0.54, y: 0.67, mount: 'ventral_turret', sprite: 'wpn_turret_beam' }
      );
    } else if (list.length === 1) {
      const t0 = list[0];
      t0.mount = (t0.y <= 0.5) ? 'dorsal_turret' : 'ventral_turret';
      const mirrorMount = t0.mount === 'dorsal_turret' ? 'ventral_turret' : 'dorsal_turret';
      const mirrorY = t0.mount === 'dorsal_turret' ? Math.min(0.76, Math.max(0.62, 1 - t0.y)) : Math.max(0.24, Math.min(0.38, 1 - t0.y));
      list.push({
        id: (t0.id || 't1') + '_mirror',
        x: Math.max(0.28, Math.min(0.74, t0.x + 0.04)),
        y: mirrorY,
        mount: mirrorMount,
        sprite: t0.sprite || 'wpn_turret_kinetic'
      });
    } else {
      list.forEach(t => {
        if (t.mount !== 'dorsal_turret' && t.mount !== 'ventral_turret') {
          t.mount = (t.y < 0.50) ? 'dorsal_turret' : 'ventral_turret';
        }
      });
      const hasDorsal = list.some(t => t.mount === 'dorsal_turret');
      const hasVentral = list.some(t => t.mount === 'ventral_turret');
      if (!hasDorsal) {
        const topMost = list.reduce((a, b) => (a.y <= b.y ? a : b));
        topMost.mount = 'dorsal_turret';
      }
      if (!hasVentral) {
        const botMost = list.reduce((a, b) => (a.y > b.y ? a : b));
        botMost.mount = 'ventral_turret';
      }
    }
    rig.turrets = list;
    return rig;
  }

  function getShipRig(spriteId, isEnemy, isCarrier) {
    /* v3.4: art variants (<hull>__v2) use their own rig if rigged, else inherit the base hull's rig */
    const baseId = String(spriteId || '').replace(/__v\d+$/, '');
    const ext = SB.assets && SB.assets.rigs && (SB.assets.rigs[spriteId] || SB.assets.rigs[baseId]);
    if (baseId !== spriteId && !(SB.assets && SB.assets.rigs && SB.assets.rigs[spriteId]) && !ext) return getShipRig(baseId, isEnemy, isCarrier);
    if (ext && (Array.isArray(ext.turrets) || ext.spinal || Array.isArray(ext.hangars))) {
      const baseFallback = DEFAULT_RIGS[spriteId] || DEFAULT_RIGS.ship_vanguard;
      return normalizeRigTurrets(Object.assign({}, baseFallback, ext), isEnemy);
    }
    if (DEFAULT_RIGS[spriteId]) return normalizeRigTurrets(DEFAULT_RIGS[spriteId], isEnemy);
    if (isEnemy) {
      return {
        spinal: { x: 0.14, y: 0.50, sprite: 'wpn_spinal_lance' },
        turrets: [
          { id: 'et1', x: 0.45, y: 0.34, mount: 'dorsal_turret', sprite: 'wpn_turret_kinetic' },
          { id: 'et2', x: 0.37, y: 0.66, mount: 'ventral_turret', sprite: 'wpn_turret_beam' }
        ],
        torpedoes: [{ id: 'etp1', x: 0.28, y: 0.54 }],
        hangars: isCarrier ? [{ id: 'eh1', x: 0.36, y: 0.50, w: 0.18, h: 0.12 }] : [],
        zones: {
          weapons: { x: 0.26, y: 0.38, label: 'WEAPONS' },
          core: { x: 0.50, y: 0.50, label: 'CORE' },
          engines: { x: 0.82, y: 0.52, label: 'ENGINES' }
        },
        thrusters: [{ x: 0.92, y: 0.45, r: 1.0, col: '#f43f5e' }, { x: 0.92, y: 0.56, r: 1.0, col: '#fb923c' }]
      };
    }
    return normalizeRigTurrets(DEFAULT_RIGS.ship_vanguard, false);
  }

  /* 4. FLAGSHIP SUBSYSTEMS (RELICS) */
  const SUBSYSTEMS = {
    autoloader: { id: 'autoloader', name: 'Autoloader Munitions Feed', icon: '⚙️', tier: 'starter', price: 140, desc: 'Every battle: start with +3 Shield Regen that never wears down (+3 Shields each turn end). Turn 1: draw +1 extra card and gain +4 Shields.' },
    cloak_coil: { id: 'cloak_coil', name: 'Phase-Cloak Emitter', icon: '👻', tier: 'starter', price: 140, desc: 'Start every battle cloaked with +1 Evasion (dodges the first enemy hit).' },
    flight_uplink: { id: 'flight_uplink', name: 'Automated Flight Deck', icon: '🛫', tier: 'starter', price: 140, desc: 'Turn 1 of every battle: Open Hangar Bay 1 and auto-launch 1 Viper Fighter.' },
    tachyon_prism: { id: 'tachyon_prism', name: 'Tachyon Horizon Prism', icon: '⚛️', tier: 'starter', price: 140, desc: 'The first time you enter a Stance each battle, gain +1⚡ Energy and Draw 1 card.' },
    reactive_hull: { id: 'reactive_hull', name: 'Reactive Titanium Bulkheads', icon: '🛡️', tier: 'common', price: 135, desc: 'Start every battle with +2 Shield Regen (+2 Shields at the end of every turn).' },
    magnetic_rails: { id: 'magnetic_rails', name: 'Superconducting Rail Coils', icon: '⚡', tier: 'common', price: 145, desc: 'Start every battle with +1 Power (+1 damage on every weapon hit).' },
    cryo_capacitor: { id: 'cryo_capacitor', name: 'Zero-Kelvin Capacitor', icon: '❄️', tier: 'uncommon', price: 165, desc: 'Turn 1 of every battle: Gain +1⚡ bonus Reactor Energy.' },
    boarding_clamps: { id: 'boarding_clamps', name: 'Magnetic Boarding Grapples', icon: '🪝', tier: 'uncommon', price: 155, desc: 'Enemy Engines cripple at 18% Hull (instead of 12%), scuttle risk -10%, and Boarding yields +25 extra Credits.' },
    flak_matrix: { id: 'flak_matrix', name: '30mm Point-Defense Matrix', icon: '💥', tier: 'common', price: 130, desc: 'Whenever an enemy hits your Shields, fire back 4 kinetic counter-damage.' },
    plasma_injector: { id: 'plasma_injector', name: 'White-Hot Plasma Injector', icon: '🔥', tier: 'uncommon', price: 160, desc: 'Whenever you apply Plasma Burn, apply +2 additional Plasma Burn.' },
    drone_catapult: { id: 'drone_catapult', name: 'EM Hangar Catapult', icon: '🚀', tier: 'uncommon', price: 165, desc: 'Gain +1 Max Squadron Bay and +1 Wing Focus for all autonomous craft.' },
    horizon_gyro: { id: 'horizon_gyro', name: 'Singularity Stabilizer', icon: '🌀', tier: 'uncommon', price: 160, desc: 'Whenever you switch or exit Stances, gain +4 Shields.' },
    salvage_beacon: { id: 'salvage_beacon', name: 'Exodus Salvage Transponder', icon: '📡', tier: 'common', price: 120, desc: 'Gain +18 extra Credits after every combat victory and +1 Fuel at Bosses.' },
    emergency_thrusters: { id: 'emergency_thrusters', name: 'Emergency Maneuver Jets', icon: '💨', tier: 'uncommon', price: 155, desc: 'The first time your Hull takes unshielded damage each battle, gain +8 Shields & +1 Evasion.' },
    admiralty_cipher: { id: 'admiralty_cipher', name: 'Concord Targeting Cipher', icon: '🎯', tier: 'elite', price: 195, desc: 'Turn 1 of every battle: Apply 2 Exposed and 1 Jammed to ALL enemy ships.' },
    void_siphon: { id: 'void_siphon', name: 'Dark-Matter Hull Siphon', icon: '🩸', tier: 'elite', price: 190, desc: 'Repair +4 Flagship Hull HP after every victorious battle.' },
    dyson_core_shard: { id: 'dyson_core_shard', name: 'Starbreaker Reactor Core', icon: '☀️', tier: 'boss', price: 260, desc: 'Gain +1⚡ Max Reactor Energy every turn!' },
    fuel_scoop: { id: 'fuel_scoop', name: 'Bussard Hydrogen Scoop', icon: '⛽', tier: 'common', price: 130, desc: 'Every 3 victorious battles refines +1 Hyper-Fuel for the Exodus Convoy.' }
  };

  /* 5. DECLARATIVE 118+ CARD ARMAMENT, MODULE, CREW & TROPHY DATABASE */
  const CARDS = {
    /* ================= VANGUARD-CLASS DREADNOUGHT (21 CARDS) ================= */
    v_autocannon: {
      id: 'v_autocannon', name: '30mm Dorsal PDC', ship: 'vanguard', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_cannon', mount: 'dorsal_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 7, hits: 1 }, desc: 'Dorsal Mount. Fire dorsal rotary burst for 7 damage.',
      up: { fx: { dmg: 10, hits: 1 }, desc: 'Dorsal Mount. Fire dorsal rotary burst for 10 damage.' }
    },
    v_ventral_flak: {
      id: 'v_ventral_flak', name: 'Ventral Belly Cannon', ship: 'vanguard', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_cannon', mount: 'ventral_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 5, shield: 2 }, desc: 'Ventral Mount. Fire lower-belly cannon for 5 damage and +2 Shields.',
      up: { fx: { dmg: 8, shield: 3 }, desc: 'Ventral Mount. Fire lower-belly cannon for 8 damage and +3 Shields.' }
    },
    v_deflector: {
      id: 'v_deflector', name: 'Deflector Grid', ship: 'vanguard', type: 'system', rarity: 'starter',
      cost: 1, target: 'self', art: 'card_shield', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 8 }, desc: 'Raise +8 Shields.',
      up: { fx: { shield: 11 }, desc: 'Raise +11 Shields.' }
    },
    v_railgun: {
      id: 'v_railgun', name: 'Heavy Gauss Railgun', ship: 'vanguard', type: 'weapon', rarity: 'starter',
      cost: 2, target: 'enemy', art: 'card_railgun', mount: 'dorsal_turret', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 12, exposed: 2 }, desc: 'Dorsal Mount. Deal 12 damage and apply 2 Exposed.',
      up: { fx: { dmg: 16, exposed: 3 }, desc: 'Dorsal Mount. Deal 16 damage and apply 3 Exposed.' }
    },
    v_shield_ram: {
      id: 'v_shield_ram', name: 'Aegis Kinetic Slam', ship: 'vanguard', type: 'weapon', rarity: 'common',
      cost: 1, target: 'enemy', art: 'card_armor', mount: 'ventral_turret', sfx: 'kinetic', vfx: 'rail',
      fx: { dmg: 0, special: 'shield_slam', shield: 3 }, desc: 'Ventral Mount. Gain +3 Shields, then deal damage equal to your total Shields.',
      up: { fx: { dmg: 4, special: 'shield_slam', shield: 5 }, desc: 'Ventral Mount. Gain +5 Shields, then deal 4 + your total Shields as damage.' }
    },
    v_twin_flak: {
      id: 'v_twin_flak', name: 'Twin Flak Battery', ship: 'vanguard', type: 'weapon', rarity: 'common',
      cost: 1, target: 'enemy', art: 'card_cannon', mount: 'dorsal_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 5, hits: 2 }, desc: 'Dorsal Mount. Fire 2 rapid flak bursts for 5 damage each.',
      up: { fx: { dmg: 7, hits: 2 }, desc: 'Dorsal Mount. Fire 2 rapid flak bursts for 7 damage each.' }
    },
    v_crossfire: {
      id: 'v_crossfire', name: 'Dorsal-Ventral Crossfire', ship: 'vanguard', type: 'weapon', rarity: 'uncommon',
      cost: 1, target: 'enemy', art: 'card_railgun', mount: 'dual_turret', sfx: 'railgun', vfx: 'tracer',
      fx: { dmg: 5, hits: 2, exposed: 1 }, desc: 'Fire BOTH Dorsal & Ventral batteries for 5 damage x 2 and apply 1 Exposed.',
      up: { fx: { dmg: 7, hits: 2, exposed: 2 }, desc: 'Fire BOTH Dorsal & Ventral batteries for 7 damage x 2 and apply 2 Exposed.' }
    },
    v_keel_mortar: {
      id: 'v_keel_mortar', name: 'Keel Siege Howitzer', ship: 'vanguard', type: 'weapon', rarity: 'uncommon',
      cost: 2, target: 'enemy', art: 'card_cannon', mount: 'ventral_turret', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 15, jammed: 2 }, desc: 'Ventral Mount. Deal 15 heavy shell damage and apply 2 Jammed.',
      up: { fx: { dmg: 20, jammed: 3 }, desc: 'Ventral Mount. Deal 20 heavy shell damage and apply 3 Jammed.' }
    },
    v_capacitor_bank: {
      id: 'v_capacitor_bank', name: 'Armored Capacitor Bank', ship: 'vanguard', type: 'system', rarity: 'common',
      cost: 1, target: 'self', art: 'card_shield', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 8, draw: 1 }, desc: 'Gain +8 Shields and Draw 1 card.',
      up: { fx: { shield: 11, draw: 1 }, desc: 'Gain +11 Shields and Draw 1 card.' }
    },
    v_reactive_slam: {
      id: 'v_reactive_slam', name: 'Bulkhead Bracing', ship: 'vanguard', type: 'system', rarity: 'common',
      cost: 1, target: 'self', art: 'card_armor', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 6, plating: 1 }, desc: 'Gain +6 Shields and +1 Shield Regen.',
      up: { fx: { shield: 9, plating: 2 }, desc: 'Gain +9 Shields and +2 Shield Regen.' }
    },
    v_salvo_loader: {
      id: 'v_salvo_loader', name: 'Torpedo Magazine Pod', ship: 'vanguard', type: 'weapon', rarity: 'uncommon',
      cost: 1, target: 'enemy', art: 'card_missile', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { dmg: 10, draw: 1 }, desc: 'Torpedo Bay. Launch armored warhead for 10 damage and Draw 1 card.',
      up: { fx: { dmg: 14, draw: 1 }, desc: 'Torpedo Bay. Launch armored warhead for 14 damage and Draw 1 card.' }
    },
    v_ablative: {
      id: 'v_ablative', name: 'Ablative Bulkheads', ship: 'vanguard', type: 'module', rarity: 'uncommon',
      cost: 1, target: 'self', art: 'card_armor', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { plating: 3, shield: 4, exhaust: true }, desc: 'Gain +3 Shield Regen and +4 Shields. Single-Use.',
      up: { fx: { plating: 4, shield: 7, exhaust: true }, desc: 'Gain +4 Shield Regen and +7 Shields. Single-Use.' }
    },
    v_vent_coolant: {
      id: 'v_vent_coolant', name: 'Emergency Coolant Vent', ship: 'vanguard', type: 'system', rarity: 'uncommon',
      cost: 0, target: 'self', art: 'card_reactor', mount: null, sfx: 'emp', vfx: 'buff',
      fx: { selfHp: 4, energy: 1, draw: 2, exhaust: true }, desc: 'Lose 4 Hull HP. Gain +1⚡ Energy and Draw 2 cards. Single-Use.',
      up: { fx: { selfHp: 3, energy: 2, draw: 2, exhaust: true }, desc: 'Lose 3 Hull HP. Gain +2⚡ Energy and Draw 2 cards. Single-Use.' }
    },
    v_siege_lance: {
      id: 'v_siege_lance', name: 'Siege Spinal Lance', ship: 'vanguard', type: 'weapon', rarity: 'rare',
      cost: 3, target: 'enemy', art: 'card_railgun', mount: 'spinal_mount', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 24, powerMult: 3 }, desc: 'Spinal Mount. Deal 24 damage. Power affects this weapon 3x!',
      up: { fx: { dmg: 30, powerMult: 4 }, desc: 'Spinal Mount. Deal 30 damage. Power affects this weapon 4x!' }
    },
    v_broadside: {
      id: 'v_broadside', name: 'Rolling Broadside', ship: 'vanguard', type: 'weapon', rarity: 'common',
      cost: 2, target: 'all', art: 'card_cannon', mount: 'ventral_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 9, shield: 7 }, desc: 'Ventral Mount. Deal 9 damage to ALL enemies and gain +7 Shields.',
      up: { fx: { dmg: 12, shield: 9 }, desc: 'Ventral Mount. Deal 12 damage to ALL enemies and gain +9 Shields.' }
    },
    v_overdrive: {
      id: 'v_overdrive', name: 'Weapons Overdrive', ship: 'vanguard', type: 'module', rarity: 'uncommon',
      cost: 1, target: 'self', art: 'card_reactor', mount: null, sfx: 'confirm', vfx: 'buff',
      fx: { power: 2, exhaust: true }, desc: 'Gain +2 Power for the rest of combat. Single-Use.',
      up: { fx: { power: 3, exhaust: true }, desc: 'Gain +3 Power for the rest of combat. Single-Use.' }
    },
    v_fortify: {
      id: 'v_fortify', name: 'Overcharge Citadel', ship: 'vanguard', type: 'system', rarity: 'rare',
      cost: 2, target: 'self', art: 'card_shield', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { special: 'double_shield', exhaust: true }, desc: 'Double your current Shields! Single-Use.',
      up: { cost: 1, fx: { special: 'double_shield', exhaust: true }, desc: 'Double your current Shields! Single-Use.' }
    },
    v_piercer: {
      id: 'v_piercer', name: 'Sabot Bunker-Buster', ship: 'vanguard', type: 'weapon', rarity: 'uncommon',
      cost: 1, target: 'enemy', art: 'card_railgun', mount: 'dorsal_turret', sfx: 'railgun', vfx: 'rail',
      fx: { stripShield: true, dmg: 9, exposed: 1 }, desc: 'Dorsal Mount. Shatter ALL target Shields, then deal 9 damage and 1 Exposed.',
      up: { fx: { stripShield: true, dmg: 13, exposed: 2 }, desc: 'Dorsal Mount. Shatter ALL target Shields, then deal 13 damage and 2 Exposed.' }
    },
    v_munitions: {
      id: 'v_munitions', name: 'Armored Magazine', ship: 'vanguard', type: 'weapon', rarity: 'common',
      cost: 1, target: 'enemy', art: 'card_armor', mount: 'ventral_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 8, nextShield: 6 }, desc: 'Ventral Mount. Deal 8 damage. Gain +6 Shields at the start of next turn.',
      up: { fx: { dmg: 11, nextShield: 9 }, desc: 'Ventral Mount. Deal 11 damage. Gain +9 Shields at the start of next turn.' }
    },
    v_counter_battery: {
      id: 'v_counter_battery', name: 'Counter-Battery Core', ship: 'vanguard', type: 'module', rarity: 'uncommon',
      cost: 2, target: 'self', art: 'card_armor', mount: 'dorsal_turret', sfx: 'shieldUp', vfx: 'shield',
      fx: { plating: 3, thorns: 4, exhaust: true }, desc: 'Gain +3 Shield Regen and deal 4 counter-damage whenever hit. Single-Use.',
      up: { fx: { plating: 4, thorns: 6, exhaust: true }, desc: 'Gain +4 Shield Regen and deal 6 counter-damage whenever hit. Single-Use.' }
    },
    v_omega_salvo: {
      id: 'v_omega_salvo', name: 'Omega Torpedo Salvo', ship: 'vanguard', type: 'weapon', rarity: 'rare',
      cost: 2, target: 'all', art: 'card_missile', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { dmg: 6, hits: 3, addDiscard: 'st_overheat' }, desc: 'Torpedo Bay. Fire 3 waves of 6 damage at ALL enemies. Adds 1 Overheat to Discard.',
      up: { fx: { dmg: 8, hits: 3, addDiscard: 'st_overheat' }, desc: 'Torpedo Bay. Fire 3 waves of 8 damage at ALL enemies. Adds 1 Overheat to Discard.' }
    },

    /* ================= SPECTRE-7 STEALTH CRUISER (21 CARDS) ================= */
    s_pulse: {
      id: 's_pulse', name: 'Dorsal Pulse Laser', ship: 'spectre', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_stealth', mount: 'dorsal_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 3, hits: 2 }, desc: 'Dorsal Mount. Fire 2 precision laser pulses for 3 damage each.',
      up: { fx: { dmg: 5, hits: 2 }, desc: 'Dorsal Mount. Fire 2 precision laser pulses for 5 damage each.' }
    },
    s_belly_laser: {
      id: 's_belly_laser', name: 'Ventral Sabotage Beam', ship: 'spectre', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_plasma', mount: 'ventral_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 5, jammed: 1 }, desc: 'Ventral Mount. Slice lower hull for 5 damage and apply 1 Jammed.',
      up: { fx: { dmg: 8, jammed: 2 }, desc: 'Ventral Mount. Slice lower hull for 8 damage and apply 2 Jammed.' }
    },
    s_cloak: {
      id: 's_cloak', name: 'Optical Phase Cloak', ship: 'spectre', type: 'system', rarity: 'starter',
      cost: 1, target: 'self', art: 'card_stealth', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 2, evasion: 1 }, desc: 'Gain +2 Shields and +1 Evasion.',
      up: { fx: { shield: 5, evasion: 1 }, desc: 'Gain +5 Shields and +1 Evasion.' }
    },
    s_needle: {
      id: 's_needle', name: 'Plasma Needle', ship: 'spectre', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_plasma', mount: 'ventral_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 4, burn: 4 }, desc: 'Ventral Mount. Deal 4 damage and ignite 4 Plasma Burn.',
      up: { fx: { dmg: 6, burn: 6 }, desc: 'Ventral Mount. Deal 6 damage and ignite 6 Plasma Burn.' }
    },
    s_dart_pod: {
      id: 's_dart_pod', name: 'Micro-Dart Pod', ship: 'spectre', type: 'system', rarity: 'common',
      cost: 1, target: 'self', art: 'card_missile', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'buff',
      fx: { addHand: ['tok_micro_dart', 'tok_micro_dart'] }, desc: 'Torpedo Bay. Load two 0-cost Micro-Darts into your hand.',
      up: { fx: { addHand: ['tok_micro_dart', 'tok_micro_dart', 'tok_micro_dart'] }, desc: 'Torpedo Bay. Load three 0-cost Micro-Darts into your hand.' }
    },
    s_shadow_torp: {
      id: 's_shadow_torp', name: 'Cold-Launch Seekers', ship: 'spectre', type: 'weapon', rarity: 'common',
      cost: 1, target: 'enemy', art: 'card_missile', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { dmg: 8, burn: 3 }, desc: 'Torpedo Bay. Cold-launch stealth warhead for 8 damage and 3 Plasma Burn.',
      up: { fx: { dmg: 11, burn: 5 }, desc: 'Torpedo Bay. Cold-launch stealth warhead for 11 damage and 5 Plasma Burn.' }
    },
    s_phase_strike: {
      id: 's_phase_strike', name: 'Phase-Shift Slash', ship: 'spectre', type: 'weapon', rarity: 'uncommon',
      cost: 1, target: 'enemy', art: 'card_stealth', mount: 'dual_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 7, evasion: 1 }, desc: 'Fire Dorsal & Ventral emitters for 7 damage and gain +1 Evasion.',
      up: { fx: { dmg: 11, evasion: 1 }, desc: 'Fire Dorsal & Ventral emitters for 11 damage and gain +1 Evasion.' }
    },
    s_cooling_shroud: {
      id: 's_cooling_shroud', name: 'Baffled Heat-Sink', ship: 'spectre', type: 'system', rarity: 'common',
      cost: 0, target: 'self', art: 'card_stealth', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 4, draw: 1 }, desc: '0⚡ Silent Running: Gain +4 Shields and Draw 1 card.',
      up: { fx: { shield: 7, draw: 1 }, desc: '0⚡ Silent Running: Gain +7 Shields and Draw 1 card.' }
    },
    s_emp_needle: {
      id: 's_emp_needle', name: 'Drive-Crippler Spike', ship: 'spectre', type: 'weapon', rarity: 'uncommon',
      cost: 1, target: 'enemy', art: 'card_railgun', mount: 'ventral_turret', sfx: 'emp', vfx: 'ion_arc',
      fx: { dmg: 8, exposed: 1, crippleEngines: true }, desc: 'Ventral Mount. Deal 8 damage, 1 Exposed & cripple target Engines!',
      up: { fx: { dmg: 12, exposed: 2, crippleEngines: true }, desc: 'Ventral Mount. Deal 12 damage, 2 Exposed & cripple target Engines!' }
    },
    s_phantom_coil: {
      id: 's_phantom_coil', name: 'Mirage Emitter Core', ship: 'spectre', type: 'module', rarity: 'rare',
      cost: 1, target: 'self', art: 'card_stealth', mount: null, sfx: 'confirm', vfx: 'buff',
      fx: { plating: 2, evasion: 1, power: 1, exhaust: true }, desc: 'Gain +2 Shield Regen, +1 Evasion, and +1 Power. Single-Use.',
      up: { fx: { plating: 3, evasion: 2, power: 1, exhaust: true }, desc: 'Gain +3 Shield Regen, +2 Evasion, and +1 Power. Single-Use.' }
    },
    s_ambush: {
      id: 's_ambush', name: 'Decloak Ambush', ship: 'spectre', type: 'weapon', rarity: 'common',
      cost: 0, target: 'enemy', art: 'card_stealth', mount: 'dorsal_turret', sfx: 'railgun', vfx: 'beam',
      fx: { dmg: 5, special: 'evasion_double' }, desc: 'Dorsal Mount. Deal 5 damage. Deals DOUBLE damage while you have Evasion!',
      up: { fx: { dmg: 8, special: 'evasion_double' }, desc: 'Dorsal Mount. Deal 8 damage. Deals DOUBLE damage while you have Evasion!' }
    },
    s_catalyst: {
      id: 's_catalyst', name: 'Thermal Catalyst', ship: 'spectre', type: 'system', rarity: 'uncommon',
      cost: 1, target: 'enemy', art: 'card_plasma', mount: null, sfx: 'plasma', vfx: 'ion_arc',
      fx: { special: 'double_burn', exhaust: true }, desc: 'Double the target\'s Plasma Burn! Single-Use.',
      up: { cost: 0, fx: { special: 'double_burn', exhaust: true }, desc: 'Double the target\'s Plasma Burn! Single-Use.' }
    },
    s_barrel_roll: {
      id: 's_barrel_roll', name: 'Zero-G Thruster Roll', ship: 'spectre', type: 'system', rarity: 'common',
      cost: 1, target: 'self', art: 'card_stealth', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 7, draw: 2 }, desc: 'Gain +7 Shields and Draw 2 cards.',
      up: { fx: { shield: 10, draw: 2 }, desc: 'Gain +10 Shields and Draw 2 cards.' }
    },
    s_ecm_virus: {
      id: 's_ecm_virus', name: 'Black-Ice ECM Virus', ship: 'spectre', type: 'system', rarity: 'uncommon',
      cost: 1, target: 'all', art: 'card_stealth', mount: null, sfx: 'emp', vfx: 'ion_arc',
      fx: { jammed: 2, exposed: 2, exhaust: true }, desc: 'Apply 2 Jammed and 2 Exposed to ALL enemies. Single-Use.',
      up: { fx: { jammed: 3, exposed: 3, exhaust: true }, desc: 'Apply 3 Jammed and 3 Exposed to ALL enemies. Single-Use.' }
    },
    s_finisher: {
      id: 's_finisher', name: 'Vector Execution', ship: 'spectre', type: 'weapon', rarity: 'uncommon',
      cost: 1, target: 'enemy', art: 'card_railgun', mount: 'dorsal_turret', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 5, perCardPlayed: 3 }, desc: 'Dorsal Mount. Deal 5 damage + 3 bonus damage per card played this turn.',
      up: { fx: { dmg: 6, perCardPlayed: 4 }, desc: 'Dorsal Mount. Deal 6 damage + 4 bonus damage per card played this turn.' }
    },
    s_ghost_shroud: {
      id: 's_ghost_shroud', name: 'Phantom Shroud', ship: 'spectre', type: 'system', rarity: 'rare',
      cost: 2, target: 'self', art: 'card_stealth', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { evasion: 2, shield: 8, exhaust: true }, desc: 'Gain +2 Evasion and +8 Shields. Single-Use.',
      up: { fx: { evasion: 3, shield: 11, exhaust: true }, desc: 'Gain +3 Evasion and +11 Shields. Single-Use.' }
    },
    s_toxic_torp: {
      id: 's_toxic_torp', name: 'Thermite Cloud Torpedo', ship: 'spectre', type: 'weapon', rarity: 'common',
      cost: 1, target: 'all', art: 'card_plasma', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { dmg: 3, burn: 5 }, desc: 'Torpedo Bay. Deal 3 damage and ignite 5 Plasma Burn on ALL enemies.',
      up: { fx: { dmg: 5, burn: 7 }, desc: 'Torpedo Bay. Deal 5 damage and ignite 7 Plasma Burn on ALL enemies.' }
    },
    s_hotwire: {
      id: 's_hotwire', name: 'Hotwire Bypass', ship: 'spectre', type: 'system', rarity: 'uncommon',
      cost: 0, target: 'self', art: 'card_reactor', mount: null, sfx: 'confirm', vfx: 'buff',
      fx: { energy: 1, draw: 1, exhaust: true }, desc: 'Gain +1⚡ Energy and Draw 1 card. Single-Use.',
      up: { fx: { energy: 2, draw: 1, exhaust: true }, desc: 'Gain +2⚡ Energy and Draw 1 card. Single-Use.' }
    },
    s_siphon_lance: {
      id: 's_siphon_lance', name: 'Thermal Siphon Lance', ship: 'spectre', type: 'weapon', rarity: 'uncommon',
      cost: 1, target: 'enemy', art: 'card_plasma', mount: 'spinal_mount', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 9, special: 'burn_refund' }, desc: 'Spinal Mount. Deal 9 damage. If target has Plasma Burn, gain +1⚡ & Draw 1.',
      up: { fx: { dmg: 13, special: 'burn_refund' }, desc: 'Spinal Mount. Deal 13 damage. If target has Plasma Burn, gain +1⚡ & Draw 1.' }
    },
    s_auto_darts: {
      id: 's_auto_darts', name: 'Autoload Dart Rack', ship: 'spectre', type: 'module', rarity: 'rare',
      cost: 1, target: 'self', art: 'card_missile', mount: 'torpedo_bay', sfx: 'confirm', vfx: 'buff',
      fx: { turnDart: 1, exhaust: true }, desc: 'Torpedo Bay. Start of each turn: add a 0-cost Micro-Dart to hand. Single-Use.',
      up: { fx: { turnDart: 2, exhaust: true }, desc: 'Torpedo Bay. Start of each turn: add two 0-cost Micro-Darts to hand. Single-Use.' }
    },
    s_phantom_flurry: {
      id: 's_phantom_flurry', name: 'Shadow Barrage', ship: 'spectre', type: 'weapon', rarity: 'rare',
      cost: 2, target: 'all', art: 'card_stealth', mount: 'dual_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 4, hits: 4 }, desc: 'Unleash 4 rapid dorsal/ventral sweeps of 4 damage across ALL enemies.',
      up: { fx: { dmg: 6, hits: 4 }, desc: 'Unleash 4 rapid dorsal/ventral sweeps of 6 damage across ALL enemies.' }
    },

    /* ================= SOVEREIGN-CLASS ARK CARRIER (21 CARDS) ================= */
    c_point: {
      id: 'c_point', name: 'Dorsal Point-Laser', ship: 'sovereign', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_cannon', mount: 'dorsal_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 5 }, desc: 'Dorsal Mount. Fire upper carrier defense turret for 5 damage.',
      up: { fx: { dmg: 8 }, desc: 'Dorsal Mount. Fire upper carrier defense turret for 8 damage.' }
    },
    c_ventral_ciws: {
      id: 'c_ventral_ciws', name: 'Ventral Flak Screen', ship: 'sovereign', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_cannon', mount: 'ventral_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 4, shield: 3 }, desc: 'Ventral Mount. Fire lower mandrel CIWS for 4 damage and +3 Shields.',
      up: { fx: { dmg: 7, shield: 4 }, desc: 'Ventral Mount. Fire lower mandrel CIWS for 7 damage and +4 Shields.' }
    },
    c_barrier: {
      id: 'c_barrier', name: 'Hangar Force-Curtain', ship: 'sovereign', type: 'system', rarity: 'starter',
      cost: 1, target: 'self', art: 'card_shield', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 5 }, desc: 'Project +5 Shields across launch mandibles.',
      up: { fx: { shield: 8 }, desc: 'Project +8 Shields across launch mandibles.' }
    },
    c_viper: {
      id: 'c_viper', name: 'Launch Viper Wing', ship: 'sovereign', type: 'system', rarity: 'starter',
      cost: 1, target: 'self', art: 'card_carrier', mount: 'hangar_bay', sfx: 'hangar', vfx: 'hangar_launch',
      fx: { launch: ['viper'] }, desc: 'Open Hangar Bay & deploy 1 Viper Fighter (4 dmg/turn).',
      up: { fx: { launch: ['viper'], shield: 4 }, desc: 'Open Hangar Bay, deploy 1 Viper Fighter & gain +4 Shields.' }
    },
    c_scramble: {
      id: 'c_scramble', name: 'Scramble Squadron', ship: 'sovereign', type: 'system', rarity: 'starter',
      cost: 1, target: 'self', art: 'card_carrier', mount: 'hangar_bay', sfx: 'hangar', vfx: 'buff',
      fx: { triggerWing: 1, draw: 1 }, desc: 'Command ALL orbiting craft to fire/shield immediately! Draw 1 card.',
      up: { cost: 0, fx: { triggerWing: 1, draw: 1 }, desc: '0⚡: Command ALL orbiting craft to fire/shield immediately! Draw 1 card.' }
    },
    c_flight_director: {
      id: 'c_flight_director', name: 'Ventral Target Painter', ship: 'sovereign', type: 'weapon', rarity: 'common',
      cost: 1, target: 'enemy', art: 'card_carrier', mount: 'ventral_turret', sfx: 'emp', vfx: 'beam',
      fx: { dmg: 5, exposed: 1, triggerWing: 1 }, desc: 'Ventral Mount. Deal 5 damage, apply 1 Exposed & command Squadron to fire!',
      up: { fx: { dmg: 8, exposed: 2, triggerWing: 1 }, desc: 'Ventral Mount. Deal 8 damage, apply 2 Exposed & command Squadron to fire!' }
    },
    c_torp_escort: {
      id: 'c_torp_escort', name: 'Mandible Torpedo Pod', ship: 'sovereign', type: 'weapon', rarity: 'common',
      cost: 1, target: 'enemy', art: 'card_missile', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { dmg: 8, launch: ['viper'] }, desc: 'Torpedo Bay. Fire 8 torpedo damage and launch 1 Viper Fighter.',
      up: { fx: { dmg: 12, launch: ['viper'] }, desc: 'Torpedo Bay. Fire 12 torpedo damage and launch 1 Viper Fighter.' }
    },
    c_combat_air_patrol: {
      id: 'c_combat_air_patrol', name: 'CAP Flak Matrix', ship: 'sovereign', type: 'system', rarity: 'common',
      cost: 1, target: 'self', art: 'card_shield', mount: 'hangar_bay', sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 6, plating: 2 }, desc: 'Establish Combat Air Patrol: Gain +6 Shields and +2 Shield Regen.',
      up: { fx: { shield: 9, plating: 3 }, desc: 'Establish Combat Air Patrol: Gain +9 Shields and +3 Shield Regen.' }
    },
    c_bomber_wing: {
      id: 'c_bomber_wing', name: 'Heavy Strike Sortie', ship: 'sovereign', type: 'system', rarity: 'rare',
      cost: 2, target: 'self', art: 'card_bomber', mount: 'hangar_bay', sfx: 'hangar', vfx: 'hangar_launch',
      fx: { launch: ['bomber'], triggerWing: 1, exhaust: true }, desc: 'Deploy 1 Ion Heavy Bomber, then trigger ALL active craft! Single-Use.',
      up: { cost: 1, fx: { launch: ['bomber'], triggerWing: 1, exhaust: true }, desc: '1⚡: Deploy 1 Ion Heavy Bomber, then trigger ALL active craft! Single-Use.' }
    },
    c_repair_tender: {
      id: 'c_repair_tender', name: 'Hull-Weld Tender Drone', ship: 'sovereign', type: 'system', rarity: 'uncommon',
      cost: 1, target: 'self', art: 'card_reactor', mount: 'hangar_bay', sfx: 'hangar', vfx: 'hangar_launch',
      fx: { launch: ['aegis'], heal: 4, exhaust: true }, desc: 'Launch 1 Aegis Drone and repair +4 Flagship Hull HP. Single-Use.',
      up: { fx: { launch: ['aegis'], heal: 7, exhaust: true }, desc: 'Launch 1 Aegis Drone and repair +7 Flagship Hull HP. Single-Use.' }
    },
    c_aegis: {
      id: 'c_aegis', name: 'Deploy Aegis Drone', ship: 'sovereign', type: 'system', rarity: 'common',
      cost: 1, target: 'self', art: 'card_shield', mount: 'hangar_bay', sfx: 'hangar', vfx: 'hangar_launch',
      fx: { launch: ['aegis'], shield: 3 }, desc: 'Deploy 1 Aegis Drone (4 Shields/turn) and gain +3 Shields.',
      up: { fx: { launch: ['aegis'], shield: 6 }, desc: 'Deploy 1 Aegis Drone (4 Shields/turn) and gain +6 Shields.' }
    },
    c_ion_bomber: {
      id: 'c_ion_bomber', name: 'Launch Ion Bomber', ship: 'sovereign', type: 'system', rarity: 'uncommon',
      cost: 2, target: 'self', art: 'card_bomber', mount: 'hangar_bay', sfx: 'hangar', vfx: 'hangar_launch',
      fx: { launch: ['bomber'] }, desc: 'Open Heavy Hangar & deploy 1 Ion Heavy Bomber (6 AoE dmg/turn).',
      up: { cost: 1, fx: { launch: ['bomber'] }, desc: 'Open Heavy Hangar & deploy 1 Ion Heavy Bomber (6 AoE dmg/turn).' }
    },
    c_uplink: {
      id: 'c_uplink', name: 'Squadron Tactical AI', ship: 'sovereign', type: 'module', rarity: 'uncommon',
      cost: 1, target: 'self', art: 'card_carrier', mount: null, sfx: 'confirm', vfx: 'buff',
      fx: { wingFocus: 2, exhaust: true }, desc: 'Gain +2 Wing Focus (+2 output to all Vipers, Aegis & Ion Bombers). Single-Use.',
      up: { fx: { wingFocus: 3, exhaust: true }, desc: 'Gain +3 Wing Focus (+3 output to all Vipers, Aegis & Ion Bombers). Single-Use.' }
    },
    c_expanded_hangar: {
      id: 'c_expanded_hangar', name: 'Magnetic Catapult Deck', ship: 'sovereign', type: 'module', rarity: 'uncommon',
      cost: 1, target: 'self', art: 'card_carrier', mount: 'hangar_bay', sfx: 'hangar', vfx: 'hangar_launch',
      fx: { maxBays: 2, launch: ['viper'], exhaust: true }, desc: 'Gain +2 Max Squadron Bays and deploy 1 Viper Fighter. Single-Use.',
      up: { fx: { maxBays: 2, launch: ['viper', 'aegis'], exhaust: true }, desc: 'Gain +2 Max Squadron Bays & deploy 1 Viper + 1 Aegis. Single-Use.' }
    },
    c_alpha_strike: {
      id: 'c_alpha_strike', name: 'Carrier Alpha Strike', ship: 'sovereign', type: 'weapon', rarity: 'rare',
      cost: 2, target: 'enemy', art: 'card_bomber', mount: 'dorsal_turret', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 7, perCraftDmg: 5, triggerWing: 1 }, desc: 'Dorsal Mount. Deal 7 damage + 5 per active craft, then trigger ALL squadron craft!',
      up: { fx: { dmg: 10, perCraftDmg: 7, triggerWing: 1 }, desc: 'Dorsal Mount. Deal 10 damage + 7 per active craft, then trigger ALL squadron craft!' }
    },
    c_escort_screen: {
      id: 'c_escort_screen', name: 'Escort Perimeter', ship: 'sovereign', type: 'system', rarity: 'common',
      cost: 1, target: 'self', art: 'card_shield', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 4, perCraftShield: 4, draw: 1 }, desc: 'Gain +4 Shields + 4 Shields per active craft. Draw 1 card.',
      up: { fx: { shield: 6, perCraftShield: 5, draw: 1 }, desc: 'Gain +6 Shields + 5 Shields per active craft. Draw 1 card.' }
    },
    c_dual_launch: {
      id: 'c_dual_launch', name: 'Twin-Bay Sortie', ship: 'sovereign', type: 'system', rarity: 'uncommon',
      cost: 1, target: 'self', art: 'card_carrier', mount: 'hangar_bay', sfx: 'hangar', vfx: 'hangar_launch',
      fx: { launch: ['viper', 'aegis'], exhaust: true }, desc: 'Slide open both hangars: deploy 1 Viper Fighter & 1 Aegis Drone. Single-Use.',
      up: { fx: { launch: ['viper', 'bomber'], exhaust: true }, desc: 'Slide open both hangars: deploy 1 Viper Fighter & 1 Ion Bomber. Single-Use.' }
    },
    c_bombing_run: {
      id: 'c_bombing_run', name: 'Torpedo Bombing Run', ship: 'sovereign', type: 'weapon', rarity: 'common',
      cost: 1, target: 'all', art: 'card_bomber', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { dmg: 8, special: 'bomber_debuff' }, desc: 'Torpedo Bay. Deal 8 AoE damage. If an Ion Bomber is active, apply 2 Exposed & 1 Jammed.',
      up: { fx: { dmg: 11, special: 'bomber_debuff' }, desc: 'Torpedo Bay. Deal 11 AoE damage. If an Ion Bomber is active, apply 2 Exposed & 1 Jammed.' }
    },
    c_emergency_dock: {
      id: 'c_emergency_dock', name: 'Combat Recovery Dock', ship: 'sovereign', type: 'system', rarity: 'uncommon',
      cost: 0, target: 'self', art: 'card_reactor', mount: 'hangar_bay', sfx: 'hangar', vfx: 'shield',
      fx: { special: 'recall_craft', energy: 1, shield: 5 }, desc: 'Recall oldest active craft into hangar to gain +1⚡ Energy & +5 Shields.',
      up: { fx: { special: 'recall_craft', energy: 2, shield: 6 }, desc: 'Recall oldest craft to gain +2⚡ Energy & +6 Shields.' }
    },
    c_drone_foundry: {
      id: 'c_drone_foundry', name: 'Automated Flight Foundry', ship: 'sovereign', type: 'module', rarity: 'rare',
      cost: 2, target: 'self', art: 'card_carrier', mount: 'hangar_bay', sfx: 'hangar', vfx: 'buff',
      fx: { autoCraftTurn: 1, exhaust: true }, desc: 'Start of each turn: launch 1 squadron craft (Viper, then Aegis, then Bomber). Shows as 🏭 in your status row. Single-Use.',
      up: { cost: 1, fx: { autoCraftTurn: 1, exhaust: true }, desc: 'Start of each turn: launch 1 squadron craft (Viper, then Aegis, then Bomber). Shows as 🏭 in your status row. Single-Use.' }
    },
    c_ark_spinal: {
      id: 'c_ark_spinal', name: 'Mandible Convergence Beam', ship: 'sovereign', type: 'weapon', rarity: 'rare',
      cost: 2, target: 'all', art: 'card_railgun', mount: 'spinal_mount', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 12, launch: ['bomber'] }, desc: 'Spinal Mount. Fire 12 damage across ALL enemies & launch 1 Ion Heavy Bomber!',
      up: { fx: { dmg: 17, launch: ['bomber'] }, desc: 'Spinal Mount. Fire 17 damage across ALL enemies & launch 1 Ion Heavy Bomber!' }
    },

    /* ================= AEON-X SINGULARITY VESSEL (21 CARDS) ================= */
    a_bolt: {
      id: 'a_bolt', name: 'Dorsal Graviton Shear', ship: 'aeon', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_void', mount: 'dorsal_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 6 }, desc: 'Dorsal Mount. Fire upper graviton projector for 6 damage.',
      up: { fx: { dmg: 9 }, desc: 'Dorsal Mount. Fire upper graviton projector for 9 damage.' }
    },
    a_ventral_shear: {
      id: 'a_ventral_shear', name: 'Ventral Horizon Ray', ship: 'aeon', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_solar', mount: 'ventral_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 5, shield: 2 }, desc: 'Ventral Mount. Fire lower horizon emitter for 5 damage and +2 Shields.',
      up: { fx: { dmg: 8, shield: 3 }, desc: 'Ventral Mount. Fire lower horizon emitter for 8 damage and +3 Shields.' }
    },
    a_ward: {
      id: 'a_ward', name: 'Event-Horizon Ward', ship: 'aeon', type: 'system', rarity: 'starter',
      cost: 1, target: 'self', art: 'card_void', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 5 }, desc: 'Raise +5 Shields (+50% while in Void Shell).',
      up: { fx: { shield: 8 }, desc: 'Raise +8 Shields (+50% while in Void Shell).' }
    },
    a_solar: {
      id: 'a_solar', name: 'Solar Ignition', ship: 'aeon', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_solar', mount: 'dorsal_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 6, stance: 'solar' }, desc: 'Dorsal Mount. Deal 6 damage and enter Solar Flare (2x weapon damage).',
      up: { fx: { dmg: 9, stance: 'solar' }, desc: 'Dorsal Mount. Deal 9 damage and enter Solar Flare (2x weapon damage).' }
    },
    a_void: {
      id: 'a_void', name: 'Void Folding', ship: 'aeon', type: 'system', rarity: 'starter',
      cost: 1, target: 'self', art: 'card_void', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 6, stance: 'void' }, desc: 'Gain +6 Shields and enter Void Shell (+2⚡ Energy on exit).',
      up: { fx: { shield: 9, stance: 'void' }, desc: 'Gain +9 Shields and enter Void Shell (+2⚡ Energy on exit).' }
    },
    a_flip: {
      id: 'a_flip', name: 'Polarity Inversion', ship: 'aeon', type: 'weapon', rarity: 'common',
      cost: 1, target: 'enemy', art: 'card_solar', mount: 'ventral_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 8, special: 'flip_stance' }, desc: 'Ventral Mount. Deal 8 damage. Flip Stance between Void Shell and Solar Flare!',
      up: { fx: { dmg: 11, special: 'flip_stance', draw: 1 }, desc: 'Ventral Mount. Deal 11 damage, flip Void/Solar Stance, and Draw 1 card!' }
    },
    a_event_lance: {
      id: 'a_event_lance', name: 'Twin-Arc Photonic Sweep', ship: 'aeon', type: 'weapon', rarity: 'common',
      cost: 1, target: 'enemy', art: 'card_solar', mount: 'dual_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 4, hits: 2, exposed: 1 }, desc: 'Fire Dorsal & Ventral beams for 4 damage x 2 and apply 1 Exposed.',
      up: { fx: { dmg: 6, hits: 2, exposed: 2 }, desc: 'Fire Dorsal & Ventral beams for 6 damage x 2 and apply 2 Exposed.' }
    },
    a_singularity_well: {
      id: 'a_singularity_well', name: 'Gravity-Well Torpedo', ship: 'aeon', type: 'weapon', rarity: 'uncommon',
      cost: 1, target: 'enemy', art: 'card_void', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { dmg: 9, exposed: 2, stance: 'void' }, desc: 'Torpedo Bay. Deal 9 damage, apply 2 Exposed, and enter Void Shell.',
      up: { fx: { dmg: 13, exposed: 3, stance: 'void' }, desc: 'Torpedo Bay. Deal 13 damage, apply 3 Exposed, and enter Void Shell.' }
    },
    a_solar_corona: {
      id: 'a_solar_corona', name: 'Corona Radiance', ship: 'aeon', type: 'system', rarity: 'common',
      cost: 1, target: 'self', art: 'card_solar', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 6, power: 1, stance: 'solar' }, desc: 'Gain +6 Shields, +1 Power, and enter Solar Flare.',
      up: { fx: { shield: 9, power: 1, stance: 'solar' }, desc: 'Gain +9 Shields, +1 Power, and enter Solar Flare.' }
    },
    a_void_siphon_card: {
      id: 'a_void_siphon_card', name: 'Entropy Belly Beam', ship: 'aeon', type: 'weapon', rarity: 'uncommon',
      cost: 1, target: 'enemy', art: 'card_void', mount: 'ventral_turret', sfx: 'plasma', vfx: 'ion_arc',
      fx: { dmg: 6, burn: 3 }, desc: 'Ventral Mount. Deal 6 damage and 3 Plasma Burn.',
      up: { fx: { dmg: 8, burn: 4, draw: 1 }, desc: 'Ventral Mount. Deal 8 damage, 4 Plasma Burn, and Draw 1 card.' }
    },
    a_prism_array: {
      id: 'a_prism_array', name: 'Tachyon Relay Array', ship: 'aeon', type: 'module', rarity: 'uncommon',
      cost: 1, target: 'self', art: 'card_reactor', mount: null, sfx: 'confirm', vfx: 'buff',
      fx: { plating: 2, power: 1, draw: 1, exhaust: true }, desc: 'Gain +2 Shield Regen, +1 Power, and Draw 1 card. Single-Use.',
      up: { fx: { plating: 3, power: 2, draw: 1, exhaust: true }, desc: 'Gain +3 Shield Regen, +2 Power, and Draw 1 card. Single-Use.' }
    },
    a_calm_collapse: {
      id: 'a_calm_collapse', name: 'Equilibrium Collapse', ship: 'aeon', type: 'system', rarity: 'common',
      cost: 1, target: 'self', art: 'card_void', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 8, stance: 'neutral', draw: 2 }, desc: 'Gain +8 Shields, exit current Stance, and Draw 2 cards.',
      up: { fx: { shield: 11, stance: 'neutral', draw: 2 }, desc: 'Gain +11 Shields, exit current Stance, and Draw 2 cards.' }
    },
    a_solar_lance: {
      id: 'a_solar_lance', name: 'Helios Spinal Lance', ship: 'aeon', type: 'weapon', rarity: 'uncommon',
      cost: 2, target: 'enemy', art: 'card_solar', mount: 'spinal_mount', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 14, solarDiscount: 1 }, desc: 'Spinal Mount. Deal 14 damage. Costs 1 less ⚡ while in Solar Flare.',
      up: { fx: { dmg: 19, solarDiscount: 1 }, desc: 'Spinal Mount. Deal 19 damage. Costs 1 less ⚡ while in Solar Flare.' }
    },
    a_gravity_torp: {
      id: 'a_gravity_torp', name: 'Singularity Torpedo', ship: 'aeon', type: 'weapon', rarity: 'common',
      cost: 1, target: 'all', art: 'card_void', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { dmg: 8, special: 'void_jam' }, desc: 'Torpedo Bay. Deal 8 AoE damage. If in Void Shell, apply 2 Jammed to ALL.',
      up: { fx: { dmg: 11, special: 'void_jam' }, desc: 'Torpedo Bay. Deal 11 AoE damage. If in Void Shell, apply 2 Jammed to ALL.' }
    },
    a_resonance: {
      id: 'a_resonance', name: 'Harmonic Horizon Core', ship: 'aeon', type: 'module', rarity: 'uncommon',
      cost: 1, target: 'self', art: 'card_reactor', mount: null, sfx: 'confirm', vfx: 'buff',
      fx: { stanceDance: 1, exhaust: true }, desc: 'Whenever you change or exit Stance, gain +4 Shields & Draw 1 card. Single-Use.',
      up: { fx: { stanceDance: 1, shield: 5, exhaust: true }, desc: 'Gain +5 Shields. Whenever you change/exit Stance, +4 Shields & Draw 1. Single-Use.' }
    },
    a_tachyon_step: {
      id: 'a_tachyon_step', name: 'Tachyon Phase-Step', ship: 'aeon', type: 'system', rarity: 'uncommon',
      cost: 0, target: 'self', art: 'card_void', mount: null, sfx: 'emp', vfx: 'buff',
      fx: { special: 'exit_draw2' }, desc: 'Exit your active Stance to Draw 2 cards (requires active Stance).',
      up: { fx: { special: 'exit_draw2', shield: 4 }, desc: 'Gain +4 Shields and exit Stance; if you exited a Stance, Draw 2 cards.' }
    },
    a_supernova: {
      id: 'a_supernova', name: 'Supernova Discharge', ship: 'aeon', type: 'weapon', rarity: 'rare',
      cost: 2, target: 'all', art: 'card_solar', mount: 'spinal_mount', sfx: 'railgun', vfx: 'nova',
      fx: { dmg: 16, stance: 'void', exhaust: true }, desc: 'Spinal Mount. Deal 16 damage to ALL enemies, then enter Void Shell. Single-Use.',
      up: { fx: { dmg: 22, stance: 'void', exhaust: true }, desc: 'Spinal Mount. Deal 22 damage to ALL enemies, then enter Void Shell. Single-Use.' }
    },
    a_apex: {
      id: 'a_apex', name: 'Apex Singularity', ship: 'aeon', type: 'system', rarity: 'rare',
      cost: 2, target: 'self', art: 'card_solar', mount: null, sfx: 'warp', vfx: 'nova',
      fx: { stance: 'apex', energy: 2, draw: 1, exhaust: true }, desc: 'Enter Apex Singularity (3x weapon dmg!), gain +2⚡ & Draw 1. Single-Use.',
      up: { cost: 1, fx: { stance: 'apex', energy: 2, draw: 2, exhaust: true }, desc: 'Enter Apex Singularity (3x weapon dmg!), gain +2⚡ & Draw 2. Single-Use.' }
    },
    a_chrono_ward: {
      id: 'a_chrono_ward', name: 'Chrono-Stasis Capacitor', ship: 'aeon', type: 'system', rarity: 'uncommon',
      cost: 1, target: 'self', art: 'card_reactor', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 8, retainEnergy: true }, desc: 'Gain +8 Shields. Unused ⚡ Energy carries over to your next turn.',
      up: { fx: { shield: 12, retainEnergy: true }, desc: 'Gain +12 Shields. Unused ⚡ Energy carries over to your next turn.' }
    },
    a_phase_dagger: {
      id: 'a_phase_dagger', name: 'Quantum Echo Bolt', ship: 'aeon', type: 'weapon', rarity: 'uncommon',
      cost: 0, target: 'enemy', art: 'card_void', mount: 'ventral_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 4, returnOnStance: true }, desc: 'Ventral Mount. Deal 4 damage. Returns from Discard to Hand on Stance change!',
      up: { fx: { dmg: 7, returnOnStance: true }, desc: 'Ventral Mount. Deal 7 damage. Returns from Discard to Hand on Stance change!' }
    },
    a_rift_barrage: {
      id: 'a_rift_barrage', name: 'Rift Cascade', ship: 'aeon', type: 'weapon', rarity: 'rare',
      cost: 2, target: 'enemy', art: 'card_solar', mount: 'dorsal_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 5, hits: 3, power: 1 }, desc: 'Dorsal Mount. Fire 3 graviton bolts for 5 damage each and gain +1 Power.',
      up: { fx: { dmg: 7, hits: 3, power: 2 }, desc: 'Dorsal Mount. Fire 3 graviton bolts for 7 damage each and gain +2 Power.' }
    },

    /* ================= BRIDGE OFFICER SIGNATURE CARDS (CANONICAL crew_* + sig_* ALIASES) ================= */
    crew_kael_strike: {
      id: 'crew_kael_strike', crewId: 'kael', name: 'Kael: Coordinated Fire', ship: 'crew', type: 'weapon', rarity: 'crew',
      cost: 1, target: 'enemy', art: 'card_crew_kael_strike', mount: 'dorsal_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 8, exposed: 1 }, desc: '[Cmdr. Kael] Dorsal Mount. Deal 8 damage and apply 1 Exposed.',
      up: { fx: { dmg: 11, exposed: 2 }, desc: '[Cmdr. Kael+] Dorsal Mount. Deal 11 damage and apply 2 Exposed.' },
      evolved: { name: 'Kael: Mutineer\'s Salvo ★', fx: { dmg: 13, exposed: 2, power: 1 }, desc: '[Kael Loyal ★] Deal 13 damage, apply 2 Exposed & gain +1 Power.' },
      corrupted: { name: 'Kael: Scorched Protocol ⚠', fx: { dmg: 14, selfHp: 4 }, desc: '[Kael Fractured ⚠] Reckless fire: Deal 14 damage, but Flagship takes 4 Hull damage.' }
    },
    crew_kael_brace: {
      id: 'crew_kael_brace', crewId: 'kael', name: 'Kael: Brace Bulkheads', ship: 'crew', type: 'system', rarity: 'crew',
      cost: 1, target: 'self', art: 'card_crew_kael_brace', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 7, plating: 1 }, desc: '[Cmdr. Kael] Gain +7 Shields and +1 Shield Regen.',
      up: { fx: { shield: 10, plating: 2 }, desc: '[Cmdr. Kael+] Gain +10 Shields and +2 Shield Regen.' },
      evolved: { name: 'Kael: Iron Line ★', fx: { shield: 12, plating: 2, draw: 1 }, desc: '[Kael Loyal ★] Gain +12 Shields, +2 Shield Regen & Draw 1 card.' },
      corrupted: { name: 'Kael: Lockdown Seal ⚠', fx: { shield: 5 }, desc: '[Kael Fractured ⚠] Lower decks sealed: Gain only +5 Shields.' }
    },
    crew_saba_triage: {
      id: 'crew_saba_triage', crewId: 'saba', name: 'Saba: Cryo-Bay Triage', ship: 'crew', type: 'system', rarity: 'crew',
      cost: 1, target: 'self', art: 'card_crew_saba_triage', mount: null, sfx: 'confirm', vfx: 'buff',
      fx: { heal: 4, shield: 4, exhaust: true }, desc: '[Dr. Saba] Repair +4 Hull HP and gain +4 Shields. Single-Use.',
      up: { fx: { heal: 6, shield: 6, exhaust: true }, desc: '[Dr. Saba+] Repair +6 Hull HP and gain +6 Shields. Single-Use.' },
      evolved: { name: 'Saba: Sanctuary Nanites ★', fx: { heal: 8, shield: 8, draw: 1, exhaust: true }, desc: '[Saba Loyal ★] Repair +8 Hull HP, +8 Shields & Draw 1. Single-Use.' },
      corrupted: { name: 'Saba: Work Slowdown ⚠', cost: 2, fx: { heal: 3, exhaust: true }, desc: '[Saba Fractured ⚠] Med-bay protest: Costs 2⚡, repairs only +3 Hull HP. Single-Use.' }
    },
    crew_saba_purge: {
      id: 'crew_saba_purge', crewId: 'saba', name: 'Saba: Coolant Scrub', ship: 'crew', type: 'system', rarity: 'crew',
      cost: 0, target: 'self', art: 'card_crew_saba_purge', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 4, cleanse: true, draw: 1 }, desc: '[Dr. Saba] Gain +4 Shields, clear debuffs & Draw 1 card.',
      up: { fx: { shield: 7, cleanse: true, draw: 1 }, desc: '[Dr. Saba+] Gain +7 Shields, clear debuffs & Draw 1 card.' },
      evolved: { name: 'Saba: Aegis Quarantine ★', fx: { shield: 9, cleanse: true, evasion: 1, draw: 1 }, desc: '[Saba Loyal ★] +9 Shields, +1 Evasion, clear debuffs & Draw 1.' },
      corrupted: { name: 'Saba: Exhausted Watch ⚠', fx: { shield: 3 }, desc: '[Saba Fractured ⚠] Gain +3 Shields (no card draw).' }
    },
    crew_sable_hack: {
      id: 'crew_sable_hack', crewId: 'sable', name: 'CAIRN: Sub-Mind Spoof', ship: 'crew', type: 'system', rarity: 'crew',
      cost: 1, target: 'enemy', art: 'card_crew_sable_hack', mount: null, sfx: 'emp', vfx: 'ion_arc',
      fx: { jammed: 2, exposed: 1, draw: 1 }, desc: '[CAIRN] Apply 2 Jammed, 1 Exposed & Draw 1 card.',
      up: { fx: { jammed: 3, exposed: 2, draw: 1 }, desc: '[CAIRN+] Apply 3 Jammed, 2 Exposed & Draw 1 card.' },
      evolved: { name: 'CAIRN: Open Channel ★', cost: 0, fx: { stripShield: true, jammed: 3, exposed: 2, draw: 1 }, desc: '[CAIRN Loyal ★] 0⚡: Strip enemy Shields, 3 Jammed, 2 Exposed & Draw 1!' },
      corrupted: { name: 'CAIRN: Static Burst ⚠', fx: { jammed: 1, selfHp: 3 }, desc: '[CAIRN Fractured ⚠] Telemetry glitch: Apply 1 Jammed, lose 3 Hull HP.' }
    },
    crew_sable_lock: {
      id: 'crew_sable_lock', crewId: 'sable', name: 'CAIRN: Vector Lock', ship: 'crew', type: 'weapon', rarity: 'crew',
      cost: 1, target: 'enemy', art: 'card_crew_sable_lock', mount: 'ventral_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 7, energyOnExposed: 1 }, desc: '[CAIRN] Ventral Mount. Deal 7 damage. If target is Exposed, refund +1⚡ Energy.',
      up: { fx: { dmg: 10, energyOnExposed: 1 }, desc: '[CAIRN+] Ventral Mount. Deal 10 damage. If target is Exposed, refund +1⚡ Energy.' },
      evolved: { name: 'CAIRN: Omniscient Vector ★', fx: { dmg: 12, energy: 1, draw: 1 }, desc: '[CAIRN Loyal ★] Deal 12 damage, gain +1⚡ Energy & Draw 1 card.' },
      corrupted: { name: 'CAIRN: Desynced Shot ⚠', fx: { dmg: 4 }, desc: '[CAIRN Fractured ⚠] Firing solution desynced: Deal 4 damage.' }
    },
    crew_jax_weld: {
      id: 'crew_jax_weld', crewId: 'jax', name: 'Jax: Hot-Weld Patch', ship: 'crew', type: 'system', rarity: 'crew',
      cost: 1, target: 'self', art: 'card_crew_jax_weld', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 8, plating: 2 }, desc: '[Chief Jax] Gain +8 Shields and +2 Shield Regen.',
      up: { fx: { shield: 11, plating: 3 }, desc: '[Chief Jax+] Gain +11 Shields and +3 Shield Regen.' },
      evolved: { name: 'Jax: Foundry Citadel ★', fx: { shield: 13, plating: 3, heal: 3 }, desc: '[Jax Loyal ★] Gain +13 Shields, +3 Shield Regen & repair +3 Hull HP.' },
      corrupted: { name: 'Jax: Slag Weld ⚠', fx: { shield: 5 }, desc: '[Jax Fractured ⚠] Brittle weld: Gain +5 Shields.' }
    },
    crew_jax_overclock: {
      id: 'crew_jax_overclock', crewId: 'jax', name: 'Jax: Scrap-Torpedo Rig', ship: 'crew', type: 'weapon', rarity: 'crew',
      cost: 1, target: 'all', art: 'card_crew_jax_overclock', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { dmg: 7, energy: 1, exhaust: true }, desc: '[Chief Jax] Torpedo Bay. Deal 7 AoE damage & gain +1⚡ Energy. Single-Use.',
      up: { fx: { dmg: 10, energy: 1, exhaust: true }, desc: '[Chief Jax+] Torpedo Bay. Deal 10 AoE damage & gain +1⚡ Energy. Single-Use.' },
      evolved: { name: 'Jax: Zero-Loss Ordnance ★', fx: { dmg: 15, energy: 2, exhaust: true }, desc: '[Jax Loyal ★] Deal 15 AoE damage & gain +2⚡ Energy. Single-Use.' },
      corrupted: { name: 'Jax: Misfire Pod ⚠', fx: { dmg: 6, addDiscard: 'st_overheat' }, desc: '[Jax Fractured ⚠] Deal 6 AoE damage; adds 1 Overheat to Discard.' }
    },
    crew_lyra_wing: {
      id: 'crew_lyra_wing', crewId: 'lyra', name: 'Lyra: Recon Wing Sortie', ship: 'crew', type: 'system', rarity: 'crew',
      cost: 1, target: 'enemy', art: 'card_crew_lyra_wing', mount: 'hangar_bay', sfx: 'hangar', vfx: 'hangar_launch',
      fx: { launch: ['viper'], exposed: 1 }, desc: '[Lt. Lyra] Hangar Bay. Deploy 1 Viper Fighter and paint target with 1 Exposed.',
      up: { fx: { launch: ['viper'], exposed: 2, shield: 3 }, desc: '[Lt. Lyra+] Deploy 1 Viper Fighter, apply 2 Exposed & gain +3 Shields.' },
      evolved: { name: 'Lyra: Ace Interceptor Wing ★', fx: { launch: ['viper'], exposed: 2, triggerWing: 1 }, desc: '[Lyra Loyal ★] Deploy 1 Viper Fighter, apply 2 Exposed & trigger ALL active craft!' },
      corrupted: { name: 'Lyra: Grounded Deck ⚠', fx: { exposed: 1, shield: 3 }, desc: '[Lyra Fractured ⚠] Flight deck stalled: Apply 1 Exposed and gain +3 Shields.' }
    },
    crew_lyra_evade: {
      id: 'crew_lyra_evade', crewId: 'lyra', name: 'Lyra: Thruster Vector', ship: 'crew', type: 'system', rarity: 'crew',
      cost: 1, target: 'self', art: 'card_crew_lyra_evade', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 5, evasion: 1, draw: 1, exhaust: true }, desc: '[Lt. Lyra] Gain +5 Shields, +1 Evasion & Draw 1 card. Single-Use.',
      up: { fx: { shield: 8, evasion: 1, draw: 1, exhaust: true }, desc: '[Lt. Lyra+] Gain +8 Shields, +1 Evasion & Draw 1 card. Single-Use.' },
      evolved: { name: 'Lyra: Phantom Slipstream ★', cost: 0, fx: { shield: 8, evasion: 1, draw: 2, exhaust: true }, desc: '[Lyra Loyal ★] 0⚡: Gain +8 Shields, +1 Evasion & Draw 2 cards! Single-Use.' },
      corrupted: { name: 'Lyra: Erratic Burn ⚠', fx: { shield: 4, exhaust: true }, desc: '[Lyra Fractured ⚠] Uncoordinated burn: Gain +4 Shields. Single-Use.' }
    },
    crew_orin_harmonic: {
      id: 'crew_orin_harmonic', crewId: 'orin', name: 'Orin: Choir Resonance', ship: 'crew', type: 'weapon', rarity: 'crew',
      cost: 1, target: 'enemy', art: 'card_crew_orin_harmonic', mount: 'ventral_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 6, burn: 4 }, desc: '[Cantor Orin] Ventral Mount. Project harmonic beam for 6 damage and 4 Plasma Burn.',
      up: { fx: { dmg: 8, burn: 6 }, desc: '[Cantor Orin+] Ventral Mount. Project harmonic beam for 8 damage and 6 Plasma Burn.' },
      evolved: { name: 'Orin: Hymn of Solarius ★', target: 'all', fx: { dmg: 9, burn: 6 }, desc: '[Orin Loyal ★] Deal 9 damage and ignite 6 Plasma Burn across ALL enemies!' },
      corrupted: { name: 'Orin: Dissonant Feedback ⚠', fx: { dmg: 6, addDiscard: 'st_overheat' }, desc: '[Orin Fractured ⚠] Deal 6 damage; adds 1 Reactor Overheat to Discard.' }
    },
    crew_orin_sanctuary: {
      id: 'crew_orin_sanctuary', crewId: 'orin', name: 'Orin: Void Absolution', ship: 'crew', type: 'system', rarity: 'crew',
      cost: 1, target: 'self', art: 'card_crew_orin_sanctuary', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 7, cleanse: true }, desc: '[Cantor Orin] Raise +7 Shields and purge all negative debuffs.',
      up: { fx: { shield: 10, cleanse: true, draw: 1 }, desc: '[Cantor Orin+] Raise +10 Shields, purge debuffs & Draw 1 card.' },
      evolved: { name: 'Orin: Reliquary Dome ★', fx: { shield: 11, cleanse: true, energy: 1, draw: 1 }, desc: '[Orin Loyal ★] +11 Shields, purge debuffs, gain +1⚡ Energy & Draw 1!' },
      corrupted: { name: 'Orin: Crisis of Faith ⚠', fx: { shield: 4, selfHp: 2 }, desc: '[Orin Fractured ⚠] Gain +4 Shields, lose 2 Hull HP.' }
    },
    crew_rook_breach: {
      id: 'crew_rook_breach', crewId: 'rook', name: 'Rook: Breaching Sabot', ship: 'crew', type: 'weapon', rarity: 'crew',
      cost: 1, target: 'enemy', art: 'card_crew_rook_breach', mount: 'dorsal_turret', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 9, crippleEngines: true }, desc: '[Sgt. Rook] Dorsal Mount. Deal 9 damage & directly cripple target Engines for Boarding!',
      up: { fx: { dmg: 12, exposed: 1, crippleEngines: true }, desc: '[Sgt. Rook+] Deal 12 damage, 1 Exposed & directly cripple target Engines!' },
      evolved: { name: 'Rook: Grapple & Gut ★', fx: { stripShield: true, dmg: 13, exposed: 1, crippleEngines: true }, desc: '[Rook Loyal ★] Shatter enemy Shields, deal 13 damage, 1 Exposed & cripple Engines!' },
      corrupted: { name: 'Rook: Wild Broadside ⚠', fx: { dmg: 10, selfHp: 3 }, desc: '[Rook Fractured ⚠] Reckless fire: Deal 10 damage, Flagship loses 3 Hull HP.' }
    },
    crew_rook_salvage: {
      id: 'crew_rook_salvage', crewId: 'rook', name: 'Rook: Scrap Bulkhead', ship: 'crew', type: 'system', rarity: 'crew',
      cost: 1, target: 'self', art: 'card_crew_rook_salvage', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 6, plating: 1, credits: 6, exhaust: true }, desc: '[Sgt. Rook] Gain +6 Shields, +1 Shield Regen & salvage +6 Credits. Single-Use.',
      up: { fx: { shield: 9, plating: 2, credits: 9, exhaust: true }, desc: '[Sgt. Rook+] Gain +9 Shields, +2 Shield Regen & salvage +9 Credits. Single-Use.' },
      evolved: { name: 'Rook: Ironclad Plunder ★', fx: { shield: 11, plating: 2, credits: 14, draw: 1, exhaust: true }, desc: '[Rook Loyal ★] +11 Shields, +2 Shield Regen, +14 Credits & Draw 1! Single-Use.' },
      corrupted: { name: 'Rook: Skimmed Stores ⚠', fx: { shield: 4, exhaust: true }, desc: '[Rook Fractured ⚠] Salvage pocketed: Gain +4 Shields. Single-Use.' }
    },

    /* ================= CAPTURED ENEMY TROPHY WEAPONS (4 CARDS) ================= */
    cap_syndicate_rail: {
      id: 'cap_syndicate_rail', name: 'Captured Corsair Rail-Pod', ship: 'neutral', type: 'weapon', rarity: 'special',
      cost: 1, target: 'enemy', art: 'card_railgun', mount: 'dorsal_turret', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 12, credits: 8, exhaust: true }, desc: '[Boarding Trophy] Dorsal Mount. Deal 12 damage and plunder +8 Credits. Single-Use.',
      up: { fx: { dmg: 17, credits: 12, exhaust: true }, desc: '[Boarding Trophy+] Dorsal Mount. Deal 17 damage and plunder +12 Credits. Single-Use.' }
    },
    cap_choir_lance: {
      id: 'cap_choir_lance', name: 'Choir Singularity Beam', ship: 'neutral', type: 'weapon', rarity: 'special',
      cost: 2, target: 'all', art: 'card_void', mount: 'spinal_mount', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 11, burn: 4 }, desc: '[Boarding Trophy] Spinal Mount. Deal 11 AoE damage & 4 Plasma Burn.',
      up: { fx: { dmg: 15, burn: 6 }, desc: '[Boarding Trophy+] Spinal Mount. Deal 15 AoE damage & 6 Plasma Burn.' }
    },
    cap_navy_torp: {
      id: 'cap_navy_torp', name: 'Consortium Siege Torpedo', ship: 'neutral', type: 'weapon', rarity: 'special',
      cost: 2, target: 'enemy', art: 'card_missile', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { stripShield: true, dmg: 15, exposed: 2 }, desc: '[Boarding Trophy] Torpedo Bay. Strip target Shields, deal 15 dmg & 2 Exposed.',
      up: { fx: { stripShield: true, dmg: 20, exposed: 3 }, desc: '[Boarding Trophy+] Torpedo Bay. Strip target Shields, deal 20 dmg & 3 Exposed.' }
    },
    cap_archon_drone: {
      id: 'cap_archon_drone', name: 'Hijacked Concord Drone Bay', ship: 'neutral', type: 'system', rarity: 'special',
      cost: 1, target: 'self', art: 'card_bomber', mount: 'hangar_bay', sfx: 'hangar', vfx: 'hangar_launch',
      fx: { launch: ['bomber', 'viper'], exhaust: true }, desc: '[Boarding Trophy] Deploy 1 Ion Heavy Bomber & 1 Viper Fighter! Single-Use.',
      up: { cost: 0, fx: { launch: ['bomber', 'viper'], exhaust: true }, desc: '[Boarding Trophy+] 0⚡: Deploy 1 Ion Heavy Bomber & 1 Viper Fighter! Single-Use.' }
    },

    /* ================= NEUTRAL EXODUS & CONVOY TECH CARDS (18 CARDS) ================= */
    n_nanite_patch: {
      id: 'n_nanite_patch', name: 'Hull Nanite Sealant', ship: 'neutral', type: 'system', rarity: 'uncommon',
      cost: 1, target: 'self', art: 'card_reactor', mount: null, sfx: 'confirm', vfx: 'buff',
      fx: { heal: 6, exhaust: true }, desc: 'Repair +6 Flagship Hull HP. Single-Use.',
      up: { fx: { heal: 9, exhaust: true }, desc: 'Repair +9 Flagship Hull HP. Single-Use.' }
    },
    n_emp_torpedo: {
      id: 'n_emp_torpedo', name: 'Broad-Spectrum EMP', ship: 'neutral', type: 'weapon', rarity: 'uncommon',
      cost: 1, target: 'all', art: 'card_bomber', mount: 'torpedo_bay', sfx: 'emp', vfx: 'ion_arc',
      fx: { stripShield: true, dmg: 4, jammed: 2, exhaust: true }, desc: 'Torpedo Bay. Shatter ALL enemy Shields, deal 4 AoE dmg & 2 Jammed. Single-Use.',
      up: { fx: { stripShield: true, dmg: 8, jammed: 3, exhaust: true }, desc: 'Torpedo Bay. Shatter ALL enemy Shields, deal 8 AoE dmg & 3 Jammed. Single-Use.' }
    },
    n_flux_cell: {
      id: 'n_flux_cell', name: 'Lance Power Cell', ship: 'neutral', type: 'system', rarity: 'uncommon',
      cost: 0, target: 'self', art: 'card_reactor', mount: null, sfx: 'confirm', vfx: 'buff',
      fx: { energy: 2, exhaust: true }, desc: 'Surge +2⚡ Reactor Energy immediately. Single-Use.',
      up: { fx: { energy: 2, draw: 1, exhaust: true }, desc: 'Surge +2⚡ Reactor Energy and Draw 1 card. Single-Use.' }
    },
    n_sensor_lock: {
      id: 'n_sensor_lock', name: 'Deep-Scan Telemetry', ship: 'neutral', type: 'system', rarity: 'common',
      cost: 0, target: 'enemy', art: 'card_stealth', mount: null, sfx: 'ui', vfx: 'ion_arc',
      fx: { exposed: 2, draw: 2, exhaust: true }, desc: 'Apply 2 Exposed to target and Draw 2 cards. Single-Use.',
      up: { fx: { exposed: 3, draw: 2, exhaust: true }, desc: 'Apply 3 Exposed to target and Draw 2 cards. Single-Use.' }
    },
    n_cleanse: {
      id: 'n_cleanse', name: 'Firewall Purge', ship: 'neutral', type: 'system', rarity: 'common',
      cost: 1, target: 'self', art: 'card_shield', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 8, cleanse: true }, desc: 'Gain +8 Shields and purge all negative debuffs on your ship.',
      up: { fx: { shield: 12, cleanse: true }, desc: 'Gain +12 Shields and purge all negative debuffs on your ship.' }
    },
    n_antimatter_lance: {
      id: 'n_antimatter_lance', name: 'Antimatter Spinal Slug', ship: 'neutral', type: 'weapon', rarity: 'rare',
      cost: 2, target: 'enemy', art: 'card_railgun', mount: 'spinal_mount', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 22, exhaust: true }, desc: 'Spinal Mount. Fire hyper-velocity antimatter slug for 22 damage. Single-Use.',
      up: { fx: { dmg: 29, exhaust: true }, desc: 'Spinal Mount. Fire hyper-velocity antimatter slug for 29 damage. Single-Use.' }
    },
    n_point_defense: {
      id: 'n_point_defense', name: 'Automated Dorsal CIWS', ship: 'neutral', type: 'weapon', rarity: 'common',
      cost: 1, target: 'all', art: 'card_cannon', mount: 'dorsal_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 5, shield: 5 }, desc: 'Dorsal Mount. Sweep ALL enemies for 5 damage and raise +5 Shields.',
      up: { fx: { dmg: 8, shield: 7 }, desc: 'Dorsal Mount. Sweep ALL enemies for 8 damage and raise +7 Shields.' }
    },
    n_salvage_grapple: {
      id: 'n_salvage_grapple', name: 'Engine-Breaker Grapple', ship: 'neutral', type: 'weapon', rarity: 'uncommon',
      cost: 1, target: 'enemy', art: 'card_missile', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { dmg: 9, crippleEngines: true }, desc: 'Torpedo Bay. Deal 9 damage & directly damage target Engines for Boarding Capture!',
      up: { fx: { dmg: 13, crippleEngines: true }, desc: 'Torpedo Bay. Deal 13 damage & directly damage target Engines for Boarding Capture!' }
    },
    n_ventral_turret: {
      id: 'n_ventral_turret', name: 'Ventral Autogun Pod', ship: 'neutral', type: 'weapon', rarity: 'common',
      cost: 1, target: 'enemy', art: 'card_cannon', mount: 'ventral_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 7, jammed: 1 }, desc: 'Ventral Mount. Fire belly turret for 7 damage and apply 1 Jammed.',
      up: { fx: { dmg: 10, jammed: 2 }, desc: 'Ventral Mount. Fire belly turret for 10 damage and apply 2 Jammed.' }
    },
    n_dorsal_rail: {
      id: 'n_dorsal_rail', name: 'Dorsal Mass-Driver', ship: 'neutral', type: 'weapon', rarity: 'common',
      cost: 1, target: 'enemy', art: 'card_railgun', mount: 'dorsal_turret', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 9, exposed: 1 }, desc: 'Dorsal Mount. Fire mass-driver slug for 9 damage and apply 1 Exposed.',
      up: { fx: { dmg: 12, exposed: 2 }, desc: 'Dorsal Mount. Fire mass-driver slug for 12 damage and apply 2 Exposed.' }
    },
    n_cross_battery: {
      id: 'n_cross_battery', name: 'Synchronized Bracket Fire', ship: 'neutral', type: 'weapon', rarity: 'uncommon',
      cost: 2, target: 'enemy', art: 'card_railgun', mount: 'dual_turret', sfx: 'railgun', vfx: 'tracer',
      fx: { dmg: 8, hits: 2, exposed: 1 }, desc: 'Bracket target with Dorsal & Ventral batteries for 8 damage x 2 and 1 Exposed.',
      up: { fx: { dmg: 11, hits: 2, exposed: 2 }, desc: 'Bracket target with Dorsal & Ventral batteries for 11 damage x 2 and 2 Exposed.' }
    },
    n_fuel_siphon: {
      id: 'n_fuel_siphon', name: 'Salvage Leech Torpedo', ship: 'neutral', type: 'weapon', rarity: 'uncommon',
      cost: 1, target: 'enemy', art: 'card_missile', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { dmg: 10, credits: 10, exhaust: true }, desc: 'Torpedo Bay. Deal 10 damage and siphon +10 Credits. Single-Use.',
      up: { fx: { dmg: 14, credits: 16, exhaust: true }, desc: 'Torpedo Bay. Deal 14 damage and siphon +16 Credits. Single-Use.' }
    },
    n_emergency_bulkhead: {
      id: 'n_emergency_bulkhead', name: 'Blast-Door Lockdown', ship: 'neutral', type: 'system', rarity: 'common',
      cost: 1, target: 'self', art: 'card_armor', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 9, nextShield: 4 }, desc: 'Gain +9 Shields now and +4 Shields at the start of next turn.',
      up: { fx: { shield: 12, nextShield: 6 }, desc: 'Gain +12 Shields now and +6 Shields at the start of next turn.' }
    },
    n_overclock_bus: {
      id: 'n_overclock_bus', name: 'Reactor Bus Shunt', ship: 'neutral', type: 'system', rarity: 'uncommon',
      cost: 0, target: 'self', art: 'card_reactor', mount: null, sfx: 'emp', vfx: 'buff',
      fx: { energy: 1, draw: 2, addDiscard: 'st_overheat', exhaust: true }, desc: '0⚡: Gain +1⚡ Energy & Draw 2 cards. Adds 1 Overheat to Discard. Single-Use.',
      up: { fx: { energy: 2, draw: 2, addDiscard: 'st_overheat', exhaust: true }, desc: '0⚡: Gain +2⚡ Energy & Draw 2 cards. Adds 1 Overheat to Discard. Single-Use.' }
    },
    n_chaff_cloud: {
      id: 'n_chaff_cloud', name: 'Countermeasure Chaff Pod', ship: 'neutral', type: 'system', rarity: 'uncommon',
      cost: 1, target: 'self', art: 'card_stealth', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 5, evasion: 1, exhaust: true }, desc: 'Pop radar chaff: Gain +5 Shields and +1 Evasion. Single-Use.',
      up: { fx: { shield: 8, evasion: 1, draw: 1, exhaust: true }, desc: 'Pop radar chaff: Gain +8 Shields, +1 Evasion & Draw 1. Single-Use.' }
    },
    n_flak_curtain: {
      id: 'n_flak_curtain', name: 'Ventral Shrapnel Curtain', ship: 'neutral', type: 'weapon', rarity: 'common',
      cost: 1, target: 'all', art: 'card_cannon', mount: 'ventral_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 6, jammed: 1 }, desc: 'Ventral Mount. Blanket ALL enemies for 6 damage and apply 1 Jammed.',
      up: { fx: { dmg: 9, jammed: 1 }, desc: 'Ventral Mount. Blanket ALL enemies for 9 damage and apply 1 Jammed.' }
    },
    n_target_painter: {
      id: 'n_target_painter', name: 'Telemetry Spotlight', ship: 'neutral', type: 'weapon', rarity: 'common',
      cost: 0, target: 'enemy', art: 'card_stealth', mount: 'ventral_turret', sfx: 'emp', vfx: 'beam',
      fx: { dmg: 3, exposed: 2 }, desc: '0⚡ Ventral Mount: Paint target for 3 damage and apply 2 Exposed.',
      up: { fx: { dmg: 5, exposed: 3 }, desc: '0⚡ Ventral Mount: Paint target for 5 damage and apply 3 Exposed.' }
    },
    n_auxiliary_drone: {
      id: 'n_auxiliary_drone', name: ' Tow-Grid Escort Skiff', ship: 'neutral', type: 'system', rarity: 'uncommon',
      cost: 1, target: 'self', art: 'card_carrier', mount: 'hangar_bay', sfx: 'hangar', vfx: 'hangar_launch',
      fx: { launch: ['viper'], shield: 4, exhaust: true }, desc: 'Deploy 1 autonomous Viper Fighter and gain +4 Shields. Single-Use.',
      up: { fx: { launch: ['viper', 'aegis'], shield: 4, exhaust: true }, desc: 'Deploy 1 Viper Fighter + 1 Aegis Drone and gain +4 Shields. Single-Use.' }
    },

    /* ================= TOKENS & HAZARD STATUS CARDS ================= */
    tok_micro_dart: {
      id: 'tok_micro_dart', name: 'Micro-Dart', ship: 'token', type: 'weapon', rarity: 'special',
      cost: 0, target: 'enemy', art: 'card_missile', mount: 'torpedo_bay', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 4, exhaust: true }, desc: '0⚡ Smart-Dart: Deal 4 damage. Single-Use.',
      up: { fx: { dmg: 6, exhaust: true }, desc: '0⚡ Smart-Dart+: Deal 6 damage. Single-Use.' }
    },
    st_overheat: {
      id: 'st_overheat', name: 'Reactor Overheat', ship: 'status', type: 'status', rarity: 'special',
      cost: 1, target: 'self', art: 'card_plasma', mount: null, sfx: 'emp', vfx: 'buff',
      fx: { exhaust: true }, desc: 'Vent Thermal Spike: Spend 1⚡ to purge this card from your deck for this battle.',
      up: { cost: 0, fx: { exhaust: true }, desc: '0⚡: Purge Thermal Spike.' }
    },
    st_hull_breach: {
      id: 'st_hull_breach', name: 'Deck Decompression', ship: 'status', type: 'status', rarity: 'special',
      cost: 1, target: 'self', art: 'card_armor', mount: null, sfx: 'airlock', vfx: 'buff',
      fx: { shield: 2, exhaust: true }, desc: 'Seal Bulkhead Breach: Spend 1⚡ to seal (+2 Shields) and purge.',
      up: { cost: 0, fx: { shield: 3, exhaust: true }, desc: '0⚡: Seal Bulkhead Breach.' }
    }
  };

  /* BUILT-IN ALIAS MAP FOR NARRATIVE ARCHITECT sig_* CREW SIGNATURE CARD IDS */
  const BUILTIN_SIG_MAP = {
    sig_kael_broadside: 'crew_kael_strike',
    sig_kael_strike: 'crew_kael_strike',
    sig_kael_salvo: 'crew_kael_strike',
    sig_kael_ordnance: 'crew_kael_strike',
    sig_kael_brace: 'crew_kael_brace',
    sig_kael_bulkhead: 'crew_kael_brace',
    sig_kael_command: 'crew_kael_brace',
    sig_saba_triage: 'crew_saba_triage',
    sig_saba_med: 'crew_saba_triage',
    sig_saba_stasis: 'crew_saba_triage',
    sig_saba_purge: 'crew_saba_purge',
    sig_saba_scrub: 'crew_saba_purge',
    sig_saba_coolant: 'crew_saba_purge',
    sig_sable_hack: 'crew_sable_hack',
    sig_sable_spoof: 'crew_sable_hack',
    sig_sable_override: 'crew_sable_hack',
    sig_sable_lock: 'crew_sable_lock',
    sig_sable_vector: 'crew_sable_lock',
    sig_sable_beam: 'crew_sable_lock',
    sig_jax_weld: 'crew_jax_weld',
    sig_jax_patch: 'crew_jax_weld',
    sig_jax_plate: 'crew_jax_weld',
    sig_jax_scrap: 'crew_jax_overclock',
    sig_jax_overclock: 'crew_jax_overclock',
    sig_jax_torp: 'crew_jax_overclock',
    sig_lyra_wing: 'crew_lyra_wing',
    sig_lyra_viper: 'crew_lyra_wing',
    sig_lyra_evade: 'crew_lyra_evade',
    sig_lyra_vector: 'crew_lyra_evade',
    sig_orin_harmonic: 'crew_orin_harmonic',
    sig_orin_beam: 'crew_orin_harmonic',
    sig_orin_sanctuary: 'crew_orin_sanctuary',
    sig_orin_ward: 'crew_orin_sanctuary',
    sig_rook_breach: 'crew_rook_breach',
    sig_rook_sabot: 'crew_rook_breach',
    sig_rook_salvage: 'crew_rook_salvage',
    sig_rook_plate: 'crew_rook_salvage'
  };

  /* Pre-seed CARDS with sig_* clones so every built-in sig_* ID resolves with 100% accuracy */
  Object.keys(BUILTIN_SIG_MAP).forEach((sigId) => {
    const target = CARDS[BUILTIN_SIG_MAP[sigId]];
    if (target && !CARDS[sigId]) {
      CARDS[sigId] = Object.assign({}, target, {
        id: sigId,
        art: 'card_' + sigId,
        fallbackArt: target.art
      });
    }
  });

  /* MECHANICAL FX VALIDATOR & SMART TEXT-TO-FX COMPILER (ZERO-DEAD-CARD GUARANTEE) */
  const MECHANICAL_FX_KEYS = [
    'dmg','shield','heal','selfHp','energy','draw','exposed','jammed','burn',
    'plating','power','evasion','thorns','wingFocus','maxBays','stance','stanceDance',
    'turnDart','autoCraftTurn','launch','triggerWing','addHand','addDiscard',
    'stripShield','cleanse','credits','nextShield','retainEnergy','crippleEngines',
    'special','perCardPlayed','perCraftDmg','perCraftShield'
  ];

  function hasMechanicalFx(fx) {
    if (!fx || typeof fx !== 'object') return false;
    return MECHANICAL_FX_KEYS.some((k) => {
      const v = fx[k];
      if (v === undefined || v === null || v === false || v === 0) return false;
      if (Array.isArray(v)) return v.length > 0;
      return true;
    });
  }

  function guaranteePlayableFx(fx, type, cost) {
    const out = Object.assign({}, fx || {});
    if (type === 'status' || hasMechanicalFx(out)) return out;
    const c = Math.max(0, typeof cost === 'number' ? cost : 1);
    if (type === 'weapon') {
      out.dmg = 6 + c * 3;
    } else {
      out.shield = 5 + c * 3;
      if (c === 0) out.draw = 1;
    }
    return out;
  }

  function parseCardTextToFx(desc, baseFx = {}) {
    const fx = {};
    if (baseFx && typeof baseFx === 'object') {
      Object.keys(baseFx).forEach((k) => {
        if (baseFx[k] !== undefined && baseFx[k] !== null) fx[k] = baseFx[k];
      });
    }
    if (!desc || typeof desc !== 'string') return fx;
    const t = desc;

    let m = t.match(/(?:fire|unleash|launch)\s+(\d+)\s+[^.]{0,34}?\s+for\s+(\d+)\s+(?:[a-z-]+\s+)?(?:damage|dmg)/i) ||
            t.match(/(\d+)\s+(?:waves|hits|bursts|sweeps|bolts|pulses|shots|volleys)\s+of\s+(\d+)\s+(?:[a-z-]+\s+)?(?:damage|dmg)/i);
    if (m) {
      if (fx.hits === undefined) fx.hits = +m[1];
      if (fx.dmg === undefined) fx.dmg = +m[2];
    }
    m = t.match(/(?:deal|for|inflict|strike\s+for|fire\s+for|hit\s+for)\s+(\d+)\s+(?:[a-z-]+\s+){0,2}(?:damage|dmg)(?:\s*[x×]\s*(\d+))?/i) ||
        t.match(/(\d+)\s+(?:aoe|kinetic|plasma|rail|heavy|splash|hull)?\s*(?:damage|dmg)(?:\s*[x×]\s*(\d+))?/i);
    if (m) {
      if (fx.dmg === undefined) fx.dmg = +m[1];
      if (m[2] && fx.hits === undefined) fx.hits = +m[2];
    }

    m = t.match(/\+?(\d+)\s+(?:hex\s+)?(?:shields?(?!\s+regen)|block|barrier)/i);
    if (m && fx.shield === undefined) fx.shield = +m[1];

    m = t.match(/(?:repair|heal|restore)\s+\+?(\d+)\s*(?:flagship\s+)?(?:hull|hp)?/i);
    if (m && fx.heal === undefined) fx.heal = +m[1];

    m = t.match(/(?:lose|takes?|suffer)\s+(\d+)\s+(?:flagship\s+)?hull/i);
    if (m && fx.selfHp === undefined) fx.selfHp = +m[1];

    m = t.match(/(?:gain|surge|refund|restore)\s+\+?(\d+)\s*(?:⚡|reactor\s+energy|energy)/i) ||
        t.match(/\+(\d+)\s*⚡/);
    if (m && fx.energy === undefined) fx.energy = +m[1];

    m = t.match(/draw\s+\+?(\d+)/i);
    if (m && fx.draw === undefined) fx.draw = +m[1];

    m = t.match(/\+?(\d+)\s+exposed/i);
    if (m && fx.exposed === undefined) fx.exposed = +m[1];

    m = t.match(/\+?(\d+)\s+jammed/i);
    if (m && fx.jammed === undefined) fx.jammed = +m[1];

    m = t.match(/\+?(\d+)\s+(?:plasma\s+)?burn/i);
    if (m && fx.burn === undefined) fx.burn = +m[1];

    m = t.match(/\+(\d+)\s+(?:shield\s+regen|plating|armor)/i);
    if (m && fx.plating === undefined) fx.plating = +m[1];

    m = t.match(/\+(\d+)\s+power/i);
    if (m && fx.power === undefined) fx.power = +m[1];

    m = t.match(/\+(\d+)\s+(?:evasion|cloak)/i);
    if (m && fx.evasion === undefined) fx.evasion = +m[1];

    m = t.match(/\+(\d+)\s+wing\s+focus/i);
    if (m && fx.wingFocus === undefined) fx.wingFocus = +m[1];

    m = t.match(/(?:plunder|siphon|salvage|gain)\s+\+?(\d+)\s+(?:cr|credits)/i);
    if (m && fx.credits === undefined) fx.credits = +m[1];

    if (/(?:strip|shatter)\s+(?:all\s+)?(?:target\s+|enemy\s+)?shields/i.test(t) && fx.stripShield === undefined) {
      fx.stripShield = true;
    }
    if (/cripple\s+(?:target\s+)?engines/i.test(t) && fx.crippleEngines === undefined) {
      fx.crippleEngines = true;
    }
    if (/clear\s+debuffs|purge\s+(?:all\s+)?(?:negative\s+)?debuffs/i.test(t) && fx.cleanse === undefined) {
      fx.cleanse = true;
    }
    if (/trigger\s+all\s+(?:active\s+|squadron\s+)?craft|command\s+(?:all\s+)?(?:orbiting\s+|squadron\s+)?(?:craft|squadron)/i.test(t) && fx.triggerWing === undefined) {
      fx.triggerWing = 1;
    }
    if (/enter\s+solar\s+flare/i.test(t) && !fx.stance) fx.stance = 'solar';
    else if (/enter\s+void\s+shell/i.test(t) && !fx.stance) fx.stance = 'void';
    else if (/enter\s+apex\s+singularity/i.test(t) && !fx.stance) fx.stance = 'apex';

    if (!fx.launch) {
      const launches = [];
      if (/viper\s+fighter/i.test(t)) launches.push('viper');
      if (/aegis\s+drone/i.test(t)) launches.push('aegis');
      if (/ion\s+(?:heavy\s+)?bomber/i.test(t)) launches.push('bomber');
      if (launches.length) fx.launch = launches;
    }
    if (/single-use|exhaust/i.test(t) && fx.exhaust === undefined) {
      fx.exhaust = true;
    }
    return fx;
  }

  function compileStoryCardDef(raw, fallbackCrew = null) {
    if (!raw || typeof raw !== 'object' || !raw.id) return null;
    const id = String(raw.id).trim();
    const aliasBase = BUILTIN_SIG_MAP[id] ? CARDS[BUILTIN_SIG_MAP[id]] : CARDS[id];
    /* v3.4: crew_<officer>_* / sig_<officer>_* IDs always belong to that officer, even when the story JSON omits crewId */
    const prefixMatch = id.match(/^(?:crew|sig)_([a-z0-9]+)_/i);
    const crewId = raw.crewId ? cleanCid(raw.crewId)
      : (fallbackCrew ? cleanCid(fallbackCrew.id)
      : (aliasBase && aliasBase.crewId ? aliasBase.crewId
      : (prefixMatch ? cleanCid(prefixMatch[1]) : null)));

    const baseDesc = raw.desc || raw.baseDesc || raw.normalDesc || (aliasBase && aliasBase.desc) || 'Tactical flagship protocol.';
    /* Merge aliasBase.fx underneath ONLY when raw.fx is empty or partial so `{}` NEVER wipes out real card effects! */
    const rawHasFx = hasMechanicalFx(raw.fx);
    const seedFx = rawHasFx
      ? Object.assign({}, raw.fx)
      : Object.assign({}, (aliasBase && aliasBase.fx) || {}, raw.fx || {});

    const parsedFx = parseCardTextToFx(baseDesc, seedFx);
    const cost = typeof raw.cost === 'number' ? raw.cost : (aliasBase ? aliasBase.cost : 1);
    const hasAttack = parsedFx.dmg !== undefined || parsedFx.stripShield;
    const type = raw.type || (aliasBase && aliasBase.type) || (hasAttack ? 'weapon' : 'system');
    const baseFx = guaranteePlayableFx(parsedFx, type, cost);

    let target = raw.target || (aliasBase && aliasBase.target) || ((baseFx.dmg !== undefined || baseFx.stripShield || baseFx.exposed || baseFx.jammed || baseFx.burn) ? 'enemy' : 'self');
    if (/all\s+enemies|\baoe\b/i.test(baseDesc)) target = 'all';

    let mount = raw.mount !== undefined ? raw.mount : (aliasBase ? aliasBase.mount : (type === 'weapon' ? 'dorsal_turret' : null));
    if (mount === 'none' || mount === '') mount = null;

    const dedicatedArt = normArtKey(raw.art || ('card_' + id));
    const sfx = raw.sfx || (aliasBase && aliasBase.sfx) || (mount === 'torpedo_bay' ? 'torpedo' : mount === 'spinal_mount' ? 'railgun' : mount === 'hangar_bay' ? 'hangar' : (baseFx.dmg !== undefined) ? 'kinetic' : 'shieldUp');
    const vfx = raw.vfx || (aliasBase && aliasBase.vfx) || (mount === 'torpedo_bay' ? 'torpedo' : mount === 'spinal_mount' ? 'rail' : mount === 'hangar_bay' ? 'hangar_launch' : (baseFx.dmg !== undefined) ? 'tracer' : 'shield');

    /* Upgrade (+) state */
    let up = raw.up ? Object.assign({}, raw.up) : (aliasBase && aliasBase.up ? JSON.parse(JSON.stringify(aliasBase.up)) : null);
    if (raw.upDesc || (up && up.desc && !hasMechanicalFx(up.fx))) {
      const uDesc = raw.upDesc || up.desc;
      const uCost = (up && up.cost !== undefined) ? up.cost : (raw.upCost !== undefined ? raw.upCost : cost);
      up = {
        cost: (up && up.cost !== undefined) ? up.cost : (raw.upCost !== undefined ? raw.upCost : undefined),
        fx: guaranteePlayableFx(parseCardTextToFx(uDesc, Object.assign({}, baseFx, (up && up.fx) || {})), type, uCost),
        desc: uDesc
      };
    } else if (!up) {
      const uFx = Object.assign({}, baseFx);
      if (uFx.dmg !== undefined) uFx.dmg += 3;
      if (uFx.shield !== undefined) uFx.shield += 3;
      if (uFx.heal !== undefined) uFx.heal += 2;
      if (!uFx.dmg && !uFx.shield && !uFx.heal) uFx.draw = (uFx.draw || 0) + 1;
      up = { fx: uFx, desc: baseDesc + ' (Upgraded+)' };
    } else {
      up.fx = guaranteePlayableFx(parseCardTextToFx(up.desc || '', Object.assign({}, baseFx, up.fx || {})), type, up.cost !== undefined ? up.cost : cost);
    }

    /* Loyalty Evolved (★) state */
    let evolved = raw.evolved ? Object.assign({}, raw.evolved) : (aliasBase && aliasBase.evolved ? JSON.parse(JSON.stringify(aliasBase.evolved)) : null);
    if (raw.evolvedDesc || raw.evolvedName || (evolved && evolved.desc)) {
      const eDesc = raw.evolvedDesc || (evolved && evolved.desc) || baseDesc;
      const eName = raw.evolvedName || (evolved && evolved.name) || ((raw.name || id) + ' ★');
      const eCost = raw.evolvedCost !== undefined ? raw.evolvedCost : (evolved && evolved.cost !== undefined ? evolved.cost : undefined);
      const eSeed = hasMechanicalFx(evolved && evolved.fx) ? evolved.fx : Object.assign({}, baseFx);
      evolved = {
        name: eName,
        cost: eCost,
        fx: guaranteePlayableFx(parseCardTextToFx(eDesc, eSeed), type, eCost !== undefined ? eCost : cost),
        desc: eDesc
      };
    } else if (crewId && !evolved) {
      const eFx = Object.assign({}, baseFx);
      if (eFx.dmg !== undefined) eFx.dmg += 5;
      if (eFx.shield !== undefined) eFx.shield += 5;
      eFx.draw = (eFx.draw || 0) + 1;
      evolved = { name: (raw.name || id) + ' ★', fx: eFx, desc: `[Loyal ★] ${baseDesc} Draw +1 card.` };
    }

    /* Trust Fractured (⚠) state */
    let corrupted = raw.corrupted ? Object.assign({}, raw.corrupted) : (aliasBase && aliasBase.corrupted ? JSON.parse(JSON.stringify(aliasBase.corrupted)) : null);
    if (raw.corruptedDesc || raw.corruptedName || (corrupted && corrupted.desc)) {
      const cDesc = raw.corruptedDesc || (corrupted && corrupted.desc) || baseDesc;
      const cName = raw.corruptedName || (corrupted && corrupted.name) || ((raw.name || id) + ' ⚠');
      const cCost = raw.corruptedCost !== undefined ? raw.corruptedCost : (corrupted && corrupted.cost !== undefined ? corrupted.cost : undefined);
      const cSeed = hasMechanicalFx(corrupted && corrupted.fx) ? corrupted.fx : {};
      corrupted = {
        name: cName,
        cost: cCost,
        fx: guaranteePlayableFx(parseCardTextToFx(cDesc, cSeed), type, cCost !== undefined ? cCost : cost),
        desc: cDesc
      };
    } else if (crewId && !corrupted) {
      const cFx = (baseFx.dmg !== undefined)
        ? { dmg: Math.max(4, (baseFx.dmg || 7) - 2), selfHp: 2 }
        : { shield: Math.max(3, (baseFx.shield || 6) - 3) };
      corrupted = {
        name: (raw.name || id) + ' ⚠',
        fx: cFx,
        desc: (baseFx.dmg !== undefined)
          ? `[Fractured ⚠] Unstable fire: Deal ${cFx.dmg} damage, Flagship loses 2 Hull HP.`
          : `[Fractured ⚠] Watch protest: Gain only +${cFx.shield} Shields.`
      };
    }

    return {
      id,
      crewId,
      name: raw.name || (aliasBase && aliasBase.name) || id,
      ship: raw.ship || (crewId ? 'crew' : (aliasBase ? aliasBase.ship : 'neutral')),
      type,
      rarity: raw.rarity || (crewId ? 'crew' : (aliasBase ? aliasBase.rarity : 'uncommon')),
      cost,
      target,
      art: dedicatedArt,
      fallbackArt: (aliasBase && aliasBase.art) || (crewId ? `crew_${crewId}_neutral` : 'card_cannon'),
      mount,
      sfx,
      vfx,
      fx: baseFx,
      desc: baseDesc,
      storyOnly: !!(raw.storyOnly || (aliasBase && aliasBase.storyOnly)),
      up,
      evolved,
      corrupted
    };
  }

  function synthesizeCrewCardFromId(cid, officer, idx) {
    if (BUILTIN_SIG_MAP[cid] && CARDS[BUILTIN_SIG_MAP[cid]]) {
      const tpl = CARDS[BUILTIN_SIG_MAP[cid]];
      return Object.assign({}, tpl, { id: cid, crewId: cleanCid(officer.id), art: 'card_' + cid, fallbackArt: tpl.art });
    }
    const cleanOffId = cleanCid(officer.id);
    const shortName = (officer.name || cleanOffId).split(' ').pop();
    const low = cid.toLowerCase();
    const isDef = /weld|patch|brace|shield|triage|purge|scrub|ward|cloak|med|armor|evade|sanctuary/.test(low) || (!/strike|salvo|scrap|torp|lance|rail|shot|lock|beam|fire|breach|harmonic/.test(low) && idx % 2 === 1);
    const isTorp = /scrap|torp|missile|ordnance|bomb/.test(low);
    const isHack = /hack|spoof|override|virus|jam/.test(low);
    const labelWord = cid.replace(/^(?:sig|crew)_[a-z0-9]+_?/i, '').replace(/_/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase()) || (isDef ? 'Tactical Support' : 'Precision Salvo');

    if (isHack) {
      return compileStoryCardDef({
        id: cid, crewId: cleanOffId, name: `${shortName}: ${labelWord}`,
        type: 'system', cost: 1, target: 'enemy', mount: null, art: 'card_' + cid,
        fx: { jammed: 2, exposed: 1, draw: 1 },
        desc: `[${officer.name}] Apply 2 Jammed, 1 Exposed & Draw 1 card.`,
        upDesc: `[${officer.name}+] Apply 3 Jammed, 2 Exposed & Draw 1 card.`,
        evolvedName: `${shortName}: ${labelWord} ★`, evolvedCost: 0,
        evolvedDesc: `[Loyal ★] 0⚡: Strip target Shields, apply 3 Jammed, 2 Exposed & Draw 1!`,
        corruptedName: `${shortName}: Telemetry Glitch ⚠`,
        corruptedDesc: `[Fractured ⚠] Apply 1 Jammed, lose 3 Hull HP.`
      }, officer);
    }
    if (isDef) {
      return compileStoryCardDef({
        id: cid, crewId: cleanOffId, name: `${shortName}: ${labelWord}`,
        type: 'system', cost: 1, target: 'self', mount: null, art: 'card_' + cid,
        fx: { shield: 8, plating: 1, draw: 1 },
        desc: `[${officer.name}] Gain +8 Shields, +1 Shield Regen & Draw 1 card.`,
        upDesc: `[${officer.name}+] Gain +11 Shields, +2 Shield Regen & Draw 1 card.`,
        evolvedName: `${shortName}: ${labelWord} ★`,
        evolvedDesc: `[Loyal ★] Gain +13 Shields, +2 Shield Regen, Repair 3 Hull & Draw 1 card.`,
        corruptedName: `${shortName}: Strained Watch ⚠`,
        corruptedDesc: `[Fractured ⚠] Gain +5 Shields.`
      }, officer);
    }
    return compileStoryCardDef({
      id: cid, crewId: cleanOffId, name: `${shortName}: ${labelWord}`,
      type: 'weapon', cost: 1, target: isTorp ? 'all' : 'enemy',
      mount: isTorp ? 'torpedo_bay' : (idx % 2 === 0 ? 'dorsal_turret' : 'ventral_turret'),
      art: 'card_' + cid,
      fx: isTorp ? { dmg: 9, energy: 1, exhaust: true } : { dmg: 9, exposed: 1 },
      desc: isTorp
        ? `[${officer.name}] Torpedo Bay. Deal 9 AoE damage to ALL enemies & gain +1⚡ Energy. Single-Use.`
        : `[${officer.name}] Deal 9 damage and apply 1 Exposed.`,
      upDesc: isTorp
        ? `[${officer.name}+] Torpedo Bay. Deal 13 AoE damage to ALL enemies & gain +1⚡ Energy. Single-Use.`
        : `[${officer.name}+] Deal 12 damage and apply 2 Exposed.`,
      evolvedName: `${shortName}: ${labelWord} ★`,
      evolvedDesc: isTorp
        ? `[Loyal ★] Deal 15 AoE damage to ALL enemies & gain +2⚡ Energy. Single-Use.`
        : `[Loyal ★] Deal 14 damage, apply 2 Exposed & Draw 1 card.`,
      corruptedName: `${shortName}: Unstable Fire ⚠`,
      corruptedDesc: `[Fractured ⚠] Deal 7 damage, but Flagship loses 3 Hull HP.`
    }, officer);
  }

  function resolveCardArtKey(base) {
    if (!base) return 'card_cannon';
    const primary = normArtKey(base.art || ('card_' + base.id));
    if (typeof SB.hasCustomImg === 'function') {
      if (SB.hasCustomImg(primary)) return primary;
      if (base.fallbackArt && SB.hasCustomImg(base.fallbackArt)) return base.fallbackArt;
      if (base.crewId) {
        const crewCardAlt = `card_crew_${base.crewId}_strike`;
        const portraitKey = `crew_${base.crewId}_neutral`;
        if (SB.hasCustomImg(portraitKey)) return portraitKey;
        if (SB.hasCustomImg(crewCardAlt)) return crewCardAlt;
      }
    }
    return primary;
  }

  function getCard(rawId, runRef, forcedCrewState = null) {
    if (!rawId) return CARDS.v_autocannon;
    const strId = typeof rawId === 'object' && rawId.id ? String(rawId.id) : String(rawId);
    const isUp = strId.endsWith('+');
    const baseId = isUp ? strId.slice(0, -1) : strId;
    let base = CARDS[baseId] || (BUILTIN_SIG_MAP[baseId] ? CARDS[BUILTIN_SIG_MAP[baseId]] : null);

    if (!base && /^(?:sig|crew)_([a-z0-9]+)_/i.test(baseId)) {
      const m = baseId.match(/^(?:sig|crew)_([a-z0-9]+)_/i);
      const cid = cleanCid(m[1]);
      const activeRun = runRef || SB.run;
      const off = (activeRun && Array.isArray(activeRun.crew) && activeRun.crew.find(c => cleanCid(c.id) === cid)) ||
                  (SB.story && Array.isArray(SB.story.crew) && SB.story.crew.find(c => cleanCid(c.id) === cid)) ||
                  { id: cid, name: cid.toUpperCase() };
      base = synthesizeCrewCardFromId(baseId, off, 0);
      CARDS[baseId] = base;
    }

    if (!base) {
      return {
        id: strId, baseId, upgraded: isUp, name: baseId.replace(/_/g, ' ').toUpperCase(),
        ship: 'neutral', type: 'weapon', rarity: 'common',
        cost: 1, target: 'enemy', art: 'card_cannon', mount: 'dorsal_turret', sfx: 'kinetic', vfx: 'tracer',
        fx: { dmg: isUp ? 9 : 6 }, desc: `Fire turret burst for ${isUp ? 9 : 6} damage.`
      };
    }

    /* Self-heal any uncompiled raw entry that may have been injected onto CARDS */
    let resolvedBaseFx = hasMechanicalFx(base.fx) ? Object.assign({}, base.fx) : parseCardTextToFx(base.desc || '', {});
    resolvedBaseFx = guaranteePlayableFx(resolvedBaseFx, base.type, base.cost);

    const out = {
      id: strId, baseId, upgraded: isUp,
      name: isUp ? base.name + '+' : base.name,
      ship: base.ship, type: base.type, rarity: base.rarity,
      cost: base.cost, target: base.target,
      art: resolveCardArtKey(base),
      mount: base.mount, sfx: base.sfx, vfx: base.vfx,
      crewId: base.crewId || null,
      fx: resolvedBaseFx,
      desc: base.desc,
      basePreview: { name: base.name, cost: base.cost, desc: base.desc },
      evolvedPreview: base.evolved ? { name: base.evolved.name, cost: base.evolved.cost !== undefined ? base.evolved.cost : base.cost, desc: base.evolved.desc } : null,
      corruptedPreview: base.corrupted ? { name: base.corrupted.name, cost: base.corrupted.cost !== undefined ? base.corrupted.cost : base.cost, desc: base.corrupted.desc } : null
    };

    if (isUp && base.up) {
      if (base.up.cost !== undefined) out.cost = base.up.cost;
      const upFx = hasMechanicalFx(base.up.fx) ? base.up.fx : parseCardTextToFx(base.up.desc || '', out.fx);
      Object.assign(out.fx, upFx);
      if (base.up.desc) out.desc = base.up.desc;
    }

    const activeRun = runRef || SB.run;
    let state = forcedCrewState;
    if (!state && base.crewId && activeRun && Array.isArray(activeRun.crew)) {
      const officer = activeRun.crew.find(c => cleanCid(c.id) === cleanCid(base.crewId));
      if (officer) {
        state = officer.trust >= 80 ? 'evolved' : officer.trust <= 30 ? 'corrupted' : officer.cardState;
        if (typeof SB.hasCustomImg === 'function' && !SB.hasCustomImg(normArtKey(base.art || ('card_' + base.id)))) {
          const moodKey = SB.getCrewPortraitId ? SB.getCrewPortraitId(officer) : `crew_${cleanCid(officer.id)}_neutral`;
          if (SB.hasCustomImg(moodKey)) out.art = moodKey;
        }
      }
    }

    if (state === 'evolved' && base.evolved) {
      out.name = isUp ? base.evolved.name + '+' : base.evolved.name;
      if (base.evolved.cost !== undefined) out.cost = base.evolved.cost;
      if (base.evolved.target) out.target = base.evolved.target;
      const evFx = hasMechanicalFx(base.evolved.fx) ? base.evolved.fx : parseCardTextToFx(base.evolved.desc || '', out.fx);
      Object.assign(out.fx, evFx);
      out.desc = base.evolved.desc;
    } else if (state === 'corrupted' && base.corrupted) {
      out.name = base.corrupted.name;
      if (base.corrupted.cost !== undefined) out.cost = base.corrupted.cost;
      const crFx = hasMechanicalFx(base.corrupted.fx) ? base.corrupted.fx : parseCardTextToFx(base.corrupted.desc || '', {});
      out.fx = guaranteePlayableFx(crFx, out.type, out.cost);
      out.desc = base.corrupted.desc;
    }

    out.fx = guaranteePlayableFx(out.fx, out.type, out.cost);
    return out;
  }

  /* 6. SCALED ENEMY WARSHIPS, AUTONOMOUS DRONES, CARRIERS & SECTOR BOSSES (26 SHIPS) */
  const ENEMIES = {
    dr_scout: {
      id: 'dr_scout', name: 'Scout Fighter', faction: 'syndicate', sprite: 'fighter_enemy',
      scale: 0.45, slot: 'front', hp: 7, isDrone: true,
      moves: [{ name: 'Autoblaster', intent: 'attack', dmg: 4, sfx: 'kinetic', vfx: 'tracer' }]
    },
    dr_raider: {
      id: 'dr_raider', name: 'Raider Attack Drone', faction: 'syndicate', sprite: 'fighter_enemy',
      scale: 0.46, slot: 'front', hp: 8, isDrone: true,
      moves: [
        { name: 'Twin Dart', intent: 'attack', dmg: 3, hits: 2, sfx: 'kinetic', vfx: 'tracer' },
        { name: 'Lock-On', intent: 'debuff', dmg: 4, exposed: 1, sfx: 'emp', vfx: 'ion_arc' }
      ]
    },
    dr_choir_wisp: {
      id: 'dr_choir_wisp', name: 'Choir Phase-Wisp', faction: 'choir', sprite: 'fighter_enemy',
      scale: 0.48, slot: 'front', hp: 10, isDrone: true,
      moves: [{ name: 'Plasma Spark', intent: 'attack', dmg: 5, burn: 2, sfx: 'plasma', vfx: 'beam' }]
    },
    dr_archon_node: {
      id: 'dr_archon_node', name: 'Concord Sentinel Drone', faction: 'archon', sprite: 'fighter_enemy',
      scale: 0.50, slot: 'front', hp: 11, isDrone: true,
      moves: [
        { name: 'Grid Shield', intent: 'defend', allyShield: 8, dmg: 5, sfx: 'shieldUp', vfx: 'beam' },
        { name: 'Ion Pulse', intent: 'attack', dmg: 7, sfx: 'emp', vfx: 'ion_arc' }
      ]
    },

    /* Act 1 — The Shattered Rim */
    e1_cutter: {
      id: 'e1_cutter', name: 'Syndicate Gun-Cutter', faction: 'syndicate', sprite: 'enemy_raider',
      scale: 0.78, slot: 'front', hp: 22, captureCard: 'cap_syndicate_rail',
      moves: [
        { name: 'Rotary Burst', intent: 'attack', dmg: 6, sfx: 'kinetic', vfx: 'tracer' },
        { name: 'Evasive Burn', intent: 'defend', shield: 6, dmg: 4, sfx: 'kinetic', vfx: 'tracer' }
      ]
    },
    e1_salvager: {
      id: 'e1_salvager', name: 'Scrap-Claw Tug', faction: 'syndicate', sprite: 'enemy_cruiser',
      scale: 0.86, slot: 'mid', hp: 26, captureCard: 'cap_syndicate_rail',
      moves: [
        { name: 'Regen Clamp', intent: 'defend', shield: 7, power: 1, sfx: 'shieldUp', vfx: 'shield' },
        { name: 'Cutting Torch', intent: 'attack', dmg: 7, sfx: 'plasma', vfx: 'beam' }
      ]
    },
    e1_picket: {
      id: 'e1_picket', name: 'Concord Automated Picket', faction: 'archon', sprite: 'enemy_raider',
      scale: 0.74, slot: 'front', hp: 19, captureCard: 'cap_archon_drone',
      moves: [
        { name: 'Target Sweep', intent: 'debuff', dmg: 4, exposed: 1, sfx: 'emp', vfx: 'ion_arc' },
        { name: 'Flak Volley', intent: 'attack', dmg: 3, hits: 2, sfx: 'kinetic', vfx: 'tracer' }
      ]
    },
    e1_marauder: {
      id: 'e1_marauder', name: 'Corsair Heavy Marauder', faction: 'syndicate', sprite: 'enemy_cruiser',
      scale: 1.04, slot: 'mid', hp: 38, captureCard: 'cap_syndicate_rail',
      moves: [
        { name: 'Gauss Broadside', intent: 'attack', dmg: 9, sfx: 'railgun', vfx: 'rail' },
        { name: 'Fortify & Reload', intent: 'defend', shield: 9, power: 2, sfx: 'shieldUp', vfx: 'shield' },
        { name: 'Twin Torpedoes', intent: 'attack', dmg: 6, hits: 2, sfx: 'torpedo', vfx: 'torpedo' }
      ]
    },
    e1_jammer: {
      id: 'e1_jammer', name: 'ECM Ghost Frigate', faction: 'syndicate', sprite: 'enemy_weaver',
      scale: 0.84, slot: 'back', hp: 31, captureCard: 'cap_syndicate_rail',
      moves: [
        { name: 'Sensor Jammer', intent: 'debuff', jammed: 2, shield: 6, sfx: 'emp', vfx: 'ion_arc' },
        { name: 'Needle Laser', intent: 'attack', dmg: 8, sfx: 'plasma', vfx: 'beam' }
      ]
    },
    e1_carrier: {
      id: 'e1_carrier', name: 'Corsair Star-Carrier', faction: 'syndicate', sprite: 'enemy_carrier',
      scale: 1.28, slot: 'back', hp: 45, isCarrier: true, maxSpawns: 2, captureCard: 'cap_syndicate_rail',
      moves: [
        { name: 'Scramble Fighter', intent: 'spawn', spawn: 'dr_scout', shield: 6, cd: 3, sfx: 'hangar', vfx: 'hangar_launch' },
        { name: 'Deck Turrets', intent: 'attack', dmg: 8, sfx: 'kinetic', vfx: 'tracer' },
        { name: 'Fleet Barrier', intent: 'defend', allyShield: 7, dmg: 6, sfx: 'shieldUp', vfx: 'tracer' }
      ]
    },
    e1_elite_gunship: {
      id: 'e1_elite_gunship', name: 'Syndicate Siege Galleon', faction: 'syndicate', sprite: 'enemy_elite',
      scale: 1.32, slot: 'mid', hp: 68, captureCard: 'cap_syndicate_rail',
      moves: [
        { name: 'Spinal Charge', intent: 'buff', shield: 10, power: 2, sfx: 'shieldUp', vfx: 'shield' },
        { name: 'Siege Railgun', intent: 'attack', dmg: 14, exposed: 1, sfx: 'railgun', vfx: 'rail' },
        { name: 'Rotary Sweep', intent: 'attack', dmg: 5, hits: 2, sfx: 'kinetic', vfx: 'tracer' }
      ]
    },
    boss_act1_omega: {
      id: 'boss_act1_omega', name: 'Picket Carrier VIGIL', faction: 'archon', sprite: 'boss_omega',
      scale: 1.54, slot: 'back', hp: 98, isCarrier: true, isBoss: true, maxSpawns: 2, captureCard: 'cap_archon_drone',
      moves: [
        { name: 'Aegis Citadel', intent: 'defend', shield: 12, dmg: 7, sfx: 'shieldUp', vfx: 'tracer' },
        { name: 'Launch Raider Drone', intent: 'spawn', spawn: 'dr_raider', shield: 8, cd: 3, sfx: 'hangar', vfx: 'hangar_launch' },
        { name: 'Spinal Rail-Cannon', intent: 'attack', dmg: 13, sfx: 'railgun', vfx: 'rail' },
        { name: 'EMP Broadside', intent: 'debuff', dmg: 9, jammed: 1, exposed: 1, sfx: 'emp', vfx: 'ion_arc' }
      ]
    },

    /* Act 2 — The Nebula Graveyard */
    e2_weaver: {
      id: 'e2_weaver', name: 'Choir Escort Beam-Weaver', faction: 'choir', sprite: 'enemy_weaver',
      scale: 0.96, slot: 'mid', hp: 46, captureCard: 'cap_choir_lance',
      moves: [
        { name: 'Thermal Beam', intent: 'attack', dmg: 9, burn: 3, sfx: 'plasma', vfx: 'beam' },
        { name: 'Phase Ward', intent: 'defend', shield: 11, power: 1, sfx: 'shieldUp', vfx: 'shield' }
      ]
    },
    e2_navy_frigate: {
      id: 'e2_navy_frigate', name: 'Solarius Black-Ops Frigate', faction: 'navy', sprite: 'enemy_cruiser',
      scale: 1.02, slot: 'front', hp: 52, captureCard: 'cap_navy_torp',
      moves: [
        { name: 'Sabot Double-Tap', intent: 'attack', dmg: 6, hits: 2, sfx: 'kinetic', vfx: 'tracer' },
        { name: 'Target Lock', intent: 'debuff', dmg: 8, exposed: 2, sfx: 'emp', vfx: 'ion_arc' }
      ]
    },
    e2_torp_boat: {
      id: 'e2_torp_boat', name: 'Nebula Torpedo Monitor', faction: 'navy', sprite: 'enemy_raider',
      scale: 0.88, slot: 'back', hp: 42, captureCard: 'cap_navy_torp',
      moves: [
        { name: 'Load Tubes', intent: 'buff', shield: 9, power: 2, sfx: 'shieldUp', vfx: 'shield' },
        { name: 'Heavy Salvo', intent: 'attack', dmg: 14, sfx: 'torpedo', vfx: 'torpedo' }
      ]
    },
    e2_hive_carrier: {
      id: 'e2_hive_carrier', name: 'Choir Escort Carrier', faction: 'choir', sprite: 'enemy_carrier',
      scale: 1.30, slot: 'back', hp: 64, isCarrier: true, maxSpawns: 2, captureCard: 'cap_choir_lance',
      moves: [
        { name: 'Release Phase-Wisp', intent: 'spawn', spawn: 'dr_choir_wisp', shield: 9, cd: 3, sfx: 'hangar', vfx: 'hangar_launch' },
        { name: 'Singularity Lance', intent: 'attack', dmg: 12, sfx: 'plasma', vfx: 'beam' },
        { name: 'Choir Harmonic', intent: 'defend', allyShield: 10, power: 1, sfx: 'shieldUp', vfx: 'shield' }
      ]
    },
    e2_elite_inquisitor: {
      id: 'e2_elite_inquisitor', name: 'Choir Zealot Dreadnought', faction: 'choir', sprite: 'enemy_elite',
      scale: 1.36, slot: 'mid', hp: 96, captureCard: 'cap_choir_lance',
      moves: [
        { name: 'Solar Purge', intent: 'attack', dmg: 12, burn: 4, sfx: 'plasma', vfx: 'beam' },
        { name: 'Void Sanctuary', intent: 'defend', shield: 15, power: 2, sfx: 'shieldUp', vfx: 'shield' },
        { name: 'Twin Graviton', intent: 'attack', dmg: 8, hits: 2, sfx: 'railgun', vfx: 'rail' }
      ]
    },
    boss_act2_leviathan: {
      id: 'boss_act2_leviathan', name: 'Consortium Cruiser LEDGER', faction: 'navy', sprite: 'boss_leviathan',
      scale: 1.56, slot: 'back', hp: 148, isCarrier: true, isBoss: true, maxSpawns: 2, captureCard: 'cap_navy_torp',
      moves: [
        { name: 'Cull Directive Salvo', intent: 'attack', dmg: 8, hits: 2, sfx: 'torpedo', vfx: 'torpedo' },
        { name: 'Deploy Sentinel', intent: 'spawn', spawn: 'dr_archon_node', shield: 14, cd: 3, sfx: 'hangar', vfx: 'hangar_launch' },
        { name: 'Spinal Siege Cannon', intent: 'attack', dmg: 18, exposed: 1, sfx: 'railgun', vfx: 'rail' },
        { name: 'Reactor Overclock', intent: 'buff', shield: 14, power: 2, jammed: 1, sfx: 'emp', vfx: 'ion_arc' }
      ]
    },

    /* Act 3 — The Dyson Core */
    e3_lance_ship: {
      id: 'e3_lance_ship', name: 'Concord Lance Ship', faction: 'archon', sprite: 'enemy_cruiser',
      scale: 1.12, slot: 'mid', hp: 68, captureCard: 'cap_archon_drone',
      moves: [
        { name: 'Capacitor Charge', intent: 'buff', shield: 12, power: 3, sfx: 'shieldUp', vfx: 'shield' },
        { name: 'Annihilator Beam', intent: 'attack', dmg: 17, sfx: 'railgun', vfx: 'rail' }
      ]
    },
    e3_aegis_bastion: {
      id: 'e3_aegis_bastion', name: 'Concord Shield Bastion', faction: 'archon', sprite: 'enemy_carrier',
      scale: 1.18, slot: 'front', hp: 76, captureCard: 'cap_archon_drone',
      moves: [
        { name: 'Citadel Dome', intent: 'defend', allyShield: 14, dmg: 9, sfx: 'shieldUp', vfx: 'tracer' },
        { name: 'EMP Shock', intent: 'debuff', dmg: 11, jammed: 2, sfx: 'emp', vfx: 'ion_arc' }
      ]
    },
    e3_elite_carrier: {
      id: 'e3_elite_carrier', name: 'Concord Hunter Carrier', faction: 'archon', sprite: 'enemy_elite',
      scale: 1.38, slot: 'back', hp: 122, isCarrier: true, maxSpawns: 2, captureCard: 'cap_archon_drone',
      moves: [
        { name: 'Fabricate Sentinel', intent: 'spawn', spawn: 'dr_archon_node', shield: 14, cd: 3, sfx: 'hangar', vfx: 'hangar_launch' },
        { name: 'Tri-Laser Sweep', intent: 'attack', dmg: 6, hits: 3, sfx: 'plasma', vfx: 'beam' },
        { name: 'Core Convergence', intent: 'attack', dmg: 17, exposed: 2, sfx: 'railgun', vfx: 'rail' }
      ]
    },
    boss_act3_archon: {
      id: 'boss_act3_archon', name: 'STARBREAKER // STERILISATION DREADNOUGHT', faction: 'archon', sprite: 'boss_archon',
      scale: 1.60, slot: 'back', hp: 215, isCarrier: true, isBoss: true, maxSpawns: 2, captureCard: 'cap_archon_drone',
      moves: [
        { name: 'Solarius Cull Protocol', intent: 'debuff', dmg: 12, burn: 3, jammed: 1, sfx: 'plasma', vfx: 'beam' },
        { name: 'Launch Sentinel Drones', intent: 'spawn', spawn: 'dr_archon_node', shield: 18, cd: 3, sfx: 'hangar', vfx: 'hangar_launch' },
        { name: 'Stellar Spinal Lance', intent: 'attack', dmg: 22, sfx: 'railgun', vfx: 'rail' },
        { name: 'Lance Barrage', intent: 'attack', dmg: 8, hits: 3, power: 2, sfx: 'torpedo', vfx: 'torpedo' }
      ]
    }
  };

  /* 7. BALANCED ENCOUNTER GENERATOR */
  /* v3.10: one place for enemy scaling. HP grows per act and per column; damage grows more gently.
     Values live in SB.BALANCE.enemy so the autoplay balancer can tune them. */
  function enemyScale(act, col, type, diff) {
    const B = (SB.BALANCE && SB.BALANCE.enemy) || {};
    const a = Math.max(1, Math.min(3, act || 1)) - 1;
    const c = Math.max(0, col || 0);
    const d = diff || 1.0;
    const kindHp = type === 'boss' ? (B.bossHp || 1) : type === 'elite' ? (B.eliteHp || 1) : 1;
    const kindDmg = type === 'boss' ? (B.bossDmg || 1) : type === 'elite' ? (B.eliteDmg || 1) : 1;
    const hp = d * ((B.hpAct || [1, 1, 1])[a]) * (1 + c * (B.hpCol != null ? B.hpCol : 0.032)) * kindHp;
    const dmg = (1 - (B.dmgDiff != null ? B.dmgDiff : 0.5) + d * (B.dmgDiff != null ? B.dmgDiff : 0.5))
              * ((B.dmgAct || [1, 1, 1])[a]) * (1 + c * (B.dmgCol || 0)) * kindDmg;
    return { hp, dmg };
  }

  function pickEncounter(act, col, type, diff) {
    const sc = enemyScale(act, col, type, diff);
    const mult = sc.hp;
    let ids = ['e1_cutter'];
    if (type === 'boss') {
      ids = [act === 1 ? 'boss_act1_omega' : act === 2 ? 'boss_act2_leviathan' : 'boss_act3_archon'];
    } else if (type === 'elite') {
      ids = act === 1 ? ['e1_elite_gunship', 'dr_scout']
          : act === 2 ? ['e2_elite_inquisitor', 'dr_choir_wisp']
          : ['e3_elite_carrier', 'dr_archon_node'];
    } else {
      if (act === 1) {
        if (col <= 2) {
          const easy = [['e1_cutter'], ['e1_salvager'], ['e1_picket']];
          ids = easy[col % easy.length];
        } else {
          const mid = [['e1_marauder'], ['e1_cutter', 'e1_jammer'], ['e1_carrier'], ['e1_salvager', 'e1_picket']];
          ids = mid[(col + Math.floor(Math.random() * 2)) % mid.length];
        }
      } else if (act === 2) {
        const p2 = [['e2_weaver', 'dr_choir_wisp'], ['e2_navy_frigate'], ['e2_torp_boat', 'e2_weaver'], ['e2_hive_carrier']];
        ids = p2[(col + Math.floor(Math.random() * 2)) % p2.length];
      } else {
        const p3 = [['e3_lance_ship', 'dr_archon_node'], ['e3_aegis_bastion', 'e2_torp_boat'], ['e3_lance_ship', 'e2_weaver']];
        ids = p3[(col + Math.floor(Math.random() * 2)) % p3.length];
      }
    }
    return ids.map((id, idx) => instantiateEnemy(id, mult, idx, sc.dmg));
  }

  function instantiateEnemy(id, mult = 1.0, idx = 0, dmgMult = null) {
    const tpl = ENEMIES[id] || ENEMIES.e1_cutter;
    const hp = Math.max(5, Math.round(tpl.hp * mult));
    return {
      uid: id + '_' + Date.now().toString(36) + '_' + idx + '_' + Math.floor(Math.random() * 99),
      id: tpl.id, name: tpl.name, faction: tpl.faction,
      /* v3.4: regular hulls roll a random art variant per encounter; bosses & lockArt enemies stay canon */
      sprite: (!tpl.isBoss && !tpl.lockArt && typeof SB.pickArtVariant === 'function') ? SB.pickArtVariant(tpl.sprite) : tpl.sprite,
      scale: tpl.scale || 1.0, slot: tpl.slot || 'mid',
      hp, maxHp: hp, shield: 0, shieldAnim: 0,
      power: 0, exposed: 0, jammed: 0, burn: 0,
      isCarrier: !!tpl.isCarrier, isDrone: !!tpl.isDrone, isBoss: !!tpl.isBoss,
      maxSpawns: tpl.maxSpawns || 2, spawnCd: 0,
      captureCard: tpl.captureCard || 'cap_syndicate_rail',
      engineDmg: 0, enginesCrippled: false, weaponsJammedTurn: false,
      moveIdx: 0, diffMult: mult, dmgMult: (dmgMult != null ? dmgMult : null),
      hangarOpen: 0, recoil: 0, hitFlash: 0,
      moves: tpl.moves
    };
  }

  /* 8. DYNAMIC BRIDGE FOR NEW CREW, CARDS & ENEMIES FROM APP 1 (starbreaker_story.json) */
  function syncStoryData(rawOptional) {
    const st = rawOptional || SB.story;
    if (!st) return;

    const topPools = [st.cardDefs, st.customCards, st.cards].filter(Array.isArray);
    topPools.forEach(pool => {
      pool.forEach(cd => {
        const compiled = compileStoryCardDef(cd, null);
        if (compiled) CARDS[compiled.id] = compiled;
      });
    });

    const rawCrew = Array.isArray(st.crew) ? st.crew : Object.values(st.crew || {});
    rawCrew.forEach((c) => {
      if (!c) return;
      const defs = [c.cardDefs, c.signatureCards, c.cards].filter(Array.isArray);
      defs.forEach(arr => {
        arr.forEach(item => {
          if (item && typeof item === 'object' && item.id) {
            const compiled = compileStoryCardDef(item, c);
            if (compiled) CARDS[compiled.id] = compiled;
          }
        });
      });

      const toIds = (arr) => (Array.isArray(arr) ? arr : []).map(x => (typeof x === 'object' && x && x.id ? x.id : String(x || ''))).filter(Boolean);
      const idList = Array.isArray(c.cards) ? toIds(c.cards) : toIds(c.signatureCards);
      idList.forEach((cid, idx) => {
        if (!cid) return;
        if (!CARDS[cid]) {
          CARDS[cid] = synthesizeCrewCardFromId(cid, c, idx);
        } else if (!CARDS[cid].crewId) {
          CARDS[cid].crewId = cleanCid(c.id);
        }
      });
      /* v3.4: also claim alternate signatureCards / deck lists so they never leak into generic loot */
      toIds(c.signatureCards).concat(toIds(c.deck)).forEach(cid => {
        if (CARDS[cid] && !CARDS[cid].crewId) CARDS[cid].crewId = cleanCid(c.id);
      });
    });

    if (Array.isArray(st.customEnemies)) {
      st.customEnemies.forEach(e => {
        if (e && e.id) ENEMIES[e.id] = Object.assign({ scale: 1.0, slot: 'mid', hp: 40, faction: 'syndicate', sprite: 'enemy_cruiser', moves: ENEMIES.e1_cutter.moves }, e);
      });
    }
    /* v3.12: language packs re-apply translated card text after every compile (effects stay parsed from English) */
    if (typeof SB.afterStorySync === 'function') { try { SB.afterStorySync(); } catch (_) {} }
  }

  /* KEYWORD PARSER & GLOSSARY RENDERERS */
  function extractKeywords(text, cardObj = null) {
    const found = [];
    const seen = new Set();
    const pushTerm = (term) => {
      if (KEYWORDS[term] && !seen.has(term)) {
        seen.add(term);
        found.push({ term, def: KEYWORDS[term] });
      }
    };
    if (cardObj && cardObj.mount) {
      const mMap = {
        dorsal_turret: 'Dorsal Mount',
        ventral_turret: 'Ventral Mount',
        dual_turret: 'Dual-Arc',
        spinal_mount: 'Spinal Mount',
        torpedo_bay: 'Torpedo Bay',
        hangar_bay: 'Hangar Bay'
      };
      if (mMap[cardObj.mount]) pushTerm(mMap[cardObj.mount]);
    }
    if (text) {
      const low = text.toLowerCase();
      Object.keys(KEYWORDS).forEach((k) => {
        const kl = k.toLowerCase();
        const singular = kl.endsWith('s') ? kl.slice(0, -1) : kl;
        if (low.includes(kl) || (singular.length >= 5 && low.includes(singular))) {
          pushTerm(k);
        }
      });
      if (/burn/i.test(text) && !seen.has('Plasma Burn')) pushTerm('Plasma Burn');
    }
    return found;
  }

  function renderKeywordBox(text) {
    const list = extractKeywords(text);
    if (!list.length) return '';
    return list.map(k => `<div class="kw-box"><strong>${k.term}:</strong> ${k.def}</div>`).join('');
  }

  function renderGlossaryHtml() {
    const sections = GLOSSARY.map((sec, si) => `
      <details class="sb-gloss-sec" ${si === 0 ? 'open' : ''} style="margin-top:8px;">
        <summary style="cursor:pointer;font-weight:800;font-size:12.5px;color:var(--gold);padding:4px 0;">${sec.title} <span style="color:var(--muted);font-weight:600;">(${Object.keys(sec.items).length})</span></summary>
        ${Object.entries(sec.items).map(([k, v]) => `<div class="kw-box sb-gloss-item" data-gloss="${(k + ' ' + v).toLowerCase().split('"').join('')}"><strong style="color:var(--cyan);">${k}</strong> — ${v}</div>`).join('')}
      </details>`).join('');
    const filterJs = "var q=this.value.toLowerCase().trim();var box=this.closest('.sb-gloss');box.querySelectorAll('.sb-gloss-item').forEach(function(el){el.style.display=!q||el.getAttribute('data-gloss').indexOf(q)>=0?'':'none';});box.querySelectorAll('.sb-gloss-sec').forEach(function(s){if(q)s.open=true;});";
    return `<div class="sb-gloss" style="margin-top:14px;">
      <strong style="color:var(--gold);font-size:12px;">📖 PLAYER MANUAL — EVERY RESOURCE, SYSTEM &amp; KEYWORD</strong>
      <input type="text" placeholder="Search: morale, fuel, exposed, boarding…" oninput="${filterJs}" style="margin-top:6px;user-select:text;-webkit-user-select:text;">
      ${sections}
    </div>`;
  }

  /* v3.4 Simple starts: every ship begins with 5 basic attacks, 4 basic shields and 1 signature card.
     Former starter cards that no longer begin in a deck become normal (common) rewards you can win. */
  (function demoteRetiredStarters() {
    const inStarter = new Set(SHIPS.flatMap(s => s.starter));
    Object.values(CARDS).forEach(c => { if (c && c.rarity === 'starter' && !inStarter.has(c.id) && c.ship !== 'token') c.rarity = 'common'; });
  })();

  /* One card from an officer currently aboard that isn't in the deck yet (officers' cards are earned, not given) */
  function draftOfficerCard(run) {
    if (!run || !Array.isArray(run.crew)) return null;
    const owned = new Set((run.deck || []).map(id => String(id).replace(/\+$/, '')));
    /* v3.4: a newly recruited officer is guaranteed to be the one offered in the next salvage */
    if (run.newOfficerPick) {
      const fresh = run.crew.find(c => c.id === run.newOfficerPick);
      const freshPool = fresh ? (fresh.cards || []).map(raw => (typeof raw === 'object' && raw ? raw.id : String(raw || ''))).filter(id => id && !owned.has(id)) : [];
      if (freshPool.length) {
        const pick = freshPool[Math.floor(Math.random() * freshPool.length)];
        getCard(pick, run);
        return pick;
      }
    }
    const pool = [];
    run.crew.forEach(c => (c.cards || []).forEach(raw => {
      const id = typeof raw === 'object' && raw ? raw.id : String(raw || '');
      if (id && !owned.has(id)) pool.push({ id, crew: c.id });
    }));
    if (!pool.length) return null;
    /* v3.11: rotate offers — the card (and officer) you were just shown waits its turn;
       least-recently-offered cards come first, so every officer gets a look-in */
    run.offerLog = run.offerLog || {};
    const n = (run.offerCount = (run.offerCount || 0) + 1);
    const lastCrew = run.lastOfferCrew || null;
    const age = (id) => n - (run.offerLog[id] || -99);
    let cands = pool.filter(p => age(p.id) > 2 && p.crew !== lastCrew);
    if (!cands.length) cands = pool.filter(p => age(p.id) > 1);
    if (!cands.length) cands = pool.slice();
    cands.sort((a, b) => age(b.id) - age(a.id));
    const top = cands.slice(0, Math.max(1, Math.ceil(cands.length / 2)));
    const choice = top[Math.floor(Math.random() * top.length)];
    run.offerLog[choice.id] = n;
    run.lastOfferCrew = choice.crew;
    getCard(choice.id, run);
    return choice.id;
  }

  function draftRewardCards(shipId, count = 3) {
    syncStoryData();
    const pool = Object.values(CARDS).filter(c =>
      c && !BUILTIN_SIG_MAP[c.id] &&
      !c.crewId && !c.storyOnly && !/^(?:crew|sig)_/i.test(c.id) &&   /* v3.4: officer & story-reward cards are never generic loot */
      (c.ship === shipId || c.ship === 'neutral' || c.ship === 'any') &&
      c.rarity !== 'starter' && c.rarity !== 'special' && c.rarity !== 'crew' &&
      c.type !== 'status' && c.ship !== 'token'
    );
    const out = [];
    const copy = pool.slice();
    while (out.length < count && copy.length) {
      const idx = Math.floor(Math.random() * copy.length);
      out.push(copy.splice(idx, 1)[0].id);
    }
    return out;
  }

  function draftSubsystems(ownedIds = [], count = 3, includeBoss = false) {
    const pool = Object.values(SUBSYSTEMS).filter(s =>
      !ownedIds.includes(s.id) && s.tier !== 'starter' && (includeBoss || s.tier !== 'boss')
    );
    const out = [];
    const copy = pool.slice();
    while (out.length < count && copy.length) {
      const idx = Math.floor(Math.random() * copy.length);
      out.push(copy.splice(idx, 1)[0]);
    }
    return out;
  }

  /* HOOK INTO SB.ingestStoryJSON SO DYNAMIC CARDS COMPILE BEFORE & AFTER INGEST */
  if (typeof SB.ingestStoryJSON === 'function') {
    const origIngest = SB.ingestStoryJSON.bind(SB);
    SB.ingestStoryJSON = function(raw, label) {
      syncStoryData(raw);
      const ok = origIngest(raw, label);
      syncStoryData();
      if (typeof SB.syncCrewCardsAndArt === 'function') SB.syncCrewCardsAndArt();
      return ok;
    };
  }

  SB.Data = {
    READY: true,
    VERSION: '3.16.0',
    KEYWORDS,
    SHIPS,
    DEFAULT_RIGS,
    SUBSYSTEMS,
    CARDS,
    BUILTIN_SIG_MAP,
    ENEMIES,
    getCard,
    getShipRig,
    hasMechanicalFx,
    guaranteePlayableFx,
    parseCardTextToFx,
    compileStoryCardDef,
    pickEncounter, enemyScale, STATUS_ICONS, GLOSSARY,
    instantiateEnemy,
    syncStoryData,
    extractKeywords,
    renderKeywordBox,
    renderGlossaryHtml,
    draftRewardCards,
    draftOfficerCard,
    draftSubsystems
  };

  syncStoryData();
})();
