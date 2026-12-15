/* STARBREAKER: VOID RUN — MODULE 2: 3KM SHIP RIGS, 83+ CARDS, CREW MUTATIONS, SUBSYSTEMS & SCALED ENEMIES */
(function() {
  'use strict';

  const SB = window.SB = window.SB || {};

  /* 1. TACTICAL KEYWORD GLOSSARY (PLAIN-ENGLISH PREVIEW DEFINITIONS) */
  const KEYWORDS = {
    'Shields': 'Temporary hexagonal energy barrier that absorbs incoming damage until the start of your next turn.',
    'Power': 'Boosts damage dealt by every Weapon card hit by +X for the rest of combat.',
    'Plating': 'Reinforced hull bulkheads: automatically grants +X Shields at the end of each of your turns.',
    'Exposed': 'Target takes +50% extra weapon damage from hits. Decreases by 1 each turn.',
    'Jammed': 'Target deals 25% less weapon damage with attacks. Decreases by 1 each turn.',
    'Plasma Burn': 'Superheated hull fire: deals X damage directly to Hull at start of enemy turn, then decreases by 1.',
    'Evasion': 'Optical phase shroud: completely dodges the next incoming enemy hit (consumes 1 stack per dodge).',
    'Single-Use': 'Burns out into the Exhaust pile for the rest of this battle after being played.',
    'Solar Flare': 'Aeon-X Stance: Your Weapon cards deal 2x damage, but you take 1.5x damage from attacks.',
    'Void Shell': 'Aeon-X Stance: Cards grant +50% more Shields. Exiting Void Shell bursts +2⚡ Reactor Energy.',
    'Apex Singularity': 'Aeon-X Ultimate Stance: Grants +2⚡ on entry and 3x Weapon damage! Collapses to Neutral at end of turn.',
    'Viper Fighter': 'Autonomous spacecraft: fires rapid pulse cannons at an enemy at end of turn (or on Scramble).',
    'Aegis Drone': 'Autonomous defense craft: projects +4 Shields onto your Flagship at end of turn (or on Scramble).',
    'Ion Bomber': 'Heavy torpedo spacecraft: drops AoE Ion Warheads across ALL enemies at end of turn (or on Scramble).',
    'Wing Focus': 'Carrier Uplink: adds +X bonus damage/shields to every Viper Fighter, Aegis Drone, and Ion Bomber.',
    'Crippled': 'Enemy Engines disabled at low Hull! Allows Boarding Capture to seize intact Fuel, Logs & Trophy Weapons.',
    'Spinal Mount': 'Bolts a massive forward spinal lance directly onto your 3km Flagship bow while present in your deck.',
    'Torpedo Bay': 'Installs armored cold-launch torpedo shutters onto your Flagship hull while present in your deck.'
  };

  /* 2. PLAYABLE 3KM EXODUS FLAGSHIPS */
  const SHIPS = [
    {
      id: 'vanguard', name: 'Vanguard-Class Dreadnought', sprite: 'ship_vanguard',
      hp: 84, fuel: 7, subsys: 'autoloader', maxBays: 2,
      tag: '3.1km Heavy Spinal & Broadside Dreadnought',
      desc: 'Bolts heavy spinal rail-lances and rotary PDC turrets to armored hardpoints. Excels at Plating fortification and kinetic Shield-Ram slams.',
      starter: ['v_autocannon','v_autocannon','v_autocannon','v_autocannon','v_deflector','v_deflector','v_deflector','v_deflector','v_railgun','v_shield_ram']
    },
    {
      id: 'spectre', name: 'Spectre-7 Stealth Cruiser', sprite: 'ship_spectre',
      hp: 68, fuel: 8, subsys: 'cloak_coil', maxBays: 2,
      tag: '2.4km Optical-Cloak & Plasma Sabotage Cruiser',
      desc: 'Agile black-ops cruiser using 0-cost Micro-Dart swarms, Evasion ambush multipliers, and stacking Plasma Burn torpedoes.',
      starter: ['s_pulse','s_pulse','s_pulse','s_pulse','s_cloak','s_cloak','s_cloak','s_needle','s_needle','s_dart_pod']
    },
    {
      id: 'sovereign', name: 'Sovereign-Class Ark Carrier', sprite: 'ship_sovereign',
      hp: 78, fuel: 7, subsys: 'flight_uplink', maxBays: 4,
      tag: '3.6km Twin-Prong Deep-Space Squadron Mothership',
      desc: 'Pure deep-space carrier with animated sliding blast-door hangars launching autonomous Viper Fighters, Aegis Drones & Ion Heavy Bombers.',
      starter: ['c_point','c_point','c_point','c_barrier','c_barrier','c_barrier','c_barrier','c_viper','c_viper','c_scramble']
    },
    {
      id: 'aeon', name: 'Aeon-X Singularity Vessel', sprite: 'ship_aeon',
      hp: 72, fuel: 7, subsys: 'tachyon_prism', maxBays: 2,
      tag: '2.8km Experimental Horizon-Stance Capital Craft',
      desc: 'Dances between Solar Flare (2x weapon damage), Void Shell (+50% Shields & +2⚡ exit burst), and 3x Apex Singularity.',
      starter: ['a_bolt','a_bolt','a_bolt','a_bolt','a_ward','a_ward','a_ward','a_solar','a_void','a_flip']
    }
  ];

  /* 3. DEFAULT NORMALIZED (0..1) ARTICULATED HARDPOINT & HANGAR RIGS */
  const DEFAULT_RIGS = {
    ship_vanguard: {
      spinal: { x: 0.86, y: 0.50, sprite: 'wpn_spinal_lance' },
      turrets: [
        { id: 't1', x: 0.44, y: 0.34, mount: 'dorsal_turret', sprite: 'wpn_turret_kinetic' },
        { id: 't2', x: 0.62, y: 0.37, mount: 'dorsal_turret', sprite: 'wpn_turret_rail' },
        { id: 't3', x: 0.52, y: 0.67, mount: 'ventral_turret', sprite: 'wpn_turret_kinetic' }
      ],
      torpedoes: [{ id: 'tp1', x: 0.70, y: 0.58 }, { id: 'tp2', x: 0.56, y: 0.61 }],
      hangars: [{ id: 'h1', x: 0.36, y: 0.52, w: 0.12, h: 0.09 }],
      thrusters: [{ x: 0.08, y: 0.43, r: 1.1, col: '#38bdf8' }, { x: 0.08, y: 0.57, r: 1.1, col: '#38bdf8' }]
    },
    ship_spectre: {
      spinal: { x: 0.89, y: 0.50, sprite: 'wpn_spinal_lance' },
      turrets: [
        { id: 't1', x: 0.52, y: 0.38, mount: 'dorsal_turret', sprite: 'wpn_turret_beam' },
        { id: 't2', x: 0.66, y: 0.62, mount: 'ventral_turret', sprite: 'wpn_turret_beam' }
      ],
      torpedoes: [{ id: 'tp1', x: 0.72, y: 0.53 }, { id: 'tp2', x: 0.60, y: 0.56 }],
      hangars: [{ id: 'h1', x: 0.40, y: 0.50, w: 0.10, h: 0.08 }],
      thrusters: [{ x: 0.09, y: 0.50, r: 1.25, col: '#a78bfa' }]
    },
    ship_sovereign: {
      spinal: { x: 0.84, y: 0.50, sprite: 'wpn_spinal_lance' },
      turrets: [
        { id: 't1', x: 0.48, y: 0.27, mount: 'dorsal_turret', sprite: 'wpn_turret_kinetic' },
        { id: 't2', x: 0.48, y: 0.73, mount: 'ventral_turret', sprite: 'wpn_turret_kinetic' }
      ],
      torpedoes: [{ id: 'tp1', x: 0.66, y: 0.32 }, { id: 'tp2', x: 0.66, y: 0.68 }],
      hangars: [
        { id: 'h1', x: 0.64, y: 0.45, w: 0.18, h: 0.11 },
        { id: 'h2', x: 0.44, y: 0.55, w: 0.16, h: 0.10 }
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
        { id: 't1', x: 0.50, y: 0.35, mount: 'dorsal_turret', sprite: 'wpn_turret_beam' },
        { id: 't2', x: 0.54, y: 0.65, mount: 'ventral_turret', sprite: 'wpn_turret_beam' }
      ],
      torpedoes: [{ id: 'tp1', x: 0.68, y: 0.50 }],
      hangars: [{ id: 'h1', x: 0.38, y: 0.50, w: 0.11, h: 0.09 }],
      thrusters: [{ x: 0.10, y: 0.44, r: 1.05, col: '#fbbf24' }, { x: 0.10, y: 0.56, r: 1.05, col: '#a78bfa' }]
    }
  };

  function getShipRig(spriteId, isEnemy, isCarrier) {
    const ext = SB.assets && SB.assets.rigs && SB.assets.rigs[spriteId];
    if (ext && Array.isArray(ext.turrets)) return ext;
    if (DEFAULT_RIGS[spriteId]) return DEFAULT_RIGS[spriteId];
    /* Auto-rig procedural & custom enemy hulls facing left */
    if (isEnemy) {
      return {
        spinal: { x: 0.14, y: 0.50, sprite: 'wpn_spinal_lance' },
        turrets: [
          { id: 'et1', x: 0.45, y: 0.36, mount: 'dorsal_turret', sprite: 'wpn_turret_kinetic' },
          { id: 'et2', x: 0.36, y: 0.64, mount: 'ventral_turret', sprite: 'wpn_turret_beam' }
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
    return DEFAULT_RIGS.ship_vanguard;
  }

  /* 4. FLAGSHIP SUBSYSTEMS (RELICS) */
  const SUBSYSTEMS = {
    autoloader: { id: 'autoloader', name: 'Autoloader Munitions Feed', icon: '⚙️', tier: 'starter', price: 140, desc: 'Turn 1 of every battle: Draw +1 extra card and gain +4 Shields.' },
    cloak_coil: { id: 'cloak_coil', name: 'Phase-Cloak Emitter', icon: '👻', tier: 'starter', price: 140, desc: 'Start every battle cloaked with +1 Evasion (dodges the first enemy hit).' },
    flight_uplink: { id: 'flight_uplink', name: 'Automated Flight Deck', icon: '🛫', tier: 'starter', price: 140, desc: 'Turn 1 of every battle: Open Hangar Bay 1 and auto-launch 1 Viper Fighter.' },
    tachyon_prism: { id: 'tachyon_prism', name: 'Tachyon Horizon Prism', icon: '⚛️', tier: 'starter', price: 140, desc: 'The first time you enter a Stance each battle, gain +1⚡ Energy and Draw 1 card.' },
    reactive_hull: { id: 'reactive_hull', name: 'Reactive Titanium Bulkheads', icon: '🛡️', tier: 'common', price: 135, desc: 'Start every battle with +2 Plating (+2 Shields at the end of every turn).' },
    magnetic_rails: { id: 'magnetic_rails', name: 'Superconducting Rail Coils', icon: '⚡', tier: 'common', price: 145, desc: 'Start every battle with +1 Power (+1 damage on every weapon hit).' },
    cryo_capacitor: { id: 'cryo_capacitor', name: 'Zero-Kelvin Capacitor', icon: '❄️', tier: 'uncommon', price: 165, desc: 'Turn 1 of every battle: Gain +1⚡ bonus Reactor Energy.' },
    boarding_clamps: { id: 'boarding_clamps', name: 'Magnetic Boarding Grapples', icon: '🪝', tier: 'uncommon', price: 155, desc: 'Enemy Engines cripple at 35% Hull (instead of 25%) and Boarding yields +25 extra Credits.' },
    flak_matrix: { id: 'flak_matrix', name: '30mm Point-Defense Matrix', icon: '💥', tier: 'common', price: 130, desc: 'Whenever an enemy hits your Shields, fire back 4 kinetic counter-damage.' },
    plasma_injector: { id: 'plasma_injector', name: 'White-Hot Plasma Injector', icon: '🔥', tier: 'uncommon', price: 160, desc: 'Whenever you apply Plasma Burn, apply +2 additional Plasma Burn.' },
    drone_catapult: { id: 'drone_catapult', name: 'EM Hangar Catapult', icon: '🚀', tier: 'uncommon', price: 165, desc: 'Gain +1 Max Squadron Bay and +1 Wing Focus for all autonomous craft.' },
    horizon_gyro: { id: 'horizon_gyro', name: 'Singularity Stabilizer', icon: '🌀', tier: 'uncommon', price: 160, desc: 'Whenever you switch or exit Stances, gain +4 Shields.' },
    salvage_beacon: { id: 'salvage_beacon', name: 'Exodus Salvage Transponder', icon: '📡', tier: 'common', price: 120, desc: 'Gain +18 extra Credits after every combat victory and +1 Fuel at Bosses.' },
    emergency_thrusters: { id: 'emergency_thrusters', name: 'Emergency Maneuver Jets', icon: '💨', tier: 'uncommon', price: 155, desc: 'The first time your Hull takes unshielded damage each battle, gain +8 Shields & +1 Evasion.' },
    admiralty_cipher: { id: 'admiralty_cipher', name: 'Admiralty Targeting Cipher', icon: '🎯', tier: 'elite', price: 195, desc: 'Turn 1 of every battle: Apply 2 Exposed and 1 Jammed to ALL enemy ships.' },
    void_siphon: { id: 'void_siphon', name: 'Dark-Matter Hull Siphon', icon: '🩸', tier: 'elite', price: 190, desc: 'Repair +4 Flagship Hull HP after every victorious battle.' },
    dyson_core_shard: { id: 'dyson_core_shard', name: 'Solarius Dyson Core', icon: '☀️', tier: 'boss', price: 260, desc: 'Gain +1⚡ Max Reactor Energy every turn!' },
    fuel_scoop: { id: 'fuel_scoop', name: 'Bussard Hydrogen Scoop', icon: '⛽', tier: 'common', price: 130, desc: 'Every 3 victorious battles refines +1 Hyper-Fuel for the Exodus Convoy.' }
  };

  /* 5. DECLARATIVE 83-CARD ARMAMENT, MODULE, CREW & TROPHY DATABASE */
  const CARDS = {
    /* --- VANGUARD-CLASS DREADNOUGHT (15 CARDS) --- */
    v_autocannon: {
      id: 'v_autocannon', name: '30mm Rotary PDC', ship: 'vanguard', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_cannon', mount: 'dorsal_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 6, hits: 1 }, desc: 'Fire dorsal PDC burst for 6 damage.',
      up: { fx: { dmg: 9, hits: 1 }, desc: 'Fire dorsal PDC burst for 9 damage.' }
    },
    v_deflector: {
      id: 'v_deflector', name: 'Deflector Grid', ship: 'vanguard', type: 'system', rarity: 'starter',
      cost: 1, target: 'self', art: 'card_shield', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 5 }, desc: 'Raise +5 Shields.',
      up: { fx: { shield: 8 }, desc: 'Raise +8 Shields.' }
    },
    v_railgun: {
      id: 'v_railgun', name: 'Heavy Gauss Railgun', ship: 'vanguard', type: 'weapon', rarity: 'starter',
      cost: 2, target: 'enemy', art: 'card_railgun', mount: 'dorsal_turret', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 12, exposed: 2 }, desc: 'Deal 12 damage and apply 2 Exposed.',
      up: { fx: { dmg: 16, exposed: 3 }, desc: 'Deal 16 damage and apply 3 Exposed.' }
    },
    v_shield_ram: {
      id: 'v_shield_ram', name: 'Aegis Kinetic Slam', ship: 'vanguard', type: 'weapon', rarity: 'common',
      cost: 1, target: 'enemy', art: 'card_armor', mount: 'dorsal_turret', sfx: 'kinetic', vfx: 'rail',
      fx: { dmg: 0, special: 'shield_slam', shield: 3 }, desc: 'Gain +3 Shields, then deal damage equal to your total Shields.',
      up: { fx: { dmg: 4, special: 'shield_slam', shield: 5 }, desc: 'Gain +5 Shields, then deal 4 + your total Shields as damage.' }
    },
    v_twin_flak: {
      id: 'v_twin_flak', name: 'Twin Flak Battery', ship: 'vanguard', type: 'weapon', rarity: 'common',
      cost: 1, target: 'enemy', art: 'card_cannon', mount: 'dorsal_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 4, hits: 2 }, desc: 'Fire 2 rapid flak bursts for 4 damage each.',
      up: { fx: { dmg: 6, hits: 2 }, desc: 'Fire 2 rapid flak bursts for 6 damage each.' }
    },
    v_ablative: {
      id: 'v_ablative', name: 'Ablative Bulkheads', ship: 'vanguard', type: 'module', rarity: 'uncommon',
      cost: 1, target: 'self', art: 'card_armor', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { plating: 3, shield: 4, exhaust: true }, desc: 'Gain +3 Plating and +4 Shields. Single-Use.',
      up: { fx: { plating: 4, shield: 7, exhaust: true }, desc: 'Gain +4 Plating and +7 Shields. Single-Use.' }
    },
    v_vent_coolant: {
      id: 'v_vent_coolant', name: 'Emergency Coolant Vent', ship: 'vanguard', type: 'system', rarity: 'uncommon',
      cost: 0, target: 'self', art: 'card_reactor', mount: null, sfx: 'emp', vfx: 'buff',
      fx: { selfHp: 3, energy: 2, draw: 2, exhaust: true }, desc: 'Lose 3 Hull HP. Gain +2⚡ Energy and Draw 2 cards. Single-Use.',
      up: { fx: { selfHp: 2, energy: 2, draw: 3, exhaust: true }, desc: 'Lose 2 Hull HP. Gain +2⚡ Energy and Draw 3 cards. Single-Use.' }
    },
    v_siege_lance: {
      id: 'v_siege_lance', name: 'Siege Spinal Lance', ship: 'vanguard', type: 'weapon', rarity: 'rare',
      cost: 3, target: 'enemy', art: 'card_railgun', mount: 'spinal_mount', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 24, powerMult: 3 }, desc: 'Spinal Mount. Deal 24 damage. Power affects this weapon 3x!',
      up: { fx: { dmg: 30, powerMult: 4 }, desc: 'Spinal Mount. Deal 30 damage. Power affects this weapon 4x!' }
    },
    v_broadside: {
      id: 'v_broadside', name: 'Rolling Broadside', ship: 'vanguard', type: 'weapon', rarity: 'common',
      cost: 1, target: 'all', art: 'card_cannon', mount: 'ventral_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 7, shield: 4 }, desc: 'Deal 7 damage to ALL enemies and gain +4 Shields.',
      up: { fx: { dmg: 10, shield: 6 }, desc: 'Deal 10 damage to ALL enemies and gain +6 Shields.' }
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
      fx: { stripShield: true, dmg: 9, exposed: 1 }, desc: 'Shatter ALL target Shields, then deal 9 damage and 1 Exposed.',
      up: { fx: { stripShield: true, dmg: 13, exposed: 2 }, desc: 'Shatter ALL target Shields, then deal 13 damage and 2 Exposed.' }
    },
    v_munitions: {
      id: 'v_munitions', name: 'Armored Magazine', ship: 'vanguard', type: 'weapon', rarity: 'common',
      cost: 1, target: 'enemy', art: 'card_armor', mount: 'ventral_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 8, nextShield: 6 }, desc: 'Deal 8 damage. Gain +6 Shields at the start of next turn.',
      up: { fx: { dmg: 11, nextShield: 9 }, desc: 'Deal 11 damage. Gain +9 Shields at the start of next turn.' }
    },
    v_counter_battery: {
      id: 'v_counter_battery', name: 'Counter-Battery Core', ship: 'vanguard', type: 'module', rarity: 'uncommon',
      cost: 2, target: 'self', art: 'card_armor', mount: 'dorsal_turret', sfx: 'shieldUp', vfx: 'shield',
      fx: { plating: 3, thorns: 4, exhaust: true }, desc: 'Gain +3 Plating and deal 4 counter-damage whenever hit. Single-Use.',
      up: { fx: { plating: 4, thorns: 6, exhaust: true }, desc: 'Gain +4 Plating and deal 6 counter-damage whenever hit. Single-Use.' }
    },
    v_omega_salvo: {
      id: 'v_omega_salvo', name: 'Omega Torpedo Salvo', ship: 'vanguard', type: 'weapon', rarity: 'rare',
      cost: 2, target: 'all', art: 'card_missile', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { dmg: 6, hits: 3, addDiscard: 'st_overheat' }, desc: 'Torpedo Bay. Fire 3 waves of 6 damage at ALL enemies. Adds 1 Overheat to Discard.',
      up: { fx: { dmg: 8, hits: 3, addDiscard: 'st_overheat' }, desc: 'Torpedo Bay. Fire 3 waves of 8 damage at ALL enemies. Adds 1 Overheat to Discard.' }
    },

    /* --- SPECTRE-7 STEALTH CRUISER (15 CARDS) --- */
    s_pulse: {
      id: 's_pulse', name: 'Twin Pulse Laser', ship: 'spectre', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_stealth', mount: 'dorsal_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 3, hits: 2 }, desc: 'Fire 2 precision laser pulses for 3 damage each.',
      up: { fx: { dmg: 5, hits: 2 }, desc: 'Fire 2 precision laser pulses for 5 damage each.' }
    },
    s_cloak: {
      id: 's_cloak', name: 'Optical Phase Cloak', ship: 'spectre', type: 'system', rarity: 'starter',
      cost: 1, target: 'self', art: 'card_stealth', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 5, evasion: 1 }, desc: 'Gain +5 Shields and +1 Evasion.',
      up: { fx: { shield: 8, evasion: 1 }, desc: 'Gain +8 Shields and +1 Evasion.' }
    },
    s_needle: {
      id: 's_needle', name: 'Plasma Needle', ship: 'spectre', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_plasma', mount: 'ventral_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 4, burn: 4 }, desc: 'Deal 4 damage and ignite 4 Plasma Burn.',
      up: { fx: { dmg: 6, burn: 6 }, desc: 'Deal 6 damage and ignite 6 Plasma Burn.' }
    },
    s_dart_pod: {
      id: 's_dart_pod', name: 'Micro-Dart Pod', ship: 'spectre', type: 'system', rarity: 'common',
      cost: 1, target: 'self', art: 'card_missile', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'buff',
      fx: { addHand: ['tok_micro_dart', 'tok_micro_dart'] }, desc: 'Torpedo Bay. Load two 0-cost Micro-Darts into your hand.',
      up: { fx: { addHand: ['tok_micro_dart', 'tok_micro_dart', 'tok_micro_dart'] }, desc: 'Torpedo Bay. Load three 0-cost Micro-Darts into your hand.' }
    },
    s_ambush: {
      id: 's_ambush', name: 'Decloak Ambush', ship: 'spectre', type: 'weapon', rarity: 'common',
      cost: 0, target: 'enemy', art: 'card_stealth', mount: 'dorsal_turret', sfx: 'railgun', vfx: 'beam',
      fx: { dmg: 5, special: 'evasion_double' }, desc: 'Deal 5 damage. Deals DOUBLE damage while you have Evasion!',
      up: { fx: { dmg: 8, special: 'evasion_double' }, desc: 'Deal 8 damage. Deals DOUBLE damage while you have Evasion!' }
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
      fx: { dmg: 5, perCardPlayed: 3 }, desc: 'Deal 5 damage + 3 bonus damage per card played this turn.',
      up: { fx: { dmg: 6, perCardPlayed: 4 }, desc: 'Deal 6 damage + 4 bonus damage per card played this turn.' }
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
      cost: 2, target: 'all', art: 'card_stealth', mount: 'dorsal_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 4, hits: 4 }, desc: 'Unleash 4 rapid sweeps of 4 damage across ALL enemies.',
      up: { fx: { dmg: 6, hits: 4 }, desc: 'Unleash 4 rapid sweeps of 6 damage across ALL enemies.' }
    },

    /* --- SOVEREIGN-CLASS ARK CARRIER (15 CARDS) --- */
    c_point: {
      id: 'c_point', name: 'Deck Point-Laser', ship: 'sovereign', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_cannon', mount: 'dorsal_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 5 }, desc: 'Fire carrier defense turret for 5 damage.',
      up: { fx: { dmg: 8 }, desc: 'Fire carrier defense turret for 8 damage.' }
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
      up: { cost: 0, fx: { triggerWing: 1, draw: 1 }, desc: 'Command ALL orbiting craft to fire/shield immediately! Draw 1 card.' }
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
      fx: { dmg: 7, perCraftDmg: 5, triggerWing: 1 }, desc: 'Deal 7 damage + 5 per active craft, then trigger ALL squadron craft!',
      up: { fx: { dmg: 10, perCraftDmg: 7, triggerWing: 1 }, desc: 'Deal 10 damage + 7 per active craft, then trigger ALL squadron craft!' }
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
      fx: { special: 'recall_craft', energy: 2, shield: 7 }, desc: 'Recall oldest active craft into hangar to gain +2⚡ Energy & +7 Shields.',
      up: { fx: { special: 'recall_craft', energy: 2, shield: 11, draw: 1 }, desc: 'Recall oldest craft to gain +2⚡ Energy, +11 Shields & Draw 1.' }
    },
    c_drone_foundry: {
      id: 'c_drone_foundry', name: 'Automated Flight Foundry', ship: 'sovereign', type: 'module', rarity: 'rare',
      cost: 2, target: 'self', art: 'card_carrier', mount: 'hangar_bay', sfx: 'hangar', vfx: 'buff',
      fx: { autoCraftTurn: 1, exhaust: true }, desc: 'Start of each turn: automatically assemble & launch a random squadron craft. Single-Use.',
      up: { cost: 1, fx: { autoCraftTurn: 1, exhaust: true }, desc: 'Start of each turn: automatically assemble & launch a random squadron craft. Single-Use.' }
    },
    c_ark_spinal: {
      id: 'c_ark_spinal', name: 'Mandible Convergence Beam', ship: 'sovereign', type: 'weapon', rarity: 'rare',
      cost: 2, target: 'all', art: 'card_railgun', mount: 'spinal_mount', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 12, launch: ['bomber'] }, desc: 'Spinal Mount. Fire 12 damage across ALL enemies & launch 1 Ion Heavy Bomber!',
      up: { fx: { dmg: 17, launch: ['bomber'] }, desc: 'Spinal Mount. Fire 17 damage across ALL enemies & launch 1 Ion Heavy Bomber!' }
    },

    /* --- AEON-X SINGULARITY VESSEL (15 CARDS) --- */
    a_bolt: {
      id: 'a_bolt', name: 'Graviton Shear', ship: 'aeon', type: 'weapon', rarity: 'starter',
      cost: 1, target: 'enemy', art: 'card_void', mount: 'dorsal_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 6 }, desc: 'Fire graviton turret for 6 damage.',
      up: { fx: { dmg: 9 }, desc: 'Fire graviton turret for 9 damage.' }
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
      fx: { dmg: 6, stance: 'solar' }, desc: 'Deal 6 damage and enter Solar Flare (2x weapon damage).',
      up: { fx: { dmg: 9, stance: 'solar' }, desc: 'Deal 9 damage and enter Solar Flare (2x weapon damage).' }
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
      fx: { dmg: 8, special: 'flip_stance' }, desc: 'Deal 8 damage. Flip Stance between Void Shell and Solar Flare!',
      up: { fx: { dmg: 11, special: 'flip_stance', draw: 1 }, desc: 'Deal 11 damage, flip Void/Solar Stance, and Draw 1 card!' }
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
      fx: { special: 'exit_draw2' }, desc: 'Exit your active Stance; if you exited a Stance, Draw 2 cards.',
      up: { fx: { special: 'exit_draw2', shield: 4 }, desc: 'Gain +4 Shields and exit Stance; if exited, Draw 2 cards.' }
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
      fx: { dmg: 4, returnOnStance: true }, desc: 'Deal 4 damage. Automatically returns from Discard to Hand on Stance change!',
      up: { fx: { dmg: 7, returnOnStance: true }, desc: 'Deal 7 damage. Automatically returns from Discard to Hand on Stance change!' }
    },
    a_rift_barrage: {
      id: 'a_rift_barrage', name: 'Rift Cascade', ship: 'aeon', type: 'weapon', rarity: 'rare',
      cost: 2, target: 'enemy', art: 'card_solar', mount: 'dorsal_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 5, hits: 3, power: 1 }, desc: 'Fire 3 graviton bolts for 5 damage each and gain +1 Power.',
      up: { fx: { dmg: 7, hits: 3, power: 2 }, desc: 'Fire 3 graviton bolts for 7 damage each and gain +2 Power.' }
    },

    /* --- BRIDGE OFFICER SIGNATURE CARDS (EVOLVING & CORRUPTING BY TRUST) --- */
    crew_kael_strike: {
      id: 'crew_kael_strike', crewId: 'kael', name: 'Kael: Coordinated Fire', ship: 'crew', type: 'weapon', rarity: 'crew',
      cost: 1, target: 'enemy', art: 'card_cannon', mount: 'dorsal_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 8, exposed: 1 }, desc: '[Cmdr. Kael] Deal 8 damage and apply 1 Exposed.',
      up: { fx: { dmg: 11, exposed: 2 }, desc: '[Cmdr. Kael+] Deal 11 damage and apply 2 Exposed.' },
      evolved: { name: 'Kael: Mutineer\'s Salvo ★', fx: { dmg: 13, exposed: 2, power: 1 }, desc: '[Kael Loyal ★] Deal 13 damage, apply 2 Exposed & gain +1 Power.' },
      corrupted: { name: 'Kael: Scorched Protocol ⚠', fx: { dmg: 14, selfHp: 4 }, desc: '[Kael Fractured ⚠] Reckless fire: Deal 14 damage, but Flagship takes 4 Hull damage.' }
    },
    crew_kael_brace: {
      id: 'crew_kael_brace', crewId: 'kael', name: 'Kael: Brace Bulkheads', ship: 'crew', type: 'system', rarity: 'crew',
      cost: 1, target: 'self', art: 'card_armor', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 7, plating: 1 }, desc: '[Cmdr. Kael] Gain +7 Shields and +1 Plating.',
      up: { fx: { shield: 10, plating: 2 }, desc: '[Cmdr. Kael+] Gain +10 Shields and +2 Plating.' },
      evolved: { name: 'Kael: Iron Line ★', fx: { shield: 12, plating: 2, draw: 1 }, desc: '[Kael Loyal ★] Gain +12 Shields, +2 Plating & Draw 1 card.' },
      corrupted: { name: 'Kael: Lockdown Seal ⚠', fx: { shield: 6 }, desc: '[Kael Fractured ⚠] Lower decks sealed: Gain only +6 Shields.' }
    },
    crew_saba_triage: {
      id: 'crew_saba_triage', crewId: 'saba', name: 'Saba: Cryo-Bay Triage', ship: 'crew', type: 'system', rarity: 'crew',
      cost: 1, target: 'self', art: 'card_reactor', mount: null, sfx: 'confirm', vfx: 'buff',
      fx: { heal: 4, shield: 4, exhaust: true }, desc: '[Dr. Saba] Repair +4 Hull HP and gain +4 Shields. Single-Use.',
      up: { fx: { heal: 6, shield: 6, exhaust: true }, desc: '[Dr. Saba+] Repair +6 Hull HP and gain +6 Shields. Single-Use.' },
      evolved: { name: 'Saba: Sanctuary Nanites ★', fx: { heal: 8, shield: 8, draw: 1, exhaust: true }, desc: '[Saba Loyal ★] Repair +8 Hull HP, +8 Shields & Draw 1. Single-Use.' },
      corrupted: { name: 'Saba: Work Slowdown ⚠', cost: 2, fx: { heal: 3, exhaust: true }, desc: '[Saba Fractured ⚠] Med-bay protest: Costs 2⚡, repairs only +3 Hull HP. Single-Use.' }
    },
    crew_saba_purge: {
      id: 'crew_saba_purge', crewId: 'saba', name: 'Saba: Coolant Scrub', ship: 'crew', type: 'system', rarity: 'crew',
      cost: 0, target: 'self', art: 'card_shield', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 4, cleanse: true, draw: 1 }, desc: '[Dr. Saba] Gain +4 Shields, clear debuffs & Draw 1 card.',
      up: { fx: { shield: 7, cleanse: true, draw: 1 }, desc: '[Dr. Saba+] Gain +7 Shields, clear debuffs & Draw 1 card.' },
      evolved: { name: 'Saba: Aegis Quarantine ★', fx: { shield: 9, cleanse: true, evasion: 1, draw: 1 }, desc: '[Saba Loyal ★] +9 Shields, +1 Evasion, clear debuffs & Draw 1.' },
      corrupted: { name: 'Saba: Exhausted Crew ⚠', fx: { shield: 3 }, desc: '[Saba Fractured ⚠] Gain +3 Shields (no card draw).' }
    },
    crew_sable_hack: {
      id: 'crew_sable_hack', crewId: 'sable', name: 'SABLE-9: Sub-Mind Spoof', ship: 'crew', type: 'system', rarity: 'crew',
      cost: 1, target: 'enemy', art: 'card_stealth', mount: null, sfx: 'emp', vfx: 'ion_arc',
      fx: { jammed: 2, exposed: 1, draw: 1 }, desc: '[SABLE-9] Apply 2 Jammed, 1 Exposed & Draw 1 card.',
      up: { fx: { jammed: 3, exposed: 2, draw: 1 }, desc: '[SABLE-9+] Apply 3 Jammed, 2 Exposed & Draw 1 card.' },
      evolved: { name: 'SABLE-9: Ethics Override ★', cost: 0, fx: { stripShield: true, jammed: 3, exposed: 2, draw: 1 }, desc: '[SABLE Loyal ★] 0⚡: Strip enemy Shields, 3 Jammed, 2 Exposed & Draw 1!' },
      corrupted: { name: 'SABLE-9: Archon Feedback ⚠', fx: { jammed: 1, selfHp: 3 }, desc: '[SABLE Fractured ⚠] Telemetry glitch: Apply 1 Jammed, lose 3 Hull HP.' }
    },
    crew_sable_lock: {
      id: 'crew_sable_lock', crewId: 'sable', name: 'SABLE-9: Vector Lock', ship: 'crew', type: 'weapon', rarity: 'crew',
      cost: 1, target: 'enemy', art: 'card_railgun', mount: 'ventral_turret', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 7, energyOnExposed: 1 }, desc: '[SABLE-9] Deal 7 damage. If target is Exposed, refund +1⚡ Energy.',
      up: { fx: { dmg: 10, energyOnExposed: 1 }, desc: '[SABLE-9+] Deal 10 damage. If target is Exposed, refund +1⚡ Energy.' },
      evolved: { name: 'SABLE-9: Omniscient Vector ★', fx: { dmg: 12, energy: 1, draw: 1 }, desc: '[SABLE Loyal ★] Deal 12 damage, gain +1⚡ Energy & Draw 1 card.' },
      corrupted: { name: 'SABLE-9: Desynced Shot ⚠', fx: { dmg: 4 }, desc: '[SABLE Fractured ⚠] Firing solution desynced: Deal 4 damage.' }
    },
    crew_jax_weld: {
      id: 'crew_jax_weld', crewId: 'jax', name: 'Jax: Hot-Weld Patch', ship: 'crew', type: 'system', rarity: 'crew',
      cost: 1, target: 'self', art: 'card_armor', mount: null, sfx: 'shieldUp', vfx: 'shield',
      fx: { shield: 8, plating: 2 }, desc: '[Chief Jax] Gain +8 Shields and +2 Plating.',
      up: { fx: { shield: 11, plating: 3 }, desc: '[Chief Jax+] Gain +11 Shields and +3 Plating.' },
      evolved: { name: 'Jax: Foundry Citadel ★', fx: { shield: 13, plating: 3, heal: 3 }, desc: '[Jax Loyal ★] Gain +13 Shields, +3 Plating & repair +3 Hull HP.' },
      corrupted: { name: 'Jax: Slag Weld ⚠', fx: { shield: 5 }, desc: '[Jax Fractured ⚠] Brittle weld: Gain +5 Shields.' }
    },
    crew_jax_overclock: {
      id: 'crew_jax_overclock', crewId: 'jax', name: 'Jax: Jury-Rigged Torpedo', ship: 'crew', type: 'weapon', rarity: 'crew',
      cost: 1, target: 'all', art: 'card_missile', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { dmg: 9, energy: 1, exhaust: true }, desc: '[Chief Jax] Torpedo Bay. Deal 9 AoE damage & gain +1⚡ Energy. Single-Use.',
      up: { fx: { dmg: 13, energy: 1, exhaust: true }, desc: '[Chief Jax+] Torpedo Bay. Deal 13 AoE damage & gain +1⚡ Energy. Single-Use.' },
      evolved: { name: 'Jax: Zero-Loss Ordnance ★', fx: { dmg: 15, energy: 2, exhaust: true }, desc: '[Jax Loyal ★] Deal 15 AoE damage & gain +2⚡ Energy. Single-Use.' },
      corrupted: { name: 'Jax: Misfire Pod ⚠', fx: { dmg: 6, addDiscard: 'st_overheat' }, desc: '[Jax Fractured ⚠] Deal 6 AoE damage; adds 1 Overheat to Discard.' }
    },

    /* --- CAPTURED ENEMY TROPHY WEAPONS (UNLOCKED VIA ENGINE CRIPPLE & BOARDING!) --- */
    cap_syndicate_rail: {
      id: 'cap_syndicate_rail', name: 'Captured Corsair Rail-Pod', ship: 'neutral', type: 'weapon', rarity: 'special',
      cost: 1, target: 'enemy', art: 'card_railgun', mount: 'dorsal_turret', sfx: 'railgun', vfx: 'rail',
      fx: { dmg: 12, credits: 8, exhaust: true }, desc: '[Boarding Trophy] Deal 12 damage and plunder +8 Credits. Single-Use.',
      up: { fx: { dmg: 17, credits: 12, exhaust: true }, desc: '[Boarding Trophy+] Deal 17 damage and plunder +12 Credits. Single-Use.' }
    },
    cap_choir_lance: {
      id: 'cap_choir_lance', name: 'Choir Singularity Beam', ship: 'neutral', type: 'weapon', rarity: 'special',
      cost: 1, target: 'all', art: 'card_void', mount: 'spinal_mount', sfx: 'plasma', vfx: 'beam',
      fx: { dmg: 11, burn: 4 }, desc: '[Boarding Trophy] Spinal Mount. Deal 11 AoE damage & 4 Plasma Burn.',
      up: { fx: { dmg: 15, burn: 6 }, desc: '[Boarding Trophy+] Spinal Mount. Deal 15 AoE damage & 6 Plasma Burn.' }
    },
    cap_navy_torp: {
      id: 'cap_navy_torp', name: 'Admiralty Siege Torpedo', ship: 'neutral', type: 'weapon', rarity: 'special',
      cost: 1, target: 'enemy', art: 'card_missile', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { stripShield: true, dmg: 15, exposed: 2 }, desc: '[Boarding Trophy] Torpedo Bay. Strip target Shields, deal 15 dmg & 2 Exposed.',
      up: { fx: { stripShield: true, dmg: 20, exposed: 3 }, desc: '[Boarding Trophy+] Torpedo Bay. Strip target Shields, deal 20 dmg & 3 Exposed.' }
    },
    cap_archon_drone: {
      id: 'cap_archon_drone', name: 'Hijacked Archon Bay', ship: 'neutral', type: 'system', rarity: 'special',
      cost: 1, target: 'self', art: 'card_bomber', mount: 'hangar_bay', sfx: 'hangar', vfx: 'hangar_launch',
      fx: { launch: ['bomber', 'viper'], exhaust: true }, desc: '[Boarding Trophy] Deploy 1 Ion Heavy Bomber & 1 Viper Fighter! Single-Use.',
      up: { cost: 0, fx: { launch: ['bomber', 'viper'], exhaust: true }, desc: '[Boarding Trophy+] 0⚡: Deploy 1 Ion Heavy Bomber & 1 Viper Fighter! Single-Use.' }
    },

    /* --- NEUTRAL EXODUS TECH CARDS (8 CARDS) --- */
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
      id: 'n_flux_cell', name: 'Tachyon Flux Cell', ship: 'neutral', type: 'system', rarity: 'uncommon',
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
      id: 'n_point_defense', name: 'Automated CIWS Grid', ship: 'neutral', type: 'weapon', rarity: 'common',
      cost: 1, target: 'all', art: 'card_cannon', mount: 'dorsal_turret', sfx: 'kinetic', vfx: 'tracer',
      fx: { dmg: 5, shield: 5 }, desc: 'Sweep ALL enemies for 5 damage and raise +5 Shields.',
      up: { fx: { dmg: 8, shield: 7 }, desc: 'Sweep ALL enemies for 8 damage and raise +7 Shields.' }
    },
    n_salvage_grapple: {
      id: 'n_salvage_grapple', name: 'Engine-Breaker Grapple', ship: 'neutral', type: 'weapon', rarity: 'uncommon',
      cost: 1, target: 'enemy', art: 'card_missile', mount: 'torpedo_bay', sfx: 'torpedo', vfx: 'torpedo',
      fx: { dmg: 9, crippleEngines: true }, desc: 'Torpedo Bay. Deal 9 damage & directly damage target Engines for Boarding Capture!',
      up: { fx: { dmg: 13, crippleEngines: true }, desc: 'Torpedo Bay. Deal 13 damage & directly damage target Engines for Boarding Capture!' }
    },

    /* --- TOKENS & UNPLAYABLE HAZARD STATUS CARDS --- */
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

  /* RESOLVE CARD BY ID (SUPPORTS '+' UPGRADES & CREW TRUST EVOLUTION/CORRUPTION) */
  function getCard(rawId, runRef) {
    if (!rawId) return CARDS.v_autocannon;
    const isUp = rawId.endsWith('+');
    const baseId = isUp ? rawId.slice(0, -1) : rawId;
    const base = CARDS[baseId];
    if (!base) {
      return {
        id: rawId, baseId, upgraded: isUp, name: rawId, ship: 'neutral', type: 'weapon',
        cost: 1, target: 'enemy', art: 'card_cannon', mount: 'dorsal_turret', sfx: 'kinetic', vfx: 'tracer',
        fx: { dmg: isUp ? 9 : 6 }, desc: `Deal ${isUp ? 9 : 6} damage.`
      };
    }
    const out = {
      id: rawId, baseId, upgraded: isUp,
      name: isUp ? base.name + '+' : base.name,
      ship: base.ship, type: base.type, rarity: base.rarity,
      cost: base.cost, target: base.target, art: base.art,
      mount: base.mount, sfx: base.sfx, vfx: base.vfx,
      crewId: base.crewId || null,
      fx: Object.assign({}, base.fx),
      desc: base.desc
    };
    if (isUp && base.up) {
      if (base.up.cost !== undefined) out.cost = base.up.cost;
      if (base.up.fx) Object.assign(out.fx, base.up.fx);
      if (base.up.desc) out.desc = base.up.desc;
    }
    /* Apply live Bridge Officer Loyalty Evolution (>=80) or Trust Corruption (<=30) */
    const activeRun = runRef || SB.run;
    if (base.crewId && activeRun && Array.isArray(activeRun.crew)) {
      const officer = activeRun.crew.find(c => c.id === base.crewId);
      if (officer) {
        const state = officer.trust >= 80 ? 'evolved' : officer.trust <= 30 ? 'corrupted' : officer.cardState;
        if (state === 'evolved' && base.evolved) {
          out.name = base.evolved.name;
          if (base.evolved.cost !== undefined) out.cost = base.evolved.cost;
          Object.assign(out.fx, base.evolved.fx);
          out.desc = base.evolved.desc;
        } else if (state === 'corrupted' && base.corrupted) {
          out.name = base.corrupted.name;
          if (base.corrupted.cost !== undefined) out.cost = base.corrupted.cost;
          out.fx = Object.assign({}, base.corrupted.fx);
          out.desc = base.corrupted.desc;
        }
      }
    }
    return out;
  }

  /* 6. SCALED ENEMY WARSHIPS, AUTONOMOUS DRONES, CARRIERS & SECTOR BOSSES (26 SHIPS) */
  const ENEMIES = {
    /* Autonomous Drones (0.44x - 0.50x) */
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
      id: 'dr_archon_node', name: 'Archon Sentinel Node', faction: 'archon', sprite: 'fighter_enemy',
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
        { name: 'Plating Clamp', intent: 'defend', shield: 7, power: 1, sfx: 'shieldUp', vfx: 'shield' },
        { name: 'Cutting Torch', intent: 'attack', dmg: 7, sfx: 'plasma', vfx: 'beam' }
      ]
    },
    e1_picket: {
      id: 'e1_picket', name: 'Automated Rim Picket', faction: 'archon', sprite: 'enemy_raider',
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
      id: 'boss_act1_omega', name: 'Dreadnought Carrier OMEGA', faction: 'archon', sprite: 'boss_omega',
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
      id: 'e2_weaver', name: 'Void Choir Beam-Weaver', faction: 'choir', sprite: 'enemy_weaver',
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
      id: 'e2_hive_carrier', name: 'Choir Reliquary Carrier', faction: 'choir', sprite: 'enemy_carrier',
      scale: 1.30, slot: 'back', hp: 64, isCarrier: true, maxSpawns: 2, captureCard: 'cap_choir_lance',
      moves: [
        { name: 'Release Phase-Wisp', intent: 'spawn', spawn: 'dr_choir_wisp', shield: 9, cd: 3, sfx: 'hangar', vfx: 'hangar_launch' },
        { name: 'Singularity Lance', intent: 'attack', dmg: 12, sfx: 'plasma', vfx: 'beam' },
        { name: 'Choir Harmonic', intent: 'defend', allyShield: 10, power: 1, sfx: 'shieldUp', vfx: 'shield' }
      ]
    },
    e2_elite_inquisitor: {
      id: 'e2_elite_inquisitor', name: 'Choir Cathedral Dreadnought', faction: 'choir', sprite: 'enemy_elite',
      scale: 1.36, slot: 'mid', hp: 96, captureCard: 'cap_choir_lance',
      moves: [
        { name: 'Solar Purge', intent: 'attack', dmg: 12, burn: 4, sfx: 'plasma', vfx: 'beam' },
        { name: 'Void Sanctuary', intent: 'defend', shield: 15, power: 2, sfx: 'shieldUp', vfx: 'shield' },
        { name: 'Twin Graviton', intent: 'attack', dmg: 8, hits: 2, sfx: 'railgun', vfx: 'rail' }
      ]
    },
    boss_act2_leviathan: {
      id: 'boss_act2_leviathan', name: 'Admiralty Flag-Titan LEVIATHAN', faction: 'navy', sprite: 'boss_leviathan',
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
      id: 'e3_lance_ship', name: 'Archon Spinal Annihilator', faction: 'archon', sprite: 'enemy_cruiser',
      scale: 1.12, slot: 'mid', hp: 68, captureCard: 'cap_archon_drone',
      moves: [
        { name: 'Capacitor Charge', intent: 'buff', shield: 12, power: 3, sfx: 'shieldUp', vfx: 'shield' },
        { name: 'Annihilator Beam', intent: 'attack', dmg: 17, sfx: 'railgun', vfx: 'rail' }
      ]
    },
    e3_aegis_bastion: {
      id: 'e3_aegis_bastion', name: 'Dyson Shield Bastion', faction: 'archon', sprite: 'enemy_carrier',
      scale: 1.18, slot: 'front', hp: 76, captureCard: 'cap_archon_drone',
      moves: [
        { name: ' Citadel Dome', intent: 'defend', allyShield: 14, dmg: 9, sfx: 'shieldUp', vfx: 'tracer' },
        { name: 'EMP Shock', intent: 'debuff', dmg: 11, jammed: 2, sfx: 'emp', vfx: 'ion_arc' }
      ]
    },
    e3_elite_carrier: {
      id: 'e3_elite_carrier', name: 'Archon Carrier-Core', faction: 'archon', sprite: 'enemy_elite',
      scale: 1.38, slot: 'back', hp: 122, isCarrier: true, maxSpawns: 2, captureCard: 'cap_archon_drone',
      moves: [
        { name: 'Fabricate Sentinel', intent: 'spawn', spawn: 'dr_archon_node', shield: 14, cd: 3, sfx: 'hangar', vfx: 'hangar_launch' },
        { name: 'Tri-Laser Sweep', intent: 'attack', dmg: 6, hits: 3, sfx: 'plasma', vfx: 'beam' },
        { name: 'Core Convergence', intent: 'attack', dmg: 17, exposed: 2, sfx: 'railgun', vfx: 'rail' }
      ]
    },
    boss_act3_archon: {
      id: 'boss_act3_archon', name: 'ARCHON-ZERO // DYSON APEX', faction: 'archon', sprite: 'boss_archon',
      scale: 1.60, slot: 'back', hp: 215, isCarrier: true, isBoss: true, maxSpawns: 2, captureCard: 'cap_archon_drone',
      moves: [
        { name: 'Solarius Cull Protocol', intent: 'debuff', dmg: 12, burn: 3, jammed: 1, sfx: 'plasma', vfx: 'beam' },
        { name: 'Launch Dyson Sentinel', intent: 'spawn', spawn: 'dr_archon_node', shield: 18, cd: 3, sfx: 'hangar', vfx: 'hangar_launch' },
        { name: 'Stellar Spinal Lance', intent: 'attack', dmg: 22, sfx: 'railgun', vfx: 'rail' },
        { name: 'Tachyon Singularity', intent: 'attack', dmg: 8, hits: 3, power: 2, sfx: 'torpedo', vfx: 'torpedo' }
      ]
    }
  };

  /* 7. BALANCED ENCOUNTER GENERATOR */
  function pickEncounter(act, col, type, diff) {
    const mult = (diff || 1.0) * (1 + Math.max(0, col) * 0.032);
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
    return ids.map((id, idx) => instantiateEnemy(id, mult, idx));
  }

  function instantiateEnemy(id, mult = 1.0, idx = 0) {
    const tpl = ENEMIES[id] || ENEMIES.e1_cutter;
    const hp = Math.max(5, Math.round(tpl.hp * mult));
    return {
      uid: id + '_' + Date.now().toString(36) + '_' + idx + '_' + Math.floor(Math.random() * 99),
      id: tpl.id, name: tpl.name, faction: tpl.faction, sprite: tpl.sprite,
      scale: tpl.scale || 1.0, slot: tpl.slot || 'mid',
      hp, maxHp: hp, shield: 0, shieldAnim: 0,
      power: 0, exposed: 0, jammed: 0, burn: 0,
      isCarrier: !!tpl.isCarrier, isDrone: !!tpl.isDrone, isBoss: !!tpl.isBoss,
      maxSpawns: tpl.maxSpawns || 2, spawnCd: 0,
      captureCard: tpl.captureCard || 'cap_syndicate_rail',
      engineDmg: 0, enginesCrippled: false, weaponsJammedTurn: false,
      moveIdx: 0, diffMult: mult,
      hangarOpen: 0, recoil: 0, hitFlash: 0,
      moves: tpl.moves
    };
  }

  /* 8. DYNAMIC BRIDGE FOR NEW CREW, CARDS & ENEMIES FROM APP 1 (starbreaker_story.json) */
  function syncStoryData() {
    const st = SB.story;
    if (!st) return;
    if (Array.isArray(st.customCards)) {
      st.customCards.forEach(c => { if (c && c.id) CARDS[c.id] = Object.assign({}, CARDS.v_autocannon, c); });
    }
    if (Array.isArray(st.crew)) {
      st.crew.forEach((c) => {
        /* Support inline signature card objects OR auto-scaffold missing crew card IDs */
        const defs = Array.isArray(c.cardDefs) ? c.cardDefs : [];
        defs.forEach(cd => { if (cd && cd.id) CARDS[cd.id] = cd; });
        (c.cards || []).forEach((cid, idx) => {
          if (typeof cid === 'object' && cid.id) { CARDS[cid.id] = cid; return; }
          if (typeof cid === 'string' && !CARDS[cid]) {
            const isAtk = idx % 2 === 0;
            CARDS[cid] = {
              id: cid, crewId: c.id, name: `${c.name.split(' ').pop()}: ${isAtk ? 'Tactical Strike' : 'Bridge Support'}`,
              ship: 'crew', type: isAtk ? 'weapon' : 'system', rarity: 'crew',
              cost: 1, target: isAtk ? 'enemy' : 'self',
              art: isAtk ? 'card_cannon' : 'card_shield',
              mount: isAtk ? 'dorsal_turret' : null,
              sfx: isAtk ? 'kinetic' : 'shieldUp', vfx: isAtk ? 'tracer' : 'shield',
              fx: isAtk ? { dmg: 8, exposed: 1 } : { shield: 7, draw: 1 },
              desc: `[${c.name}] ${isAtk ? 'Deal 8 damage & apply 1 Exposed.' : 'Gain +7 Shields & Draw 1 card.'}`,
              up: isAtk ? { fx: { dmg: 11, exposed: 2 }, desc: `[${c.name}+] Deal 11 damage & apply 2 Exposed.` }
                        : { fx: { shield: 10, draw: 1 }, desc: `[${c.name}+] Gain +10 Shields & Draw 1 card.` },
              evolved: isAtk ? { name: `${c.name.split(' ').pop()}: Loyal Salvo ★`, fx: { dmg: 13, exposed: 2, draw: 1 }, desc: `[Loyal ★] Deal 13 damage, 2 Exposed & Draw 1.` }
                             : { name: `${c.name.split(' ').pop()}: Unwavering Ward ★`, fx: { shield: 12, plating: 2, draw: 1 }, desc: `[Loyal ★] +12 Shields, +2 Plating & Draw 1.` },
              corrupted: isAtk ? { name: `${c.name.split(' ').pop()}: Strained Fire ⚠`, fx: { dmg: 6, selfHp: 2 }, desc: `[Fractured ⚠] Deal 6 damage, lose 2 Hull HP.` }
                               : { name: `${c.name.split(' ').pop()}: Hesitant Protocol ⚠`, fx: { shield: 4 }, desc: `[Fractured ⚠] Gain +4 Shields.` }
            };
          }
        });
      });
    }
    if (Array.isArray(st.customEnemies)) {
      st.customEnemies.forEach(e => {
        if (e && e.id) ENEMIES[e.id] = Object.assign({ scale: 1.0, slot: 'mid', hp: 40, faction: 'syndicate', sprite: 'enemy_cruiser', moves: ENEMIES.e1_cutter.moves }, e);
      });
    }
  }

  /* KEYWORD PARSER & GLOSSARY RENDERERS */
  function extractKeywords(text) {
    if (!text) return [];
    const found = [];
    Object.keys(KEYWORDS).forEach((k) => {
      if (text.toLowerCase().includes(k.toLowerCase())) found.push({ term: k, def: KEYWORDS[k] });
    });
    return found;
  }

  function renderKeywordBox(text) {
    const list = extractKeywords(text);
    if (!list.length) return '';
    return list.map(k => `<div class="kw-box"><strong>${k.term}:</strong> ${k.def}</div>`).join('');
  }

  function renderGlossaryHtml() {
    const items = Object.keys(KEYWORDS).map(k =>
      `<div class="kw-box"><strong style="color:var(--cyan);">${k}</strong> — ${KEYWORDS[k]}</div>`
    ).join('');
    return `<div style="margin-top:14px;"><strong style="color:var(--gold);font-size:12px;">TACTICAL COMBAT &amp; HARDPOINT GLOSSARY</strong>${items}</div>`;
  }

  function draftRewardCards(shipId, count = 3) {
    const pool = Object.values(CARDS).filter(c =>
      (c.ship === shipId || c.ship === 'neutral') &&
      c.rarity !== 'starter' && c.rarity !== 'special' && c.type !== 'status'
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

  /* HOOK INTO SB.ingestStoryJSON SO DYNAMIC PACKS AUTO-SYNC */
  if (typeof SB.ingestStoryJSON === 'function') {
    const origIngest = SB.ingestStoryJSON.bind(SB);
    SB.ingestStoryJSON = function(raw) {
      const ok = origIngest(raw);
      syncStoryData();
      return ok;
    };
  }

  SB.Data = {
    READY: true,
    KEYWORDS,
    SHIPS,
    DEFAULT_RIGS,
    SUBSYSTEMS,
    CARDS,
    ENEMIES,
    getCard,
    getShipRig,
    pickEncounter,
    instantiateEnemy,
    syncStoryData,
    extractKeywords,
    renderKeywordBox,
    renderGlossaryHtml,
    draftRewardCards,
    draftSubsystems
  };

  syncStoryData();
})();