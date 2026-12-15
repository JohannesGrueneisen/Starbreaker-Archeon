/* STARBREAKER: VOID RUN — MODULE 1: CORE SHELL, ASSET/STORY LOADER, 4.5-MIN AUDIO & CONVOY MAP */
(function() {
  'use strict';

  const memMap = new Map();
  const SafeStore = {
    get(k, fb) {
      try { const v = window.localStorage.getItem(k); return v ? JSON.parse(v) : fb; }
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
        const timer = setTimeout(() => finish(null), 450);
        try {
          const req = window.indexedDB.open('StarbreakerRuntimeCache_v2', 1);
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
      if (!db) return;
      return new Promise((res) => {
        try {
          const tx = db.transaction('packs', 'readwrite');
          tx.objectStore('packs').put(val, key);
          tx.oncomplete = () => res(true);
          tx.onerror = () => res(false);
        } catch (_) { res(false); }
      });
    }
  };

  const FALLBACK_SHIPS = [
    { id: 'vanguard', name: 'Vanguard-Class Dreadnought', sprite: 'ship_vanguard', hp: 84, fuel: 7, subsys: 'autoloader', tag: '3.1km Heavy Spinal & Broadside Dreadnought', desc: 'Bolts heavy spinal rail-lances and rotary turrets directly to dorsal hardpoints. Scales Plating and Shield-Ram kinetic slams.', starter: ['v_autocannon','v_autocannon','v_autocannon','v_autocannon','v_deflector','v_deflector','v_deflector','v_deflector','v_railgun','v_shield_ram'] },
    { id: 'spectre', name: 'Spectre-7 Stealth Cruiser', sprite: 'ship_spectre', hp: 68, fuel: 8, subsys: 'cloak_coil', tag: '2.4km Optical-Cloak & Plasma Sabotage Cruiser', desc: 'High-agility stealth hull with 0-cost Micro-Dart pods, Evasion phase shrouds, and stacking Plasma Burn torpedoes.', starter: ['s_pulse','s_pulse','s_pulse','s_pulse','s_cloak','s_cloak','s_cloak','s_needle','s_needle','s_dart_pod'] },
    { id: 'sovereign', name: 'Sovereign-Class Ark Carrier', sprite: 'ship_sovereign', hp: 78, fuel: 7, subsys: 'flight_uplink', tag: '3.6km Twin-Prong Deep-Space Squadron Mothership', desc: 'Features animated sliding blast-door hangars launching autonomous Viper Fighters, Aegis Drones, and Ion Heavy Bombers.', starter: ['c_point','c_point','c_point','c_barrier','c_barrier','c_barrier','c_barrier','c_viper','c_viper','c_scramble'] },
    { id: 'aeon', name: 'Aeon-X Singularity Vessel', sprite: 'ship_aeon', hp: 72, fuel: 7, subsys: 'tachyon_prism', tag: '2.8km Experimental Horizon-Stance Capital Craft', desc: 'Shifts reactor geometry between Solar Flare (2x weapon output), Void Shell (+50% shields & +2⚡ exit burst), and Apex Singularity.', starter: ['a_bolt','a_bolt','a_bolt','a_bolt','a_ward','a_ward','a_ward','a_solar','a_void','a_flip'] }
  ];

  const FALLBACK_STORY = {
    version: '2.0-fallback',
    title: 'The Solarius Cull',
    crew: [
      { id: 'kael', name: 'Cmdr. Vance Kael', role: 'Executive Tactical Officer', starter: true, trust: 62, traits: ['Tactics', 'Ordnance'], portraits: { neutral: 'crew_kael' }, bio: 'Ex-Solarius Navy line captain searching for Transport 04, where his daughter was manifested before the Dyson collapse.', cards: ['crew_kael_strike', 'crew_kael_brace'] },
      { id: 'saba', name: 'Dr. Saba Venn', role: 'Chief Cryo-Surgeon', starter: true, trust: 68, traits: ['Cryo-Med', 'Empathy'], portraits: { neutral: 'crew_saba' }, bio: 'Guardian of the 1,200 sleeper pods in Lower Vault 07. First to detect neural tachyon-loop echoes across the bridge crew.', cards: ['crew_saba_triage', 'crew_saba_purge'] },
      { id: 'sable', name: 'SABLE-9', role: 'Captured Archon Sub-Mind', starter: true, trust: 55, traits: ['Synth-Link', 'Astrogation'], portraits: { neutral: 'crew_sable' }, bio: 'Severed Archon navigation node carrying an encrypted partition of High Admiralty pre-cull directives.', cards: ['crew_sable_hack', 'crew_sable_lock'] },
      { id: 'jax', name: 'Chief Jax Mora', role: 'Damage-Control Savant', starter: false, trust: 65, traits: ['Engineering', 'Salvage'], portraits: { neutral: 'crew_jax' }, bio: 'Trapped aboard the derelict foundry ship Iron Lung. Recruited via Away Mission.', cards: ['crew_jax_weld', 'crew_jax_overclock'] }
    ],
    nodes: [],
    awayRooms: [],
    customEnemies: [],
    customShips: []
  };

  /* SINGLE OFFSCREEN SCRATCH CANVAS FOR 100% OPAQUE 2X PBR PROCEDURAL FALLBACKS */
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
    if (id.startsWith('bg_') || id.startsWith('room_') || id.startsWith('deck_')) {
      scratch.width = 640; scratch.height = 360;
      const g = sctx.createLinearGradient(0, 0, 640, 360);
      g.addColorStop(0, `hsl(${(hue + 210) % 360}, 52%, 8%)`);
      g.addColorStop(0.55, `hsl(${(hue + 235) % 360}, 48%, 14%)`);
      g.addColorStop(1, '#03060f');
      sctx.fillStyle = g; sctx.fillRect(0, 0, 640, 360);
      if (id.startsWith('room_') || id.startsWith('deck_')) {
        sctx.strokeStyle = 'rgba(56,189,248,0.22)'; sctx.lineWidth = 2;
        for (let x = 40; x < 640; x += 80) { sctx.strokeRect(x, 36, 60, 288); }
        const lg = sctx.createRadialGradient(320, 160, 10, 320, 160, 260);
        lg.addColorStop(0, 'rgba(56,189,248,0.22)'); lg.addColorStop(1, 'rgba(0,0,0,0.65)');
        sctx.fillStyle = lg; sctx.fillRect(0, 0, 640, 360);
      } else {
        for (let i = 0; i < 95; i++) {
          const sx = ((h * (i + 3)) % 640), sy = ((h * (i + 11)) % 360);
          sctx.fillStyle = i % 6 === 0 ? '#7dd3fc' : 'rgba(255,255,255,0.72)';
          sctx.fillRect(sx, sy, i % 9 === 0 ? 2.2 : 1.2, i % 9 === 0 ? 2.2 : 1.2);
        }
        const px = 440 + (h % 110), py = 110 + (h % 110), pr = 56 + (h % 48);
        const pg = sctx.createRadialGradient(px - pr * 0.3, py - pr * 0.3, pr * 0.1, px, py, pr);
        pg.addColorStop(0, `hsl(${hue}, 62%, 52%)`);
        pg.addColorStop(0.75, `hsl(${(hue + 25) % 360}, 58%, 22%)`);
        pg.addColorStop(1, '#040812');
        sctx.fillStyle = pg; sctx.beginPath(); sctx.arc(px, py, pr, 0, Math.PI * 2); sctx.fill();
      }
    } else if (id.startsWith('crew_')) {
      scratch.width = 160; scratch.height = 160;
      const g = sctx.createLinearGradient(0, 0, 160, 160);
      g.addColorStop(0, `hsl(${(hue + 195) % 360}, 48%, 18%)`); g.addColorStop(1, '#050b18');
      sctx.fillStyle = g; sctx.fillRect(0, 0, 160, 160);
      sctx.fillStyle = '#1e293b'; sctx.beginPath(); sctx.arc(80, 148, 54, Math.PI, 0); sctx.fill();
      sctx.fillStyle = id.includes('sable') ? '#38bdf8' : '#cbd5e1';
      sctx.beginPath(); sctx.arc(80, 64, 28, 0, Math.PI * 2); sctx.fill();
      sctx.strokeStyle = 'rgba(56,189,248,0.6)'; sctx.lineWidth = 3; sctx.strokeRect(3, 3, 154, 154);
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
      sctx.fillStyle = '#1e293b'; sctx.strokeStyle = '#64748b'; sctx.lineWidth = 2;
      sctx.fillRect(10, 14, 46, 20); sctx.strokeRect(10, 14, 46, 20);
      sctx.fillStyle = '#94a3b8'; sctx.fillRect(52, 18, 36, 5); sctx.fillRect(52, 25, 36, 5);
    } else {
      /* 100% OPAQUE DARK-TITANIUM CAPITAL HULL SILHOUETTE (NO TRANSPARENT HOLES) */
      scratch.width = 300; scratch.height = 170; sctx.clearRect(0, 0, 300, 170);
      const isCarrier = id.includes('sovereign') || id.includes('carrier') || id.includes('hive');
      const isEnemy = id.includes('enemy') || id.includes('raider') || id.includes('corsair') || id.includes('boss') || id.includes('archon');
      sctx.save();
      if (isEnemy) { sctx.translate(300, 0); sctx.scale(-1, 1); }
      sctx.fillStyle = '#0f172a';
      sctx.beginPath();
      if (isCarrier) {
        sctx.moveTo(24, 48); sctx.lineTo(196, 32); sctx.lineTo(278, 52); sctx.lineTo(278, 70);
        sctx.lineTo(182, 72); sctx.lineTo(182, 98); sctx.lineTo(278, 100); sctx.lineTo(278, 118);
        sctx.lineTo(196, 138); sctx.lineTo(24, 122); sctx.closePath();
      } else {
        sctx.moveTo(22, 62); sctx.lineTo(118, 38); sctx.lineTo(232, 56); sctx.lineTo(284, 85);
        sctx.lineTo(232, 114); sctx.lineTo(118, 132); sctx.lineTo(22, 108); sctx.closePath();
      }
      sctx.fill();
      const hg = sctx.createLinearGradient(0, 32, 0, 140);
      hg.addColorStop(0, '#475569'); hg.addColorStop(0.5, '#1e293b'); hg.addColorStop(1, '#0b1222');
      sctx.fillStyle = hg; sctx.fill();
      sctx.strokeStyle = isEnemy ? '#f43f5e' : '#38bdf8'; sctx.lineWidth = 2; sctx.stroke();
      /* 3KM SCALE MICRO-LIT DECK WINDOWS */
      sctx.fillStyle = isEnemy ? '#fda4af' : '#bae6fd';
      for (let wx = 56; wx < 220; wx += 14) {
        sctx.fillRect(wx, 82, 5, 2);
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
        this.step = (this.step + 1) % (112 * 8); /* 112 BARS = ~4.5 MINUTES BEFORE LOOP */
      }
    },
    playStep(stepIdx, t, dur) {
      const bar = Math.floor(stepIdx / 8);
      const beat = stepIdx % 8;
      const mvt = Math.floor(bar / 14); /* 8 distinct 14-bar macro movements */
      const progSet = this.progs[this.mood] || this.progs.menu;
      const chord = progSet[(Math.floor(bar / 2) + mvt) % progSet.length];

      /* Warm Analog Pad on Bar Downbeats */
      if (beat === 0 && bar % 2 === 0) {
        chord.forEach((n, idx) => {
          const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
          o.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
          o.frequency.value = this.m2f(n + (mvt === 4 ? 12 : 0));
          f.type = 'lowpass'; f.frequency.value = 340 + mvt * 95;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.048, t + dur * 2.5);
          g.gain.exponentialRampToValueAtTime(0.0008, t + dur * 15.5);
          o.connect(f); f.connect(g); g.connect(this.musicBus);
          o.start(t); o.stop(t + dur * 16);
        });
      }
      /* Deep Sub-Bass Ostinato (Movements 2..7) */
      if (mvt >= 1 && mvt !== 4 && (beat === 0 || beat === 3 || (mvt >= 5 && beat === 6))) {
        const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = this.m2f(chord[0] - 12);
        f.type = 'lowpass'; f.frequency.value = 190 + mvt * 30;
        g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur * 1.8);
        o.connect(f); f.connect(g); g.connect(this.musicBus);
        o.start(t); o.stop(t + dur * 1.9);
      }
      /* Evolving Seeded Dorian/Phrygian Arpeggio & Lead Motifs */
      const seed = (bar * 13 + beat * 5 + mvt * 7) % 11;
      if ((mvt >= 2 && seed < 6) || (mvt === 4 && beat % 2 === 0)) {
        const note = chord[seed % chord.length] + 12 + (mvt >= 6 && seed === 2 ? 12 : 0);
        const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
        o.type = mvt >= 5 ? 'sawtooth' : 'triangle';
        o.frequency.value = this.m2f(note);
        f.type = 'lowpass'; f.frequency.value = 820 + ((bar * 73) % 900);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.036, t + 0.02);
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
      else if (kind === 'confirm') { tone('triangle', 220, 440, 0.14, 0.14); burst(1100, 3, 0.09, 0.06); }
      else if (kind === 'warp') { tone('sawtooth', 42, 165, 0.62, 0.22); burst(420, 1.4, 0.65, 0.25); }
      else if (kind === 'kinetic') { tone('sine', 78, 30, 0.14, 0.34); burst(1450, 1.8, 0.11, 0.28); }
      else if (kind === 'railgun') { tone('sawtooth', 120, 32, 0.38, 0.42); burst(2200, 1.1, 0.32, 0.36); }
      else if (kind === 'plasma') { tone('sawtooth', 95, 62, 0.32, 0.26); burst(780, 2.5, 0.34, 0.24); }
      else if (kind === 'torpedo') { burst(520, 2.2, 0.26, 0.26); tone('sine', 66, 26, 0.36, 0.32); }
      else if (kind === 'emp') { tone('square', 320, 74, 0.25, 0.18); burst(2800, 3.5, 0.22, 0.2); }
      else if (kind === 'hangar') { burst(320, 1.8, 0.34, 0.24); tone('sawtooth', 64, 92, 0.3, 0.16); }
      else if (kind === 'shieldUp') { tone('triangle', 140, 280, 0.34, 0.18); tone('sine', 280, 420, 0.36, 0.12); }
      else if (kind === 'shieldBreak') { burst(1900, 1.4, 0.35, 0.32); tone('sawtooth', 190, 44, 0.32, 0.24); }
      else if (kind === 'explode') { tone('sine', 62, 20, 0.72, 0.48); burst(280, 0.8, 0.75, 0.44); }
      else if (kind === 'airlock') { burst(480, 2.0, 0.42, 0.26); tone('sine', 84, 48, 0.3, 0.18); }
    }
  };

  /* MAIN APPLICATION SINGLETON */
  const SB = window.SB = {
    Data: {}, Combat: {}, Missions: {},
    Audio: AudioEngine,
    SafeStore, SafeCacheDB,
    actions: {},
    assets: { images: {}, rigs: {}, planetBgs: ['bg_act1', 'bg_act2', 'bg_act3'], loadedPack: false },
    story: Object.assign({}, FALLBACK_STORY),
    storyLoaded: false,
    ui: { selShip: 'vanguard', selDiff: 1.0, selNodeId: null, modalChoice: null, endTurnConfirm: false },
    state: {
      activeSlot: 0,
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
        archive: this.state.archive,
        slots: this.state.slots
      });
    },

    loadSavedState() {
      const s = SafeStore.get('sb_v2_state', null);
      if (s && Array.isArray(s.slots) && s.slots.length === 3) {
        this.state.activeSlot = s.activeSlot || 0;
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

    getImg(id) {
      if (!id) id = 'ship_vanguard';
      if (!this.assets.images[id]) this.assets.images[id] = makeProceduralAsset(id);
      return this.assets.images[id];
    },

    ingestAssetsJSON(raw) {
      if (!raw || typeof raw !== 'object') return 0;
      const map = raw.assets || raw.images || raw;
      if (raw.shipRigs || raw.rigs) Object.assign(this.assets.rigs, raw.shipRigs || raw.rigs);
      let count = 0;
      Object.keys(map).forEach((k) => {
        if (k === 'shipRigs' || k === 'rigs' || k === 'version') return;
        const entry = map[k];
        const src = typeof entry === 'string' ? entry : (entry && (entry.dataUrl || entry.src || entry.url));
        if (typeof src === 'string' && src.startsWith('data:image')) {
          const img = new Image();
          img.src = src;
          this.assets.images[k] = img;
          if (k.startsWith('bg_') && !this.assets.planetBgs.includes(k)) this.assets.planetBgs.push(k);
          count++;
        }
      });
      if (count > 0) this.assets.loadedPack = true;
      return count;
    },

    ingestStoryJSON(raw) {
      if (!raw || typeof raw !== 'object') return false;
      const normCrew = Array.isArray(raw.crew) ? raw.crew : Object.values(raw.crew || {});
      const normNodes = Array.isArray(raw.nodes) ? raw.nodes : Object.values(raw.nodes || {});
      const normRooms = Array.isArray(raw.awayRooms) ? raw.awayRooms : Object.values(raw.awayRooms || {});
      this.story = {
        version: raw.version || '2.0',
        title: raw.title || 'The Solarius Cull',
        crew: normCrew.length ? normCrew.map(c => ({
          id: c.id, name: c.name || c.id, role: c.role || 'Bridge Officer',
          starter: c.starter !== undefined ? !!c.starter : (c.isStarter !== false),
          trust: typeof c.trust === 'number' ? c.trust : 60,
          traits: Array.isArray(c.traits) ? c.traits : (c.skills || ['Tactics']),
          portraits: c.portraits || { neutral: 'crew_' + c.id },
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

    async loadExternalPacks() {
      const cachedStory = await SafeCacheDB.get('story_json');
      if (cachedStory) this.ingestStoryJSON(cachedStory);
      const cachedAssets = await SafeCacheDB.get('assets_json');
      if (cachedAssets) this.ingestAssetsJSON(cachedAssets);

      try {
        const rs = await fetch('./starbreaker_story.json', { cache: 'no-cache' });
        if (rs.ok) { const j = await rs.json(); this.ingestStoryJSON(j); }
      } catch (_) {}
      try {
        const ra = await fetch('./starbreaker_assets.json', { cache: 'no-cache' });
        if (ra.ok) { const j = await ra.json(); this.ingestAssetsJSON(j); }
      } catch (_) {}
      this.renderModulePills();
      if (!document.getElementById('screen-convoy').classList.contains('hidden')) this.drawConvoyMap();
    },

    showScreen(id) {
      ['screen-title', 'screen-select', 'screen-convoy', 'screen-combat'].forEach(s => {
        document.getElementById(s).classList.toggle('hidden', s !== id);
      });
      if (id === 'screen-title') { AudioEngine.setMood('menu'); this.renderTitle(); }
      else if (id === 'screen-select') { AudioEngine.setMood('menu'); this.renderShipSelect(); }
      else if (id === 'screen-convoy') { AudioEngine.setMood('convoy'); this.renderConvoyHUD(); this.drawConvoyMap(); }
    },

    warpTo(bannerText, cb) {
      AudioEngine.playSfx('warp');
      const cv = document.getElementById('warp-canvas');
      cv.width = window.innerWidth; cv.height = window.innerHeight;
      cv.style.display = 'block';
      const ctx = cv.getContext('2d');
      const t0 = performance.now(), dur = 720;
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        ctx.fillStyle = `rgba(3, 8, 20, ${p < 0.7 ? 0.38 : 1 - (p - 0.7) / 0.3})`;
        ctx.fillRect(0, 0, cv.width, cv.height);
        const cx = cv.width / 2, cy = cv.height / 2;
        ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2;
        for (let i = 0; i < 64; i++) {
          const a = (i / 64) * Math.PI * 2;
          const r1 = 20 + p * cv.width * 0.35;
          const r2 = r1 + 35 + p * 160;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
          ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
          ctx.stroke();
        }
        ctx.fillStyle = '#f8fafc'; ctx.font = '800 15px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(bannerText, cx, cy);
        if (p < 0.52 && cb) { const fn = cb; cb = null; fn(); }
        if (p < 1) requestAnimationFrame(step);
        else { cv.style.display = 'none'; }
      };
      requestAnimationFrame(step);
    },

    renderModulePills() {
      const el = document.getElementById('module-pills');
      if (!el) return;
      const tag = (ok, txt) => `<span class="pill ${ok ? 'ok' : 'warn'}">${ok ? '✅' : '⏳'} ${txt}</span>`;
      el.innerHTML = [
        tag(true, 'CORE'),
        tag(!!this.Data.READY, 'DATA'),
        tag(!!this.Combat.READY, 'COMBAT'),
        tag(!!this.Missions.READY, 'MISSIONS'),
        tag(this.storyLoaded, 'STORY JSON'),
        tag(this.assets.loadedPack, 'ASSETS JSON')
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
            ${r ? `Active Convoy: <strong style="color:var(--cyan);">${r.shipName}</strong> • Act ${r.act} Col ${r.col + 1}/10 • ❤️ ${r.hull}/${r.maxHull} • 🧬 ${r.souls}` : 'No active convoy expedition in transit.'}
          </div>
          <div style="font-size:11px;color:#94a3b8;">Expeditions: ${s.runs} • Dyson Victories: ${s.wins}</div>
          <div class="pill-row" style="margin-top:4px;">
            ${r ? `<button data-action="resume-slot" data-slot="${idx}" class="btn-cyan" style="flex:1;">▶ RESUME CONVOY</button>
                   <button data-action="abandon-slot" data-slot="${idx}" class="btn-red">✕</button>`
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
      document.getElementById('ship-detail-box').innerHTML = `
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;">
          <div style="flex:1;min-width:240px;">
            <strong style="font-size:12px;color:var(--gold);letter-spacing:0.08em;">PREVIEW: ${cur.name.toUpperCase()}</strong>
            <p style="font-size:12px;color:#cbd5e1;margin-top:4px;line-height:1.45;">
              Starter Armament Cards (${cur.starter.length} cards + Bridge Officer Signature Cards):
              <span style="color:var(--cyan);">${cur.starter.join(', ')}</span>
            </p>
          </div>
          <div style="flex:1;min-width:250px;">
            <strong style="font-size:12px;color:var(--cyan);letter-spacing:0.08em;">ASSIGNED BRIDGE OFFICERS (${starters.length})</strong>
            <div style="font-size:11.5px;color:#cbd5e1;margin-top:4px;line-height:1.45;">
              ${starters.map(c => `<div>• <strong>${c.name}</strong> (${c.role}) — Traits: <em>${c.traits.join(', ')}</em></div>`).join('')}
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
        traits: c.traits.slice(), portrait: (c.portraits && c.portraits.neutral) || ('crew_' + c.id),
        bio: c.bio, cardState: 'normal', cards: (c.cards || []).slice()
      }));
      const deck = ship.starter.slice();
      crew.forEach(c => c.cards.forEach(cid => { if (this.Data.CARDS && this.Data.CARDS[cid]) deck.push(cid); }));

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
      this.warpTo('HYPERSPACE JUMP // ACT I: THE SHATTERED RIM', () => this.showScreen('screen-convoy'));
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
        const img = this.getImg(c.portrait);
        const col = c.trust >= 75 ? '#34d399' : c.trust <= 35 ? '#f43f5e' : '#38bdf8';
        return `<div class="crew-chip" data-action="inspect-crew" data-crew="${c.id}">
          <img src="${img.src}" alt="${c.name}">
          <div>
            <div style="font-size:11.5px;font-weight:800;">${c.name}</div>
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
        combat: { icon: '⚔️', name: 'Hostile Sector Patrol', desc: 'Tactical capital-ship duel. Salvage Credits, Fuel cells, and Ship Cards.' },
        elite: { icon: '💀', name: 'Archon Elite Hunter', desc: 'High-threat dreadnought ambush. Awards high Credits + an experimental Subsystem.' },
        derelict: { icon: '🛸', name: 'Derelict Hull (Away Mission)', desc: 'Dispatch 1 Bridge Officer + Squad room-by-room to extract Fuel, Black-Box logs, or trapped survivors.' },
        drydock: { icon: '🔧', name: 'Orbital Drydock Anchorage', desc: 'Repair 30% Flagship Hull, refine Hyper-Fuel, or preview Side-by-Side Card+ Upgrades.' },
        market: { icon: '🛒', name: 'Syndicate Black Market', desc: 'Trade Credits for class weapon mounts, Subsystems, Fuel, or Hull Card Purge.' },
        anomaly: { icon: '❓', name: 'Subspace Signal Anomaly', desc: 'Branching narrative transmission with Bridge Officer Trust & Faction consequences.' },
        boss: { icon: '👑', name: 'Sector Dyson Warden (Boss)', desc: 'Massive 3.8km blockade dreadnought guarding the hypergate to the next cosmic sector.' }
      };
      return table[type] || table.combat;
    },

    updateNodePreview() {
      const r = this.run;
      const box = document.getElementById('node-preview-text');
      const btn = document.getElementById('btn-jump');
      if (!r || !this.ui.selNodeId) {
        box.innerHTML = 'Tap a highlighted beacon on the Star Chart to preview threat telemetry and fuel cost before locking in.';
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

    drawConvoyMap() {
      const r = this.run;
      const cv = document.getElementById('convoy-canvas');
      if (!r || !cv) return;
      const wrap = document.getElementById('convoy-map-wrap');
      const w = Math.max(780, wrap.clientWidth);
      const h = Math.max(300, wrap.clientHeight);
      cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d');

      const bgImg = this.getImg(this.assets.planetBgs[(r.act - 1) % this.assets.planetBgs.length]);
      if (bgImg && bgImg.complete) { ctx.globalAlpha = 0.28; ctx.drawImage(bgImg, 0, 0, w, h); ctx.globalAlpha = 1; }

      const padX = 62, stepX = (w - padX * 2) / 9;
      const laneY = (row) => h * 0.22 + row * (h * 0.28);

      /* ARCHON PURGE WAVE DANGER ZONE */
      if (r.purgeCol >= 0) {
        const pw = padX + r.purgeCol * stepX + stepX * 0.42;
        const pg = ctx.createLinearGradient(0, 0, pw, 0);
        pg.addColorStop(0, 'rgba(225, 29, 72, 0.34)');
        pg.addColorStop(1, 'rgba(225, 29, 72, 0.04)');
        ctx.fillStyle = pg; ctx.fillRect(0, 0, pw, h);
        ctx.strokeStyle = 'rgba(244,63,94,0.85)'; ctx.setLineDash([6, 5]);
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
          ctx.strokeStyle = activeEdge ? 'rgba(56,189,248,0.85)' : 'rgba(148,163,184,0.22)';
          ctx.lineWidth = activeEdge ? 2.6 : 1.4;
          ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
        });
      });

      r.map.nodes.forEach(n => {
        const p = posMap[n.id];
        const isCur = r.curNodeId === n.id;
        const isReach = reach.includes(n.id);
        const isSel = this.ui.selNodeId === n.id;
        const isVis = r.visited.includes(n.id);
        const rad = n.type === 'boss' ? 24 : 18;

        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? '#78350f' : isCur ? '#0c4a6e' : isReach ? '#132a4a' : '#091224';
        ctx.fill();
        ctx.lineWidth = isSel || isCur ? 3 : isReach ? 2.2 : 1.2;
        ctx.strokeStyle = isSel ? '#fbbf24' : isCur ? '#34d399' : isReach ? '#38bdf8' : isVis ? 'rgba(52,211,153,0.4)' : 'rgba(148,163,184,0.28)';
        ctx.stroke();

        ctx.font = `${n.type === 'boss' ? 18 : 14}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = isReach || isCur || isVis ? '#fff' : 'rgba(255,255,255,0.45)';
        ctx.fillText(this.nodeMeta(n.type).icon, p.x, p.y + 1);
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
        } else {
          this.openModal('COMBAT MODULE PENDING (STEP 3)', `<p style="font-size:13px;line-height:1.5;">You jumped to <strong>${this.nodeMeta(node.type).name}</strong>. Drop <code>sb_data.js</code> (Step 2) and <code>sb_combat.js</code> (Step 3) into your repository to engage 3km hardpoint-rigged tactical ship combat!</p>`, `<button data-action="close-modal" class="btn-cyan">RETURN TO STAR CHART</button>`);
        }
      } else {
        if (this.Missions && typeof this.Missions.openNode === 'function') {
          this.Missions.openNode(node);
        } else {
          this.openModal('MISSIONS MODULE PENDING (STEP 4)', `<p style="font-size:13px;line-height:1.5;">You arrived at <strong>${this.nodeMeta(node.type).name}</strong>. Drop <code>sb_missions.js</code> (Step 4) into your repository to play Animated Away Missions, Internal Flagship Quests, Drydock Upgrades, and Black Market trading!</p>`, `<button data-action="close-modal" class="btn-cyan">RETURN TO STAR CHART</button>`);
        }
      }
    },

    openModal(title, bodyHtml, footerHtml = '') {
      document.getElementById('modal-title').textContent = title;
      document.getElementById('modal-body').innerHTML = bodyHtml;
      document.getElementById('modal-ftr').innerHTML = footerHtml || `<button data-action="close-modal" class="btn-cyan">CLOSE</button>`;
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
      const img = this.getImg(c.portrait);
      const stateBadge = c.cardState === 'evolved' ? '<span class="pill ok">★ LOYALTY EVOLVED</span>' : c.cardState === 'corrupted' ? '<span class="pill danger">⚠ TRUST FRACTURED</span>' : '<span class="pill">STANDARD PROTOCOL</span>';
      this.openModal(`BRIDGE OFFICER // ${c.name.toUpperCase()}`, `
        <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;">
          <img src="${img.src}" style="width:92px;height:92px;border-radius:10px;border:1.5px solid var(--cyan);object-fit:cover;">
          <div style="flex:1;min-width:220px;">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <strong style="font-size:15px;">${c.name}</strong> ${stateBadge}
            </div>
            <div style="font-size:12px;color:var(--cyan);margin:3px 0;">${c.role} • Trust: ${c.trust}/100</div>
            <div style="font-size:11.5px;color:var(--muted);">Away-Team Traits: <strong style="color:var(--text);">${c.traits.join(', ')}</strong></div>
            <p style="font-size:12px;color:#cbd5e1;margin-top:6px;line-height:1.45;">${c.bio}</p>
          </div>
        </div>
        <div class="kw-box" style="margin-top:12px;">
          <strong>Officer Signature Deck Cards:</strong> ${c.cards.length ? c.cards.join(', ') : 'Assigned via sb_data.js'}<br>
          High Trust (&ge;80) evolves officer cards into precision fleet commands; low Trust (&le;30) fractures cards into unstable trauma/mutiny protocols.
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

    openSettingsModal() {
      this.openModal('AUDIO MIXER & LOCAL JSON PACK LOADER', `
        <div class="grid-2">
          <div class="card-box">
            <strong style="font-size:12px;color:var(--cyan);">4.5-MIN ADAPTIVE SYNTH &amp; FOLEY MIXER</strong>
            <div style="margin-top:10px;font-size:12px;">Music Volume: <input type="range" id="rng-music" min="0" max="100" value="${Math.round(AudioEngine.musicVol * 100)}"></div>
            <div style="margin-top:8px;font-size:12px;">Weapon Foley Volume: <input type="range" id="rng-sfx" min="0" max="100" value="${Math.round(AudioEngine.sfxVol * 100)}"></div>
            <div class="pill-row" style="margin-top:10px;">
              <button data-action="test-sfx" data-sfx="railgun">🔊 TEST RAILGUN</button>
              <button data-action="test-sfx" data-sfx="hangar">🔊 TEST HANGAR</button>
            </div>
          </div>
          <div class="card-box">
            <strong style="font-size:12px;color:var(--gold);">MANUAL JSON PACK IMPORT (LOCAL TESTING)</strong>
            <p style="font-size:11.5px;color:var(--muted);margin:6px 0;">On GitHub Pages, <code>starbreaker_story.json</code> and <code>starbreaker_assets.json</code> load automatically. When testing offline via <code>file://</code>, load them here once to cache in IndexedDB:</p>
            <div style="font-size:11.5px;margin-top:6px;">Story JSON (App 1): <input type="file" id="file-story-json" accept=".json"></div>
            <div style="font-size:11.5px;margin-top:6px;">Assets JSON (App 2): <input type="file" id="file-assets-json" accept=".json"></div>
          </div>
        </div>
      `);
      const rm = document.getElementById('rng-music'), rs = document.getElementById('rng-sfx');
      if (rm) rm.oninput = (e) => { AudioEngine.musicVol = e.target.value / 100; if (AudioEngine.musicBus) AudioEngine.musicBus.gain.value = AudioEngine.musicVol; };
      if (rs) rs.oninput = (e) => { AudioEngine.sfxVol = e.target.value / 100; if (AudioEngine.sfxBus) AudioEngine.sfxBus.gain.value = AudioEngine.sfxVol; };
      const fs = document.getElementById('file-story-json'), fa = document.getElementById('file-assets-json');
      if (fs) fs.onchange = async (e) => {
        const f = e.target.files[0]; if (!f) return;
        const j = JSON.parse(await f.text()); this.ingestStoryJSON(j); await SafeCacheDB.set('story_json', j); this.renderModulePills();
      };
      if (fa) fa.onchange = async (e) => {
        const f = e.target.files[0]; if (!f) return;
        const j = JSON.parse(await f.text()); this.ingestAssetsJSON(j); await SafeCacheDB.set('assets_json', j); this.renderModulePills();
      };
    },

    syncMusicBtns() {
      const label = AudioEngine.muted ? '🔇' : '🎵 ON';
      ['btn-music-cv', 'btn-music-cb'].forEach(id => { const b = document.getElementById(id); if (b) b.textContent = label; });
    },

    initBackgroundStars() {
      const cv = document.getElementById('bg-starfield');
      const ctx = cv.getContext('2d');
      const stars = Array.from({ length: 85 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() * 1.7 + 0.5, v: Math.random() * 0.00025 + 0.00008 }));
      const resize = () => { cv.width = window.innerWidth; cv.height = window.innerHeight; };
      window.addEventListener('resize', () => { resize(); if (!document.getElementById('screen-convoy').classList.contains('hidden')) this.drawConvoyMap(); });
      resize();
      const loop = () => {
        ctx.fillStyle = '#030711'; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.fillStyle = 'rgba(186,230,253,0.75)';
        for (let i = 0; i < stars.length; i++) {
          const st = stars[i]; st.x -= st.v; if (st.x < 0) st.x = 1;
          ctx.fillRect(st.x * cv.width, st.y * cv.height, st.s, st.s);
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    },

    boot() {
      this.loadSavedState();
      this.initBackgroundStars();
      this.renderTitle();
      this.loadExternalPacks();

      document.getElementById('convoy-canvas').addEventListener('click', (e) => {
        const cv = e.currentTarget, r = this.run;
        if (!r || !cv._posMap) return;
        const rect = cv.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (cv.width / rect.width);
        const y = (e.clientY - rect.top) * (cv.height / rect.height);
        const reach = this.getReachableNodes();
        for (const n of r.map.nodes) {
          const p = cv._posMap[n.id];
          if (p && Math.hypot(x - p.x, y - p.y) <= 26 && reach.includes(n.id)) {
            AudioEngine.playSfx('ui');
            this.ui.selNodeId = n.id;
            this.updateNodePreview();
            this.drawConvoyMap();
            break;
          }
        }
      });

      document.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        AudioEngine.unlock();
        const act = btn.getAttribute('data-action');
        if (this.actions[act]) { this.actions[act](btn, e); return; }
      });
    }
  };

  /* CORE UI ACTIONS */
  SB.registerActions({
    'close-modal': () => { AudioEngine.playSfx('ui'); SB.closeModal(); },
    'open-settings': () => { AudioEngine.playSfx('ui'); SB.openSettingsModal(); },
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
      SB.openModal('SECTOR CONVOY TELEMETRY', `<p style="font-size:12.5px;line-height:1.5;">Act ${SB.run ? SB.run.act : 1} • Fuel: ${SB.run ? SB.run.fuel : 0} • Cryo-Souls: ${SB.run ? SB.run.souls : 0} • Purge Wave Column: ${SB.run ? SB.run.purgeCol + 1 : 0}. Finish current engagement to plot next jump.</p>`);
    },
    'open-flagship': () => {
      if (SB.Missions && typeof SB.Missions.openFlagshipInterior === 'function') SB.Missions.openFlagshipInterior();
      else SB.openModal('3KM FLAGSHIP INTERIOR DECKS', `<p style="font-size:13px;">Internal Flagship Cutaway &amp; Lower-Deck Quests activate when <code>sb_missions.js</code> (Step 4) is added.</p>`);
    },
    'open-deck': () => {
      if (SB.Combat && typeof SB.Combat.openPileModal === 'function') SB.Combat.openPileModal('deck');
      else {
        const list = (SB.run && SB.run.deck) ? SB.run.deck.join(', ') : 'No active deck';
        SB.openModal('FLAGSHIP ARMAMENT DECK', `<p style="font-size:12.5px;line-height:1.5;">Installed Cards: ${list}</p>`);
      }
    },
    'open-glossary': () => {
      const logs = SB.state.archive.unlockedLogs.map(l => `<div class="kw-box">${l}</div>`).join('');
      const kws = (SB.Data && SB.Data.renderGlossaryHtml) ? SB.Data.renderGlossaryHtml() : '';
      SB.openModal('TACHYON BLACK-BOX ARCHIVE & TACTICAL MANUAL', `<strong style="color:var(--gold);font-size:12px;">RECOVERED TACHYON LOGS (LOOP ${SB.state.archive.loops})</strong>${logs}${kws}`);
    }
  });
})();