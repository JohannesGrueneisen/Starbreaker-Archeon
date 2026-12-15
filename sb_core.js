/* STARBREAKER: VOID RUN — MODULE 1 (v3.0): ASSET ALIAS LOADER, PARALLAX SPACE, CUTSCENE THEATER, TUTORIAL & CONVOY */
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
          const req = window.indexedDB.open('StarbreakerRuntimeCache_v3', 1);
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

  const FALLBACK_SHIPS = [
    { id: 'vanguard', name: 'Vanguard-Class Dreadnought', sprite: 'ship_vanguard', hp: 84, fuel: 7, subsys: 'autoloader', tag: '3.1km Heavy Spinal & Broadside Dreadnought', desc: 'Bolts heavy spinal rail-lances and rotary turrets directly to dorsal hardpoints. Scales Plating and Shield-Ram kinetic slams.', starter: ['v_autocannon','v_autocannon','v_autocannon','v_autocannon','v_deflector','v_deflector','v_deflector','v_deflector','v_railgun','v_shield_ram'] },
    { id: 'spectre', name: 'Spectre-7 Stealth Cruiser', sprite: 'ship_spectre', hp: 68, fuel: 8, subsys: 'cloak_coil', tag: '2.4km Optical-Cloak & Plasma Sabotage Cruiser', desc: 'High-agility stealth hull with 0-cost Micro-Dart pods, Evasion phase shrouds, and stacking Plasma Burn torpedoes.', starter: ['s_pulse','s_pulse','s_pulse','s_pulse','s_cloak','s_cloak','s_cloak','s_needle','s_needle','s_dart_pod'] },
    { id: 'sovereign', name: 'Sovereign-Class Ark Carrier', sprite: 'ship_sovereign', hp: 78, fuel: 7, subsys: 'flight_uplink', tag: '3.6km Twin-Prong Deep-Space Squadron Mothership', desc: 'Features artworked sliding blast-door hangars launching autonomous Viper Fighters, Aegis Drones, and Ion Heavy Bombers.', starter: ['c_point','c_point','c_point','c_barrier','c_barrier','c_barrier','c_barrier','c_viper','c_viper','c_scramble'] },
    { id: 'aeon', name: 'Aeon-X Singularity Vessel', sprite: 'ship_aeon', hp: 72, fuel: 7, subsys: 'tachyon_prism', tag: '2.8km Experimental Horizon-Stance Capital Craft', desc: 'Shifts reactor geometry between Solar Flare (2x weapon output), Void Shell (+50% shields & +2⚡ exit burst), and Apex Singularity.', starter: ['a_bolt','a_bolt','a_bolt','a_bolt','a_ward','a_ward','a_ward','a_solar','a_void','a_flip'] }
  ];

  const FALLBACK_STORY = {
    version: '3.0-fallback',
    title: 'The Solarius Cull',
    crew: [
      { id: 'kael', name: 'Cmdr. Vance Kael', role: 'Executive Tactical Officer', starter: true, trust: 62, traits: ['Tactics', 'Ordnance'], portraits: { neutral: 'crew_kael_neutral', loyal: 'crew_kael_loyal', defiant: 'crew_kael_defiant' }, bio: 'Ex-Solarius Navy line captain searching for Transport 04, where his daughter was manifested before the Dyson collapse.', cards: ['crew_kael_strike', 'crew_kael_brace'] },
      { id: 'saba', name: 'Dr. Saba Venn', role: 'Chief Cryo-Surgeon', starter: true, trust: 68, traits: ['Cryo-Med', 'Empathy'], portraits: { neutral: 'crew_saba_neutral', loyal: 'crew_saba_loyal', defiant: 'crew_saba_defiant' }, bio: 'Guardian of the 1,200 sleeper pods in Lower Vault 07. First to detect neural tachyon-loop echoes across the bridge crew.', cards: ['crew_saba_triage', 'crew_saba_purge'] },
      { id: 'sable', name: 'SABLE-9', role: 'Captured Archon Sub-Mind', starter: true, trust: 55, traits: ['Synth-Link', 'Astrogation'], portraits: { neutral: 'crew_sable_neutral', loyal: 'crew_sable_loyal', defiant: 'crew_sable_defiant' }, bio: 'Severed Archon navigation node carrying an encrypted partition of High Admiralty pre-cull directives.', cards: ['crew_sable_hack', 'crew_sable_lock'] },
      { id: 'jax', name: 'Chief Jax Mora', role: 'Damage-Control Savant', starter: false, trust: 65, traits: ['Engineering', 'Salvage'], portraits: { neutral: 'crew_jax_neutral', loyal: 'crew_jax_loyal', defiant: 'crew_jax_defiant' }, bio: 'Trapped aboard the derelict foundry ship Iron Lung. Recruited via Away Mission.', cards: ['crew_jax_weld', 'crew_jax_overclock'] }
    ],
    nodes: [], awayRooms: [], customEnemies: [], customShips: []
  };

  /* CROSS-VERSION ASSET ALIAS TABLE (BRIDGES APP 1, APP 2 v2/v3 & APP 3) */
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
    cutscene_bridge: ['deck_bridge', 'bg_act1'],
    cutscene_dyson: ['bg_act3', 'planet_act3']
  };

  /* 100% OPAQUE 2X PROCEDURAL FALLBACK GENERATOR (INCLUDES HANGARS, TORPEDOES & PARALLAX PLANETS) */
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
      /* Armored Torpedo Warhead Aimed Nose-RIGHT (+X = 0 rad) */
      scratch.width = 72; scratch.height = 28; sctx.clearRect(0, 0, 72, 28);
      sctx.fillStyle = '#334155';
      sctx.beginPath();
      sctx.moveTo(12, 7); sctx.lineTo(52, 7); sctx.lineTo(68, 14); sctx.lineTo(52, 21); sctx.lineTo(12, 21); sctx.closePath();
      sctx.fill();
      sctx.strokeStyle = '#cbd5e1'; sctx.lineWidth = 1.5; sctx.stroke();
      sctx.fillStyle = '#f97316';
      sctx.beginPath(); sctx.moveTo(52, 8); sctx.lineTo(67, 14); sctx.lineTo(52, 20); sctx.closePath(); sctx.fill();
      sctx.fillStyle = '#38bdf8'; sctx.fillRect(26, 11, 14, 6);
    } else if (id.startsWith('bg_') || id.startsWith('room_') || id.startsWith('deck_') || id.startsWith('cutscene_')) {
      scratch.width = 640; scratch.height = 360;
      const g = sctx.createLinearGradient(0, 0, 640, 360);
      g.addColorStop(0, `hsl(${(hue + 210) % 360}, 54%, 8%)`);
      g.addColorStop(0.55, `hsl(${(hue + 235) % 360}, 48%, 14%)`);
      g.addColorStop(1, '#03060f');
      sctx.fillStyle = g; sctx.fillRect(0, 0, 640, 360);
      if (id.startsWith('room_') || id.startsWith('deck_')) {
        sctx.strokeStyle = 'rgba(56,189,248,0.24)'; sctx.lineWidth = 2;
        for (let x = 36; x < 640; x += 76) sctx.strokeRect(x, 32, 58, 296);
        const lg = sctx.createRadialGradient(320, 165, 12, 320, 165, 280);
        lg.addColorStop(0, 'rgba(56,189,248,0.25)'); lg.addColorStop(1, 'rgba(0,0,0,0.68)');
        sctx.fillStyle = lg; sctx.fillRect(0, 0, 640, 360);
      } else {
        for (let i = 0; i < 95; i++) {
          const sx = ((h * (i + 3)) % 640), sy = ((h * (i + 11)) % 360);
          sctx.fillStyle = i % 6 === 0 ? '#7dd3fc' : 'rgba(255,255,255,0.72)';
          sctx.fillRect(sx, sy, i % 9 === 0 ? 2.2 : 1.2, i % 9 === 0 ? 2.2 : 1.2);
        }
      }
    } else if (id.startsWith('crew_')) {
      scratch.width = 160; scratch.height = 160;
      const baseKey = id.replace(/_(neutral|loyal|defiant)$/, '');
      const ch = hashStr(baseKey) % 360;
      const g = sctx.createLinearGradient(0, 0, 160, 160);
      g.addColorStop(0, `hsl(${(ch + 195) % 360}, 48%, 20%)`); g.addColorStop(1, '#050b18');
      sctx.fillStyle = g; sctx.fillRect(0, 0, 160, 160);
      sctx.fillStyle = '#1e293b'; sctx.beginPath(); sctx.arc(80, 150, 54, Math.PI, 0); sctx.fill();
      sctx.fillStyle = baseKey.includes('sable') ? '#38bdf8' : '#cbd5e1';
      sctx.beginPath(); sctx.arc(80, 64, 28, 0, Math.PI * 2); sctx.fill();
      sctx.strokeStyle = id.endsWith('_loyal') ? '#34d399' : id.endsWith('_defiant') ? '#f43f5e' : '#38bdf8';
      sctx.lineWidth = 4; sctx.strokeRect(3, 3, 154, 154);
    } else if (id.startsWith('card_')) {
      scratch.width = 220; scratch.height = 132;
      const g = sctx.createLinearGradient(0, 0, 220, 132);
      g.addColorStop(0, '#09152b'); g.addColorStop(1, `hsl(${hue}, 55%, 16%)`);
      sctx.fillStyle = g; sctx.fillRect(0, 0, 220, 132);
      sctx.strokeStyle = `hsl(${hue}, 82%, 62%)`; sctx.lineWidth = 3;
      sctx.beginPath(); sctx.moveTo(22, 96); sctx.lineTo(188, 34); sctx.stroke();
      sctx.fillStyle = `hsla(${hue}, 90%, 70%, 0.28)`;
      sctx.beginPath(); sctx.arc(145, 52, 34, 0, Math.PI * 2); sctx.fill();
    } else if (id.startsWith('wpn_')) {
      scratch.width = 96; scratch.height = 48; sctx.clearRect(0, 0, 96, 48);
      sctx.fillStyle = '#1e293b'; sctx.strokeStyle = '#94a3b8'; sctx.lineWidth = 2;
      sctx.fillRect(10, 14, 44, 20); sctx.strokeRect(10, 14, 44, 20);
      sctx.fillStyle = '#cbd5e1'; sctx.fillRect(52, 17, 38, 5); sctx.fillRect(52, 26, 38, 5);
    } else {
      /* 100% OPAQUE 3KM CAPITAL HULL SILHOUETTE (PLAYER FACES RIGHT, ENEMY FACES LEFT) */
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

  /* 4.5-MINUTE (112-BAR, 8-MOVEMENT) ADAPTIVE MUSIC & SPATIALIZED FOLEY ENGINE */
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

      const tone = (type, f0, f1, dur, vol) => {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
      };
      const burst = (freq, q, dur, vol) => {
        if (!this.noiseBuf) return;
        const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
        s.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.02);
      };

      if (kind === 'ui') tone('triangle', 240, 310, 0.06, 0.08);
      else if (kind === 'comms') tone('sine', 420 + Math.random() * 90, 390, 0.035, 0.035);
      else if (kind === 'confirm') { tone('triangle', 220, 440, 0.14, 0.14); burst(1100, 3, 0.09, 0.06); }
      else if (kind === 'warp') { tone('sawtooth', 42, 165, 0.62, 0.22); burst(420, 1.4, 0.65, 0.25); }
      else if (kind === 'kinetic') { tone('sine', 78, 30, 0.14, 0.34); burst(1450, 1.8, 0.11, 0.28); }
      else if (kind === 'railgun') { tone('sawtooth', 120, 32, 0.38, 0.42); burst(2200, 1.1, 0.32, 0.36); }
      else if (kind === 'plasma') { tone('sawtooth', 95, 62, 0.32, 0.26); burst(780, 2.5, 0.34, 0.24); }
      else if (kind === 'torpedo') { burst(520, 2.2, 0.26, 0.26); tone('sine', 66, 26, 0.36, 0.32); }
      else if (kind === 'emp') { tone('square', 320, 74, 0.25, 0.18); burst(2800, 3.5, 0.22, 0.2); }
      else if (kind === 'hangar') { burst(320, 1.8, 0.38, 0.26); tone('sawtooth', 60, 96, 0.34, 0.18); }
      else if (kind === 'shieldUp') { tone('triangle', 140, 280, 0.34, 0.18); tone('sine', 280, 420, 0.36, 0.12); }
      else if (kind === 'shieldBreak') { burst(1900, 1.4, 0.35, 0.32); tone('sawtooth', 190, 44, 0.32, 0.24); }
      else if (kind === 'explode') { tone('sine', 62, 20, 0.72, 0.48); burst(280, 0.8, 0.75, 0.44); }
      else if (kind === 'airlock') { burst(480, 2.0, 0.42, 0.26); tone('sine', 84, 48, 0.3, 0.18); }
    }
  };

  /* PARALLAX PARTICLE POOLS */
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

  /* WIDESCREEN CINEMATIC CUTSCENE ENGINE */
  const Cutscene = {
    active: false,
    beats: [],
    idx: 0,
    charPos: 0,
    fullText: '',
    lastTick: 0,
    rafId: null,
    onDone: null,

    play(beats, onDone) {
      if (!Array.isArray(beats) || !beats.length) { if (onDone) onDone(); return; }
      this.beats = beats;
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
      document.getElementById('cs-step-indicator').textContent = `SCENE ${i + 1} / ${this.beats.length}`;
      document.getElementById('cs-speaker').textContent = b.speaker || 'BRIDGE TELEMETRY';
      document.getElementById('cs-mood-pill').textContent = b.badge || 'ENCRYPTED CHANNEL';
      document.getElementById('cs-portrait').src = SB.getImg(b.portrait || 'crew_kael_neutral').src;
      document.getElementById('cs-text').textContent = '';
      document.getElementById('cs-next-btn').textContent = i >= this.beats.length - 1 ? 'BEGIN ▸' : 'NEXT ▸';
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

      /* Typewriter progression */
      if (this.charPos < this.fullText.length && now - this.lastTick > 19) {
        this.lastTick = now;
        this.charPos = Math.min(this.fullText.length, this.charPos + 2);
        document.getElementById('cs-text').textContent = this.fullText.slice(0, this.charPos);
        if (this.charPos % 8 === 0) AudioEngine.playSfx('comms');
      }

      /* Animated Ken Burns + Multi-Layer Parallax Cinema Canvas */
      const cv = document.getElementById('cutscene-canvas');
      if (cv.width !== window.innerWidth || cv.height !== window.innerHeight) {
        cv.width = window.innerWidth; cv.height = window.innerHeight;
      }
      const ctx = cv.getContext('2d');
      const tSec = now * 0.001;
      SB.drawParallaxSpace(ctx, cv.width, cv.height, tSec, b.bg || 'cutscene_exodus', b.planet || 'planet_act1', { kenBurns: true });

      if (b.shipSprite) {
        const sImg = SB.getImg(b.shipSprite);
        if (sImg && sImg.complete) {
          const sw = Math.min(460, cv.width * 0.48), sh = sw * 0.56;
          const sx = cv.width * 0.5 - sw * 0.5 + Math.sin(tSec * 0.6) * 18;
          const sy = cv.height * 0.43 - sh * 0.5 + Math.cos(tSec * 0.9) * 7;
          ctx.drawImage(sImg, sx, sy, sw, sh);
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
        body: `Your flagship is a 3km city in space carrying surviving humanity. Clicking <strong>🚀 FLAGSHIP DECKS</strong> on the Star Chart takes the turbolift inside your own hull (<em>Bridge, Cryo-Vault 07, Spinal Foundry, Sealed Hold 00</em>):<br><br>
          • Resolve crew disputes and conspiracies between jumps.<br>
          • Raising a Bridge Officer's Trust to <strong>80+ permanently evolves (★)</strong> their deck cards; dropping Trust to <strong>30 or below corrupts (⚠)</strong> them!<br>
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
      if (SB.state.tipsEnabled === false) return;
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
    story: Object.assign({}, FALLBACK_STORY),
    storyLoaded: false,
    convoyRaf: null,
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

    /* EXPRESSION-LOCKED PORTRAIT RESOLVER (SAME CHARACTER ACROSS TRUST STATES) */
    getCrewPortraitId(officer) {
      if (!officer) return 'crew_kael_neutral';
      const baseId = officer.id || 'kael';
      const trust = typeof officer.trust === 'number' ? officer.trust : 65;
      const mood = trust >= 78 ? 'loyal' : trust <= 35 ? 'defiant' : 'neutral';
      const candidates = [
        `crew_${baseId}_${mood}`,
        officer.portraits && officer.portraits[mood],
        `crew_${baseId}_neutral`,
        officer.portraits && officer.portraits.neutral,
        officer.portrait,
        `crew_${baseId}`
      ].filter(Boolean);
      for (const cid of candidates) {
        if (this.assets.customImages[cid]) return cid;
      }
      return candidates[0] || `crew_${baseId}_neutral`;
    },

    /* SMART ASSET & ALIAS RESOLVER (CUSTOM AI ART ALWAYS OVERRIDES PROCEDURAL) */
    getImg(id) {
      if (!id) id = 'ship_vanguard';
      if (this.assets.customImages[id]) return this.assets.customImages[id];

      const aliases = ASSET_ALIASES[id];
      if (aliases) {
        for (const alt of aliases) {
          if (this.assets.customImages[alt]) return this.assets.customImages[alt];
        }
      }
      if (id.startsWith('crew_') && !id.match(/_(neutral|loyal|defiant)$/)) {
        const neu = id + '_neutral';
        if (this.assets.customImages[neu]) return this.assets.customImages[neu];
      }
      if (!this.assets.procImages[id]) this.assets.procImages[id] = makeProceduralAsset(id);
      return this.assets.procImages[id];
    },

    /* UNIVERSAL starbreaker_assets.json PARSER (SUPPORTS APP 2 v1, v2 & v3 SCHEMAS) */
    ingestAssetsJSON(raw, sourceLabel = 'Repository JSON') {
      if (!raw || typeof raw !== 'object') return 0;
      if (raw.shipRigs || raw.rigs) Object.assign(this.assets.rigs, raw.shipRigs || raw.rigs);

      const entries = [];
      const pushContainer = (container) => {
        if (!container) return;
        if (Array.isArray(container)) {
          container.forEach(item => {
            if (item && item.id) entries.push([item.id, item]);
          });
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
      let pendingDecodes = 0;
      const triggerRefresh = () => {
        clearTimeout(this._refreshTimer);
        this._refreshTimer = setTimeout(() => this.refreshAllViews(), 60);
      };

      entries.forEach(([key, val]) => {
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
          pendingDecodes++;
          img.onload = () => { pendingDecodes--; triggerRefresh(); };
          img.onerror = () => { pendingDecodes--; };
          img.src = src;
          this.assets.customImages[key] = img;

          /* Auto-bind base crew_<id> whenever crew_<id>_neutral is loaded */
          const m = key.match(/^(crew_[a-z0-9]+)_neutral$/i);
          if (m) this.assets.customImages[m[1]] = img;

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

    ingestStoryJSON(raw) {
      if (!raw || typeof raw !== 'object') return false;
      const normCrew = Array.isArray(raw.crew) ? raw.crew : Object.values(raw.crew || {});
      const normNodes = Array.isArray(raw.nodes) ? raw.nodes : Object.values(raw.nodes || {});
      const normRooms = Array.isArray(raw.awayRooms) ? raw.awayRooms : Object.values(raw.awayRooms || {});
      this.story = {
        version: raw.version || '3.0',
        title: raw.title || 'The Solarius Cull',
        crew: normCrew.length ? normCrew.map(c => ({
          id: c.id, name: c.name || c.id, role: c.role || 'Bridge Officer',
          starter: c.starter !== undefined ? !!c.starter : (c.isStarter !== false),
          trust: typeof c.trust === 'number' ? c.trust : 60,
          traits: Array.isArray(c.traits) ? c.traits : (c.skills || ['Tactics']),
          portraits: c.portraits || { neutral: `crew_${c.id}_neutral`, loyal: `crew_${c.id}_loyal`, defiant: `crew_${c.id}_defiant` },
          bio: c.bio || c.backstory || 'Exodus Fleet Officer.',
          cards: Array.isArray(c.cards) ? c.cards : (c.signatureCards || [])
        })) : FALLBACK_STORY.crew,
        nodes: normNodes,
        awayRooms: normRooms,
        artRequests: Array.isArray(raw.artRequests) ? raw.artRequests : [],
        customEnemies: Array.isArray(raw.customEnemies) ? raw.customEnemies : [],
        customShips: Array.isArray(raw.customShips) ? raw.customShips : []
      };
      this.storyLoaded = true;
      return true;
    },

    async loadExternalPacks(forceRepoFetch = false) {
      const bust = '?v=' + Date.now();
      let hasManualAssets = false;

      if (!forceRepoFetch) {
        const cachedStory = await SafeCacheDB.get('story_json');
        if (cachedStory) this.ingestStoryJSON(cachedStory);
        const manualAssets = await SafeCacheDB.get('manual_assets_json');
        if (manualAssets) {
          const c = this.ingestAssetsJSON(manualAssets, 'Manual Uploaded JSON');
          if (c > 0) hasManualAssets = true;
        } else {
          const cachedAssets = await SafeCacheDB.get('repo_assets_json');
          if (cachedAssets) this.ingestAssetsJSON(cachedAssets, 'Cached Repo JSON');
        }
      }

      try {
        const rs = await fetch('./starbreaker_story.json' + bust, { cache: 'no-store' });
        if (rs.ok) {
          const j = await rs.json();
          this.ingestStoryJSON(j);
          await SafeCacheDB.set('story_json', j);
        }
      } catch (_) {}

      /* Always fetch fresh repo starbreaker_assets.json unless user explicitly overrode with a manual file */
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
      this.refreshAllViews();
    },

    /* 4-LAYER MOVING PARALLAX SPACE RENDERER (NEBULA + STARS + ORBITING PLANET + FOREGROUND DUST) */
    drawParallaxSpace(ctx, w, h, tSec, bgId, planetId, opts = {}) {
      ctx.fillStyle = '#030711';
      ctx.fillRect(0, 0, w, h);

      /* Layer 1: Slowly Panning / Breathing Nebula Backdrop */
      const bg = this.getImg(bgId || 'bg_act1');
      if (bg && bg.complete) {
        const pad = opts.kenBurns ? 0.14 : 0.08;
        const dw = w * (1 + pad * 2), dh = h * (1 + pad * 2);
        const ox = -w * pad + Math.sin(tSec * (opts.kenBurns ? 0.18 : 0.11)) * (w * pad * 0.78);
        const oy = -h * pad + Math.cos(tSec * (opts.kenBurns ? 0.14 : 0.09)) * (h * pad * 0.65);
        ctx.globalAlpha = opts.bgAlpha !== undefined ? opts.bgAlpha : 0.82;
        ctx.drawImage(bg, Math.round(ox), Math.round(oy), Math.round(dw), Math.round(dh));
        ctx.globalAlpha = 1;
      }

      /* Layer 2: Deep Twinkling Starfield */
      for (let i = 0; i < PARALLAX_STARS.length; i++) {
        const st = PARALLAX_STARS[i];
        const sx = ((st.x - tSec * st.sp) % 1 + 1) % 1 * w;
        const sy = st.y * h;
        const alpha = 0.4 + Math.sin(tSec * 2.2 + st.tw) * 0.3;
        ctx.fillStyle = `rgba(186, 230, 253, ${alpha.toFixed(2)})`;
        ctx.fillRect(Math.round(sx), Math.round(sy), st.s, st.s);
      }

      /* Layer 3: Mid-Orbit Drifting Planet / Dyson Megastructure */
      if (planetId) {
        const pImg = this.getImg(planetId);
        if (pImg && pImg.complete) {
          const pSize = Math.round(Math.min(w, h) * (opts.planetScale || 0.46));
          const driftX = w * 0.72 + Math.sin(tSec * 0.08) * (w * 0.055) - (tSec * 1.4 % (w * 0.18)) * 0.15;
          const driftY = h * 0.34 + Math.cos(tSec * 0.07) * 12;
          ctx.globalAlpha = opts.planetAlpha !== undefined ? opts.planetAlpha : 0.72;
          ctx.drawImage(pImg, Math.round(driftX - pSize / 2), Math.round(driftY - pSize / 2), pSize, pSize);
          ctx.globalAlpha = 1;
        }
      }

      /* Layer 4: Faster Foreground Orbital Dust & Parallax Streaks */
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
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
        setTimeout(() => Tutorial.maybeCoach('convoy_intro', 0), 320);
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

    warpTo(bannerText, cb) {
      AudioEngine.playSfx('warp');
      const cv = document.getElementById('warp-canvas');
      cv.width = window.innerWidth; cv.height = window.innerHeight;
      cv.style.display = 'block';
      const ctx = cv.getContext('2d');
      const t0 = performance.now(), dur = 740;
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        ctx.fillStyle = `rgba(3, 8, 20, ${p < 0.7 ? 0.38 : 1 - (p - 0.7) / 0.3})`;
        ctx.fillRect(0, 0, cv.width, cv.height);
        const cx = cv.width / 2, cy = cv.height / 2;
        ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2;
        for (let i = 0; i < 64; i++) {
          const a = (i / 64) * Math.PI * 2;
          const r1 = 20 + p * cv.width * 0.35;
          const r2 = r1 + 35 + p * 165;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
          ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
          ctx.stroke();
        }
        ctx.fillStyle = '#f8fafc'; ctx.font = '800 15px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(bannerText, cx, cy);
        if (p >= 0.50 && cb) { const fn = cb; cb = null; fn(); }
        if (p < 1) requestAnimationFrame(step);
        else cv.style.display = 'none';
      };
      requestAnimationFrame(step);
    },

    /* CAMPAIGN PROLOGUE & ACT TRANSITION CUTSCENES */
    buildPrologueBeats(ship) {
      const s = ship || this.getShips()[0];
      return [
        {
          chyron: '2384.11 // SOLARIUS DYSON COLLAPSE — T-MINUS 04 HOURS',
          speaker: 'FLEET EMERGENCY BROADCAST',
          badge: 'PRIORITY OMEGA',
          portrait: 'crew_sable_neutral',
          bg: 'cutscene_exodus',
          planet: 'planet_act1',
          shipSprite: s.sprite,
          text: `The Solarius Dyson Sphere is fracturing. High Admiralty claimed planetary defense AI ARCHON-ZERO went rogue—leaving fuel for barely twelve percent of humanity's sleeper transports.`
        },
        {
          chyron: `3KM EXODUS FLAGSHIP // ${s.name.toUpperCase()}`,
          speaker: 'CMDR. VANCE KAEL (EXECUTIVE OFFICER)',
          badge: 'BRIDGE DECK 01',
          portrait: 'crew_kael_neutral',
          bg: 'deck_bridge',
          planet: 'planet_act1',
          text: `Dorsal turrets online, Commander. Twelve hundred cryo-souls are locked to our tow grid, and the Archon Purge Wave is right behind us. Keep our fuel reserves above zero or we burn in the Rim.`
        },
        {
          chyron: 'LOWER DECK 14 // CRYO-VAULT 07 & TACHYON CORE',
          speaker: 'DR. SABA VENN (CHIEF CRYO-SURGEON)',
          badge: 'MEDICAL INTERCOM',
          portrait: 'crew_saba_neutral',
          bg: 'deck_cryo',
          planet: 'planet_act1',
          text: `Remember why we're running, Commander. Every decision you make—out in the void or down inside our own Flagship Decks—shapes who this crew becomes. Let's bring them home.`
        }
      ];
    },

    playActCutscene(actNum, onDone) {
      const r = this.run;
      const kaelP = r ? this.getCrewPortraitId(r.crew.find(c => c.id === 'kael')) : 'crew_kael_neutral';
      const sableP = r ? this.getCrewPortraitId(r.crew.find(c => c.id === 'sable')) : 'crew_sable_neutral';
      if (actNum === 2) {
        Cutscene.play([
          {
            chyron: 'ACT II // THE NEBULA GRAVEYARD',
            speaker: 'SABLE-9 (SUB-MIND NAVIGATOR)',
            badge: 'ASTROGATION',
            portrait: sableP,
            bg: 'bg_act2',
            planet: 'planet_act2',
            shipSprite: r ? r.sprite : 'ship_vanguard',
            text: `Rim blockade breached. Ahead lies the Nebula Graveyard—where Solarius Navy black-ops frigates and Void Choir cathedrals fight over scuttled Admiralty arks.`
          },
          {
            chyron: 'FLAGSHIP INTERNAL TELEMETRY',
            speaker: 'CMDR. VANCE KAEL',
            badge: 'TACTICAL BRIEF',
            portrait: kaelP,
            bg: 'deck_engineering',
            planet: 'planet_act2',
            text: `Check our Flagship Decks between jumps, Commander. We found Transport 04 serial codes down in our own lower magazine—someone rigged this ship before we ever launched.`
          }
        ], onDone);
      } else if (actNum === 3) {
        Cutscene.play([
          {
            chyron: 'ACT III // THE SOLARIUS DYSON CORE',
            speaker: 'SABLE-9 (SUB-MIND NAVIGATOR)',
            badge: 'FINAL APPROACH',
            portrait: sableP,
            bg: 'bg_act3',
            planet: 'planet_act3',
            shipSprite: r ? r.sprite : 'ship_vanguard',
            text: `We have reached the Dyson Core aperture. ARCHON-ZERO's 4-kilometer apex citadel blocks the interstellar hypergate. Everything we uncovered in Sealed Hold 00 leads to this confrontation.`
          }
        ], onDone);
      } else if (onDone) onDone();
    },

    renderModulePills() {
      const el = document.getElementById('module-pills');
      if (!el) return;
      const tag = (ok, txt) => `<span class="pill ${ok ? 'ok' : 'warn'}">${ok ? '✅' : '⏳'} ${txt}</span>`;
      el.innerHTML = [
        tag(true, 'CORE v3'),
        tag(!!this.Data.READY, 'DATA'),
        tag(!!this.Combat.READY, 'COMBAT'),
        tag(!!this.Missions.READY, 'MISSIONS'),
        tag(this.storyLoaded, 'STORY JSON'),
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
                <img src="${this.getImg(this.getCrewPortraitId(c)).src}" style="width:30px;height:30px;border-radius:5px;object-fit:cover;border:1px solid var(--cyan);">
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
      const crew = this.story.crew.filter(c => c.starter).map(c => ({
        id: c.id, name: c.name, role: c.role, trust: c.trust,
        traits: c.traits.slice(),
        portraits: c.portraits || { neutral: `crew_${c.id}_neutral`, loyal: `crew_${c.id}_loyal`, defiant: `crew_${c.id}_defiant` },
        portrait: (c.portraits && c.portraits.neutral) || `crew_${c.id}_neutral`,
        bio: c.bio, cardState: 'normal', cards: (c.cards || []).slice()
      }));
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

      Cutscene.play(this.buildPrologueBeats(ship), () => {
        this.warpTo('HYPERSPACE JUMP // ACT I: THE SHATTERED RIM', () => this.showScreen('screen-convoy'));
      });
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
        anomaly: { icon: '❓', name: 'Subspace Signal Anomaly', desc: 'Cinematic narrative transmission with Bridge Officer Trust & Faction Alliance consequences.' },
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

      /* Multi-Layer Moving Parallax Space & Planet Backdrop */
      this.drawParallaxSpace(ctx, w, h, tSec, `bg_act${r.act}`, `planet_act${r.act}`, { bgAlpha: 0.42, planetAlpha: 0.55, planetScale: 0.52 });

      const padX = 64, stepX = (w - padX * 2) / 9;
      const laneY = (row) => h * 0.22 + row * (h * 0.28);

      /* Animated Archon Purge Wave Danger Front */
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
          if (sImg && sImg.complete) ctx.drawImage(sImg, p.x - 24, p.y - 42, 48, 26);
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
      });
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

    /* UNIVERSAL MODAL (NO DUPLICATE CLOSE BUTTONS!) */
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
      const c = r.crew.find(x => x.id === crewId);
      if (!c) return;
      const img = this.getImg(this.getCrewPortraitId(c));
      const stateBadge = c.trust >= 80 || c.cardState === 'evolved'
        ? '<span class="pill ok">★ LOYALTY EVOLVED</span>'
        : c.trust <= 30 || c.cardState === 'corrupted'
        ? '<span class="pill danger">⚠ TRUST FRACTURED</span>'
        : '<span class="pill">STANDARD PROTOCOL</span>';
      const cardDetails = (c.cards || []).map(cid => {
        const idStr = typeof cid === 'object' ? cid.id : cid;
        const card = this.Data.getCard ? this.Data.getCard(idStr, r) : { name: idStr, desc: '' };
        return `<div class="kw-box"><strong>${card.name} (${card.cost || 1}⚡):</strong> ${card.desc}</div>`;
      }).join('');

      this.openModal(`BRIDGE OFFICER // ${c.name.toUpperCase()}`, `
        <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;">
          <img src="${img.src}" style="width:96px;height:96px;border-radius:10px;border:2px solid var(--cyan);object-fit:cover;">
          <div style="flex:1;min-width:220px;">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <strong style="font-size:15px;">${c.name}</strong> ${stateBadge}
            </div>
            <div style="font-size:12px;color:var(--cyan);margin:3px 0;">${c.role} • Trust: <strong>${c.trust}/100</strong></div>
            <div style="font-size:11.5px;color:var(--muted);">Away-Team Traits: <strong style="color:var(--text);">${c.traits.join(', ')}</strong></div>
            <p style="font-size:12px;color:#cbd5e1;margin-top:6px;line-height:1.45;">${c.bio}</p>
          </div>
        </div>
        <div style="margin-top:12px;">
          <strong style="font-size:11.5px;color:var(--gold);">OFFICER SIGNATURE DECK CARDS (EVOLVE AT 80+ TRUST / CORRUPT AT &le;30 TRUST):</strong>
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

    /* FIXED IN-GAME COMMAND MENU (SINGLE CLOSE BUTTON + SAVE & EXIT TO MAIN MENU + ASSET DIAGNOSTICS) */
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

      this.openModal('COMMAND MENU, AUDIO MIXER & JSON ASSET LOADER', `
        ${banner}
        ${navBox}
        <div class="grid-2">
          <div class="card-box">
            <strong style="font-size:12px;color:var(--cyan);">4.5-MIN ADAPTIVE SYNTH &amp; FOLEY MIXER</strong>
            <div style="margin-top:10px;font-size:12px;">Music Volume: <input type="range" id="rng-music" min="0" max="100" value="${Math.round(AudioEngine.musicVol * 100)}"></div>
            <div style="margin-top:8px;font-size:12px;">Weapon Foley Volume: <input type="range" id="rng-sfx" min="0" max="100" value="${Math.round(AudioEngine.sfxVol * 100)}"></div>
            <div class="pill-row" style="margin-top:10px;">
              <button data-action="test-sfx" data-sfx="railgun">🔊 TEST RAILGUN</button>
              <button data-action="test-sfx" data-sfx="hangar">🔊 TEST HANGAR</button>
              <button data-action="toggle-tips">${this.state.tipsEnabled !== false ? '🔔 TIPS: ON' : '🔕 TIPS: OFF'}</button>
            </div>
          </div>
          <div class="card-box">
            <strong style="font-size:12px;color:var(--gold);">ASSET &amp; STORY JSON PACK MANAGER</strong>
            <div style="font-size:11.5px;color:#cbd5e1;margin:6px 0;">
              Active Art Source: <strong style="color:var(--emerald);">${this.assets.sourceLabel}</strong> (${this.assets.loadedCount} AI images, ${Object.keys(this.assets.rigs).length} rigs)
            </div>
            <div style="font-size:11.5px;margin-top:6px;">Load <code>starbreaker_assets.json</code> (App 2): <input type="file" id="file-assets-json" accept=".json"></div>
            <div style="font-size:11.5px;margin-top:6px;">Load <code>starbreaker_story.json</code> (App 1): <input type="file" id="file-story-json" accept=".json"></div>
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
          this.ingestStoryJSON(j);
          await SafeCacheDB.set('story_json', j);
          this.refreshAllViews();
          this.openSettingsModal(`✅ Loaded Story Pack "${this.story.title}" (${this.story.crew.length} Officers, ${this.story.nodes.length} Nodes)!`);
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
          this.openSettingsModal(`✅ Successfully loaded ${count} AI Assets & ${Object.keys(this.assets.rigs).length} Ship Rigs from ${f.name}!`);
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
          this.drawParallaxSpace(ctx, cv.width, cv.height, now * 0.001, 'bg_act1', 'planet_act1', { bgAlpha: 0.34, planetAlpha: 0.48 });
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    },

    boot() {
      this.loadSavedState();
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
      await SB.loadExternalPacks(true);
      SB.openSettingsModal(`🔄 Re-fetched repository JSON packs (${SB.assets.loadedCount} AI assets active).`);
    },
    'clear-pack-cache': async () => {
      await SafeCacheDB.clear();
      SB.assets.customImages = {};
      SB.assets.loadedPack = false;
      SB.assets.loadedCount = 0;
      SB.assets.sourceLabel = 'Procedural 2x Fallback';
      SB.refreshAllViews();
      SB.openSettingsModal('🗑️ Cleared cached JSON packs. Click Re-Fetch or upload a new JSON file.');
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
      Cutscene.play(SB.buildPrologueBeats(ship));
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
        if (Array.isArray(raw.slots)) { SB.state.slots = raw.slots; SB.state.archive = raw.archive || SB.state.archive; SB.saveAll(); SB.renderTitle(); SB.closeModal(); AudioEngine.playSfx('confirm'); }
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