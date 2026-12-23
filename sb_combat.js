/* STARBREAKER: ARCHEON — MODULE 3 sb_combat.js — v3.16.0 (game build 3.16.0, 2026-12-22)
   v3.16.0: one Flight Deck panel (squadron, wing focus, automatic launches) opened from the 🛫 subsystem, the 🚀 bay pill and the 🏭 icon; the old reactor/hardpoints panel is gone.
   v3.15.0: auto-launch is visible: the Flight Foundry shows a 🏭 status icon with the next craft, and the bay pill, the 🛫 Automated Flight Deck panel and the squadron panel list every automatic launch; morale and launch text in German.
   v3.14.0: hand cards show the cost badge on the visible left edge, effect icons on the art, and one short effect line (full text in the hold-to-inspect popup); Hunter Fleet ambush banner.
   v3.13.0: battle text for story v7: Burn Line ambush banner, faction names (Syndicate, Choir, Free Fleet, Concord), boarding and boss logs, victory screen.
   v3.12.0: engine-zone shots deal 60% damage; drives only fail at 12% Hull (18% with Grapples, +8% for cripple cards, which no longer disable a healthy ship); boarding has a scuttle risk that destroys the prize and damages you.
   v3.11.0: player low-left / enemies high-right so labels never overlap; every enemy shows a CORE reticle (escorts add WEAPONS); card cost badge keeps its ⚡; skipping salvage asks first; Shield Regen naming.
   v3.10.3: Jammed icon 📵 (⚡ is only Energy); Plating 🔩 and Exposed 🎯 match everywhere; morale pill always shows ★/⚖️/⚠ + %; tap your flagship or a squadron craft for the same info panel as enemies; status lines and the keyword pop-up show icon + current value + an icon legend.
   v3.10.2: Plating capped at 8 and wears down by 1 after each turn (never below the ship's built-in plating); Autoloader plating 3.
   v3.10.0: big readable hull/shield bars with numbers and status chips; Evasion no longer banks across turns; enemy damage uses per-act scaling; elite/boss tallies for Echoes; Nanite Weave + Salvage Uplink unlocks; bonded officers shield you at the final boss; Echoes shown on defeat.
   v3.8.3: boarding choices no longer print officer trust numbers.
   v3.7.0: battle trust changes respect bond ceilings.
   v3.6.0: Combat Speed setting scales every combat pause and banner (Normal / Fast / Very Fast).
   v3.5.0: battle save (start snapshot + per-turn checkpoint) with Continue/Restart, salvage survives reload, cleared-star tracking.
   v3.4:   weapons-zone jamming, Morale effect, paced one-ship-at-a-time enemy phase, variant rigs. */
(function() {
  'use strict';
  const ENGINE_ZONE_MULT = 0.6; /* v3.12 */

  const SB = window.SB = window.SB || {};
  /* v3.6: ☰ System → Combat Speed scales every combat pause (Normal 1x, Fast 0.55x, Very Fast 0.3x) */
  const speedFactor = () => { const k = (SB.state && SB.state.combatSpeed) || 'normal'; return k === 'instant' ? 0.0001 : (({ fast: 0.55, vfast: 0.3 })[k] || 1); }; /* 'instant' = automated playtests only */
  const wait = (ms) => new Promise((res) => setTimeout(res, ms * speedFactor()));

  /* Offscreen hull alpha-mask profiler: measures opaque bounds & auto-snaps hardpoints onto solid hull pixels */
  const maskCanvas = document.createElement('canvas');
  const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
  const hullMaskCache = new WeakMap();

  function getHullBoundsProfile(img) {
    if (!img || !img.complete || !img.naturalWidth) return null;
    if (hullMaskCache.has(img)) return hullMaskCache.get(img);
    const gw = 120, gh = 68;
    maskCanvas.width = gw;
    maskCanvas.height = gh;
    try {
      maskCtx.clearRect(0, 0, gw, gh);
      maskCtx.drawImage(img, 0, 0, gw, gh);
      const data = maskCtx.getImageData(0, 0, gw, gh).data;
      const cols = new Array(gw);
      let minX = gw, maxX = 0, minY = gh, maxY = 0, anyOpaque = false;
      for (let x = 0; x < gw; x++) {
        let top = -1, bot = -1;
        for (let y = 0; y < gh; y++) {
          if (data[(y * gw + x) * 4 + 3] > 38) {
            if (top < 0) top = y;
            bot = y;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
        if (top >= 0) {
          anyOpaque = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          cols[x] = { top: top / (gh - 1), bot: bot / (gh - 1), mid: (top + bot) / (2 * (gh - 1)) };
        } else {
          cols[x] = null;
        }
      }
      const profile = anyOpaque ? {
        cols, gw,
        minX: minX / (gw - 1),
        maxX: maxX / (gw - 1),
        minY: minY / (gh - 1),
        maxY: maxY / (gh - 1)
      } : null;
      hullMaskCache.set(img, profile);
      return profile;
    } catch (_) {
      hullMaskCache.set(img, null);
      return null;
    }
  }

  function computeShipBox(img, profile, targetW, maxOpaqueH) {
    const iw = (img && (img.naturalWidth || img.width)) || 300;
    const ih = (img && (img.naturalHeight || img.height)) || 170;
    let w = targetW;
    let h = w * (ih / iw);
    const opaqueFracY = profile ? Math.max(0.28, profile.maxY - profile.minY) : 0.68;
    const opaqueH = h * opaqueFracY;
    if (maxOpaqueH && opaqueH > maxOpaqueH) {
      const s = maxOpaqueH / opaqueH;
      w *= s;
      h *= s;
    }
    return {
      w: Math.max(36, Math.round(w)),
      h: Math.max(24, Math.round(h)),
      opaqueTopFrac: profile ? profile.minY : 0.16,
      opaqueBotFrac: profile ? profile.maxY : 0.84,
      opaqueLeftFrac: profile ? profile.minX : 0.06,
      opaqueRightFrac: profile ? profile.maxX : 0.94
    };
  }

  function fitSpriteDims(img, targetW, maxH) {
    const iw = (img && (img.naturalWidth || img.width)) || targetW;
    const ih = (img && (img.naturalHeight || img.height)) || maxH;
    let w = targetW;
    let h = w * (ih / Math.max(1, iw));
    if (maxH && h > maxH) {
      const s = maxH / h;
      w *= s;
      h *= s;
    }
    return { w: Math.max(8, w), h: Math.max(6, h) };
  }

  function snapNormToHull(nx, ny, profile, flipX, padY = 0.04) {
    let x = Math.max(0.05, Math.min(0.95, nx));
    let y = Math.max(0.06, Math.min(0.94, ny));
    if (!profile) return { x, y };
    const sampleNx = flipX ? (1 - x) : x;
    const clampedSampleX = Math.max(profile.minX + 0.02, Math.min(profile.maxX - 0.02, sampleNx));
    x = flipX ? (1 - clampedSampleX) : clampedSampleX;

    const idx = Math.max(0, Math.min(profile.gw - 1, Math.round((flipX ? (1 - x) : x) * (profile.gw - 1))));
    let col = profile.cols[idx];
    if (!col) {
      for (let r = 1; r < 14 && !col; r++) {
        col = profile.cols[Math.min(profile.gw - 1, idx + r)] || profile.cols[Math.max(0, idx - r)];
      }
    }
    if (col) {
      const span = Math.max(0.02, col.bot - col.top);
      const effPad = Math.min(padY, span * 0.24);
      const lo = Math.min(col.mid, col.top + effPad);
      const hi = Math.max(col.mid, col.bot - effPad);
      if (y < lo) y = lo;
      else if (y > hi) y = hi;
    }
    return { x, y };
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

  /* v3.10: one readable unit readout for player and enemies — big hull bar with the number inside, a separate
     shield bar, a clear name, and status chips. Returns the total height drawn. */
  function drawUnitHud(ctx, o) {
    const { cx, top, width, arenaW, hp, maxHp, shield = 0, name, nameColor = '#f1f5f9', chips = [], hpColor, compact = false } = o;
    const bw = width, bx = clampX(cx, bw, arenaW, 8) - bw / 2;
    let y = top;
    /* name */
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = `800 ${compact ? 11 : 12.5}px -apple-system, sans-serif`;
    ctx.fillStyle = 'rgba(2,6,16,0.85)';
    const nmW = Math.min(arenaW * 0.46, ctx.measureText(name).width);
    const nmX = clampX(bx + bw / 2, nmW, arenaW, 8);
    ctx.fillText(name, nmX + 1, y + 12, arenaW * 0.46);
    ctx.fillStyle = nameColor;
    ctx.fillText(name, nmX, y + 11, arenaW * 0.46);
    y += compact ? 15 : 17;
    /* shield bar (only when shielded) */
    if (shield > 0) {
      const sh = compact ? 7 : 9;
      const frac = Math.max(0.08, Math.min(1, shield / Math.max(20, maxHp * 0.5)));
      ctx.fillStyle = 'rgba(8,20,40,0.92)'; drawRoundRect(ctx, bx, y, bw, sh, sh / 2); ctx.fill();
      ctx.fillStyle = '#38bdf8'; drawRoundRect(ctx, bx, y, Math.max(sh, bw * frac), sh, sh / 2); ctx.fill();
      ctx.font = `900 ${compact ? 9 : 10.5}px -apple-system, sans-serif`;
      ctx.fillStyle = '#e0f2fe'; ctx.textAlign = 'left';
      ctx.fillText(`🛡 ${shield}`, bx + bw + 5, y + sh - 0.5);
      ctx.textAlign = 'center';
      y += sh + 3;
    }
    /* hull bar with the number inside */
    const hh = compact ? 11 : 15;
    const frac = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.fillStyle = 'rgba(8,14,28,0.94)'; drawRoundRect(ctx, bx, y, bw, hh, 4); ctx.fill();
    ctx.fillStyle = hpColor || (frac > 0.5 ? '#10b981' : frac > 0.25 ? '#f59e0b' : '#f43f5e');
    if (frac > 0) { drawRoundRect(ctx, bx, y, Math.max(6, bw * frac), hh, 4); ctx.fill(); }
    ctx.strokeStyle = shield > 0 ? '#38bdf8' : 'rgba(148,163,184,0.55)'; ctx.lineWidth = shield > 0 ? 1.8 : 1;
    drawRoundRect(ctx, bx, y, bw, hh, 4); ctx.stroke();
    ctx.font = `900 ${compact ? 9.5 : 11.5}px -apple-system, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${Math.max(0, hp)} / ${maxHp}`, bx + bw / 2, y + hh - (compact ? 2 : 3.5));
    y += hh + 4;
    /* status chips */
    if (chips.length) {
      ctx.font = `800 ${compact ? 10 : 11.5}px -apple-system, sans-serif`;
      const ch = compact ? 16 : 19, gap = 4;
      const widths = chips.map(c => ctx.measureText(c.t).width + 12);
      let total = widths.reduce((a, b) => a + b, 0) + gap * (chips.length - 1);
      let x = clampX(bx + bw / 2, total, arenaW, 6) - total / 2;
      chips.forEach((c, i) => {
        ctx.fillStyle = c.bad ? 'rgba(58,12,26,0.94)' : 'rgba(10,24,46,0.94)';
        ctx.strokeStyle = c.color || (c.bad ? '#f43f5e' : '#34d399'); ctx.lineWidth = 1.2;
        drawRoundRect(ctx, x, y, widths[i], ch, ch / 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = c.bad ? '#fecdd3' : '#e2e8f0';
        ctx.fillText(c.t, x + widths[i] / 2, y + ch - (compact ? 4 : 5));
        x += widths[i] + gap;
      });
      y += ch + 2;
    }
    ctx.restore();
    return y - top;
  }

  function clampX(centerX, elemW, arenaW, pad = 10) {
    const half = elemW * 0.5;
    if (elemW + pad * 2 >= arenaW) return arenaW * 0.5;
    return Math.max(pad + half, Math.min(arenaW - pad - half, centerX));
  }

  function cleanCid(id) {
    return (typeof SB.cleanCrewId === 'function') ? SB.cleanCrewId(id) : String(id || '').replace(/^(?:crew_|sig_)+/i, '').toLowerCase();
  }

  const Combat = {
    READY: true,
    VERSION: '3.16.0',
    active: false,
    rafId: null,
    nodeType: 'combat',
    bgId: 'bg_act1',
    planetId: 'planet_act1',
    turn: 1,
    busy: false,
    energy: 3,
    maxEnergy: 3,
    drawPile: [],
    hand: [],
    discardPile: [],
    exhaustPile: [],
    enemies: [],
    squadron: [],
    maxBays: 2,
    wingFocus: 0,
    stance: 'neutral',
    cardsPlayedTurn: 0,
    firstStanceUsed: false,
    firstHullHitUsed: false,
    retainEnergy: false,
    nextTurnShield: 0,
    activeCardMount: null,
    hoveredCardIdx: -1,
    phaseBanner: { text: '', sub: '', life: 0, color: '#38bdf8' },
    player: {
      shield: 0, shieldAnim: 0, shieldHitAngle: 0, shieldHitLife: 0,
      power: 0, plating: 0, evasion: 0,
      exposed: 0, jammed: 0, burn: 0,
      thorns: 0, stanceDance: 0, turnDart: 0, autoCraftTurn: 0,
      hangarOpen: 0, hangarTarget: 0,
      spinalCharge: 0, torpedoOpen: 0,
      recoil: 0, hitFlash: 0, entryX: -280
    },
    mounts: { spinal: false, torpedo: false, hangar: false },
    aim: { active: false, x: 0, y: 0, lockEnemyUid: null, lockZone: 'core', cardIdx: -1 },
    drag: { active: false, idx: -1, startX: 0, startY: 0, curX: 0, curY: 0, el: null, moved: false },
    inspectedUid: null,
    vfx: [],
    debris: [],
    popups: [],
    shake: 0,
    salvage: null,
    pileState: { pile: 'deck', filter: 'all', inspectId: null },
    boardingTargetUid: null,
    boardingChoice: 'trophy',

    /* START A TACTICAL 3KM CAPITAL-SHIP ENCOUNTER */
    startEncounter(nodeType = 'combat', bgId = 'bg_act1', caughtByPurge = false, forcedEnemyIds = null, restore = null) {
      const r = SB.run;
      if (!r || !SB.Data || !SB.Data.READY) return;
      /* v3.4: snapshot the run exactly as it was before this fight, so closing the app can restart it */
      const startRunJson = restore ? null : this.snapshotRun(r);
      if (r.pendingRoute) r.pendingRoute = null;

      if (SB.Data.syncStoryData) SB.Data.syncStoryData();
      if (typeof SB.syncCrewCardsAndArt === 'function') SB.syncCrewCardsAndArt();

      this.active = true;
      this.busy = true;
      this.activeCardMount = null;
      this.nodeType = nodeType;
      const safeBg = (bgId && !(SB.isInteriorArt && SB.isInteriorArt(bgId))) ? bgId : ('bg_act' + (r.act || 1));
      this.bgId = safeBg;
      this.planetId = 'planet_act' + (r.act || 1);
      this.turn = 1;
      this.cardsPlayedTurn = 0;
      this.vfx = [];
      this.debris = [];
      this.popups = [];
      this.squadron = [];
      this.inspectedUid = null;
      SB.ui.endTurnConfirm = false;

      const shipDef = SB.getShips().find(s => s.id === r.shipId) || SB.Data.SHIPS[0];
      this.maxEnergy = 3 + (r.subsystems.includes('dyson_core_shard') ? 1 : 0);
      this.energy = this.maxEnergy;
      this.maxBays = (shipDef.maxBays || (r.shipId === 'sovereign' ? 4 : 2)) + (r.subsystems.includes('drone_catapult') ? 1 : 0);
      this.wingFocus = r.subsystems.includes('drone_catapult') ? 1 : 0;
      this.stance = 'neutral';
      this.firstStanceUsed = false;
      this.firstHullHitUsed = false;
      this.retainEnergy = false;
      this.nextTurnShield = 0;

      this.player = {
        shield: 0, shieldAnim: 0, shieldHitAngle: 0, shieldHitLife: 0,
        platingBase: (r.subsystems.includes('reactive_hull') ? 2 : 0) + (r.subsystems.includes('autoloader') ? 3 : 0),
        power: r.subsystems.includes('magnetic_rails') ? 1 : 0,
        plating: (r.subsystems.includes('reactive_hull') ? 2 : 0) + (r.subsystems.includes('autoloader') ? 3 : 0),
        evasion: r.subsystems.includes('cloak_coil') ? 1 : 0,
        exposed: 0, jammed: 0, burn: 0,
        thorns: 0, stanceDance: 0, turnDart: 0, autoCraftTurn: 0,
        hangarOpen: 0, hangarTarget: 0,
        spinalCharge: 0, torpedoOpen: 0,
        recoil: 0, hitFlash: 0, entryX: -290
      };

      this.refreshDeckMounts();
      const baseDeck = r.deck.slice();
      /* Inject any temporary Reactor Overheat hazards accumulated from 0-Fuel Emergency Burns */
      let injectedOverheats = 0;
      if (Array.isArray(r.pendingHazards) && r.pendingHazards.length) {
        injectedOverheats = r.pendingHazards.length;
        baseDeck.push(...r.pendingHazards.splice(0));
        SB.saveAll();
      }
      this.drawPile = this.shuffle(baseDeck);
      this.hand = [];
      this.discardPile = [];
      this.exhaustPile = [];

      if (restore && Array.isArray(restore.enemies)) {
        this.enemies = restore.enemies;
      } else if (Array.isArray(forcedEnemyIds) && forcedEnemyIds.length) {
        const sc = SB.Data.enemyScale ? SB.Data.enemyScale(r.act, Math.max(0, r.col), nodeType, r.diff || 1.0) : { hp: (r.diff || 1.0) * (1 + Math.max(0, r.col) * 0.03), dmg: null };
        this.enemies = forcedEnemyIds.map((id, i) => SB.Data.instantiateEnemy(id, sc.hp, i, sc.dmg));
      } else {
        this.enemies = SB.Data.pickEncounter(r.act, Math.max(0, r.col), nodeType, r.diff || 1.0);
      }
      if (!restore && caughtByPurge && this.enemies.length < 3) {
        const hunterId = r.act >= 2 ? 'e1_picket' : 'dr_archon_node';
        const hs = SB.Data.enemyScale ? SB.Data.enemyScale(r.act, Math.max(0, r.col), 'combat', r.diff || 1.0) : { hp: (r.diff || 1.0), dmg: null };
        this.enemies.push(SB.Data.instantiateEnemy(hunterId, hs.hp * 1.1, 9, hs.dmg));
      }
      this.enemies.forEach((e, i) => {
        e.entryX = 300 + i * 75;
        e.hangarOpen = 0;
        e.hangarTarget = 0;
        e.shieldHitAngle = Math.PI;
        e.shieldHitLife = 0;
        e._acting = 0;
      });

      if (!restore) {
        r.battleSave = {
          phase: 'fight',
          params: { nodeType, bgId: safeBg, caughtByPurge: !!caughtByPurge },
          start: { run: startRunJson, enemies: JSON.stringify(this.enemies) },
          turnCk: null
        };
        SB.saveAll();
      } else if (r.battleSave) {
        if (restore.mode === 'restart') r.battleSave.turnCk = null;
        SB.saveAll();
      }

      if (restore && restore.combat) {
        this.applyCombatState(restore.combat);
        SB.Audio.setMood(nodeType === 'boss' ? 'boss' : nodeType === 'elite' ? 'elite' : 'combat');
        SB.showScreen('screen-combat');
        document.getElementById('enemy-inspector').style.display = 'none';
        document.getElementById('arena-tooltip').style.display = 'none';
        this.bindArenaEvents();
        if (!this.rafId) this.rafId = requestAnimationFrame((t) => this.renderLoop(t));
        this.busy = false;
        this.showPhaseBanner(`▶ BATTLE RESUMED // TURN ${this.turn}`, 'BACK WHERE YOU LEFT OFF', '#38bdf8');
        this.updateHUD();
        this.renderHand();
        return;
      }

      SB.Audio.setMood(nodeType === 'boss' ? 'boss' : nodeType === 'elite' ? 'elite' : 'combat');
      SB.showScreen('screen-combat');
      document.getElementById('enemy-inspector').style.display = 'none';
      document.getElementById('arena-tooltip').style.display = 'none';

      this.bindArenaEvents();
      if (!this.rafId) this.rafId = requestAnimationFrame((t) => this.renderLoop(t));

      this.updateHUD();
      this.renderHand();

      if (nodeType === 'boss' && SB.Cutscene && typeof SB.Cutscene.playTrigger === 'function') {
        const boss = this.enemies[0];
        SB.Cutscene.playTrigger('boss_intro', {
          bossId: boss ? boss.id : '',
          bossSprite: boss ? boss.sprite : ('boss_act' + r.act),
          bossName: boss ? boss.name : 'Sector Warden',
          act: r.act,
          shipName: r.shipName,
          shipSprite: r.sprite,
          souls: r.souls,
          run: r
        }, () => {
          this.runBattleOpening(caughtByPurge, injectedOverheats);
        });
      } else {
        this.runBattleOpening(caughtByPurge, injectedOverheats);
      }
    },

    /* ===== v3.4 BATTLE SAVE / RESUME (survives closing the app mid-fight) ===== */
    snapshotRun(r) {
      return JSON.stringify(Object.assign({}, r, { battleSave: null, pendingRoute: null }));
    },

    serializeCombat() {
      const keys = ['turn', 'cardsPlayedTurn', 'energy', 'maxEnergy', 'maxBays', 'wingFocus', 'stance', 'firstStanceUsed',
        'firstHullHitUsed', 'retainEnergy', 'nextTurnShield', 'player', 'enemies', 'squadron', 'hand', 'drawPile',
        'discardPile', 'exhaustPile', 'mounts', 'planetId'];
      const o = {};
      keys.forEach(k => { o[k] = this[k]; });
      return o;
    },

    applyCombatState(c) {
      Object.keys(c || {}).forEach(k => { this[k] = c[k]; });
      (this.enemies || []).forEach(e => { e._acting = 0; e.hitFlash = 0; });
      if (this.player) { this.player.hitFlash = 0; this.player.recoil = 0; }
    },

    checkpointTurn() {
      const r = SB.run;
      if (!r || !this.active || !r.battleSave || r.battleSave.phase !== 'fight' || r.hull <= 0 || !this.enemies.length) return;
      try {
        r.battleSave.turnCk = { turn: this.turn, run: this.snapshotRun(r), combat: JSON.stringify(this.serializeCombat()) };
        SB.saveAll();
      } catch (err) { console.warn('[SB] battle checkpoint failed', err); }
    },

    /* Called when a saved run is resumed: offer to continue or restart an unfinished fight */
    offerBattleResume() {
      const r = SB.run;
      const bs = r && r.battleSave;
      if (!bs) return false;
      if (bs.phase === 'salvage' && bs.salvage) {
        this.nodeType = (bs.params && bs.params.nodeType) || 'combat';
        this.bgId = (bs.params && bs.params.bgId) || ('bg_act' + r.act);
        this.salvage = bs.salvage;
        this.enemies = [];
        this.active = false;
        this.openSalvageModal();
        return true;
      }
      if (bs.phase !== 'fight' || !bs.start) { r.battleSave = null; SB.saveAll(); return false; }
      const label = bs.params.nodeType === 'boss' ? 'the Sector Warden fight' : bs.params.nodeType === 'elite' ? 'an Elite fight' : 'a battle';
      const ck = bs.turnCk;
      SB.openModal('⚔️ BATTLE IN PROGRESS', `
        <p style="font-size:13px;line-height:1.55;color:#e2e8f0;">You left in the middle of ${label}. Pick up where you were, or start the fight over from the beginning — your hull, deck and credits go back to how they were before it began.</p>
      `, `${ck ? `<button data-action="battle-restart" class="btn-red">↺ RESTART FIGHT</button>
          <button data-action="battle-continue" class="btn-cyan">▶ CONTINUE FROM TURN ${ck.turn}</button>`
        : `<span></span><button data-action="battle-restart" class="btn-cyan">↺ RESTART FIGHT</button>`}`, { lockClose: true });
      return true;
    },

    resumeSavedBattle(mode) {
      const r = SB.run;
      const bs = r && r.battleSave;
      if (!bs || bs.phase !== 'fight') return;
      SB.closeModal();
      const ck = mode === 'continue' ? bs.turnCk : null;
      let restored;
      try { restored = JSON.parse(ck ? ck.run : bs.start.run); } catch (err) { restored = null; }
      if (restored) { restored.battleSave = bs; SB.run = restored; }
      const restore = ck
        ? { mode: 'continue', combat: JSON.parse(ck.combat) }
        : { mode: 'restart', enemies: JSON.parse(bs.start.enemies) };
      if (ck) restore.enemies = restore.combat.enemies;
      this.startEncounter(bs.params.nodeType, bs.params.bgId, bs.params.caughtByPurge, null, restore);
    },

    showPhaseBanner(text, sub = '', color = '#38bdf8') {
      this.phaseBanner = { text, sub, life: 1.0, color };
    },

    refreshDeckMounts() {
      const r = SB.run;
      if (!r) return;
      let spinal = false, torpedo = false, hangar = r.shipId === 'sovereign';
      r.deck.forEach(cid => {
        const c = SB.Data.getCard(cid, r);
        if (c.mount === 'spinal_mount') spinal = true;
        if (c.mount === 'torpedo_bay') torpedo = true;
        if (c.mount === 'hangar_bay') hangar = true;
      });
      this.mounts = { spinal, torpedo, hangar };
    },

    async runBattleOpening(caughtByPurge, injectedOverheats = 0) {
      try {
        this.showPhaseBanner(
          this.nodeType === 'boss' ? '👑 SECTOR WARDEN ENGAGEMENT' : this.nodeType === 'elite' ? '💀 ELITE HUNTER INTERCEPT' : '⚔️ TACTICAL ENGAGEMENT // TURN 1',
          caughtByPurge ? '🚨 HUNTER FLEET AMBUSH!' : '3KM HARDPOINT TELEMETRY ONLINE',
          caughtByPurge ? '#f43f5e' : (this.nodeType === 'boss' ? '#fbbf24' : '#38bdf8')
        );
        await wait(340);
        const r = SB.run;
        if (!r || !this.active) return;

        if (caughtByPurge) this.addPopup(220, 90, '🚨 HUNTER FLEET HUNTER!', '#f43f5e');
        if (injectedOverheats > 0) this.addPopup(200, 114, `🔥 +${injectedOverheats} OVERHEAT (0-FUEL BURN)`, '#fb923c');

        if (r.subsystems.includes('cryo_capacitor')) { this.energy += 1; this.addPopup(150, 120, '+1⚡ CRYO', '#fbbf24'); }
        if (r.subsystems.includes('autoloader')) await this.gainPlayerShield(4);
        /* v3.10: at the final door, every officer whose bond you completed stands with you */
        if (this.nodeType === 'boss' && r.act >= 3) {
          const stand = (r.crew || []).filter(c => r.flags && r.flags[String(c.id).toLowerCase() + '_bonded_3']);
          if (stand.length) {
            await this.gainPlayerShield(4 * stand.length);
            this.addPopup(220, 70, `★ ${stand.map(c => (c.shortName || String(c.name).split(' ').pop()).toUpperCase()).join(' • ')} STAND WITH YOU (+${4 * stand.length} 🛡)`, '#fbbf24');
          }
        }
        if (r.subsystems.includes('flight_uplink')) await this.deploySquadronCraft('viper');
        if (r.subsystems.includes('admiralty_cipher')) {
          SB.Audio.playSfx('emp', 0.35);
          this.enemies.forEach(e => { e.exposed += 2; e.jammed += 1; });
          this.addPopup(460, 100, '🎯 CIPHER: EXPOSED + JAMMED', '#38bdf8');
        }

        if ((this.nodeType === 'elite' || this.nodeType === 'boss') && r.factions) {
          const ally = Object.entries(r.factions).find(([, rep]) => rep >= 25);
          if (ally) {
            const fName = ally[0] === 'syndicate' ? 'SYNDICATE CORSAIR' : ally[0] === 'choir' ? 'VOID CHOIR' : 'FREE NAVY';
            SB.Audio.playSfx('railgun', -0.2);
            this.addPopup(260, 78, `🕊️ ${fName} ALLY STRIKE!`, '#34d399');
            await this.gainPlayerShield(10);
            for (const e of this.enemies) {
              this.spawnBeam(120, 56, e._cx || 520, e._cy || 170, '#34d399', 5);
              this.applyDamageToEnemy(e, 12, 'core');
            }
            this.cleanupDeadEnemies();
          }
        }

        /* v3.4 Morale: Inspired (75%+) draws +1 opening card; Shaken (30% or less) loses 1⚡ on turn 1 */
        let drawCount = 5 + (r.subsystems.includes('autoloader') ? 1 : 0);
        if (r.morale >= 75) { drawCount += 1; this.addPopup(190, 132, '★ CREW INSPIRED: +1 CARD', '#34d399'); }
        else if (r.morale <= 30) { this.energy = Math.max(0, this.energy - 1); this.addPopup(190, 132, '⚠ CREW SHAKEN: -1⚡ THIS TURN', '#f43f5e'); }
        await this.drawCards(drawCount);
      } finally {
        this.busy = false;
        this.updateHUD();
        this.renderHand();
        this.checkpointTurn();
      }

      if (SB.Tutorial && typeof SB.Tutorial.maybeCoach === 'function') {
        setTimeout(() => { if (this.active && !this.busy) SB.Tutorial.maybeCoach('combat_intro', 1); }, 380);
      }
    },

    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      }
      return arr;
    },

    effectiveCost(card) {
      let c = card.cost;
      if (this.stance === 'solar' && card.fx && card.fx.solarDiscount) c -= card.fx.solarDiscount;
      return Math.max(0, c);
    },

    /* TRUE PLAYABILITY EVALUATOR: ONLY DIMS CARDS THAT LACK ENERGY OR FAIL A CONDITION */
    isCardPlayable(card) {
      if (!card) return { ok: false, reason: 'INVALID', kind: 'cond' };
      const cost = this.effectiveCost(card);
      if (cost > this.energy) {
        return { ok: false, reason: `NEED ${cost}⚡`, kind: 'cost' };
      }
      const fx = card.fx || {};
      if (fx.special === 'recall_craft' && this.squadron.length === 0) {
        return { ok: false, reason: 'NO CRAFT', kind: 'cond' };
      }
      if (fx.special === 'exit_draw2' && !fx.shield && this.stance === 'neutral') {
        return { ok: false, reason: 'NEED STANCE', kind: 'cond' };
      }
      if (fx.special === 'double_shield' && this.player.shield <= 0) {
        return { ok: false, reason: '0 SHIELD', kind: 'cond' };
      }
      if (fx.special === 'double_burn' && !this.enemies.some(e => e.hp > 0 && e.burn > 0)) {
        return { ok: false, reason: 'NO BURN', kind: 'cond' };
      }
      if (card.target === 'enemy' && !this.enemies.some(e => e.hp > 0)) {
        return { ok: false, reason: 'NO TARGET', kind: 'cond' };
      }
      return { ok: true, reason: '', kind: 'ok' };
    },

    previewCardDamage(card, targetEnemy, zone = 'core') {
      if (!card.fx || (card.fx.dmg === undefined && card.fx.special !== 'shield_slam')) return null;
      let base = card.fx.dmg || 0;
      if (card.fx.special === 'shield_slam') base += this.player.shield + (card.fx.shield || 0);
      if (card.fx.perCardPlayed) base += card.fx.perCardPlayed * this.cardsPlayedTurn;
      if (card.fx.perCraftDmg) base += card.fx.perCraftDmg * this.squadron.length;

      const pMult = card.fx.powerMult || 1;
      let dmg = base + this.player.power * pMult;
      if (card.fx.special === 'evasion_double' && this.player.evasion > 0) dmg *= 2;
      if (this.stance === 'solar') dmg *= 2;
      else if (this.stance === 'apex') dmg *= 3;
      if (this.player.jammed > 0) dmg *= 0.75;
      if (targetEnemy && targetEnemy.exposed > 0) dmg *= 1.5;
      if (zone === 'weapons') dmg *= 0.85;
      else if (zone === 'engines') dmg *= ENGINE_ZONE_MULT; /* v3.12: stern shots trade damage for a boarding chance */
      return Math.max(0, Math.round(dmg));
    },

    previewCardShield(card) {
      if (!card.fx || !card.fx.shield) return null;
      let sh = card.fx.shield + (card.fx.perCraftShield ? card.fx.perCraftShield * this.squadron.length : 0);
      if (this.stance === 'void') sh = Math.round(sh * 1.5);
      return sh;
    },

    async drawCards(count) {
      for (let i = 0; i < count; i++) {
        if (this.hand.length >= 10) break;
        if (!this.drawPile.length) {
          if (!this.discardPile.length) break;
          this.drawPile = this.shuffle(this.discardPile.splice(0));
        }
        const cid = this.drawPile.pop();
        if (cid) {
          this.hand.push(cid);
          SB.Audio.playSfx('ui', -0.35);
          this.renderHand();
          this.updateHUD();
          await wait(52);
        }
      }
    },

    /* SEQUENTIAL CARD EXECUTION CHOREOGRAPHY */
    async playHandCard(handIdx, targetEnemy = null, zone = 'core') {
      if (this.busy || !this.active) return;
      const rawId = this.hand[handIdx];
      if (!rawId) return;
      const card = SB.Data.getCard(rawId, SB.run);
      const check = this.isCardPlayable(card);
      if (!check.ok) {
        this.addPopup(185, 142, check.kind === 'cost' ? 'INSUFFICIENT ⚡ ENERGY' : `CANNOT PLAY (${check.reason})`, '#f43f5e');
        this.renderHand();
        return;
      }

      const cost = this.effectiveCost(card);
      this.busy = true;
      this.activeCardMount = card.mount || null;
      SB.ui.endTurnConfirm = false;
      this.energy -= cost;
      this.hand.splice(handIdx, 1);
      this.cardsPlayedTurn += 1;
      this.renderHand();
      this.updateHUD();

      let battleEnded = false;
      try {
        const fx = card.fx || {};
        const px = this.player._cx || 165, py = this.player._cy || 175;

        if (fx.selfHp) {
          SB.run.hull = Math.max(1, SB.run.hull - fx.selfHp);
          this.player.hitFlash = 1;
          this.addPopup(px, py - 35, `-${fx.selfHp} HULL`, '#f43f5e');
        }
        if (fx.heal) {
          const gain = Math.min(SB.run.maxHull - SB.run.hull, fx.heal);
          SB.run.hull += gain;
          this.addPopup(px, py - 38, `+${gain} HULL`, '#34d399');
        }
        if (fx.energy) { this.energy += fx.energy; this.addPopup(px, py - 52, `+${fx.energy}⚡`, '#fbbf24'); }
        if (fx.cleanse) { this.player.exposed = 0; this.player.jammed = 0; this.player.burn = 0; }
        if (fx.retainEnergy) this.retainEnergy = true;
        if (fx.nextShield) this.nextTurnShield += fx.nextShield;
        if (fx.power) { this.player.power += fx.power; this.addPopup(px, py - 46, `+${fx.power} POWER`, '#fbbf24'); }
        if (fx.plating) {
          const before = this.player.plating;
          this.player.plating = Math.min(this.platingMax(), before + fx.plating);
          const got = this.player.plating - before;
          this.addPopup(px, py - 46, got > 0 ? `+${got} SHIELD REGEN` : `REGEN MAXED (${this.platingMax()})`, '#38bdf8');
        }
        if (fx.evasion) { this.player.evasion += fx.evasion; this.addPopup(px, py - 46, `+${fx.evasion} EVASION`, '#a78bfa'); }
        if (fx.thorns) this.player.thorns += fx.thorns;
        if (fx.wingFocus) { this.wingFocus += fx.wingFocus; this.addPopup(px, py - 48, `+${fx.wingFocus} WING FOCUS`, '#fbbf24'); }
        if (fx.maxBays) this.maxBays += fx.maxBays;
        if (fx.stanceDance) this.player.stanceDance += fx.stanceDance;
        if (fx.turnDart) this.player.turnDart += fx.turnDart;
        if (fx.autoCraftTurn) this.player.autoCraftTurn += fx.autoCraftTurn;

        if (fx.shield || fx.perCraftShield) {
          const sh = this.previewCardShield(card);
          await this.gainPlayerShield(sh);
        }
        if (fx.special === 'double_shield' && this.player.shield > 0) {
          await this.gainPlayerShield(this.player.shield);
        }
        if (fx.special === 'recall_craft' && this.squadron.length > 0) {
          await this.animateHangarCycle(async () => {
            const rec = this.squadron.shift();
            this.addPopup(px + 25, py - 30, `RECALLED ${rec.type.toUpperCase()}`, '#38bdf8');
          });
        }

        const targets = card.target === 'all'
          ? this.enemies.filter(e => e.hp > 0)
          : (targetEnemy && targetEnemy.hp > 0 ? [targetEnemy] : []);

        if (targets.length && (fx.dmg !== undefined || fx.stripShield || fx.exposed || fx.jammed || fx.burn || fx.special === 'double_burn' || fx.special === 'shield_slam')) {
          const hits = fx.hits || 1;
          if (card.mount === 'spinal_mount') {
            this.player.spinalCharge = 1.0;
            SB.Audio.playSfx('ui', -0.4);
            await wait(185);
          }
          if (card.mount === 'torpedo_bay') {
            this.player.torpedoOpen = 1.0;
            await wait(85);
          }

          for (let h = 0; h < hits; h++) {
            const liveTargets = targets.filter(e => e.hp > 0);
            if (!liveTargets.length) break;

            SB.Audio.playSfx(card.sfx || 'kinetic', -0.42);
            this.player.recoil = card.mount === 'spinal_mount' ? 13 : 6.5;

            for (let ti = 0; ti < liveTargets.length; ti++) {
              const enemy = liveTargets[ti];
              const zPos = this.getEnemyZoneCoords(enemy, card.target === 'all' ? 'core' : zone);
              const muzzle = this.getPlayerMuzzleCoords(card.mount, zPos.x, zPos.y, h + ti);
              this.pulsePlayerTurrets(muzzle.mountUsed || card.mount, muzzle.turretIdx);

              const flashCol = card.mount === 'torpedo_bay' ? '#bae6fd'
                : muzzle.mountUsed === 'ventral_turret' ? '#fb923c'
                : '#fde047';
              this.spawnMuzzleFlash(muzzle.x, muzzle.y, flashCol);
              this.spawnWeaponVfx(card.vfx || 'tracer', muzzle.x, muzzle.y, zPos.x, zPos.y, false, muzzle.mountUsed);

              if (card.vfx === 'torpedo') await wait(215);

              if (fx.stripShield && enemy.shield > 0) {
                enemy.shield = 0;
                SB.Audio.playSfx('shieldBreak', 0.4);
                this.spawnShieldShatter(enemy._cx, enemy._cy);
              }
              if (fx.dmg !== undefined || fx.special === 'shield_slam') {
                const hitDmg = this.previewCardDamage(card, enemy, card.target === 'all' ? 'core' : zone);
                const hadBurn = enemy.burn > 0;
                const wasExposed = enemy.exposed > 0;
                this.applyDamageToEnemy(enemy, hitDmg, card.target === 'all' ? 'core' : zone, fx.crippleEngines, muzzle.x, muzzle.y);
                if (h === 0 && fx.special === 'burn_refund' && hadBurn) {
                  this.energy += 1; await this.drawCards(1);
                }
                if (h === 0 && fx.energyOnExposed && wasExposed) {
                  this.energy += fx.energyOnExposed;
                }
              }
              if (h === 0) {
                if (fx.exposed) { enemy.exposed += fx.exposed; this.addPopup(zPos.x, zPos.y - 24, `+${fx.exposed} EXPOSED`, '#fbbf24'); }
                if (fx.jammed) { enemy.jammed += fx.jammed; this.addPopup(zPos.x, zPos.y - 38, `+${fx.jammed} JAMMED`, '#a78bfa'); }
                if (fx.burn) {
                  const b = fx.burn + (SB.run.subsystems.includes('plasma_injector') ? 2 : 0);
                  enemy.burn += b;
                  this.addPopup(zPos.x, zPos.y - 26, `🔥 +${b} BURN`, '#fb923c');
                }
                if (fx.special === 'double_burn' && enemy.burn > 0) {
                  enemy.burn *= 2;
                  this.addPopup(zPos.x, zPos.y - 28, `🔥 BURN x2 (${enemy.burn})`, '#fb923c');
                }
                if (fx.special === 'bomber_debuff' && this.squadron.some(s => s.type === 'bomber')) {
                  enemy.exposed += 2; enemy.jammed += 1;
                }
                if (fx.special === 'void_jam' && this.stance === 'void') {
                  enemy.jammed += 2;
                }
                if (fx.credits) {
                  SB.run.credits += fx.credits;
                  this.addPopup(zPos.x, zPos.y - 42, `+${fx.credits} CR`, '#fbbf24');
                }
              }
            }
            await wait(hits > 1 ? 140 : 175);
          }
        }

        if (Array.isArray(fx.launch)) {
          for (const craftType of fx.launch) {
            await this.deploySquadronCraft(craftType);
          }
        }
        if (fx.triggerWing) {
          await this.triggerSquadronSortie(1);
        }

        if (fx.stance) await this.changeStance(fx.stance);
        if (fx.special === 'flip_stance') {
          await this.changeStance(this.stance === 'void' ? 'solar' : 'void');
        }
        if (fx.special === 'exit_draw2') {
          if (this.stance !== 'neutral') {
            await this.changeStance('neutral');
            await this.drawCards(2);
          }
        }

        if (Array.isArray(fx.addHand)) {
          fx.addHand.forEach(tid => { if (this.hand.length < 10) this.hand.push(tid); });
        }
        if (fx.addDiscard) this.discardPile.push(fx.addDiscard);
        if (fx.draw) await this.drawCards(fx.draw);

        if (fx.exhaust || card.type === 'module') this.exhaustPile.push(rawId);
        else this.discardPile.push(rawId);

        this.cleanupDeadEnemies();
        if (this.inspectedUid) this.renderEnemyInspector(this.inspectedUid);
        battleEnded = this.checkBattleEnd();
      } finally {
        this.activeCardMount = null;
        if (!battleEnded) {
          this.busy = false;
        }
        this.updateHUD();
        this.renderHand();
      }
    },

    async animateHangarCycle(actionFn) {
      this.player.hangarTarget = 1.0;
      SB.Audio.playSfx('hangar', -0.42);
      const hp = (this.player._hangars && this.player._hangars[0]) || { x: (this.player._cx || 165) + 20, y: this.player._cy || 175 };
      this.spawnSparks(hp.x, hp.y, '#fbbf24', 6);
      await wait(165);
      if (actionFn) await actionFn(hp);
      await wait(225);
      this.player.hangarTarget = 0;
    },

    /* v3.10.2: Plating is capped and decays (playtest: stacked plating made every other defence pointless) */
    platingMax() { return ((SB.BALANCE && SB.BALANCE.platingMax) || 8); },
    platingFloor() {
      const p = this.player || {};
      if (typeof p.platingBase === 'number') return p.platingBase;
      const subs = (SB.run && SB.run.subsystems) || [];
      return (subs.includes('reactive_hull') ? 2 : 0) + (subs.includes('autoloader') ? 3 : 0);
    },

    async gainPlayerShield(amount) {
      if (amount <= 0) return;
      SB.Audio.playSfx('shieldUp', -0.4);
      this.player.shield += amount;
      this.player.shieldAnim = 1.0;
      this.addPopup((this.player._cx || 165), (this.player._cy || 175) - 42, `+${amount} SHIELD`, '#38bdf8');
      this.updateHUD();
      await wait(155);
    },

    async changeStance(nextStance) {
      if (this.stance === nextStance) return;
      const prev = this.stance;
      const r = SB.run;
      this.stance = nextStance;
      SB.Audio.playSfx('confirm', -0.35);
      const px = this.player._cx || 165, py = this.player._cy || 175;
      this.vfx.push({ kind: 'ring', x: px, y: py, r: 14, maxR: 88, color: nextStance === 'solar' ? '#fbbf24' : nextStance === 'void' ? '#a78bfa' : '#38bdf8', life: 1.0 });
      this.addPopup(px, py - 56, `⚛️ ${nextStance.toUpperCase()}`, nextStance === 'solar' ? '#fbbf24' : nextStance === 'void' ? '#a78bfa' : '#38bdf8');

      if (prev === 'void') {
        this.energy += 2;
        this.addPopup(px + 20, py - 34, '+2⚡ VOID BURST', '#a78bfa');
      }
      if (nextStance !== 'neutral' && !this.firstStanceUsed && r.subsystems.includes('tachyon_prism')) {
        this.firstStanceUsed = true;
        this.energy += 1;
        await this.drawCards(1);
      }
      if (r.subsystems.includes('horizon_gyro')) await this.gainPlayerShield(4);
      if (this.player.stanceDance > 0) {
        await this.gainPlayerShield(4 * this.player.stanceDance);
        await this.drawCards(this.player.stanceDance);
      }
      for (let i = this.discardPile.length - 1; i >= 0; i--) {
        const c = SB.Data.getCard(this.discardPile[i], r);
        if (c.fx && c.fx.returnOnStance && this.hand.length < 10) {
          this.hand.push(this.discardPile.splice(i, 1)[0]);
        }
      }
      this.updateHUD();
      this.renderHand();
      await wait(115);
    },

    async deploySquadronCraft(type) {
      if (this.squadron.length >= this.maxBays) {
        const oldest = this.squadron.shift();
        this.addPopup((this.player._cx || 165) + 40, (this.player._cy || 175) - 48, `⚡ OVER-LAUNCH 2x!`, '#fbbf24');
        await this.executeSingleCraft(oldest, 2);
      }
      await this.animateHangarCycle(async (bayPos) => {
        const bayIdx = this.squadron.length % Math.max(1, (this.player._hangars || []).length);
        const bp = (this.player._hangars && this.player._hangars[bayIdx]) || bayPos;
        this.squadron.push({
          type,
          phase: Math.random() * Math.PI * 2,
          launchAnim: 1.0,
          originX: bp.x,
          originY: bp.y,
          lunge: 0
        });
        this.updateHUD();
      });
    },

    async triggerSquadronSortie(mult = 1) {
      for (const craft of this.squadron) {
        if (!this.enemies.some(e => e.hp > 0)) break;
        await this.executeSingleCraft(craft, mult);
      }
      this.cleanupDeadEnemies();
    },

    async executeSingleCraft(craft, mult = 1) {
      craft.lunge = 1.0;
      const cx = craft._x || (this.player._cx || 165) + 60;
      const cy = craft._y || (this.player._cy || 175) - 40;
      if (craft.type === 'aegis') {
        const sh = (4 + this.wingFocus) * mult;
        this.spawnBeam(cx, cy, this.player._cx || 165, this.player._cy || 175, '#38bdf8', 3.5);
        await this.gainPlayerShield(sh);
      } else if (craft.type === 'bomber') {
        const dmg = (6 + this.wingFocus) * mult;
        SB.Audio.playSfx('torpedo', 0.1);
        const live = this.enemies.filter(x => x.hp > 0);
        for (const e of live) {
          this.spawnWeaponVfx('torpedo', cx + 16, cy, e._cx || 520, e._cy || 180, false);
        }
        await wait(220);
        SB.Audio.playSfx('emp', 0.25);
        for (const e of live) {
          this.applyDamageToEnemy(e, dmg, 'core', false, cx, cy);
        }
        await wait(140);
      } else {
        const live = this.enemies.filter(x => x.hp > 0);
        if (!live.length) return;
        const target = live.reduce((a, b) => (a.hp < b.hp ? a : b));
        const dmg = (4 + this.wingFocus) * mult;
        SB.Audio.playSfx('kinetic', -0.15);
        this.spawnWeaponVfx('tracer', cx + 16, cy, target._cx || 520, target._cy || 180, false);
        this.applyDamageToEnemy(target, dmg, 'core', false, cx, cy);
        await wait(140);
      }
    },

    applyDamageToEnemy(enemy, rawDmg, zone = 'core', forceEngineHit = false, srcX = 160, srcY = 175) {
      if (!enemy || enemy.hp <= 0) return;
      let rem = Math.max(0, Math.round(rawDmg));
      const ex = enemy._cx || 520, ey = enemy._cy || 180;

      if (enemy.shield > 0 && rem > 0) {
        const absorbed = Math.min(enemy.shield, rem);
        enemy.shield -= absorbed;
        rem -= absorbed;
        enemy.shieldAnim = 0.78;
        enemy.shieldHitAngle = Math.atan2(srcY - ey, srcX - ex);
        enemy.shieldHitLife = 1.0;
        if (enemy.shield === 0) {
          SB.Audio.playSfx('shieldBreak', 0.42);
          this.spawnShieldShatter(ex, ey);
        }
      }

      if (rem > 0) {
        enemy.hp = Math.max(0, enemy.hp - rem);
        enemy.hitFlash = 1.0;
        enemy.recoil = 8.5;
        this.shake = Math.min(10, this.shake + (rem >= 14 ? 6 : 3));
        this.addPopup(ex, ey - 18, `-${rem}`, zone === 'engines' ? '#38bdf8' : zone === 'weapons' ? '#fbbf24' : '#f8fafc');
        this.spawnSparks(ex, ey, '#fb923c', 8);

        if (!enemy.isDrone) {
          /* v3.12: drives only fail when the ship is nearly dead. Cripple cards widen the window a little,
             they no longer disable a healthy ship outright. */
          if (zone === 'engines' || forceEngineHit) enemy.engineDmg += rem;
          if (!enemy.isBoss && enemy.hp > 0 && !enemy.enginesCrippled) {
            const crippleRatio = SB.Combat.crippleThreshold(forceEngineHit);
            if ((zone === 'engines' || forceEngineHit) && enemy.hp <= enemy.maxHp * crippleRatio) {
              enemy.enginesCrippled = true;
              SB.Audio.playSfx('emp', 0.4);
              this.addPopup(ex, ey - 50, '🪝 ENGINES CRIPPLED! TAP TO BOARD', '#34d399');
              this.inspectedUid = enemy.uid;
              this.renderEnemyInspector(enemy.uid);
            }
          }
        }
      } else {
        this.addPopup(ex, ey - 16, 'SHIELD BLOCKED', '#38bdf8');
      }

      /* v3.4 WEAPONS-ZONE JAM: every connecting weapons-zone shot jams the warship's batteries
         (once per enemy per player turn, even through shields). Heavy hull hits add a 2nd stack. */
      if (zone === 'weapons' && !enemy.isDrone && enemy.hp > 0) {
        if (!enemy.weaponsJammedTurn) {
          enemy.weaponsJammedTurn = true;
          const heavy = rem >= Math.max(8, Math.round(enemy.maxHp * 0.16));
          const stacks = heavy ? 2 : 1;
          enemy.jammed += stacks;
          SB.Audio.playSfx('emp', 0.3);
          this.vfx.push({ kind: 'arc', x1: ex - 30, y1: ey - 10, x2: ex + 10, y2: ey + 8, color: '#a78bfa', life: 1.0 });
          this.addPopup(ex - 20, ey - 42, `🎯 WEAPONS JAMMED +${stacks} (-25% DMG)`, '#fbbf24');
          if (this.inspectedUid === enemy.uid) this.renderEnemyInspector(enemy.uid);
        }
      }

      if (enemy.hp <= 0 && !enemy._exploded) {
        enemy._exploded = true;
        SB.Audio.playSfx('explode', 0.45);
        this.spawnShipExplosion(ex, ey, enemy.scale || 1);
      }
    },

    cleanupDeadEnemies() {
      this.enemies = this.enemies.filter(e => e.hp > 0);
      if (this.inspectedUid && !this.isFriendlyInspect(this.inspectedUid) && !this.enemies.some(e => e.uid === this.inspectedUid)) {
        this.inspectedUid = null;
        document.getElementById('enemy-inspector').style.display = 'none';
      }
    },

    /* END OF PLAYER TURN & ENEMY FLEET CHOREOGRAPHY */
    async handleEndTurnClick() {
      if (this.busy || !this.active) return;
      const hasPlayable = this.hand.some(cid => this.isCardPlayable(SB.Data.getCard(cid, SB.run)).ok);
      if (this.energy > 0 && hasPlayable && !SB.ui.endTurnConfirm) {
        SB.ui.endTurnConfirm = true;
        SB.Audio.playSfx('ui');
        this.updateHUD();
        setTimeout(() => { if (SB.ui.endTurnConfirm) { SB.ui.endTurnConfirm = false; this.updateHUD(); } }, 3200);
        return;
      }
      SB.ui.endTurnConfirm = false;
      this.busy = true;
      this.activeCardMount = null;
      this.updateHUD();

      let battleEnded = false;
      try {
        if (this.squadron.length > 0) {
          await this.triggerSquadronSortie(1);
          if (this.checkBattleEnd()) { battleEnded = true; return; }
        }

        if (this.player.plating > 0) {
          await this.gainPlayerShield(this.player.plating);
          /* v3.10.2: plating wears down by 1 each turn, never below the ship's built-in plating */
          const floor = this.platingFloor();
          const wear = (SB.BALANCE && SB.BALANCE.platingDecay != null) ? SB.BALANCE.platingDecay : 1;
          if (this.player.plating > floor) this.player.plating = Math.max(floor, this.player.plating - wear);
        }
        if (this.stance === 'apex') await this.changeStance('neutral');

        while (this.hand.length) this.discardPile.push(this.hand.pop());
        this.renderHand();

        this.showPhaseBanner('🚨 HOSTILE FLEET PHASE', 'ENEMY SHIPS ACT ONE AT A TIME', '#f43f5e');
        await wait(650);

        for (const enemy of this.enemies.slice()) {
          if (enemy.hp <= 0) continue;
          enemy.shield = 0;
          /* v3.4: spotlight the acting ship and announce its move before it fires */
          const upcoming = this.getEnemyCurrentMove(enemy);
          enemy._acting = 1;
          const dmgPreview = upcoming.dmg ? ` — ${this.calcEnemyHitDmg(enemy, upcoming.dmg)}${upcoming.hits > 1 ? ' × ' + upcoming.hits : ''} DMG` : '';
          this.showPhaseBanner(`${enemy.name.toUpperCase()}`, `${upcoming.intent === 'spawn' ? 'LAUNCHING A DRONE' : String(upcoming.name || 'ACTING').toUpperCase()}${dmgPreview}`, '#f43f5e');
          this.phaseBanner.life = 1.35;
          await wait(520);

          if (enemy.burn > 0) {
            SB.Audio.playSfx('plasma', 0.38);
            const bDmg = enemy.burn;
            enemy.burn = Math.max(0, enemy.burn - 1);
            enemy.hp = Math.max(0, enemy.hp - bDmg);
            this.addPopup(enemy._cx || 520, (enemy._cy || 180) - 26, `🔥 -${bDmg} BURN`, '#fb923c');
            enemy.hitFlash = 1.0;
            await wait(380);
            if (enemy.hp <= 0) {
              SB.Audio.playSfx('explode', 0.45);
              this.spawnShipExplosion(enemy._cx || 520, enemy._cy || 180, enemy.scale || 1);
              continue;
            }
          }

          const mv = this.getEnemyCurrentMove(enemy);
          await this.executeEnemyMove(enemy, mv);
          await wait(380);
          enemy._acting = 0;
          if (SB.run.hull <= 0) {
            this.cleanupDeadEnemies();
            this.triggerDefeat();
            battleEnded = true;
            return;
          }

          if (enemy.exposed > 0) enemy.exposed -= 1;
          if (enemy.jammed > 0) enemy.jammed -= 1;
          if (enemy.spawnCd > 0) enemy.spawnCd -= 1;
          enemy.weaponsJammedTurn = false;
          enemy.moveIdx = (enemy.moveIdx + 1) % enemy.moves.length;
        }

        this.cleanupDeadEnemies();
        if (this.checkBattleEnd()) { battleEnded = true; return; }

        this.turn += 1;
        this.cardsPlayedTurn = 0;
        this.player.shield = this.nextTurnShield;
        this.nextTurnShield = 0;
        /* v3.10: Evasion no longer banks across turns (playtests: stacked cloaks dodged nearly every hit) */
        this.player.evasion = 0;
        if (this.player.exposed > 0) this.player.exposed -= 1;
        if (this.player.jammed > 0) this.player.jammed -= 1;

        this.energy = (this.retainEnergy ? this.energy : 0) + this.maxEnergy;
        this.retainEnergy = false;

        this.showPhaseBanner(`⚡ TACTICAL PHASE // TURN ${this.turn}`, 'REACTOR CAPACITORS CHARGED', '#38bdf8');

        if (this.player.autoCraftTurn > 0) {
          const types = ['viper', 'aegis', 'bomber'];
          await this.deploySquadronCraft(types[this.turn % types.length]);
        }
        for (let d = 0; d < this.player.turnDart; d++) {
          if (this.hand.length < 10) this.hand.push('tok_micro_dart');
        }

        await this.drawCards(5);
      } finally {
        if (!battleEnded) {
          this.busy = false;
          this.updateHUD();
          this.renderHand();
          this.checkpointTurn();
        }
      }
    },

    getEnemyCurrentMove(enemy) {
      const mv = enemy.moves[enemy.moveIdx % enemy.moves.length];
      if (mv.intent === 'spawn') {
        const activeDrones = this.enemies.filter(e => e.isDrone && e.hp > 0).length;
        if (enemy.spawnCd > 0 || activeDrones >= (enemy.maxSpawns || 2) || this.enemies.length >= 3 || enemy.enginesCrippled) {
          return enemy.moves.find(m => m.intent !== 'spawn') || { name: 'Point Turrets', intent: 'attack', dmg: 7, sfx: 'kinetic', vfx: 'tracer' };
        }
      }
      return mv;
    },

    calcEnemyHitDmg(enemy, baseDmg) {
      let d = (baseDmg + enemy.power) * (enemy.dmgMult != null ? enemy.dmgMult : (enemy.diffMult ? Math.min(1.35, 0.85 + enemy.diffMult * 0.15) : 1));
      if (enemy.enginesCrippled) d *= 0.7;
      if (enemy.jammed > 0) d *= 0.75;
      if (this.stance === 'solar') d *= 1.5;
      if (this.player.exposed > 0) d *= 1.5;
      return Math.max(1, Math.round(d));
    },

    async executeEnemyMove(enemy, mv) {
      const ex = enemy._cx || 520, ey = enemy._cy || 180;
      const px = this.player._cx || 165, py = this.player._cy || 175;

      if (mv.shield) {
        SB.Audio.playSfx('shieldUp', 0.42);
        const add = Math.round(mv.shield * (enemy.diffMult || 1));
        enemy.shield += add;
        enemy.shieldAnim = 1.0;
        this.addPopup(ex, ey - 34, `+${add} SHIELDS`, '#38bdf8');
        await wait(320);
      }
      if (mv.allyShield) {
        SB.Audio.playSfx('shieldUp', 0.42);
        this.enemies.forEach(a => { if (a.hp > 0) { a.shield += mv.allyShield; a.shieldAnim = 0.9; this.addPopup(a._cx || ex, (a._cy || ey) - 34, `+${mv.allyShield} SHIELDS`, '#38bdf8'); } });
        await wait(320);
      }
      if (mv.power) {
        enemy.power += mv.power;
        this.addPopup(ex, ey - 40, `+${mv.power} POWER`, '#fbbf24');
        await wait(300);
      }
      if (mv.spawn) {
        enemy.hangarTarget = 1.0;
        enemy.spawnCd = mv.cd || 3;
        SB.Audio.playSfx('hangar', 0.45);
        await wait(165);
        const drone = SB.Data.instantiateEnemy(mv.spawn, enemy.diffMult || 1.0, this.enemies.length, enemy.dmgMult);
        drone.entryX = 65;
        drone.hangarOpen = 0;
        drone.hangarTarget = 0;
        this.enemies.push(drone);
        this.addPopup(ex - 35, ey - 32, `🚀 LAUNCHED ${drone.name.toUpperCase()}`, '#fbbf24');
        await wait(240);
        enemy.hangarTarget = 0;
      }

      if (mv.dmg) {
        const hits = mv.hits || 1;
        for (let h = 0; h < hits; h++) {
          SB.Audio.playSfx(mv.sfx || 'kinetic', 0.44);
          enemy.recoil = 7.5;
          const t0 = (enemy._turrets && enemy._turrets[h % enemy._turrets.length]) || { x: ex - (enemy._w || 140) * 0.34, y: ey };
          if (t0) t0.recoil = 6;
          this.spawnMuzzleFlash(t0.x, t0.y, '#fda4af');
          this.spawnWeaponVfx(mv.vfx || 'tracer', t0.x, t0.y, px + 26, py, true);
          if (mv.vfx === 'torpedo') await wait(215);
          const dmg = this.calcEnemyHitDmg(enemy, mv.dmg);
          this.applyDamageToPlayer(dmg, enemy, t0.x, t0.y);
          await wait(hits > 1 ? 300 : 420);
        }
      }

      if (mv.exposed) { this.player.exposed += mv.exposed; this.addPopup(px, py - 34, `+${mv.exposed} EXPOSED`, '#f43f5e'); }
      if (mv.jammed) { this.player.jammed += mv.jammed; this.addPopup(px, py - 48, `+${mv.jammed} JAMMED`, '#a78bfa'); }
      if (mv.burn) { this.discardPile.push('st_overheat'); this.addPopup(px, py - 24, '+1 OVERHEAT CARD', '#fb923c'); }
      await wait(260);
    },

    applyDamageToPlayer(dmg, attacker, srcX = 520, srcY = 175) {
      const r = SB.run;
      const px = this.player._cx || 165, py = this.player._cy || 175;
      if (this.player.evasion > 0) {
        this.player.evasion -= 1;
        this.addPopup(px, py - 32, '👻 EVADED!', '#a78bfa');
        this.updateHUD();
        return;
      }

      let rem = dmg;
      if (this.player.shield > 0) {
        const abs = Math.min(this.player.shield, rem);
        this.player.shield -= abs;
        rem -= abs;
        this.player.shieldAnim = 0.85;
        this.player.shieldHitAngle = Math.atan2(srcY - py, srcX - px);
        this.player.shieldHitLife = 1.0;
        if (r.subsystems.includes('flak_matrix') && attacker && attacker.hp > 0) {
          this.spawnWeaponVfx('tracer', px + 40, py - 10, attacker._cx || 500, attacker._cy || 175, false);
          this.applyDamageToEnemy(attacker, 4, 'core', false, px, py);
        }
        if (this.player.shield === 0) {
          SB.Audio.playSfx('shieldBreak', -0.4);
          this.spawnShieldShatter(px, py);
        }
      }

      if (rem > 0) {
        r.hull = Math.max(0, r.hull - rem);
        this.player.hitFlash = 1.0;
        this.player.recoil = -9;
        this.shake = Math.min(12, this.shake + 6);
        this.addPopup(px, py - 20, `-${rem} HULL`, '#f43f5e');
        this.spawnSparks(px, py, '#f43f5e', 9);

        if (!this.firstHullHitUsed && r.subsystems.includes('emergency_thrusters') && r.hull > 0) {
          this.firstHullHitUsed = true;
          this.player.shield += 8;
          this.player.evasion += 1;
          this.addPopup(px, py - 52, '💨 EMERGENCY THRUSTERS!', '#38bdf8');
        }
      } else {
        this.addPopup(px, py - 20, 'SHIELD HELD', '#38bdf8');
      }

      if (this.player.thorns > 0 && attacker && attacker.hp > 0) {
        this.applyDamageToEnemy(attacker, this.player.thorns, 'core', false, px, py);
      }
      this.updateHUD();
    },

    /* v3.12 boarding rules */
    crippleThreshold(forced) {
      const clamps = SB.run && SB.run.subsystems.includes('boarding_clamps');
      return (clamps ? 0.18 : 0.12) + (forced ? 0.08 : 0);
    },
    boardingRisk(enemy, choice) {
      const r = SB.run;
      const crewIds = (r.crew || []).map(c => cleanCid(c.id));
      const traits = (r.crew || []).flatMap(c => (c.traits || []).map(t => String(t).toLowerCase()));
      let risk = choice === 'mercy' ? 10 : choice === 'ruthless' ? 38 : 30;
      risk += Math.round(100 * enemy.hp / Math.max(1, enemy.maxHp)); /* the more fight left in them, the likelier */
      if (this.nodeType === 'elite' || /^e\d_elite/.test(String(enemy.id || ''))) risk += 10;
      if (crewIds.includes('rook')) risk -= 12;
      if (traits.includes('tactics')) risk -= 6;
      if (r.subsystems.includes('boarding_clamps')) risk -= 10;
      return Math.max(5, Math.min(75, risk));
    },
    scuttleDamage(enemy) {
      return Math.max(10, Math.round(enemy.maxHp * 0.3));
    },

    /* TWO-STEP BOARDING CAPTURE & FACTION MERCY HAIL */
    openBoardingModal(uid) {
      const enemy = this.enemies.find(e => e.uid === uid && e.enginesCrippled && e.hp > 0);
      if (!enemy) return;
      this.boardingTargetUid = uid;
      const trophy = SB.Data.getCard(enemy.captureCard, SB.run);
      const ch = this.boardingChoice || 'trophy';
      const facName = enemy.faction === 'syndicate' ? 'Syndicate' : enemy.faction === 'choir' ? 'Choir' : enemy.faction === 'navy' ? 'Free Fleet' : 'Concord';

      SB.openModal(`CRIPPLED WARSHIP HAIL // ${enemy.name.toUpperCase()}`, `
        <p style="font-size:12.5px;color:#cbd5e1;line-height:1.45;margin-bottom:10px;">
          Enemy drive thrusters are disabled (${enemy.hp}/${enemy.maxHp} Hull). How you treat a beaten crew says a lot about you, and your officers are watching.
        </p>
        <div class="kw-box" style="border-left-color:var(--red);margin-bottom:10px;"><strong>💥 Scuttle risk: ${this.boardingRisk(enemy, ch)}%</strong> — a cornered crew may blow their reactor. If they do, the salvage is lost and the blast hits your hull for about ${this.scuttleDamage(enemy)}. Lower it by boarding closer to 0 Hull, with Sgt. Rook or a Tactics officer aboard, or with Boarding Grapples. Sparing the crew is the safest option.</div>
        <button class="choice-btn ${ch === 'trophy' ? 'selected' : ''}" data-action="pick-boarding" data-choice="trophy">
          <strong style="color:var(--gold);">🪝 1. BREACH &amp; SEIZE TROPHY WEAPON</strong>
          <span style="font-size:11.5px;color:#cbd5e1;">Bolt <strong>${trophy.name}</strong> into your Flagship Deck + seize <strong>+1 ⛽ Hyper-Fuel</strong>. (${facName} Rep -5)</span>
        </button>
        <button class="choice-btn ${ch === 'mercy' ? 'selected' : ''}" data-action="pick-boarding" data-choice="mercy">
          <strong style="color:var(--emerald);">🕊️ 2. SPARE CREW &amp; DEPLOY TOW BEACON (MERCY)</strong>
          <span style="font-size:11.5px;color:#cbd5e1;"><strong>${facName}</strong> may remember this (allies aid you in Elite/Boss battles), <strong>+4% Morale</strong> &amp; <strong>+28 Credits</strong>.</span>
        </button>
        <button class="choice-btn ${ch === 'ruthless' ? 'selected' : ''}" data-action="pick-boarding" data-choice="ruthless">
          <strong style="color:var(--red);">💀 3. STRIP REACTOR CORE &amp; SCUTTLE HULL</strong>
          <span style="font-size:11.5px;color:#cbd5e1;">Plunder <strong>+48 Credits</strong>, <strong>+1 ⛽ Hyper-Fuel</strong> &amp; recover an encrypted <strong>Archive Log</strong>. (${facName} will remember this.)</span>
        </button>
        ${ch === 'trophy' ? `<div class="kw-box"><strong>Trophy Card Preview — ${trophy.name} (${trophy.cost}⚡):</strong> ${trophy.desc}</div>${SB.Data.renderKeywordBox(trophy.desc)}` : ''}
      `, `
        <button data-action="close-modal">← CANCEL</button>
        <button data-action="confirm-boarding" class="btn-gold">✅ EXECUTE PROTOCOL</button>
      `);
    },

    executeBoardingProtocol() {
      const enemy = this.enemies.find(e => e.uid === this.boardingTargetUid);
      if (!enemy) { SB.closeModal(); return; }
      const r = SB.run;
      const ch = this.boardingChoice || 'trophy';
      const bonusCr = r.subsystems.includes('boarding_clamps') ? 25 : 0;
      const milestoneQueue = [];

      SB.Audio.playSfx('airlock');
      /* v3.12: boarding can go wrong — the crew scuttles the ship, the prize is lost and the blast hits you */
      const risk = this.boardingRisk(enemy, ch);
      if (Math.random() * 100 < risk) {
        const blast = this.scuttleDamage(enemy);
        this.enemies = this.enemies.filter(e => e.uid !== enemy.uid);
        this.inspectedUid = null;
        document.getElementById('enemy-inspector').style.display = 'none';
        SB.closeModal();
        const px = this.player.x || 200, py = this.player.y || 300;
        this.spawnSparks(px + 120, py - 40, '#fb923c', 22);
        this.shake = Math.min(14, this.shake + 10);
        SB.Audio.playSfx('explode', 0.2);
        this.applyDamageToPlayer(blast, null, px + 120, py - 40);
        r.morale = Math.max(0, r.morale - 3);
        this.addPopup(px + 40, py - 70, '💥 THEY SCUTTLED IT — SALVAGE LOST', '#f97316');
        SB.saveAll();
        this.updateHUD();
        this.renderHand();
        if (r.hull <= 0) { this.checkBattleEnd(); return; }
        SB.openModal('BOARDING FAILED // REACTOR SCUTTLED', `
          <p style="font-size:12.5px;color:#fecdd3;line-height:1.5;">The ${enemy.name} crew set off their own reactor as your boarding party crossed. The blast tore the prize apart and hit your hull for <strong>${blast}</strong> (shields first). Morale -3%.</p>`,
          `<span></span><button data-action="close-modal" class="btn-cyan">ACKNOWLEDGE</button>`, { onClose: () => this.checkBattleEnd() });
        return;
      }
      if (ch === 'trophy') {
        r.deck.push(enemy.captureCard);
        r.fuel += 1;
        r.credits += bonusCr;
        this.modifyFactionRep(enemy.faction, -5);
        this.refreshDeckMounts();
      } else if (ch === 'mercy') {
        r.credits += 28 + bonusCr;
        r.morale = Math.min(100, r.morale + 4);
        this.modifyFactionRep(enemy.faction, 15);
        const m1 = this.modifyOfficerTrust('saba', 6);
        if (m1) milestoneQueue.push(m1);
      } else {
        r.credits += 48 + bonusCr;
        r.fuel += 1;
        this.modifyFactionRep(enemy.faction, -12);
        const m1 = this.modifyOfficerTrust('saba', -7);
        const m2 = this.modifyOfficerTrust('kael', 4);
        if (m1) milestoneQueue.push(m1);
        if (m2) milestoneQueue.push(m2);
        this.unlockBlackBoxLog(`LOG-0${SB.state.archive.unlockedLogs.length}: ${enemy.name}'s nav-core holds the Concord burn schedule for the next forty days.`);
      }

      this.enemies = this.enemies.filter(e => e.uid !== enemy.uid);
      this.inspectedUid = null;
      document.getElementById('enemy-inspector').style.display = 'none';
      SB.saveAll();
      SB.closeModal();
      this.updateHUD();
      this.renderHand();

      const finishAfterMilestones = () => { this.checkBattleEnd(); };
      if (milestoneQueue.length && SB.Cutscene && typeof SB.Cutscene.playTrigger === 'function') {
        const nextMilestone = (idx) => {
          if (idx >= milestoneQueue.length) { finishAfterMilestones(); return; }
          const ms = milestoneQueue[idx];
          SB.Cutscene.playTrigger(ms.hook, {
            crewId: ms.officer.id,
            officer: ms.officer,
            officerName: ms.officer.name,
            officerRole: ms.officer.role,
            run: r
          }, () => nextMilestone(idx + 1));
        };
        nextMilestone(0);
      } else {
        finishAfterMilestones();
      }
    },

    modifyOfficerTrust(crewId, delta) {
      const r = SB.run;
      if (!r || !Array.isArray(r.crew)) return null;
      const cid = cleanCid(crewId);
      const c = r.crew.find(x => cleanCid(x.id) === cid);
      if (!c) return null;
      const prev = c.cardState || 'normal';
      SB.applyTrustDelta(c, delta, r);
      c.cardState = c.trust >= 80 ? 'evolved' : c.trust <= 30 ? 'corrupted' : 'normal';
      if (prev !== 'evolved' && c.cardState === 'evolved') return { hook: 'crew_evolved', officer: c };
      if (prev !== 'corrupted' && c.cardState === 'corrupted') return { hook: 'crew_corrupted', officer: c };
      return null;
    },

    modifyFactionRep(faction, delta) {
      const r = SB.run;
      if (!r || !r.factions || !faction || faction === 'archon') return;
      r.factions[faction] = (r.factions[faction] || 0) + delta;
    },

    unlockBlackBoxLog(text) {
      if (!text) return;
      if (!SB.state.archive.unlockedLogs.includes(text)) {
        SB.state.archive.unlockedLogs.push(text);
        SB.saveAll();
      }
    },

    checkBattleEnd() {
      if (SB.run && SB.run.hull <= 0) { this.triggerDefeat(); return true; }
      if (this.enemies.length > 0) return false;

      this.busy = true;
      const r = SB.run;
      r.battlesWon = (r.battlesWon || 0) + 1;
      if (!Array.isArray(r.cleared)) r.cleared = [];
      if (r.curNodeId && !r.cleared.includes(r.curNodeId)) r.cleared.push(r.curNodeId);
      if (r.subsystems.includes('void_siphon')) r.hull = Math.min(r.maxHull, r.hull + 4);
      if (this.nodeType === 'elite') r.elitesWon = (r.elitesWon || 0) + 1;
      if (this.nodeType === 'boss') r.bossesWon = (r.bossesWon || 0) + 1;
      if ((this.nodeType === 'elite' || this.nodeType === 'boss') && SB.hasTx && SB.hasTx('tx_nanite')) r.hull = Math.min(r.maxHull, r.hull + 6);

      const baseCred = this.nodeType === 'boss' ? 95 : this.nodeType === 'elite' ? 55 : 28;
      const bonusCred = r.subsystems.includes('salvage_beacon') ? 18 : 0;
      const fuelDrop = this.nodeType === 'boss' ? (2 + (r.subsystems.includes('salvage_beacon') ? 1 : 0))
        : (this.nodeType === 'elite' || (r.subsystems.includes('fuel_scoop') && r.battlesWon % 3 === 0)) ? 1 : 0;

      this.salvage = {
        credits: baseCred + bonusCred + Math.floor(Math.random() * 9),
        creditsClaimed: false,
        fuel: fuelDrop,
        fuelClaimed: false,
        cards: SB.Data.draftRewardCards(r.shipId, (SB.hasTx && SB.hasTx('tx_salvage')) ? 4 : 3),
        officerCard: (typeof SB.Data.draftOfficerCard === 'function') ? SB.Data.draftOfficerCard(r) : null,
        newOfficerName: (() => {
          const nc = r.newOfficerPick && r.crew.find(c => c.id === r.newOfficerPick);
          r.newOfficerPick = null;
          return nc ? (nc.shortName || nc.name) : null;
        })(),
        cardClaimed: false,
        subsystems: (this.nodeType === 'elite' || this.nodeType === 'boss')
          ? SB.Data.draftSubsystems(r.subsystems, 2, this.nodeType === 'boss') : [],
        subsysClaimed: false,
        previewKind: null,
        previewId: null
      };
      r.activeEncounter = null;
      r.battleSave = { phase: 'salvage', params: { nodeType: this.nodeType, bgId: this.bgId }, salvage: this.salvage };
      SB.saveAll();
      this.showPhaseBanner('🏆 HOSTILE FLEET NEUTRALIZED', 'SALVAGE TELEMETRY LOCKED', '#34d399');
      setTimeout(() => this.openSalvageModal(), 520);
      return true;
    },

    openSalvageModal() {
      const s = this.salvage, r = SB.run;
      if (!s || !r) return;

      let previewHtml = `<div class="kw-box">Tap any drafted Card or Subsystem below to preview its mount hardpoint and keyword glossary before installing.</div>`;
      if (s.previewKind === 'card' && s.previewId) {
        const c = SB.Data.getCard(s.previewId, r);
        const img = SB.getImg(c.art);
        previewHtml = `
          <div class="card-box" style="margin-top:10px;border-color:var(--gold);">
            <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
              <img src="${img.src}" style="width:128px;height:78px;border-radius:7px;object-fit:cover;border:1px solid var(--border);">
              <div style="flex:1;min-width:200px;">
                <strong style="color:var(--gold);font-size:14px;">${c.name} (${c.cost}⚡ • ${c.type.toUpperCase()})</strong>
                <div style="font-size:11px;color:var(--cyan);margin:2px 0;">Hardpoint Socket: ${c.mount ? c.mount.replace('_', ' ').toUpperCase() + ' (BOLTS TO HULL)' : 'INTERNAL REACTOR BUS'}</div>
                <div style="font-size:12px;color:#e2e8f0;margin-top:4px;">${c.desc}</div>
              </div>
            </div>
            ${SB.Data.renderKeywordBox(c.desc)}
          </div>`;
      } else if (s.previewKind === 'subsys' && s.previewId) {
        const sub = SB.Data.SUBSYSTEMS[s.previewId];
        if (sub) {
          previewHtml = `
            <div class="card-box" style="margin-top:10px;border-color:var(--gold);">
              <strong style="color:var(--gold);font-size:14px;">${sub.icon} ${sub.name}</strong>
              <p style="font-size:12px;color:#e2e8f0;margin-top:4px;">${sub.desc}</p>
              ${SB.Data.renderKeywordBox(sub.desc)}
            </div>`;
        }
      }

      const cardsHtml = s.cardClaimed
        ? `<div class="pill ok">✅ ARMAMENT CARD INSTALLED</div>`
        : `<div class="pill-row">${s.cards.concat(s.officerCard ? [s.officerCard] : []).map(cid => {
            const c = SB.Data.getCard(cid, r);
            const sel = s.previewKind === 'card' && s.previewId === cid;
            const isOff = cid === s.officerCard;
            return `<button data-action="pick-salvage" data-kind="card" data-id="${cid}" class="${sel ? 'btn-gold' : ''}" ${isOff ? 'style="border-color:var(--emerald);"' : ''}>${isOff ? '👤 ' : ''}${c.name} (${c.cost}⚡)</button>`;
          }).join('')}</div>`;

      const subHtml = !s.subsystems.length ? '' : (s.subsysClaimed
        ? `<div class="pill ok" style="margin-top:8px;">✅ SUBSYSTEM INSTALLED</div>`
        : `<div style="margin-top:10px;"><strong style="font-size:11.5px;color:var(--cyan);">EXPERIMENTAL SUBSYSTEM SALVAGE (PICK 1):</strong>
           <div class="pill-row" style="margin-top:5px;">${s.subsystems.map(sub => {
             const sel = s.previewKind === 'subsys' && s.previewId === sub.id;
             return `<button data-action="pick-salvage" data-kind="subsys" data-id="${sub.id}" class="${sel ? 'btn-gold' : ''}">${sub.icon} ${sub.name}</button>`;
           }).join('')}</div></div>`);

      SB.openModal('SECTOR ENGAGEMENT VICTORY // SALVAGE TERMINAL', `
        <div class="pill-row" style="margin-bottom:10px;">
          ${s.creditsClaimed ? `<span class="pill ok">✅ +${s.credits} CR CLAIMED</span>` : `<button data-action="claim-credits" class="btn-emerald">💳 CLAIM +${s.credits} CREDITS</button>`}
          ${s.fuel > 0 ? (s.fuelClaimed ? `<span class="pill ok">✅ +${s.fuel} FUEL REFINED</span>` : `<button data-action="claim-fuel" class="btn-cyan">⛽ REFINE +${s.fuel} HYPER-FUEL</button>`) : ''}
        </div>
        <strong style="font-size:11.5px;color:var(--cyan);">FLAGSHIP ARMAMENT DRAFT (TAP TO PREVIEW, THEN CONFIRM — PICK 1):</strong>${s.officerCard && !s.cardClaimed ? `<span style="font-size:10.5px;color:#6ee7b7;margin-left:6px;">${s.newOfficerName ? `👤 = welcome-aboard pick: a card from ${s.newOfficerName}` : '👤 = a signature card from one of your officers'}</span>` : ''}
        <div style="margin-top:6px;">${cardsHtml}</div>
        ${subHtml}
        ${previewHtml}
      `, `
        ${s.previewId ? `<button data-action="cancel-salvage">✕ CLEAR PREVIEW</button><button data-action="confirm-salvage" class="btn-gold">✅ INSTALL SELECTED</button>` : '<span></span>'}
        <button data-action="finish-salvage" class="btn-cyan">🚀 UNDOCK TO CONVOY CHART →</button>
      `, { lockClose: true });
    },

    advanceAfterBattle() {
      const r = SB.run;
      this.active = false;
      SB.closeModal();
      if (!r) return;
      r.battleSave = null;

      if (this.nodeType === 'boss') {
        if (r.act < 3) {
          const clearedAct = r.act;
          r.act += 1;
          r.col = -1;
          r.curNodeId = null;
          r.purgeCol = -2;
          r.purgeWave = -0.18;
          r.activeEncounter = null;
          r.shipAlertReady = true;
          r.hull = Math.min(r.maxHull, r.hull + Math.round(r.maxHull * 0.25));
          r.fuel += 2;
          /* v3.4: Fresh, act-namespaced Star-Web — wipe previous act's cleared waypoints */
          r.visited = [];
          r.cleared = [];
          r.jumpsInAct = 0;
          r.awaySave = null;
          if (SB.ui) SB.ui.selNodeId = null;
          r.map = SB.buildActMap(r.act);
          SB.state.archive.bestAct = Math.max(SB.state.archive.bestAct || 1, r.act);

          const hook = r.act === 2 ? 'act_2_intro' : 'act_3_intro';
          const resolved = (SB.Cutscene && SB.Cutscene.resolveTrigger)
            ? SB.Cutscene.resolveTrigger(hook, { act: r.act, shipName: r.shipName, shipSprite: r.sprite, souls: r.souls, run: r })
            : null;
          const storyLog = resolved && resolved.cutscene && (resolved.cutscene.log || resolved.cutscene.unlockArchiveEntry);
          this.unlockBlackBoxLog(storyLog || (clearedAct === 1
            ? 'LOG-ACT1: Carrier OMEGA nav-core decoded — Solarius stellar instability was projected 14 years before evacuation.'
            : 'LOG-ACT2: The Ledger\'s files show the Consortium board ordered Dr. Varga silenced.'));
          SB.saveAll();

          const actTitle = (resolved && resolved.title)
            ? resolved.title.toUpperCase()
            : (r.act === 2 ? 'ACT II // TESSALY' : 'ACT III // THE BORDER GATE');
          const enterNextAct = () => SB.warpTo(`HYPERGATE BREACHED // ${actTitle}`, () => SB.showScreen('screen-convoy'), { shipSprite: r.sprite });

          if (typeof SB.playActCutscene === 'function') SB.playActCutscene(r.act, enterNextAct);
          else enterNextAct();
          return;
        } else {
          const slot = SB.state.slots[SB.state.activeSlot];
          slot.wins += 1;
          r._victoryEchoes = SB.awardEchoes ? SB.awardEchoes(r, true) : 0;
          this.unlockBlackBoxLog('LOG-GATE: Starbreaker\'s guns broken at the border gate. The sleepers crossed.');
          if (SB.Missions && typeof SB.Missions.openVictoryEpilogue === 'function') {
            SB.Missions.openVictoryEpilogue();
          } else {
            const soulsSaved = r.souls;
            const shipName = r.shipName;
            const shipSprite = r.sprite;
            const showEndModal = (res) => {
              const title = (res && res.title) || 'SOLARIUS EXODUS COMPLETE';
              const body = (res && res.epilogueText) || `${shipName} broke Starbreaker's guns and took <strong>${soulsSaved} sleepers</strong> through the border gate.`;
              SB.run = null;
              SB.openModal('THROUGH THE BORDER GATE // EXODUS VICTORY', `
                <h3 style="color:var(--gold);margin-bottom:8px;">${title}</h3>
                <p style="font-size:13px;line-height:1.5;color:#e2e8f0;">${body}</p>
              `, `<button data-action="defeat-reset" class="btn-gold">RETURN TO COMMAND PROFILES</button>`, { lockClose: true });
            };
            if (SB.Cutscene && typeof SB.Cutscene.playTrigger === 'function') {
              SB.Cutscene.playTrigger('ending', { run: r, shipName, shipSprite, souls: soulsSaved }, showEndModal);
            } else {
              showEndModal(null);
            }
          }
          return;
        }
      }
      SB.showScreen('screen-convoy');
    },

    triggerDefeat() {
      this.active = false;
      this.busy = false;
      SB.Audio.playSfx('explode');
      this.unlockBlackBoxLog(`LOG-LOOP-${SB.state.archive.loops}: Hull lost in Act ${SB.run ? SB.run.act : 1}. The archive keeps what you learned.`);
      const echoes = SB.awardEchoes ? SB.awardEchoes(SB.run, false) : 0;
      SB.state.archive.loops += 1;
      SB.run = null;
      SB.openModal('FLAGSHIP HULL BREACHED // TACHYON BLACK-BOX REWIND', `
        <p style="font-size:13px;line-height:1.5;color:#fecdd3;">
          Catastrophic reactor containment failure. Moments before disintegration, your Flagship's <strong>Legacy archive</strong> transmits all recovered archive logs back across the temporal horizon to Loop <strong>#${SB.state.archive.loops}</strong>.
        </p>
        ${echoes && SB.echoesLine ? SB.echoesLine(echoes) : ''}
      `, `<button data-action="defeat-reset" class="btn-gold">🔁 RE-EMERGE AT TITLE TERMINAL</button>`, { lockClose: true });
    },

    openPileModal(pile = 'deck') {
      if (SB.Data && SB.Data.syncStoryData) SB.Data.syncStoryData();
      if (typeof SB.syncCrewCardsAndArt === 'function') SB.syncCrewCardsAndArt();
      this.pileState = { pile, filter: 'all', inspectId: null };
      this.renderPileModal();
    },

    renderPileModal() {
      const r = SB.run;
      if (!r) return;
      const ps = this.pileState;
      let list = ps.pile === 'draw' ? this.drawPile.slice()
        : ps.pile === 'discard' ? this.discardPile.slice()
        : ps.pile === 'exhaust' ? this.exhaustPile.slice()
        : r.deck.slice();

      if (ps.pile === 'draw') {
        list.sort((a, b) => SB.Data.getCard(a, r).name.localeCompare(SB.Data.getCard(b, r).name));
      }

      const filtered = list.filter(cid => {
        if (ps.filter === 'all') return true;
        return SB.Data.getCard(cid, r).type === ps.filter;
      });

      let detail = '';
      if (ps.inspectId) {
        const ic = SB.Data.getCard(ps.inspectId, r);
        detail = `<div class="card-box" style="margin-bottom:10px;border-color:var(--gold);">
          <strong style="color:var(--gold);">${ic.name} (${ic.cost}⚡ • ${ic.type.toUpperCase()})</strong>
          <div style="font-size:11px;color:var(--cyan);margin-top:2px;">Hull Hardpoint: ${ic.mount ? ic.mount.replace('_', ' ').toUpperCase() : 'INTERNAL REACTOR'}</div>
          <div style="font-size:12px;margin-top:3px;">${ic.desc}</div>
          ${SB.Data.renderKeywordBox(ic.desc)}
        </div>`;
      }

      const tabs = ['all', 'weapon', 'system', 'module'].map(f =>
        `<button data-action="pile-filter" data-filter="${f}" class="${ps.filter === f ? 'btn-cyan' : ''}">${f.toUpperCase()}</button>`
      ).join('');

      const grid = filtered.length ? `<div class="grid-3" style="margin-top:10px;">${filtered.map(cid => {
        const c = SB.Data.getCard(cid, r);
        const img = SB.getImg(c.art);
        const mTag = c.mount ? ` • ${c.mount.replace('_turret', '').replace('_mount', '').replace('_bay', '').toUpperCase()}` : '';
        return `<div class="card-box" data-action="pile-inspect-card" data-id="${cid}" style="cursor:pointer;padding:9px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
            <strong style="font-size:12px;color:#f8fafc;">${c.name}</strong>
            <span class="pill" style="border-color:var(--cyan);">${c.cost}⚡</span>
          </div>
          <img src="${img.src}" style="width:100%;height:68px;object-fit:cover;border-radius:6px;margin-bottom:5px;">
          <div style="font-size:9.5px;color:var(--cyan);font-weight:700;margin-bottom:3px;">${c.type.toUpperCase()}${mTag}</div>
          <div style="font-size:11px;color:#cbd5e1;line-height:1.3;">${c.desc}</div>
        </div>`;
      }).join('')}</div>` : `<p style="font-size:12px;color:var(--muted);margin-top:12px;">No cards in this view.</p>`;

      const titleMap = { deck: 'FLAGSHIP MASTER DECK', draw: 'DRAW PILE (SORTED — ORDER HIDDEN)', discard: 'DISCARD PILE', exhaust: 'BURNED / SINGLE-USE PILE' };
      SB.openModal(`${titleMap[ps.pile] || 'CARDS'} (${filtered.length})`, `
        <div class="pill-row" style="margin-bottom:8px;">${tabs}</div>
        ${detail}
        ${grid}
      `);
    },

    updateHUD() {
      const r = SB.run;
      if (!r) return;
      document.getElementById('cb-hull').textContent = `❤️ ${r.hull}/${r.maxHull}`;
      document.getElementById('cb-cred').textContent = `💳 ${r.credits}`;
      document.getElementById('cb-convoy').textContent = `⛽ ${r.fuel} • 🧬 ${r.souls}`;
      document.getElementById('cb-sector').textContent = `ACT ${r.act}`;
      document.getElementById('cb-deck-btn').textContent = `📦 ${r.deck.length}`;
      document.getElementById('cb-energy').textContent = `⚡ ${this.energy}/${this.maxEnergy}`;
      document.getElementById('cb-draw-btn').textContent = `📥 ${this.drawPile.length}`;
      document.getElementById('cb-disc-btn').textContent = `♻️ ${this.discardPile.length}`;
      document.getElementById('cb-burn-btn').textContent = `🔥 ${this.exhaustPile.length}`;

      const endBtn = document.getElementById('cb-end-btn');
      endBtn.textContent = SB.ui.endTurnConfirm ? '⚡ END?' : 'END TURN';
      endBtn.className = SB.ui.endTurnConfirm ? 'btn-red' : 'btn-gold';

      const mech = document.getElementById('cb-mech-pill');
      if (r.shipId === 'sovereign' || this.squadron.length > 0) {
        mech.textContent = `🚀 ${this.squadron.length}/${this.maxBays}${this.wingFocus ? ' +' + this.wingFocus : ''}${this.player.autoCraftTurn > 0 ? ' 🏭' : ''}`;
        mech.setAttribute('data-tip-title', 'Carrier Squadron Bays');
        { const de = SB.lang === 'de'; const al = this.autoLaunchLines().join(' ').replace(/<[^>]+>/g, '');
        mech.setAttribute('data-tip-title', de ? '🛫 Flugdeck' : '🛫 Flight Deck');
        mech.setAttribute('data-tip', de ? `Flugkörper im Orbit: ${this.squadron.length}/${this.maxBays}.${this.wingFocus ? ` Staffelfokus +${this.wingFocus}.` : ''}${al ? ' ' + al : ''} Tippen für das Flugdeck.` : `Craft in orbit: ${this.squadron.length}/${this.maxBays}.${this.wingFocus ? ` Wing Focus +${this.wingFocus}.` : ''}${al ? ' ' + al : ''} Tap for the flight deck.`); }
      } else if (r.shipId === 'aeon' || this.stance !== 'neutral') {
        mech.textContent = `⚛️ ${this.stance.toUpperCase()}`;
        const stDef = this.stance === 'solar' ? SB.Data.KEYWORDS['Solar Flare']
          : this.stance === 'void' ? SB.Data.KEYWORDS['Void Shell']
          : this.stance === 'apex' ? SB.Data.KEYWORDS['Apex Singularity']
          : 'Neutral reactor geometry. Play Solar Ignition or Void Folding to shift stances.';
        mech.setAttribute('data-tip-title', `Horizon Stance: ${this.stance.toUpperCase()}`);
        mech.setAttribute('data-tip', stDef || '');
      } else if (this.player.evasion > 0) {
        mech.textContent = `👻 ${this.player.evasion}`;
        mech.setAttribute('data-tip-title', 'Optical Phase Evasion');
        mech.setAttribute('data-tip', SB.Data.KEYWORDS['Evasion']);
      } else {
        mech.textContent = `🛡 ${this.player.shield}${this.player.plating ? '  🔋' + this.player.plating : ''}`;
        mech.setAttribute('data-tip-title', 'Shields & Shield Regen');
        mech.setAttribute('data-tip', `Active Shields: ${this.player.shield} (absorbs hits this turn). Shield Regen: +${this.player.plating} Shields each turn end, then wears down by 1 (max ${this.platingMax()}).`);
      }

      /* COMPACT ICON-ONLY SUBSYSTEM & ACTIVE STATUS INDICATORS (HOVER OR CLICK FOR DETAILS) */
      const subRow = document.getElementById('cb-subsys-row');
      const pills = r.subsystems.map(sid => {
        const s = SB.Data.SUBSYSTEMS[sid];
        if (!s) return '';
        let safeDesc = s.desc.split('"').join('&quot;');
        if (sid === 'flight_uplink' && this.player.autoCraftTurn > 0) safeDesc += ' ' + this.autoLaunchLines().filter(l => l.startsWith('🏭')).join(' ').replace(/<[^>]+>/g, '');
        return `<span class="fx-ind" data-action="inspect-subsys" data-sub="${sid}" data-tip-title="${s.icon} ${s.name}" data-tip="${safeDesc}">${s.icon}</span>`;
      });
      /* v3.10.3: morale is always visible in battle, with its number */
      {
        const m = Math.round(r.morale);
        const st = this.moraleState(m);
        pills.push(`<span class="fx-ind ${st.cls}" data-action="inspect-kw" data-kw="Morale" data-tip-title="${st.icon} Morale ${m}% — ${st.label}" data-tip="${st.effect} ${SB.Data.KEYWORDS['Morale']}">${st.icon} ${m}%</span>`);
      }
      if (this.player.power) pills.push(`<span class="fx-ind buff" data-action="inspect-kw" data-kw="Power" data-val="${this.player.power}" data-tip-title="⚔ Power +${this.player.power}" data-tip="${SB.Data.KEYWORDS['Power']}">⚔+${this.player.power}</span>`);
      if (this.player.plating) pills.push(`<span class="fx-ind buff" data-action="inspect-kw" data-kw="Shield Regen" data-val="${this.player.plating}" data-tip-title="🔋 Shield Regen +${this.player.plating}" data-tip="${SB.Data.KEYWORDS['Shield Regen']}">🔋+${this.player.plating}</span>`);
      if (this.player.evasion) pills.push(`<span class="fx-ind buff" data-action="inspect-kw" data-kw="Evasion" data-val="${this.player.evasion}" data-tip-title="👻 Evasion (${this.player.evasion})" data-tip="${SB.Data.KEYWORDS['Evasion']}">👻${this.player.evasion}</span>`);
      if (this.player.thorns) pills.push(`<span class="fx-ind buff" data-action="inspect-kw" data-kw="Thorns" data-val="${this.player.thorns}" data-tip-title="🌵 Thorns ${this.player.thorns}" data-tip="${SB.Data.KEYWORDS['Thorns']}">🌵${this.player.thorns}</span>`);
      if (this.player.autoCraftTurn > 0) {
        const nx = this.craftLabel(this.nextAutoCraft());
        const de = SB.lang === 'de';
        pills.push(`<span class="fx-ind buff" data-action="inspect-class-mech" data-tip-title="${de ? '🏭 Fluggießerei aktiv' : '🏭 Flight Foundry active'}" data-tip="${de ? `Startet für den Rest dieses Kampfes zu Beginn jedes Zuges 1 Staffelflugkörper (Viper, dann Aegis, dann Bomber). Nächster Zug: ${nx}.` : `Launches 1 squadron craft at the start of every turn for the rest of this battle (Viper, then Aegis, then Bomber). Next turn: ${nx}.`}">🏭${nx.split(' ')[0]}</span>`);
      }
      if (this.wingFocus) pills.push(`<span class="fx-ind buff" data-action="inspect-kw" data-kw="Wing Focus" data-val="${this.wingFocus}" data-tip-title="🚀 Wing Focus +${this.wingFocus}" data-tip="${SB.Data.KEYWORDS['Wing Focus']}">🚀+${this.wingFocus}</span>`);
      if (this.player.exposed) pills.push(`<span class="fx-ind debuff" data-action="inspect-kw" data-kw="Exposed" data-val="${this.player.exposed}" data-tip-title="🎯 Exposed (${this.player.exposed})" data-tip="${SB.Data.KEYWORDS['Exposed']}">🎯${this.player.exposed}</span>`);
      if (this.player.jammed) pills.push(`<span class="fx-ind debuff" data-action="inspect-kw" data-kw="Jammed" data-val="${this.player.jammed}" data-tip-title="📵 Jammed (${this.player.jammed})" data-tip="${SB.Data.KEYWORDS['Jammed']}">📵${this.player.jammed}</span>`);
      this.enemies.forEach(e => {
        if (e.enginesCrippled && e.hp > 0) {
          pills.push(`<button class="pill ok pulse-alert" data-action="open-boarding" data-uid="${e.uid}" data-tip-title="🪝 Boarding Available!" data-tip="Enemy drives crippled! Click to seize their Trophy Weapon, offer Mercy for Faction Allies, or loot their Black Box.">🪝 BOARD</button>`);
        }
      });
      subRow.innerHTML = pills.join('');
      if (this.inspectedUid && this.isFriendlyInspect(this.inspectedUid)) this.renderFriendlyInspector(this.inspectedUid);
    },

    /* v3.14.0: compact effect lines for cards in hand (one effect per line, left-aligned so they stay readable when
       cards overlap). The full card text is still in the inspect pop-up. */
    _onceWord() { return SB.lang === 'de' ? 'Einmalig' : 'Single-use'; },

    /* v3.15: which craft the Flight Foundry launches next turn (it rotates Viper → Aegis → Bomber) */
    nextAutoCraft() { const types = ['viper', 'aegis', 'bomber']; return types[(this.turn + 1) % types.length]; },
    craftLabel(t) { return (SB.lang === 'de' ? { viper: '🛩 Viper-Jäger', aegis: '🛡 Aegis-Drohne', bomber: '💣 Ionenbomber' } : { viper: '🛩 Viper Fighter', aegis: '🛡 Aegis Drone', bomber: '💣 Ion Bomber' })[t] || t; },
    /* v3.15: one list of everything that launches craft automatically (shown in the status row, bay pill and flight deck panel) */
    /* v3.16: ONE flight deck panel (opened from the 🛫 subsystem, the 🚀 bay pill and the 🏭 icon):
       squadron in orbit, wing focus and every automatic launch. Replaces the old reactor/hardpoints panel. */
    openFlightDeck() {
      const de = SB.lang === 'de', T = (en, d) => de ? d : en;
      const sq = this.squadron.length ? this.squadron.map((c, i) => `<div class="aw-row">${T('Bay', 'Hangar')} ${i + 1}: ${this.craftLabel(c.type)}</div>`).join('') : `<div class="aw-row muted">${T('No craft in orbit.', 'Keine Flugkörper im Orbit.')}</div>`;
      const auto = this.autoLaunchLines();
      SB.openModal(`🛫 ${T('FLIGHT DECK', 'FLUGDECK')}`, `
        <div class="aw-detail" style="margin-top:0;">
          <div class="aw-grp ok" style="margin-top:0;">${T('Squadron in orbit', 'Staffel im Orbit')} (${this.squadron.length}/${this.maxBays})</div>
          ${sq}
          ${this.wingFocus ? `<div class="aw-row">${T('Wing Focus', 'Staffelfokus')} +${this.wingFocus}: ${T('every craft is stronger this battle', 'jeder Flugkörper ist in diesem Kampf stärker')}</div>` : ''}
          <div class="aw-grp ok">${T('Automatic launches', 'Automatische Starts')}</div>
          ${auto.length ? auto.map(l => `<div class="aw-row">${l}</div>`).join('') : `<div class="aw-row muted">${T('None this battle.', 'Keine in diesem Kampf.')}</div>`}
        </div>`);
    },
    autoLaunchLines() {
      const L = [];
      const r = SB.run;
      const de = SB.lang === 'de';
      if (r && r.subsystems.includes('flight_uplink')) L.push(de ? `🛫 Automatisches Flugdeck: startet in Zug 1 einen Viper-Jäger${this.turn > 1 ? ' (in diesem Kampf erledigt)' : ''}.` : `🛫 Automated Flight Deck: launches 1 Viper Fighter on turn 1${this.turn > 1 ? ' (done this battle)' : ''}.`);
      if (this.player.autoCraftTurn > 0) L.push(de ? `🏭 Fluggießerei: startet zu Beginn jedes Zuges 1 Flugkörper. Nächster Zug: <strong>${this.craftLabel(this.nextAutoCraft())}</strong>.` : `🏭 Flight Foundry: launches 1 craft at the start of every turn. Next turn: <strong>${this.craftLabel(this.nextAutoCraft())}</strong>.`);
      return L;
    },

    /* v3.14: up to three big effect icons down the card's left edge, the part that stays visible when cards overlap */
    fxIcons(card, dynDmg, dynShd) {
      const fx = card.fx || {};
      const T = [];
      const all = /ALL enemies|AoE|ALLE Feinde|Flächen/i.test(card.desc || '');
      if (fx.dmg !== undefined) { const d = dynDmg !== null && dynDmg !== undefined ? dynDmg : fx.dmg; T.push(`⚔${d}${fx.hits > 1 ? '×' + fx.hits : ''}${all ? '✷' : ''}`); }
      if (fx.shield !== undefined) { const sh = dynShd !== null && dynShd !== undefined ? dynShd : fx.shield; T.push(`🛡${sh}`); }
      if (fx.heal) T.push(`✚${fx.heal}`);
      if (fx.draw) T.push(`🃏${fx.draw}`);
      if (fx.energy) T.push(`⚡${fx.energy}`);
      if (fx.burn) T.push(`🔥${fx.burn}`);
      if (fx.exposed) T.push(`🎯${fx.exposed}`);
      if (fx.jammed) T.push(`📡${fx.jammed}`);
      if (fx.evasion) T.push(`💨${fx.evasion}`);
      if (fx.plating) T.push(`♻${fx.plating}`);
      if (fx.launch) T.push(`🛫${Array.isArray(fx.launch) ? fx.launch.length : 1}`);
      if (fx.power) T.push(`💪${fx.power}`);
      if (fx.nextShield) T.push(`🛡${fx.nextShield}›`);
      const once = fx.exhaust ? `<span class="fx-once" title="${this._onceWord()}">1×</span>` : '';
      if (!T.length && !once) return '';
      return `<div class="fx-icons">${T.slice(0, 3).map(t => `<span>${t}</span>`).join('')}${once}</div>`;
    },

    shortFx(card, dynDmg, dynShd) {
      const de = SB.lang === 'de';
      const W = de
        ? { dmg: 'Schaden', all: 'alle', hull: 'Rumpf', draw: 'ziehe', exposed: 'Entblößt', jam: 'Gestört', burn: 'Brand', regen: 'Schildregen.', evade: 'Ausweichen',
            cleanse: 'Debuffs weg', craft: 'Staffel', wing: 'Staffel feuert', cripple: 'Antrieb lähmen', power: 'Kraft', morale: 'Moral', breakS: 'Schilde brechen',
            next: 'nächste Runde', once: 'Einmalig', thorns: 'Dornen', overheat: '+Überhitzung', perCard: '/Karte', perCraft: '/Staffel', bays: 'Hangarplätze',
            focus: 'Staffelfokus', keepE: '⚡ behalten', returns: 'kehrt zurück', ifExposed: 'wenn Entblößt', solar: 'Sonnenflare', voidS: 'Leerschale', apex: 'Apex', exitS: 'Haltung verlassen',
            dmgEqS: 'Schaden = Schilde', dblS: 'Schilde ×2', dblBurn: 'Brand ×2', flip: 'Haltung wechseln', recall: 'Staffel zurück', dart: 'Dart/Runde', craftTurn: 'Staffel/Runde' }
        : { dmg: 'dmg', all: 'all', hull: 'Hull', draw: 'Draw', exposed: 'Exposed', jam: 'Jammed', burn: 'Burn', regen: 'Regen', evade: 'Evasion',
            cleanse: 'Clear debuffs', craft: 'craft', wing: 'Wing fires', cripple: 'Cripple engines', power: 'Power', morale: 'Morale', breakS: 'Break shields',
            next: 'next turn', once: 'Single-use', thorns: 'Thorns', overheat: '+Overheat', perCard: '/card', perCraft: '/craft', bays: 'bays',
            focus: 'Wing Focus', keepE: 'Keep ⚡', returns: 'Returns', ifExposed: 'if Exposed', solar: 'Solar Flare', voidS: 'Void Shell', apex: 'Apex', exitS: 'Exit stance',
            dmgEqS: 'Dmg = Shields', dblS: 'Shields ×2', dblBurn: 'Burn ×2', flip: 'Flip stance', recall: 'Recall craft', dart: 'Dart/turn', craftTurn: 'Craft/turn' };
      const fx = card.fx || {};
      const L = [];
      const allEnemies = /ALL enemies|AoE|ALLE Feinde|Flächen/i.test(card.desc || '');
      if (fx.stripShield) L.push(W.breakS);
      if (fx.dmg !== undefined) {
        const d = dynDmg !== null && dynDmg !== undefined ? dynDmg : fx.dmg;
        L.push(`${d}${fx.hits > 1 ? '×' + fx.hits : ''} ${W.dmg}${allEnemies ? ' (' + W.all + ')' : ''}${fx.perCardPlayed ? ' +' + fx.perCardPlayed + W.perCard : ''}${fx.perCraftDmg ? ' +' + fx.perCraftDmg + W.perCraft : ''}`);
      }
      if (fx.powerMult) L.push(`${W.power} ×${fx.powerMult}`);
      if (fx.exposed) L.push(`${fx.exposed} ${W.exposed}`);
      if (fx.jammed) L.push(`${fx.jammed} ${W.jam}`);
      if (fx.burn) L.push(`${fx.burn} ${W.burn}`);
      if (fx.crippleEngines) L.push(W.cripple);
      if (fx.shield !== undefined) {
        const sh = dynShd !== null && dynShd !== undefined ? dynShd : fx.shield;
        L.push(`+${sh} 🛡${fx.perCraftShield ? ' +' + fx.perCraftShield + W.perCraft : ''}`);
      }
      if (fx.nextShield) L.push(`+${fx.nextShield} 🛡 ${W.next}`);
      if (fx.plating) L.push(`+${fx.plating} ${W.regen}`);
      if (fx.evasion) L.push(`+${fx.evasion} ${W.evade}`);
      if (fx.heal) L.push(`+${fx.heal} ${W.hull}`);
      if (fx.selfHp) L.push(`-${fx.selfHp} ${W.hull}`);
      if (fx.energy) L.push(`+${fx.energy}⚡`);
      if (fx.energyOnExposed) L.push(`+${fx.energyOnExposed}⚡ ${W.ifExposed}`);
      if (fx.draw) L.push(`${W.draw} ${fx.draw}`);
      if (fx.cleanse) L.push(W.cleanse);
      if (fx.launch) L.push(`+${Array.isArray(fx.launch) ? fx.launch.length : 1} ${W.craft}`);
      if (fx.triggerWing) L.push(W.wing);
      if (fx.wingFocus) L.push(`+${fx.wingFocus} ${W.focus}`);
      if (fx.maxBays) L.push(`+${fx.maxBays} ${W.bays}`);
      if (fx.autoCraftTurn) L.push(W.craftTurn);
      if (fx.turnDart) L.push(W.dart);
      if (fx.addHand) L.push(`+${Array.isArray(fx.addHand) ? fx.addHand.length : 1} Dart`);
      if (fx.power) L.push(`+${fx.power} ${W.power}`);
      if (fx.thorns) L.push(`${fx.thorns} ${W.thorns}`);
      if (fx.retainEnergy) L.push(W.keepE);
      if (fx.returnOnStance) L.push(W.returns);
      if (fx.credits) L.push(`+${fx.credits}¢`);
      if (fx.morale) L.push(`+${fx.morale}% ${W.morale}`);
      const SP = { shield_slam: W.dmgEqS, double_shield: W.dblS, double_burn: W.dblBurn, flip_stance: W.flip, recall_craft: W.recall, exit_draw2: W.exitS,
                   evasion_double: '×2 ' + W.evade, burn_refund: '+⚡ ' + W.burn, bomber_debuff: W.exposed + '+', void_jam: W.jam + ' (' + W.voidS + ')' };
      if (fx.special && SP[fx.special]) L.push(SP[fx.special]);
      const ST = { solar: W.solar, void: W.voidS, apex: W.apex, neutral: W.exitS };
      if (fx.stance && ST[fx.stance]) L.push('→ ' + ST[fx.stance]);
      if (fx.addDiscard) L.push(W.overheat);
      if (fx.exhaust) L.push(W.once);
      return L.length ? L : null;
    },

    renderHand() {
      const dock = document.getElementById('zone4-hand');
      const r = SB.run;
      if (!dock || !r) return;
      this.hoveredCardIdx = -1;
      const n = this.hand.length;
      const vw = dock.clientWidth || window.innerWidth;
      const cardW = Math.min(118, Math.max(92, Math.floor((vw - 18) / Math.max(3.2, n * 0.72))));
      /* v3.14: leave room for the outer cards' tilt so the leftmost cost badge is never cut off by the screen edge */
      const tiltPad = Math.round(cardW * 0.16) + 6;
      const maxSpan = Math.max(0, Math.min(vw - cardW - tiltPad * 2, (n - 1) * (cardW * 0.82)));
      const startX = Math.max(tiltPad, (vw - cardW) / 2 - maxSpan / 2);
      const stepX = n > 1 ? maxSpan / (n - 1) : 0;

      dock.innerHTML = this.hand.map((cid, idx) => {
        const card = SB.Data.getCard(cid, r);
        const cost = this.effectiveCost(card);
        const check = this.isCardPlayable(card);
        const playable = check.ok;

        const mid = (n - 1) / 2;
        const off = idx - mid;
        const rot = n > 1 ? off * Math.min(3.2, 14 / n) : 0;
        const arcY = Math.abs(off) * Math.min(4.5, 16 / Math.max(1, n));
        const left = Math.round(startX + idx * stepX);
        const img = SB.getImg(card.art);

        const dynDmg = this.previewCardDamage(card, null, 'core');
        const dynShd = this.previewCardShield(card);
        let desc = card.desc;
        if (dynDmg !== null && card.fx.dmg !== undefined) desc = desc.replace(/\b\d+(\s+)(damage|dmg|Schaden)/i, (m, sp, w) => `${dynDmg}${sp}${w}`);
        if (dynShd !== null && card.fx.shield !== undefined) desc = desc.replace(/\+\d+(\s+)(Shields|Schilde)/i, (m, sp, w) => `+${dynShd}${sp}${w}`);

        const shortLines = this.shortFx(card, dynDmg, dynShd);
        const mountShort = card.mount === 'dorsal_turret' ? '▲ DORSAL'
          : card.mount === 'ventral_turret' ? '▼ VENTRAL'
          : card.mount === 'dual_turret' ? '⇅ DUAL'
          : card.mount === 'spinal_mount' ? '⚡ SPINAL'
          : card.mount === 'torpedo_bay' ? '🚀 TORP'
          : card.mount === 'hangar_bay' ? '🛫 BAY'
          : '';

        const orbColor = !playable && check.kind === 'cost' ? '#e11d48' : (cost < card.cost ? '#10b981' : '#0284c7');
        const typeLabel = !playable && check.reason
          ? `<span style="color:#fda4af;">⚠ ${check.reason}</span>`
          : `${card.type}${mountShort ? ' • ' + mountShort : ''}`;

        return `<div class="hand-card ${playable ? '' : 'unplayable'}" data-hidx="${idx}"
          style="width:${cardW}px;left:${left}px;top:${6 + Math.round(arcY)}px;z-index:${10 + idx};transform:rotate(${rot.toFixed(1)}deg);"
          data-rot="${rot.toFixed(1)}">
          <div class="hand-card-inner" style="${playable ? 'opacity:1;' : 'opacity:0.48;filter:saturate(0.45);'}">
            <span class="card-cost" style="background:${orbColor};">${cost}</span>
            <div class="card-hdr">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1 1 auto;min-width:0;">${card.name}</span>
            </div>
            <div class="card-art-wrap">
              <img class="card-art" src="${img.src}" alt="${card.name}" draggable="false">
              ${this.fxIcons(card, dynDmg, dynShd)}
            </div>
            <div class="card-type">${typeLabel}</div>
            ${shortLines ? `<div class="card-fx">${shortLines.filter(t => t !== this._onceWord()).join(' • ')}</div>` : `<div class="card-desc">${desc}</div>`}
          </div>
        </div>`;
      }).join('');

      dock.querySelectorAll('.hand-card').forEach(el => {
        const idx = +el.getAttribute('data-hidx');
        el.addEventListener('pointerenter', (e) => {
          if (e.pointerType === 'mouse' && !this.drag.active) this.liftCard(el, idx, true);
        });
        el.addEventListener('pointerleave', (e) => {
          if (e.pointerType === 'mouse' && !this.drag.active) this.liftCard(el, idx, false);
        });
        el.addEventListener('pointerdown', (e) => this.onCardPointerDown(e, el, idx));
      });
    },

    /* STATIONARY-WRAPPER HOVER LIFT: OUTER HITBOX STAYS ANCHORED SO HOVER TOOLTIPS NEVER FLICKER */
    liftCard(el, idx, up) {
      if (!el) return;
      const inner = el.querySelector('.hand-card-inner') || el;
      const tip = document.getElementById('arena-tooltip');
      const rot = parseFloat(el.getAttribute('data-rot') || '0');
      if (up) {
        if (typeof SB.hideTip === 'function') SB.hideTip();
        this.hoveredCardIdx = idx;
        el.classList.add('lifted');
        inner.style.transform = `rotate(${-rot}deg) translateY(-56px) scale(1.19)`;
        const card = SB.Data.getCard(this.hand[idx], SB.run);
        this.activeCardMount = card.mount || null;
        const check = this.isCardPlayable(card);
        const kws = SB.Data.extractKeywords(card.desc, card);
        const lockWarn = !check.ok ? ` <span style="color:#fda4af;font-weight:800;">[LOCKED: ${check.reason}]</span>` : '';
        tip.innerHTML = `<div><strong style="color:var(--gold);">${card.name} (${this.effectiveCost(card)}⚡)</strong>${lockWarn} — ${card.desc}</div>` +
          (kws.length ? `<div style="color:#7dd3fc;margin-top:4px;padding-top:4px;border-top:1px solid rgba(56,189,248,0.22);font-size:10.5px;">${kws.map(k => `<strong style="color:#fef08a;">${k.term}:</strong> ${k.def}`).join(' • ')}</div>` : '');
        tip.style.display = 'block';
      } else {
        el.classList.remove('lifted');
        inner.style.transform = '';
        if (!this.drag.active && this.hoveredCardIdx === idx) {
          this.hoveredCardIdx = -1;
          this.activeCardMount = null;
          tip.style.display = 'none';
        }
      }
    },

    onCardPointerDown(e, el, idx) {
      if (this.busy || !this.active) return;
      SB.Audio.unlock();
      const inner = el.querySelector('.hand-card-inner') || el;
      const rot = parseFloat(el.getAttribute('data-rot') || '0');
      const card = SB.Data.getCard(this.hand[idx], SB.run);
      const check = this.isCardPlayable(card);
      if (!check.ok) {
        SB.Audio.playSfx('ui');
        this.liftCard(el, idx, true);
        this.addPopup(this.player._cx || 175, (this.player._cy || 175) - 34, check.kind === 'cost' ? `NEED ${this.effectiveCost(card)}⚡ ENERGY` : check.reason, '#f43f5e');
        setTimeout(() => { if (!this.drag.active) this.liftCard(el, idx, false); }, 1100);
        return;
      }

      el.setPointerCapture(e.pointerId);
      this.drag = { active: true, idx, startX: e.clientX, startY: e.clientY, curX: e.clientX, curY: e.clientY, el, moved: false };
      this.activeCardMount = card.mount || null;
      this.liftCard(el, idx, true);

      const onMove = (ev) => {
        if (!this.drag.active) return;
        this.drag.curX = ev.clientX; this.drag.curY = ev.clientY;
        const dy = this.drag.startY - ev.clientY;
        if (Math.hypot(ev.clientX - this.drag.startX, dy) > 14) this.drag.moved = true;

        const cv = document.getElementById('arena-canvas');
        const rect = cv.getBoundingClientRect();
        const ax = ev.clientX - rect.left, ay = ev.clientY - rect.top;

        if (dy > 34) {
          if (card.target === 'enemy') {
            inner.style.transform = `rotate(${-rot}deg) translateY(-44px) scale(1.12)`;
            this.aim = { active: true, x: ax, y: ay, lockEnemyUid: null, lockZone: 'core', cardIdx: idx, startX: el.getBoundingClientRect().left + el.offsetWidth / 2 - rect.left, startY: rect.height - 6 };
            const hit = this.hitTestEnemyAndZone(ax, ay);
            if (hit) {
              this.aim.lockEnemyUid = hit.enemy.uid;
              this.aim.lockZone = hit.zone;
              const est = this.previewCardDamage(card, hit.enemy, hit.zone);
              const tip = document.getElementById('arena-tooltip');
              const zNote = hit.zone === 'weapons'
                ? (hit.enemy.weaponsJammedTurn
                    ? '🎯 WEAPONS (85% DMG • ALREADY JAMMED THIS TURN)'
                    : '🎯 WEAPONS (85% DMG + JAM: -25% NEXT ATTACK)')
                : hit.zone === 'engines' ? '🪝 ENGINES (60% DMG • CRIPPLES BELOW 12% HULL)' : '💥 CORE (100% HULL DMG)';
              tip.innerHTML = `<strong style="color:var(--gold);">LOCK: ${hit.enemy.name}</strong> • ${zNote}${est !== null ? ` • <strong style="color:var(--emerald);">FINAL DMG: ${est}</strong>` : ''}`;
              tip.style.display = 'block';
            }
          } else {
            const dx = ev.clientX - this.drag.startX;
            inner.style.transform = `rotate(${-rot}deg) translate(${dx}px, ${-dy}px) scale(1.12)`;
            this.aim = { active: true, deployLine: true, ready: ay < rect.height - 26, cardIdx: idx };
          }
        } else {
          this.aim = { active: false };
          inner.style.transform = `rotate(${-rot}deg) translateY(-56px) scale(1.19)`;
        }
      };

      const onEnd = () => {
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onEnd);
        el.removeEventListener('pointercancel', onEnd);
        const aimSnap = Object.assign({}, this.aim);
        this.drag.active = false;
        this.aim = { active: false };
        document.getElementById('arena-tooltip').style.display = 'none';

        if (card.target === 'enemy' && aimSnap.active && aimSnap.lockEnemyUid) {
          const target = this.enemies.find(x => x.uid === aimSnap.lockEnemyUid);
          if (target) { this.playHandCard(idx, target, aimSnap.lockZone || 'core'); return; }
        } else if (card.target !== 'enemy' && aimSnap.active && aimSnap.ready) {
          this.playHandCard(idx, null, 'core'); return;
        }
        this.activeCardMount = null;
        this.hoveredCardIdx = -1;
        this.liftCard(el, idx, false);
      };

      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', onEnd);
      el.addEventListener('pointercancel', onEnd);
    },

    bindArenaEvents() {
      const cv = document.getElementById('arena-canvas');
      if (cv._sbBound) return;
      cv._sbBound = true;

      /* Live Mouse-Hover Explanations Over Enemy Warships & Player Flagship on Canvas */
      cv.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || this.drag.active || this.hoveredCardIdx >= 0) return;
        const tip = document.getElementById('arena-tooltip');
        const rect = cv.getBoundingClientRect();
        const ax = e.clientX - rect.left, ay = e.clientY - rect.top;
        const hit = this.hitTestEnemyAndZone(ax, ay);
        if (hit) {
          const en = hit.enemy;
          const mv = this.getEnemyCurrentMove(en);
          const dmg = mv.dmg ? this.calcEnemyHitDmg(en, mv.dmg) : 0;
          const intentStr = mv.intent === 'spawn' ? `Opens hangar bay to launch 1 autonomous drone`
            : mv.dmg ? `Next Intent: <strong>${mv.name}</strong> for <strong>${dmg}${mv.hits > 1 ? ' × ' + mv.hits : ''} damage</strong>${mv.shield ? ` + ${mv.shield} Shields` : ''}`
            : `Next Intent: <strong>${mv.name}</strong>${mv.shield || mv.allyShield ? ` (+${mv.shield || mv.allyShield} Shields)` : ''}`;
          const fxNotes = [];
          if (en.shield > 0) fxNotes.push(`🛡 Shields ${en.shield}: Absorbs incoming damage this turn`);
          if (en.power > 0) fxNotes.push(`⚔ Power +${en.power}: Deals +${en.power} damage per hit`);
          if (en.exposed > 0) fxNotes.push(`🎯 Exposed ${en.exposed}: Takes +50% weapon damage`);
          if (en.jammed > 0) fxNotes.push(`📵 Jammed ${en.jammed}: Deals 25% less weapon damage`);
          if (en.burn > 0) fxNotes.push(`🔥 Plasma Burn ${en.burn}: Takes ${en.burn} direct Hull damage at start of turn`);
          if (en.enginesCrippled) fxNotes.push(`🪝 Engines Crippled: Click ship to Board & Capture Trophy Weapon!`);
          tip.innerHTML = `<div><strong style="color:var(--gold);">${en.name}</strong> (${en.hp}/${en.maxHp} Hull) — ${intentStr}</div>` +
            (fxNotes.length ? `<div style="color:#7dd3fc;margin-top:3px;font-size:10.5px;">${fxNotes.join(' • ')}</div>` : '');
          tip.style.display = 'block';
          cv.style.cursor = en.enginesCrippled ? 'pointer' : 'help';
          return;
        }

        /* Hover over Player 3km Flagship */
        const r = SB.run;
        if (r && this.player._cx && Math.abs(ax - this.player._cx) <= (this.player._w || 220) * 0.48 && Math.abs(ay - this.player._cy) <= (this.player._h || 120) * 0.46) {
          const pNotes = [
            `❤️ Hull ${r.hull}/${r.maxHull}`,
            this.player.shield ? `🛡 Shields ${this.player.shield} (absorbs hits)` : '',
            this.player.plating ? `🔋 Shield Regen +${this.player.plating} (+${this.player.plating} Shields/turn)` : '',
            this.player.power ? `⚔ Power +${this.player.power} (+${this.player.power} dmg/hit)` : '',
            this.player.evasion ? `👻 Evasion ${this.player.evasion} (dodges next hit)` : '',
            this.player.exposed ? `🎯 Exposed ${this.player.exposed} (+50% dmg taken)` : '',
            this.player.jammed ? `📵 Jammed ${this.player.jammed} (-25% weapon dmg)` : ''
          ].filter(Boolean).join(' • ');
          tip.innerHTML = `<strong style="color:var(--cyan);">${r.shipName}</strong> — ${pNotes}`;
          tip.style.display = 'block';
          cv.style.cursor = 'help';
          return;
        }

        cv.style.cursor = 'default';
        if (this.hoveredCardIdx < 0 && !this.drag.active) tip.style.display = 'none';
      });

      cv.addEventListener('pointerleave', () => {
        if (this.hoveredCardIdx < 0 && !this.drag.active) {
          document.getElementById('arena-tooltip').style.display = 'none';
        }
      });

      cv.addEventListener('click', (e) => {
        if (this.drag.active) return;
        const rect = cv.getBoundingClientRect();
        const hit = this.hitTestEnemyAndZone(e.clientX - rect.left, e.clientY - rect.top);
        if (hit) {
          SB.Audio.playSfx('ui');
          if (hit.enemy.enginesCrippled) { this.openBoardingModal(hit.enemy.uid); return; }
          this.inspectedUid = (this.inspectedUid === hit.enemy.uid) ? null : hit.enemy.uid;
          if (this.inspectedUid) this.renderEnemyInspector(hit.enemy.uid);
          else document.getElementById('enemy-inspector').style.display = 'none';
        } else {
          /* v3.10.3: your own ship and your squadron craft get the same info panel as enemies */
          const ax = e.clientX - rect.left, ay = e.clientY - rect.top;
          const ci = this.squadron.findIndex(c => c._x != null && Math.hypot(ax - c._x, ay - c._y) <= 26);
          const onPlayer = this.player._cx && Math.abs(ax - this.player._cx) <= (this.player._w || 220) * 0.48 && Math.abs(ay - this.player._cy) <= (this.player._h || 120) * 0.46;
          const want = ci >= 0 ? 'craft:' + ci : onPlayer ? 'player' : null;
          if (want) SB.Audio.playSfx('ui');
          this.inspectedUid = (want && this.inspectedUid !== want) ? want : null;
          if (this.inspectedUid) this.renderEnemyInspector(this.inspectedUid);
          else document.getElementById('enemy-inspector').style.display = 'none';
        }
      });
    },

    isFriendlyInspect(uid) { return uid === 'player' || String(uid).indexOf('craft:') === 0; },

    moraleState(m) {
      const de = SB.lang === 'de';
      if (m >= 75) return { icon: '★', label: de ? 'Begeistert' : 'Inspired', cls: 'buff', effect: de ? 'Begeistert (ab 75 %): Du ziehst zu Beginn jedes Kampfes +1 Karte.' : 'Inspired (75%+): you draw +1 extra card at the start of every battle.' };
      if (m <= 30) return { icon: '⚠', label: de ? 'Erschüttert' : 'Shaken', cls: 'debuff', effect: de ? 'Erschüttert (30 % oder weniger): Du beginnst jeden Kampf mit 1 ⚡ Energie weniger.' : 'Shaken (30% or less): you start every battle with 1 less ⚡ Energy.' };
      return { icon: '⚖️', label: de ? 'Stabil' : 'Steady', cls: '', effect: de ? 'Stabil: kein Bonus, keine Strafe. Ab 75 % ist die Crew Begeistert (+1 Karte pro Kampf); bei 30 % oder weniger Erschüttert (-1⚡ in Zug 1).' : `Steady: no bonus or penalty. Reach 75% for Inspired (+1 card each battle); at 30% or less the crew is Shaken (-1⚡ on turn 1).` };
    },

    statusLine(icon, kw, label, detail, val, bad) {
      return `<div data-action="inspect-kw" data-kw="${kw}"${val != null ? ` data-val="${val}"` : ''} style="cursor:pointer;display:flex;gap:7px;align-items:flex-start;padding:3px 0;border-top:1px solid rgba(148,163,184,0.15);">
        <span style="font-size:15px;line-height:1.1;min-width:20px;text-align:center;">${icon}</span>
        <span style="font-size:11.5px;line-height:1.35;"><strong style="color:${bad ? '#fda4af' : '#a7f3d0'};">${label}</strong> — <span style="color:#cbd5e1;">${detail}</span></span></div>`;
    },

    iconLegendHtml() {
      const G = (SB.Data.GLOSSARY || []).find(g => /Battle Icons/.test(g.title));
      if (!G) return '';
      return `<details style="margin-top:10px;"><summary style="cursor:pointer;font-weight:800;color:var(--gold);font-size:12.5px;">🔣 ALL BATTLE ICONS</summary>
        ${Object.entries(G.items).map(([k, v]) => `<div class="kw-box"><strong style="color:var(--cyan);">${k}</strong> — ${v}</div>`).join('')}</details>`;
    },

    renderFriendlyInspector(uid) {
      const box = document.getElementById('enemy-inspector');
      const r = SB.run;
      if (!box || !r) return;
      const p = this.player;
      let html = '';
      if (uid === 'player') {
        const st = this.moraleState(Math.round(r.morale));
        const lines = [];
        if (p.shield) lines.push(this.statusLine('🛡', 'Shields', `Shields ${p.shield}`, 'absorbs damage before Hull until your next turn starts.', p.shield));
        if (p.plating) lines.push(this.statusLine('🔋', 'Shield Regen', `Shield Regen +${p.plating}`, `+${p.plating} Shields at the end of your turn, then wears down by 1${this.platingFloor() ? ` (never below ${this.platingFloor()} built-in)` : ''}. Max ${this.platingMax()}.`, p.plating));
        if (p.power) lines.push(this.statusLine('⚔', 'Power', `Power +${p.power}`, `every weapon hit deals +${p.power} damage this fight.`, p.power));
        if (p.evasion) lines.push(this.statusLine('👻', 'Evasion', `Evasion ${p.evasion}`, `dodges the next ${p.evasion > 1 ? p.evasion + ' hits' : 'hit'}; fades when your turn starts.`, p.evasion));
        if (p.thorns) lines.push(this.statusLine('🌵', 'Thorns', `Thorns ${p.thorns}`, `enemies that hit you take ${p.thorns} damage back.`, p.thorns));
        if (p.exposed) lines.push(this.statusLine('🎯', 'Exposed', `Exposed ${p.exposed}`, 'you take +50% weapon damage. Counts down each turn.', p.exposed, true));
        if (p.jammed) lines.push(this.statusLine('📵', 'Jammed', `Jammed ${p.jammed}`, 'your weapons deal 25% less damage. Counts down each turn.', p.jammed, true));
        if (p.burn) lines.push(this.statusLine('🔥', 'Plasma Burn', `Burn ${p.burn}`, `you take ${p.burn} Hull damage next turn, then it drops by 1.`, p.burn, true));
        if (this.stance && this.stance !== 'neutral') lines.push(this.statusLine('⚛️', this.stance === 'solar' ? 'Solar Flare' : this.stance === 'void' ? 'Void Shell' : 'Apex Singularity', `Stance: ${this.stance.toUpperCase()}`, 'tap for what this stance does.'));
        if (this.squadron.length || r.shipId === 'sovereign') lines.push(this.statusLine('🚀', 'Wing Focus', `Squadron ${this.squadron.length}/${this.maxBays}${this.wingFocus ? ` • Wing Focus +${this.wingFocus}` : ''}`, 'your carrier craft act at the end of your turn. Tap a craft for details.', this.wingFocus || null));
        lines.push(this.statusLine(st.icon, 'Morale', `Morale ${Math.round(r.morale)}% — ${st.label}`, st.effect.replace(/^[A-Za-z]+( \([^)]*\))?: /, ''), null, st.cls === 'debuff'));
        html = `
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="color:#a7f3d0;font-size:12.5px;">${r.shipName}</strong><span class="pill ok" style="font-size:9.5px;">YOUR FLAGSHIP</span>
          </div>
          <div style="font-size:11.5px;color:#e2e8f0;margin:4px 0 2px;">❤️ Hull <strong>${r.hull}/${r.maxHull}</strong> • 🛡 <strong>${p.shield}</strong> • ⚡ <strong>${this.energy}/${this.maxEnergy}</strong></div>
          ${lines.join('')}
          <div style="font-size:10px;color:#94a3b8;margin-top:4px;">Tap a line for the full rule. Tap your ship again to close.</div>`;
        box.style.borderColor = 'rgba(52,211,153,0.7)';
      } else {
        const c = this.squadron[+String(uid).split(':')[1]];
        if (!c) { box.style.display = 'none'; this.inspectedUid = null; return; }
        const kw = c.type === 'aegis' ? 'Aegis Drone' : c.type === 'bomber' ? 'Ion Bomber' : 'Viper Fighter';
        html = `
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="color:#a7f3d0;font-size:12.5px;">🚀 ${kw}</strong><span class="pill ok" style="font-size:9.5px;">YOUR SQUADRON</span>
          </div>
          <div style="font-size:11.5px;color:#cbd5e1;margin-top:4px;line-height:1.4;">${SB.Data.KEYWORDS[kw] || ''}</div>
          ${this.wingFocus ? this.statusLine('🚀', 'Wing Focus', `Wing Focus +${this.wingFocus}`, 'added to this craft\'s damage or shields.', this.wingFocus) : ''}
          <div style="font-size:10px;color:#94a3b8;margin-top:4px;">Bay ${this.squadron.indexOf(c) + 1} of ${this.maxBays}.</div>`;
        box.style.borderColor = 'rgba(52,211,153,0.7)';
      }
      box.innerHTML = html;
      box.style.display = 'block';
    },

    renderEnemyInspector(uid) {
      if (this.isFriendlyInspect(uid)) return this.renderFriendlyInspector(uid);
      const box = document.getElementById('enemy-inspector');
      if (box) box.style.borderColor = '';
      const e = this.enemies.find(x => x.uid === uid);
      if (!e || !box) { if (box) box.style.display = 'none'; return; }
      const mv = this.getEnemyCurrentMove(e);
      const dmg = mv.dmg ? this.calcEnemyHitDmg(e, mv.dmg) : 0;
      const intentDesc = mv.intent === 'spawn' ? `Slides open armored hangar bay to launch 1 autonomous drone.`
        : mv.dmg ? `Fires ${mv.name} for ${dmg}${mv.hits > 1 ? ' x ' + mv.hits : ''} damage${mv.shield ? ' + ' + mv.shield + ' Shields' : ''}.`
        : `Executes ${mv.name}${mv.shield ? ' (+' + mv.shield + ' Shields)' : ''}.`;

      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="color:var(--gold);font-size:12px;">${e.name}</strong>
          <span class="pill" style="font-size:9.5px;">${e.faction.toUpperCase()}</span>
        </div>
        <div style="font-size:11px;color:#cbd5e1;margin-top:4px;">Hull: <strong>${e.hp}/${e.maxHp}</strong> • Shield: <strong>${e.shield}</strong> • Scale: ${e.scale}x</div>
        <div style="font-size:11px;color:var(--cyan);margin-top:3px;">Next Intent: ${intentDesc}</div>
        ${[
          e.shield ? this.statusLine('🛡', 'Shields', `Shields ${e.shield}`, 'absorbs your damage before Hull.', e.shield, true) : '',
          e.power ? this.statusLine('⚔', 'Power', `Power +${e.power}`, `each of its hits deals +${e.power} damage.`, e.power, true) : '',
          e.exposed ? this.statusLine('🎯', 'Exposed', `Exposed ${e.exposed}`, 'takes +50% weapon damage from you.', e.exposed) : '',
          e.jammed ? this.statusLine('📵', 'Jammed', `Jammed ${e.jammed}`, 'deals 25% less weapon damage.', e.jammed) : '',
          e.burn ? this.statusLine('🔥', 'Plasma Burn', `Burn ${e.burn}`, `takes ${e.burn} Hull damage at the start of its turn.`, e.burn) : '',
          e.enginesCrippled ? this.statusLine('🪝', 'Crippled', 'Engines crippled', 'tap BOARD to capture it.') : ''
        ].join('') || '<div style="font-size:10.5px;color:var(--muted);margin-top:3px;">No status effects.</div>'}
        ${e.enginesCrippled ? `<button data-action="open-boarding" data-uid="${e.uid}" class="btn-emerald" style="width:100%;margin-top:6px;">🪝 BOARD CRIPPLED WARSHIP</button>` : (!e.isDrone ? `<div style="font-size:10px;color:#94a3b8;margin-top:4px;">Tip: Aim at the bow <strong>WEAPONS</strong> reticle to Jam (-25% next attack)${e.isBoss || this.enemyZones(e).indexOf('engines') < 0 ? '' : ', or the stern <strong>ENGINES</strong> to cripple &amp; capture intact'}!</div>` : `<div style="font-size:10px;color:#94a3b8;margin-top:4px;">Small craft: aim at the <strong>CORE</strong> reticle.</div>`)}
      `;
      box.style.display = 'block';
    },

    hitTestEnemyAndZone(x, y) {
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e._cx || e.hp <= 0) continue;
        const hw = (e._opaqueW || e._w || 140) * 0.58;
        const hh = (e._opaqueH || e._h || 90) * 0.62;
        const midY = e._opaqueCy || e._cy;
        if (Math.abs(x - e._cx) <= hw && Math.abs(y - midY) <= hh) {
          if (e.isDrone) return { enemy: e, zone: 'core' };
          /* v3.4: Lock the zone whose on-screen reticle is closest to the pointer, so the
             zone you SEE highlighted is always the zone the shot resolves against. */
          let zone = 'core', best = Infinity;
          this.enemyZones(e).forEach(zn => {
            const zp = this.getEnemyZoneCoords(e, zn);
            const d = Math.hypot((x - zp.x), (y - zp.y) * 0.6);
            if (d < best) { best = d; zone = zn; }
          });
          return { enemy: e, zone };
        }
      }
      return null;
    },

    /* v3.11: every enemy shows a CORE reticle; escorts add WEAPONS; full warships add ENGINES too */
    enemyZones(e) {
      if (!e || e.isDrone) return ['core'];
      if (!e.isBoss && !/elite/.test(e.id || '') && (e.scale || 1) < 0.8) return ['weapons', 'core'];
      return ['weapons', 'core', 'engines'];
    },

    getEnemyZoneCoords(e, zone) {
      const cx = e._cx || 520, cy = e._opaqueCy || e._cy || 180;
      const ow = e._opaqueW || e._w || 140, oh = e._opaqueH || e._h || 84;
      if (zone === 'weapons') return { x: cx - ow * 0.30, y: cy - oh * 0.06 };
      if (zone === 'engines') return { x: cx + ow * 0.33, y: cy + oh * 0.02 };
      return { x: cx, y: cy };
    },

    /* TRUE DORSAL vs VENTRAL vs DUAL-ARC HARDPOINT MUZZLE RESOLVER */
    getPlayerMuzzleCoords(mount, tx, ty, shotIdx = 0) {
      const p = this.player;
      const cx = p._cx || 165, cy = p._cy || 175, w = p._w || 220, h = p._h || 126;
      if (mount === 'spinal_mount' && p._spinalPos) {
        return { x: p._spinalPos.x + w * 0.12, y: p._spinalPos.y, turretIdx: -1, mountUsed: 'spinal_mount' };
      }
      if (mount === 'torpedo_bay' && p._torpedoes && p._torpedoes.length) {
        const tp = p._torpedoes[shotIdx % p._torpedoes.length];
        return { x: tp.x + 12, y: tp.y, turretIdx: -1, mountUsed: 'torpedo_bay' };
      }
      if (p._turrets && p._turrets.length) {
        const indexed = p._turrets.map((t, i) => ({ t, i }));
        let desiredMount = mount;
        if (mount === 'dual_turret') {
          desiredMount = (shotIdx % 2 === 0) ? 'dorsal_turret' : 'ventral_turret';
        }
        let matching = indexed.filter(x => desiredMount && x.t.mount === desiredMount);
        if (!matching.length) {
          /* Fallback strictly by upper vs lower hull Y coordinate */
          if (desiredMount === 'ventral_turret') {
            const bot = indexed.reduce((a, b) => (a.t.y >= b.t.y ? a : b));
            matching = [bot];
          } else if (desiredMount === 'dorsal_turret') {
            const top = indexed.reduce((a, b) => (a.t.y <= b.t.y ? a : b));
            matching = [top];
          } else {
            matching = indexed;
          }
        }
        const pick = matching[shotIdx % matching.length];
        const ang = Math.atan2(ty - pick.t.y, tx - pick.t.x);
        return {
          x: pick.t.x + Math.cos(ang) * 20,
          y: pick.t.y + Math.sin(ang) * 20,
          turretIdx: pick.i,
          mountUsed: pick.t.mount || desiredMount || 'dorsal_turret'
        };
      }
      const isVent = mount === 'ventral_turret';
      return { x: cx + w * 0.22, y: cy + (isVent ? h * 0.22 : -h * 0.22), turretIdx: -1, mountUsed: mount || 'dorsal_turret' };
    },

    pulsePlayerTurrets(mount, specificIdx = -1) {
      if (!this.player._turrets) return;
      if (specificIdx >= 0 && this.player._turrets[specificIdx]) {
        this.player._turrets[specificIdx].recoil = 8;
        return;
      }
      this.player._turrets.forEach(t => {
        if (!mount || mount === 'dual_turret' || t.mount === mount) t.recoil = 7;
      });
    },

    /* VFX & PARTICLE SPAWNERS */
    addPopup(x, y, text, color) { this.popups.push({ x, y, text, color, life: 1.0 }); },
    spawnMuzzleFlash(x, y, color = '#fde047') {
      this.vfx.push({ kind: 'flash', x, y, r: 12, color, life: 1.0 });
    },
    spawnBeam(x1, y1, x2, y2, color, width = 3) { this.vfx.push({ kind: 'beam', x1, y1, x2, y2, color, width, life: 1.0 }); },
    spawnSparks(x, y, color, count = 8) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2, sp = 1.4 + Math.random() * 3.5;
        this.vfx.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 1.0 });
      }
    },
    spawnShieldShatter(x, y) {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2, sp = 2.0 + Math.random() * 2.8;
        this.vfx.push({ kind: 'shard', x: x + Math.cos(a) * 28, y: y + Math.sin(a) * 19, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: a, life: 1.0 });
      }
    },
    spawnShipExplosion(x, y, scale = 1) {
      this.shake = Math.min(14, this.shake + 9);
      this.vfx.push({ kind: 'ring', x, y, r: 10, maxR: 92 * scale, color: '#fbbf24', life: 1.0 });
      this.vfx.push({ kind: 'ring', x, y, r: 4, maxR: 58 * scale, color: '#38bdf8', life: 0.85 });
      this.spawnSparks(x, y, '#fb923c', 20);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + Math.random() * 0.4;
        const sp = 0.9 + Math.random() * 2.3;
        this.debris.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.14, sz: (7 + Math.random() * 9) * scale, life: 1.0 });
      }
    },
    spawnWeaponVfx(kind, x1, y1, x2, y2, fromEnemy = false, mountUsed = null) {
      const isVent = mountUsed === 'ventral_turret';
      if (kind === 'rail') {
        this.spawnBeam(x1, y1, x2, y2, isVent ? '#fbbf24' : '#38bdf8', 5.5);
        this.spawnBeam(x1, y1, x2, y2, '#e0f2fe', 2.2);
        this.vfx.push({ kind: 'ring', x: x2, y: y2, r: 6, maxR: 44, color: isVent ? '#fde047' : '#7dd3fc', life: 1.0 });
      } else if (kind === 'beam') {
        this.spawnBeam(x1, y1, x2, y2, isVent ? '#34d399' : '#f472b6', 4.0);
        this.spawnBeam(x1, y1, x2, y2, '#fdf2f8', 1.5);
      } else if (kind === 'ion_arc') {
        this.vfx.push({ kind: 'arc', x1, y1, x2, y2, color: '#a78bfa', life: 1.0 });
      } else if (kind === 'nova') {
        this.spawnBeam(x1, y1, x2, y2, '#fbbf24', 6.5);
        this.vfx.push({ kind: 'ring', x: x2, y: y2, r: 10, maxR: 76, color: '#fbbf24', life: 1.0 });
      } else if (kind === 'torpedo') {
        const arcLift = 42 + Math.random() * 26;
        this.vfx.push({
          kind: 'torp',
          x1, y1,
          cx: (x1 + x2) * 0.5,
          cy: Math.min(y1, y2) - arcLift + (fromEnemy ? 16 : 0),
          x2, y2,
          p: 0,
          trail: [],
          life: 1.0
        });
      } else {
        this.vfx.push({ kind: 'slug', x: x1, y: y1, tx: x2, ty: y2, p: 0, color: isVent ? '#fb923c' : '#fde047', life: 1.0 });
      }
    },

    /* 60FPS HIGH-DPI ZERO-STRETCH ARTICULATED 3KM SHIP, HANGAR, TORPEDO & PARALLAX RENDERER */
    renderLoop(now) {
      this.rafId = requestAnimationFrame((t) => this.renderLoop(t));
      if (!this.active || document.getElementById('screen-combat').classList.contains('hidden')) return;

      const cv = document.getElementById('arena-canvas');
      const wrap = document.getElementById('zone2-arena');
      if (!cv || !wrap) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = wrap.clientWidth, h = wrap.clientHeight;
      if (w < 10 || h < 10) return;
      if (cv.width !== Math.floor(w * dpr) || cv.height !== Math.floor(h * dpr)) {
        cv.width = Math.floor(w * dpr); cv.height = Math.floor(h * dpr);
      }
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const tSec = now * 0.001;
      const r = SB.run;
      if (!r) return;

      ctx.save();
      if (this.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
        this.shake *= 0.86;
      }

      /* 1. Zero-Stretch 4-Layer Moving Parallax Space & Planet Backdrop */
      if (typeof SB.drawParallaxSpace === 'function') {
        SB.drawParallaxSpace(ctx, w, h, tSec, this.bgId, this.planetId, {
          bgAlpha: 0.74, planetAlpha: 0.68, planetScale: 0.46, sceneMode: 'space'
        });
      } else {
        const bg = SB.getImg(this.bgId);
        if (bg && bg.complete) {
          if (typeof SB.drawImageCover === 'function') SB.drawImageCover(ctx, bg, 0, 0, w, h, { alpha: 0.78 });
          else ctx.drawImage(bg, 0, 0, w, h);
        } else {
          ctx.fillStyle = '#040917'; ctx.fillRect(0, 0, w, h);
        }
      }
      ctx.fillStyle = 'rgba(2, 6, 16, 0.24)';
      ctx.fillRect(0, 0, w, h);

      /* 2. Smooth Hydraulic Interpolation & Unstretched Player 3km Flagship Rig */
      this.player.entryX *= 0.86;
      this.player.recoil *= 0.82;
      this.player.hitFlash = Math.max(0, this.player.hitFlash - 0.06);
      this.player.hangarOpen += ((this.player.hangarTarget || 0) - this.player.hangarOpen) * 0.18;
      this.player.spinalCharge = Math.max(0, this.player.spinalCharge - 0.045);
      this.player.torpedoOpen = Math.max(0, this.player.torpedoOpen - 0.025);
      this.player.shieldAnim = Math.max(0, this.player.shieldAnim - 0.035);
      this.player.shieldHitLife = Math.max(0, (this.player.shieldHitLife || 0) - 0.05);

      const shipScale = w < 520 ? 0.78 : 1.0;
      const pImg = SB.getImg(r.sprite);
      const pProf = getHullBoundsProfile(pImg);
      const pBox = computeShipBox(pImg, pProf, 246 * shipScale, h * 0.52);
      const pw = pBox.w, ph = pBox.h;
      const px = Math.round(w * (w < 520 ? 0.23 : 0.21) + this.player.entryX - this.player.recoil);
      /* v3.11: player rides low-left, enemies high-right, so bars, labels and intents never overlap */
      const tallArena = h > w * 0.62;
      const pyFrac = tallArena ? 0.64 : 0.57;
      const py = Math.round(h * pyFrac + Math.sin(tSec * 1.45) * 3.5);
      this.player._cx = px; this.player._cy = py; this.player._w = pw; this.player._h = ph;
      const pOpaqueTop = (py - ph * 0.5) + pBox.opaqueTopFrac * ph;
      const pOpaqueBot = (py - ph * 0.5) + pBox.opaqueBotFrac * ph;
      const pOpaqueW = Math.max(80, (pBox.opaqueRightFrac - pBox.opaqueLeftFrac) * pw);
      const pVisualH = Math.max(48, pOpaqueBot - pOpaqueTop);

      const defaultTarget = this.enemies[0] ? { x: this.enemies[0]._cx || w * 0.75, y: this.enemies[0]._cy || h * 0.5 } : { x: w * 0.78, y: py };
      const aimPt = (this.aim.active && !this.aim.deployLine) ? { x: this.aim.x, y: this.aim.y } : defaultTarget;

      this.drawArticulatedShip(ctx, {
        spriteId: r.sprite, img: pImg, profile: pProf, box: pBox,
        isEnemy: false, isCarrier: this.mounts.hangar,
        cx: px, cy: py, w: pw, h: ph, tSec,
        hpRatio: r.hull / Math.max(1, r.maxHull),
        shield: this.player.shield, shieldAnim: this.player.shieldAnim,
        shieldHitAngle: this.player.shieldHitAngle, shieldHitLife: this.player.shieldHitLife,
        hangarOpen: this.player.hangarOpen, spinalMounted: this.mounts.spinal,
        spinalCharge: this.player.spinalCharge, torpedoMounted: this.mounts.torpedo,
        torpedoOpen: this.player.torpedoOpen, stance: this.stance,
        hitFlash: this.player.hitFlash, aimPt, entity: this.player,
        activeMount: this.activeCardMount
      });

      /* 2B. Player Flagship In-Arena Health & Shield Bar (Matches Enemy Ships, Toggleable in Settings) */
      const showPlayerBar = !(SB.state && SB.state.showPlayerBar === false);
      if (showPlayerBar) {
        const pbW = Math.max(130, Math.min(210, pOpaqueW * 0.9));
        const pbX = clampX(px, pbW, w * 0.5, 10);
        const pChips = [
          this.player.plating ? { t: `🔋 +${this.player.plating}`, color: '#38bdf8' } : null,
          this.player.power ? { t: `⚔ +${this.player.power}` } : null,
          this.player.evasion ? { t: `👻 ${this.player.evasion}` } : null,
          this.player.exposed ? { t: `🎯 ${this.player.exposed}`, bad: true } : null,
          this.player.jammed ? { t: `📵 ${this.player.jammed}`, bad: true } : null,
          this.player.burn ? { t: `🔥 ${this.player.burn}`, bad: true } : null,
          this.stance !== 'neutral' ? { t: `⚛️ ${this.stance.toUpperCase()}`, color: '#a78bfa' } : null
        ].filter(Boolean);
        const pNeed = 17 + (this.player.shield > 0 ? 12 : 0) + 19 + (pChips.length ? 21 : 0);
        const pbY = Math.min(h - pNeed - 4, pOpaqueBot + 6);
        drawUnitHud(ctx, { cx: pbX, top: pbY, width: pbW, arenaW: w * 0.5, hp: r.hull, maxHp: r.maxHull, shield: this.player.shield,
          name: r.shipName, nameColor: '#a7f3d0', chips: pChips });
      }

      /* 3. Orbiting Player Squadron Spacecraft Emerging Smoothly From Hangar Bays */
      this.squadron.forEach((craft, idx) => {
        craft.launchAnim = Math.max(0, craft.launchAnim - 0.036);
        craft.lunge = Math.max(0, craft.lunge - 0.08);
        const ang = tSec * 1.12 + (idx * Math.PI * 2) / Math.max(1, this.squadron.length);
        const orbX = px + Math.cos(ang) * (pw * 0.44) + 26 + craft.lunge * 28;
        const orbY = py - pVisualH * 0.54 + Math.sin(ang * 1.3) * 18 + (idx % 2 === 0 ? -12 : 22);
        const bayFallback = (this.player._hangars && this.player._hangars[0]) || { x: px + pw * 0.12, y: py };
        const hx = craft.originX !== undefined ? craft.originX : bayFallback.x;
        const hy = craft.originY !== undefined ? craft.originY : bayFallback.y;
        const dx = orbX * (1 - craft.launchAnim) + hx * craft.launchAnim;
        const dy = orbY * (1 - craft.launchAnim) + hy * craft.launchAnim;
        craft._x = dx; craft._y = dy;

        const spId = craft.type === 'aegis' ? 'fighter_aegis' : craft.type === 'bomber' ? 'fighter_bomber' : 'fighter_viper';
        const fImg = SB.getImg(spId);
        const fRig = SB.assets && SB.assets.rigs && SB.assets.rigs[spId];
        const emergeScale = 1 - craft.launchAnim * 0.56;
        const fDims = fitSpriteDims(fImg, 54 * shipScale * emergeScale, 46 * shipScale * emergeScale);
        const fw = Math.round(fDims.w), fh = Math.round(fDims.h);

        ctx.fillStyle = craft.type === 'bomber' ? 'rgba(167,139,250,0.88)' : 'rgba(56,189,248,0.88)';
        ctx.beginPath();
        ctx.ellipse(dx - fw * 0.46, dy, (6 + Math.sin(tSec * 28 + idx) * 2.5) * emergeScale, 2.6 * emergeScale, 0, 0, Math.PI * 2);
        ctx.fill();

        if (fImg && fImg.complete) {
          ctx.save();
          ctx.translate(dx, dy);
          if (fRig && fRig.flipX) ctx.scale(-1, 1);
          ctx.drawImage(fImg, -fw / 2, -fh / 2, fw, fh);
          ctx.restore();
        }

        if (craft.launchAnim < 0.5) {
          const pwr = (craft.type === 'bomber' ? 6 : 4) + this.wingFocus;
          const tag = craft.type === 'aegis' ? `🛡${pwr}` : craft.type === 'bomber' ? `💣${pwr}` : `⚔${pwr}`;
          ctx.font = '700 9.5px -apple-system, sans-serif';
          ctx.fillStyle = '#e2e8f0'; ctx.textAlign = 'center';
          ctx.fillText(tag, dx, dy - Math.min(20, fh * 0.52));
        }
      });

      /* 4. Render Scaled Enemy Fleet (Screen-Clamped Multi-Line Boss/Ship Labels — Zero Right-Edge Clipping!) */
      const count = this.enemies.length;
      const laneMaxOpaqueH = tallArena ? (count === 1 ? h * 0.34 : count === 2 ? h * 0.2 : h * 0.15) : (count === 1 ? h * 0.42 : count === 2 ? h * 0.28 : h * 0.2);

      this.enemies.forEach((e, idx) => {
        e.entryX = (e.entryX || 0) * 0.85;
        e.recoil = (e.recoil || 0) * 0.82;
        e.hitFlash = Math.max(0, (e.hitFlash || 0) - 0.06);
        e.hangarOpen = (e.hangarOpen || 0) + (((e.hangarTarget || 0) - (e.hangarOpen || 0)) * 0.18);
        e.shieldAnim = Math.max(0, (e.shieldAnim || 0) - 0.035);
        e.shieldHitLife = Math.max(0, (e.shieldHitLife || 0) - 0.05);

        const slotOff = e.slot === 'front' ? -0.10 : e.slot === 'back' ? (e.isBoss ? 0.02 : 0.05) : 0;
        const rawEx = w * (0.73 + slotOff);
        const eImg = SB.getImg(e.sprite);
        const eProf = getHullBoundsProfile(eImg);
        const eBox = computeShipBox(eImg, eProf, 194 * (e.scale || 1) * shipScale, laneMaxOpaqueH);
        const ew = eBox.w, eh = eBox.h;
        const opaqueW = Math.max(36, (eBox.opaqueRightFrac - eBox.opaqueLeftFrac) * ew);

        /* Keep even 1.6x Boss sprites comfortably inside the right screen margin once entry warp finishes */
        const clampedBaseX = Math.min(w - opaqueW * 0.52 - 12, rawEx);
        const ex = Math.round(clampedBaseX + e.entryX + e.recoil);
        const spreadY = tallArena
          ? (count === 1 ? 0.30 : count === 2 ? (idx === 0 ? 0.20 : 0.42) : (0.14 + idx * 0.17))
          : (count === 1 ? 0.38 : count === 2 ? (idx === 0 ? 0.25 : 0.56) : (0.18 + idx * 0.24));
        const ey = Math.round(h * spreadY + Math.sin(tSec * (e.isDrone ? 3.1 : 1.3) + idx * 2) * (e.isDrone ? 6 : 3.5));

        const y0 = ey - eh * 0.5;
        const opaqueTop = y0 + eBox.opaqueTopFrac * eh;
        const opaqueBot = y0 + eBox.opaqueBotFrac * eh;
        const opaqueH = Math.max(22, opaqueBot - opaqueTop);

        e._cx = ex; e._cy = ey; e._w = ew; e._h = eh;
        e._opaqueW = opaqueW; e._opaqueH = opaqueH; e._opaqueCy = (opaqueTop + opaqueBot) * 0.5;

        const mv = this.getEnemyCurrentMove(e);
        if (e.isBoss && mv.dmg >= 15) {
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.36)';
          ctx.setLineDash([5, 5]); ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(ex - opaqueW * 0.38, e._opaqueCy); ctx.lineTo(px, py); ctx.stroke();
          ctx.setLineDash([]);
        }

        if (e._acting) {
          ctx.save();
          ctx.strokeStyle = `rgba(244, 63, 94, ${0.55 + Math.sin(tSec * 10) * 0.3})`;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([8, 5]);
          ctx.beginPath();
          ctx.ellipse(ex, e._opaqueCy, opaqueW * 0.62, opaqueH * 0.78, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        this.drawArticulatedShip(ctx, {
          spriteId: e.sprite, img: eImg, profile: eProf, box: eBox,
          isEnemy: true, isCarrier: e.isCarrier,
          cx: ex, cy: ey, w: ew, h: eh, tSec: tSec + idx,
          hpRatio: e.hp / Math.max(1, e.maxHp),
          shield: e.shield, shieldAnim: e.shieldAnim,
          shieldHitAngle: e.shieldHitAngle, shieldHitLife: e.shieldHitLife,
          hangarOpen: e.hangarOpen, spinalMounted: e.isBoss,
          spinalCharge: 0, torpedoMounted: mv.vfx === 'torpedo', torpedoOpen: 0,
          stance: 'neutral', hitFlash: e.hitFlash,
          aimPt: { x: px, y: py }, entity: e, crippled: e.enginesCrippled
        });

        /* Clamped Intent Badge Above Dorsal Hull */
        const ibY = Math.max(18, opaqueTop - 13);
        const dmgVal = mv.dmg ? this.calcEnemyHitDmg(e, mv.dmg) : 0;
        const intentTxt = mv.intent === 'spawn' ? '🚀 LAUNCH DRONE'
          : mv.dmg ? `⚔ ${dmgVal}${mv.hits > 1 ? 'x' + mv.hits : ''}${mv.shield ? ' 🛡' + mv.shield : ''}${e.jammed > 0 ? ' 📵' : ''}`
          : mv.shield || mv.allyShield ? `🛡 +${mv.shield || mv.allyShield}` : `⚡ ${mv.name}`;
        ctx.font = '800 10.5px -apple-system, sans-serif';
        const tw = Math.max(66, Math.min(w * 0.45, ctx.measureText(intentTxt).width + 28));
        const ibX = clampX(ex, tw, w, 8);
        ctx.fillStyle = 'rgba(9, 17, 34, 0.92)';
        ctx.strokeStyle = mv.dmg ? 'rgba(244,63,94,0.78)' : 'rgba(56,189,248,0.72)';
        ctx.lineWidth = 1.2;
        drawRoundRect(ctx, ibX - tw / 2, ibY - 10, tw, 19, 9);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = mv.dmg ? '#fecdd3' : '#bae6fd';
        ctx.textAlign = 'center';
        ctx.fillText(intentTxt, ibX, ibY + 3, tw - 10);

        /* v3.10: big readable readout (hull number inside the bar, shield bar, status chips) */
        const compact = !!(e.isDrone && count >= 3);
        const bw = compact ? Math.max(70, Math.min(120, opaqueW * 0.9)) : Math.max(110, Math.min(200, opaqueW * 0.9));
        const bxCenter = clampX(ex, bw, w, 10);
        const eChips = [
          e.burn ? { t: `🔥 ${e.burn}`, bad: true, color: '#fb923c' } : null,
          e.exposed ? { t: `🎯 ${e.exposed}`, bad: true } : null,
          e.jammed ? { t: `📵 ${e.jammed}`, bad: true, color: '#facc15' } : null,
          e.enginesCrippled ? { t: '🪝 CRIPPLED', bad: true, color: '#34d399' } : null,
          e.power ? { t: `⚔ +${e.power}`, color: '#f43f5e' } : null
        ].filter(Boolean);
        const eNeed = (compact ? 15 : 17) + (e.shield > 0 ? 12 : 0) + (compact ? 15 : 19) + (eChips.length ? 21 : 0);
        const by = Math.min(h - eNeed - 4, opaqueBot + 5);
        drawUnitHud(ctx, { cx: bxCenter, top: by, width: bw, arenaW: w, hp: e.hp, maxHp: e.maxHp, shield: e.shield,
          name: e.name, nameColor: e.isBoss ? '#fde68a' : '#f1f5f9', chips: eChips, compact,
          hpColor: e.enginesCrippled ? '#34d399' : '#f43f5e' });
        /* Targetable WEAPONS / CORE / ENGINES Reticles During Weapon Drag */
        if (this.aim.active && !this.aim.deployLine) {
          this.enemyZones(e).forEach(zn => {
            const zp = this.getEnemyZoneCoords(e, zn);
            const locked = this.aim.lockEnemyUid === e.uid && this.aim.lockZone === zn;
            ctx.strokeStyle = locked ? '#fbbf24' : 'rgba(56,189,248,0.58)';
            ctx.lineWidth = locked ? 2.3 : 1.2;
            ctx.beginPath(); ctx.arc(zp.x, zp.y, locked ? 14 : 9, 0, Math.PI * 2); ctx.stroke();
            if (locked) {
              ctx.font = '800 9px -apple-system, sans-serif';
              ctx.fillStyle = '#fef08a';
              ctx.fillText(zn.toUpperCase(), clampX(zp.x, 54, w, 6), zp.y - 17);
            }
          });
        }
      });

      /* 5. Debris, Tangent-Aimed Torpedoes, Beams & Floating Popups */
      this.renderVfxAndPopups(ctx);

      /* 6. Curved Bezier Drag-Targeting Arrow OR Self/AoE Deployment Threshold */
      if (this.aim.active) {
        if (this.aim.deployLine) {
          const lineY = h - 26;
          ctx.strokeStyle = this.aim.ready ? '#34d399' : '#38bdf8';
          ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
          ctx.beginPath(); ctx.moveTo(24, lineY); ctx.lineTo(w - 24, lineY); ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = '800 11px -apple-system, sans-serif';
          ctx.fillStyle = this.aim.ready ? '#6ee7b7' : '#7dd3fc';
          ctx.textAlign = 'center';
          ctx.fillText(this.aim.ready ? '▲ RELEASE TO DEPLOY SYSTEM' : '▲ DRAG ABOVE LINE TO DEPLOY', w / 2, lineY - 8);
        } else {
          const sx = this.aim.startX || px, sy = this.aim.startY || h - 6;
          let tx = this.aim.x, ty = this.aim.y;
          if (this.aim.lockEnemyUid) {
            const le = this.enemies.find(x => x.uid === this.aim.lockEnemyUid);
            if (le) { const zp = this.getEnemyZoneCoords(le, this.aim.lockZone); tx = zp.x; ty = zp.y; }
          }
          const locked = !!this.aim.lockEnemyUid;
          ctx.strokeStyle = locked ? '#fbbf24' : '#38bdf8';
          ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo((sx + tx) / 2, Math.min(sy, ty) - 70, tx, ty);
          ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = locked ? '#fbbf24' : '#38bdf8';
          ctx.beginPath(); ctx.arc(tx, ty, 6, 0, Math.PI * 2); ctx.fill();
        }
      }

      /* 7. Non-Blocking Animated Tactical Turn/Phase Sweep Banner */
      if (this.phaseBanner && this.phaseBanner.life > 0.01) {
        const pb = this.phaseBanner;
        pb.life = Math.max(0, pb.life - 0.016 / speedFactor());
        const alpha = Math.min(1, pb.life * 2.2);
        const bw = Math.min(w - 40, 390), bh = 38;
        const bx = (w - bw) * 0.5, by = 12 + (1 - alpha) * -8;
        ctx.save();
        ctx.globalAlpha = alpha * 0.92;
        ctx.fillStyle = 'rgba(7, 14, 28, 0.92)';
        ctx.strokeStyle = pb.color || '#38bdf8';
        ctx.lineWidth = 1.6;
        drawRoundRect(ctx, bx, by, bw, bh, 10);
        ctx.fill(); ctx.stroke();
        ctx.font = '800 11.5px -apple-system, sans-serif';
        ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center';
        ctx.fillText(pb.text, w * 0.5, by + 16, bw - 16);
        if (pb.sub) {
          ctx.font = '700 9px -apple-system, sans-serif';
          ctx.fillStyle = pb.color || '#38bdf8';
          ctx.fillText(pb.sub, w * 0.5, by + 30, bw - 16);
        }
        ctx.restore();
      }

      ctx.restore();
    },

    /* FULL MULTI-LAYER ARTICULATED SHIP, DORSAL/VENTRAL HARDPOINT & ANIMATED HANGAR RENDERER */
    drawArticulatedShip(ctx, o) {
      const rig = SB.Data.getShipRig(o.spriteId, o.isEnemy, o.isCarrier);
      const customRig = SB.assets && SB.assets.rigs && (SB.assets.rigs[o.spriteId] || SB.assets.rigs[String(o.spriteId || '').replace(/__v\d+$/, '')]);
      const flipX = !!(customRig && customRig.flipX);
      const x0 = o.cx - o.w / 2, y0 = o.cy - o.h / 2;

      const img = o.img || SB.getImg(o.spriteId);
      const profile = o.profile !== undefined ? o.profile : getHullBoundsProfile(img);
      const opaqueW = profile ? Math.max(36, (profile.maxX - profile.minX) * o.w) : o.w * 0.88;
      const opaqueH = profile ? Math.max(24, (profile.maxY - profile.minY) * o.h) : o.h * 0.68;
      const opaqueCy = profile ? (y0 + ((profile.minY + profile.maxY) * 0.5) * o.h) : o.cy;

      /* Aeon-X Rotating Horizon Singularity Ring */
      if (!o.isEnemy && o.stance !== 'neutral') {
        ctx.save();
        ctx.translate(o.cx, opaqueCy);
        ctx.rotate(o.tSec * (o.stance === 'apex' ? 2.4 : 1.2));
        ctx.strokeStyle = o.stance === 'solar' ? 'rgba(251,191,36,0.78)' : o.stance === 'void' ? 'rgba(167,139,250,0.78)' : 'rgba(244,63,94,0.92)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(0, 0, opaqueW * 0.58, opaqueH * 0.48, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      /* 1. Multi-Layered Flickering Engine Thrusters */
      (rig.thrusters || []).forEach((th, i) => {
        const sternNormX = o.isEnemy ? Math.max(0.76, th.x) : Math.min(0.24, th.x);
        const snapped = snapNormToHull(sternNormX, th.y, profile, flipX, 0.02);
        const tx = x0 + snapped.x * o.w, ty = y0 + snapped.y * o.h;
        const dir = o.isEnemy ? 1 : -1;
        const len = (o.crippled ? 7 : 24 + Math.sin(o.tSec * 24 + i * 3) * 7) * (th.r || 1);
        const grad = ctx.createLinearGradient(tx, ty, tx + dir * len, ty);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.35, o.crippled ? '#38bdf8' : (th.col || '#38bdf8'));
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(tx + dir * len * 0.45, ty, len * 0.55, 4.8 * (th.r || 1), 0, 0, Math.PI * 2);
        ctx.fill();
      });

      /* 2. Solid-Core 3km Capital Hull Sprite */
      if (img && img.complete) {
        ctx.save();
        if (o.hitFlash > 0.1) ctx.filter = `brightness(${1 + o.hitFlash * 1.4})`;
        ctx.translate(o.cx, o.cy);
        if (flipX) ctx.scale(-1, 1);
        ctx.drawImage(img, -o.w / 2, -o.h / 2, o.w, o.h);
        ctx.restore();
      }

      /* 3. Deck-Bolted Spinal Lance Hardware */
      if (o.spinalMounted && rig.spinal) {
        const bowX = o.isEnemy ? Math.min(0.26, rig.spinal.x) : Math.max(0.74, rig.spinal.x);
        const spSnap = snapNormToHull(bowX, rig.spinal.y, profile, flipX, 0.03);
        const sx = x0 + spSnap.x * o.w, sy = y0 + spSnap.y * o.h;
        o.entity._spinalPos = { x: sx, y: sy };

        const spImg = SB.getImg(rig.spinal.sprite || 'wpn_spinal_lance');
        const spDims = fitSpriteDims(spImg, o.w * 0.28, opaqueH * 0.42);
        const sw = spDims.w, sh = spDims.h;
        if (spImg && spImg.complete) {
          ctx.save();
          ctx.translate(sx, sy);
          if (o.isEnemy) ctx.scale(-1, 1);
          ctx.drawImage(spImg, -sw * 0.45, -sh * 0.5, sw, sh);
          ctx.restore();
        }
        if (o.activeMount === 'spinal_mount') {
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(sx, sy, 12 + Math.sin(o.tSec * 8) * 2, 0, Math.PI * 2); ctx.stroke();
        }
        if (o.spinalCharge > 0.05) {
          const tipX = sx + (o.isEnemy ? -sw * 0.48 : sw * 0.48);
          ctx.fillStyle = `rgba(56, 189, 248, ${o.spinalCharge})`;
          ctx.beginPath(); ctx.arc(tipX, sy, 7 + o.spinalCharge * 9, 0, Math.PI * 2); ctx.fill();
        }
      }

      /* 4. Deck-Bolted Artwork Torpedo Launch Bays */
      o.entity._torpedoes = [];
      if (o.torpedoMounted && Array.isArray(rig.torpedoes)) {
        const tbImg = SB.getImg('wpn_torpedo_bay');
        rig.torpedoes.forEach(tp => {
          const tpSnap = snapNormToHull(tp.x, tp.y, profile, flipX, 0.05);
          const tx = x0 + tpSnap.x * o.w, ty = y0 + tpSnap.y * o.h;
          o.entity._torpedoes.push({ x: tx, y: ty });

          const tbDims = fitSpriteDims(tbImg, Math.max(22, o.w * 0.13), Math.max(12, opaqueH * 0.22));
          const tw = tbDims.w, th = tbDims.h;
          ctx.save();
          ctx.translate(tx, ty);
          if (o.isEnemy) ctx.scale(-1, 1);
          if (tbImg && tbImg.complete) {
            ctx.drawImage(tbImg, -tw * 0.5, -th * 0.5, tw, th);
          } else {
            ctx.fillStyle = '#0f172a'; ctx.fillRect(-tw * 0.5, -th * 0.5, tw, th);
          }
          if (o.torpedoOpen > 0.06 || o.activeMount === 'torpedo_bay') {
            ctx.fillStyle = `rgba(251, 146, 60, ${o.activeMount === 'torpedo_bay' ? 0.85 : Math.min(1, o.torpedoOpen * 1.2)})`;
            ctx.beginPath(); ctx.arc(tw * 0.36, 0, 3.2 + o.torpedoOpen * 2, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        });
      }

      /* 5. Artworked & Hydraulically Animated Carrier Hangar Blast Doors */
      o.entity._hangars = [];
      if (o.isCarrier && Array.isArray(rig.hangars)) {
        const bayImg = SB.getImg('wpn_hangar_bay');
        const doorImg = SB.getImg('wpn_hangar_door');
        rig.hangars.forEach((hb) => {
          const hSnap = snapNormToHull(hb.x, hb.y, profile, flipX, 0.06);
          const hx = x0 + hSnap.x * o.w, hy = y0 + hSnap.y * o.h;
          const hw = Math.max(28, (hb.w || 0.18) * o.w);
          const hh = Math.max(14, Math.min(opaqueH * 0.34, (hb.h || 0.12) * opaqueH * 1.35));
          o.entity._hangars.push({ x: hx, y: hy, w: hw, h: hh });

          ctx.save();
          ctx.beginPath();
          ctx.rect(hx - hw / 2, hy - hh / 2, hw, hh);
          ctx.clip();

          if (bayImg && bayImg.complete) {
            if (typeof SB.drawImageCover === 'function') SB.drawImageCover(ctx, bayImg, hx - hw / 2, hy - hh / 2, hw, hh);
            else ctx.drawImage(bayImg, hx - hw / 2, hy - hh / 2, hw, hh);
          } else {
            ctx.fillStyle = '#091326';
            ctx.fillRect(hx - hw / 2, hy - hh / 2, hw, hh);
          }

          const openAmt = Math.max(0, Math.min(1, o.hangarOpen || (o.activeMount === 'hangar_bay' ? 0.35 : 0)));
          if (openAmt > 0.03) {
            ctx.fillStyle = o.isEnemy ? `rgba(244, 63, 94, ${0.35 * openAmt})` : `rgba(56, 189, 248, ${0.38 * openAmt})`;
            ctx.fillRect(hx - hw / 2, hy - hh / 2, hw, hh);

            const dir = o.isEnemy ? -1 : 1;
            const scroll = ((o.tSec * 36) % 14) * dir;
            ctx.strokeStyle = o.isEnemy ? '#fda4af' : '#fef08a';
            ctx.lineWidth = 1.4;
            for (let cxOff = -hw * 0.45; cxOff <= hw * 0.45; cxOff += 14) {
              const pxC = hx + cxOff + scroll;
              ctx.beginPath();
              ctx.moveTo(pxC - 3 * dir, hy - hh * 0.22);
              ctx.lineTo(pxC + 3 * dir, hy);
              ctx.lineTo(pxC - 3 * dir, hy + hh * 0.22);
              ctx.stroke();
            }
          }

          const halfH = hh * 0.52;
          const slide = openAmt * (halfH * 0.90);
          if (doorImg && doorImg.complete) {
            ctx.drawImage(doorImg, hx - hw / 2, hy - hh / 2 - slide, hw, halfH);
            ctx.save();
            ctx.translate(hx, hy + hh / 2 + slide);
            ctx.scale(1, -1);
            ctx.drawImage(doorImg, -hw / 2, 0, hw, halfH);
            ctx.restore();
          } else {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(hx - hw / 2, hy - hh / 2 - slide, hw, halfH);
            ctx.fillRect(hx - hw / 2, hy + slide, hw, halfH);
          }
          ctx.restore();

          ctx.strokeStyle = openAmt > 0.15 ? '#fbbf24' : 'rgba(148, 163, 184, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(hx - hw / 2, hy - hh / 2, hw, hh);
        });
      }

      /* 6. Live atan2 Aiming Dorsal (Upper Hull) & Ventral (Lower Belly) Turrets */
      const tList = rig.turrets || [];
      if (!o.entity._turrets || o.entity._turrets.length !== tList.length) {
        o.entity._turrets = tList.map(t => ({
          id: t.id, mount: t.mount, sprite: t.sprite,
          angle: o.isEnemy ? Math.PI : 0, recoil: 0, x: 0, y: 0
        }));
      }
      tList.forEach((tDef, idx) => {
        const st = o.entity._turrets[idx];
        st.mount = tDef.mount || ((tDef.y < 0.5) ? 'dorsal_turret' : 'ventral_turret');
        /* Keep dorsal mounts clearly on upper hull and ventral mounts clearly on lower belly */
        const biasedY = st.mount === 'ventral_turret' ? Math.max(0.58, tDef.y) : Math.min(0.42, tDef.y);
        const tSnap = snapNormToHull(tDef.x, biasedY, profile, flipX, 0.03);
        st.x = x0 + tSnap.x * o.w;
        st.y = y0 + tSnap.y * o.h;
        st.recoil *= 0.78;

        const isMountSelected = !o.isEnemy && o.activeMount &&
          (o.activeMount === st.mount || o.activeMount === 'dual_turret');
        const idleWatchAng = o.isEnemy ? Math.PI : 0;
        const shouldTrack = o.isEnemy || !o.activeMount || isMountSelected;
        const targetAng = shouldTrack ? Math.atan2(o.aimPt.y - st.y, o.aimPt.x - st.x) : idleWatchAng;

        let diff = targetAng - st.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        st.angle += diff * 0.24;

        /* Active Dorsal (Cyan) vs Ventral (Amber) Hardpoint Selection Halo */
        if (isMountSelected) {
          ctx.save();
          ctx.strokeStyle = st.mount === 'ventral_turret' ? '#fbbf24' : '#38bdf8';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(st.x, st.y, 11 + Math.sin(o.tSec * 9 + idx) * 1.8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const tImg = SB.getImg(tDef.sprite || 'wpn_turret_kinetic');
        const tDims = fitSpriteDims(tImg, Math.max(22, o.w * 0.145), Math.max(13, opaqueH * 0.26));
        const tw = tDims.w, th = tDims.h;
        ctx.save();
        ctx.translate(st.x - Math.cos(st.angle) * st.recoil, st.y - Math.sin(st.angle) * st.recoil);
        ctx.rotate(st.angle);
        if (Math.abs(st.angle) > Math.PI * 0.5) ctx.scale(1, -1);
        if (tImg && tImg.complete) ctx.drawImage(tImg, -tw * 0.34, -th * 0.5, tw, th);
        ctx.restore();
      });

      /* 7. Navigation Strobes & Low-Hull Venting Fires / Crippled Engine Arcs */
      if (Math.sin(o.tSec * 5) > 0.65) {
        const navSnap = snapNormToHull(0.5, 0.25, profile, flipX, 0.03);
        ctx.fillStyle = o.isEnemy ? '#f43f5e' : '#38bdf8';
        ctx.beginPath(); ctx.arc(x0 + navSnap.x * o.w, y0 + navSnap.y * o.h, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      if (o.hpRatio < 0.42 || o.crippled) {
        ctx.fillStyle = o.crippled ? 'rgba(56,189,248,0.82)' : 'rgba(251,146,60,0.82)';
        const fx = o.crippled ? x0 + o.w * (o.isEnemy ? 0.80 : 0.20) : o.cx + Math.sin(o.tSec * 9) * 14;
        ctx.beginPath(); ctx.arc(fx, opaqueCy + Math.cos(o.tSec * 11) * 8, 3.6 + Math.sin(o.tSec * 19) * 1.5, 0, Math.PI * 2); ctx.fill();
      }

      /* 8. Animated Hexagonal Energy Shield Dome */
      if (o.shield > 0 || o.shieldAnim > 0.05) {
        const expand = o.shieldAnim > 0 ? (1 - o.shieldAnim * 0.18) : 1;
        const alpha = o.shield > 0 ? (0.24 + o.shieldAnim * 0.45) : o.shieldAnim * 0.4;
        ctx.save();
        ctx.translate(o.cx, opaqueCy);
        ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        const rx = opaqueW * 0.58 * expand, ry = opaqueH * 0.66 * expand;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + o.tSec * 0.35;
          const hx = Math.cos(a) * rx, hy = Math.sin(a) * ry;
          if (k === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = `rgba(56, 189, 248, ${alpha * 0.20})`;
        ctx.fill();

        if (o.shieldHitLife && o.shieldHitLife > 0.04) {
          ctx.strokeStyle = `rgba(186, 230, 253, ${o.shieldHitLife * 0.9})`;
          ctx.lineWidth = 3.6;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, o.shieldHitAngle - 0.55, o.shieldHitAngle + 0.55);
          ctx.stroke();
        }
        ctx.restore();
      }
    },

    renderVfxAndPopups(ctx) {
      for (let i = this.debris.length - 1; i >= 0; i--) {
        const d = this.debris[i];
        d.x += d.vx; d.y += d.vy; d.rot += d.vr; d.life -= 0.016;
        if (d.life <= 0) { this.debris.splice(i, 1); continue; }
        ctx.save();
        ctx.translate(d.x, d.y); ctx.rotate(d.rot);
        ctx.globalAlpha = d.life;
        ctx.fillStyle = '#334155'; ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 1;
        ctx.fillRect(-d.sz / 2, -d.sz / 3, d.sz, d.sz * 0.66);
        ctx.strokeRect(-d.sz / 2, -d.sz / 3, d.sz, d.sz * 0.66);
        ctx.restore();
      }

      const torpImg = SB.getImg('wpn_torpedo_proj');

      for (let i = this.vfx.length - 1; i >= 0; i--) {
        const v = this.vfx[i];
        if (v.kind === 'flash') {
          v.life -= 0.16;
          if (v.life <= 0) { this.vfx.splice(i, 1); continue; }
          ctx.save();
          ctx.globalAlpha = v.life;
          ctx.fillStyle = v.color;
          ctx.beginPath(); ctx.arc(v.x, v.y, v.r * v.life, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else if (v.kind === 'beam') {
          v.life -= 0.08;
          if (v.life <= 0) { this.vfx.splice(i, 1); continue; }
          ctx.strokeStyle = v.color; ctx.globalAlpha = v.life; ctx.lineWidth = v.width * v.life + 1;
          ctx.beginPath(); ctx.moveTo(v.x1, v.y1); ctx.lineTo(v.x2, v.y2); ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (v.kind === 'arc') {
          v.life -= 0.07;
          if (v.life <= 0) { this.vfx.splice(i, 1); continue; }
          ctx.strokeStyle = v.color; ctx.lineWidth = 2.2; ctx.globalAlpha = v.life;
          ctx.beginPath(); ctx.moveTo(v.x1, v.y1);
          for (let s = 1; s <= 4; s++) {
            const p = s / 5;
            ctx.lineTo(v.x1 + (v.x2 - v.x1) * p + (Math.random() - 0.5) * 18, v.y1 + (v.y2 - v.y1) * p + (Math.random() - 0.5) * 18);
          }
          ctx.lineTo(v.x2, v.y2); ctx.stroke(); ctx.globalAlpha = 1;
        } else if (v.kind === 'slug') {
          v.p += 0.22;
          if (v.p >= 1) { this.vfx.splice(i, 1); continue; }
          const x = v.x + (v.tx - v.x) * v.p, y = v.y + (v.ty - v.y) * v.p;
          ctx.strokeStyle = v.color || '#fde047'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x - (v.tx - v.x) * 0.12, y - (v.ty - v.y) * 0.12); ctx.lineTo(x, y); ctx.stroke();
        } else if (v.kind === 'torp') {
          v.p += 0.068;
          if (v.p >= 1) {
            this.vfx.push({ kind: 'ring', x: v.x2, y: v.y2, r: 6, maxR: 42, color: '#fb923c', life: 1.0 });
            this.spawnSparks(v.x2, v.y2, '#fde047', 7);
            this.vfx.splice(i, 1);
            continue;
          }
          const u = 1 - v.p;
          const x = u * u * v.x1 + 2 * u * v.p * v.cx + v.p * v.p * v.x2;
          const y = u * u * v.y1 + 2 * u * v.p * v.cy + v.p * v.p * v.y2;
          const dx = 2 * u * (v.cx - v.x1) + 2 * v.p * (v.x2 - v.cx);
          const dy = 2 * u * (v.cy - v.y1) + 2 * v.p * (v.y2 - v.cy);
          const ang = Math.atan2(dy, dx);

          v.trail.push({ x, y });
          if (v.trail.length > 10) v.trail.shift();

          if (v.trail.length > 1) {
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.42)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(v.trail[0].x, v.trail[0].y);
            for (let ti = 1; ti < v.trail.length; ti++) ctx.lineTo(v.trail[ti].x, v.trail[ti].y);
            ctx.stroke();
          }

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(ang);
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.ellipse(-15, 0, 7 + Math.random() * 3, 2.6, 0, 0, Math.PI * 2); ctx.fill();
          if (torpImg && torpImg.complete) {
            const td = fitSpriteDims(torpImg, 28, 18);
            ctx.drawImage(torpImg, -td.w * 0.5, -td.h * 0.5, td.w, td.h);
          } else {
            ctx.fillStyle = '#f97316';
            ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(12, 0); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
          }
          ctx.restore();
        } else if (v.kind === 'ring') {
          v.life -= 0.055;
          if (v.life <= 0) { this.vfx.splice(i, 1); continue; }
          const rad = v.r + (v.maxR - v.r) * (1 - v.life);
          ctx.strokeStyle = v.color; ctx.globalAlpha = v.life; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(v.x, v.y, rad, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (v.kind === 'spark' || v.kind === 'shard') {
          v.x += v.vx; v.y += v.vy; v.life -= 0.045;
          if (v.life <= 0) { this.vfx.splice(i, 1); continue; }
          ctx.globalAlpha = v.life;
          ctx.fillStyle = v.kind === 'shard' ? '#38bdf8' : v.color;
          ctx.fillRect(v.x, v.y, v.kind === 'shard' ? 5 : 3, v.kind === 'shard' ? 5 : 3);
          ctx.globalAlpha = 1;
        }
      }

      const arenaW = ctx.canvas.width / Math.min(2, window.devicePixelRatio || 1);
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const p = this.popups[i];
        p.y -= 0.65; p.life -= 0.02;
        if (p.life <= 0) { this.popups.splice(i, 1); continue; }
        ctx.globalAlpha = Math.min(1, p.life * 1.4);
        ctx.font = '800 12px -apple-system, sans-serif';
        ctx.fillStyle = p.color || '#fff';
        ctx.textAlign = 'center';
        const pw = ctx.measureText(p.text).width;
        ctx.fillText(p.text, clampX(p.x, pw, arenaW, 8), Math.max(16, p.y));
        ctx.globalAlpha = 1;
      }
    }
  };

  /* REGISTER DELEGATED COMBAT UI ACTIONS */
  if (typeof SB.registerActions === 'function') {
    SB.registerActions({
      'end-turn': () => Combat.handleEndTurnClick(),
      'open-pile': (b) => { SB.Audio.playSfx('ui'); Combat.openPileModal(b.getAttribute('data-pile') || 'draw'); },
      'pile-filter': (b) => { Combat.pileState.filter = b.getAttribute('data-filter'); Combat.pileState.inspectId = null; Combat.renderPileModal(); },
      'pile-inspect-card': (b) => { Combat.pileState.inspectId = b.getAttribute('data-id'); Combat.renderPileModal(); },
      'inspect-subsys': (b) => {
        const s = SB.Data.SUBSYSTEMS[b.getAttribute('data-sub')];
        if (!s) return;
        if (b.getAttribute('data-sub') === 'flight_uplink') { Combat.openFlightDeck(); return; }
        SB.openModal(`FLAGSHIP SUBSYSTEM // ${s.name.toUpperCase()}`, `<p style="font-size:13px;line-height:1.5;">${s.icon} <strong>${s.name}</strong> — ${s.desc}</p>${SB.Data.renderKeywordBox(s.desc)}`);
      },
      'inspect-kw': (b) => {
        const kw = b.getAttribute('data-kw');
        const val = b.getAttribute('data-val');
        const ic = (SB.Data.STATUS_ICONS || {})[kw] || '';
        let now = '';
        if (kw === 'Morale' && SB.run) {
          const m = Math.round(SB.run.morale); const st = Combat.moraleState(m);
          now = `<div class="pill-row" style="margin-bottom:8px;"><span class="pill ${st.cls === 'buff' ? 'ok' : st.cls === 'debuff' ? 'warn' : ''}" style="font-size:15px;">${st.icon} MORALE ${m}% — ${st.label.toUpperCase()}</span></div><p style="font-size:13px;margin-bottom:8px;">${st.effect}</p>`;
        } else if (val != null) {
          now = `<div class="pill-row" style="margin-bottom:8px;"><span class="pill ok" style="font-size:15px;">${ic} ${kw.toUpperCase()}: ${val}</span></div>`;
        }
        SB.openModal(`TACTICAL STATUS // ${ic} ${kw.toUpperCase()}`, `${now}<div class="kw-box"><strong>${ic} ${kw}:</strong> ${SB.Data.KEYWORDS[kw] || ''}</div>${Combat.iconLegendHtml()}`);
      },
      'inspect-class-mech': () => Combat.openFlightDeck(),
      'open-boarding': (b) => { SB.Audio.playSfx('ui'); Combat.boardingChoice = 'trophy'; Combat.openBoardingModal(b.getAttribute('data-uid')); },
      'pick-boarding': (b) => { SB.Audio.playSfx('ui'); Combat.boardingChoice = b.getAttribute('data-choice'); Combat.openBoardingModal(Combat.boardingTargetUid); },
      'confirm-boarding': () => Combat.executeBoardingProtocol(),
      'claim-credits': () => {
        if (Combat.salvage && !Combat.salvage.creditsClaimed) {
          Combat.salvage.creditsClaimed = true;
          SB.run.credits += Combat.salvage.credits;
          SB.Audio.playSfx('confirm');
          SB.saveAll();
          Combat.openSalvageModal();
        }
      },
      'claim-fuel': () => {
        if (Combat.salvage && !Combat.salvage.fuelClaimed) {
          Combat.salvage.fuelClaimed = true;
          SB.run.fuel += Combat.salvage.fuel;
          SB.Audio.playSfx('confirm');
          SB.saveAll();
          Combat.openSalvageModal();
        }
      },
      'pick-salvage': (b) => {
        if (!Combat.salvage) return;
        SB.Audio.playSfx('ui');
        Combat.salvage.previewKind = b.getAttribute('data-kind');
        Combat.salvage.previewId = b.getAttribute('data-id');
        Combat.openSalvageModal();
      },
      'cancel-salvage': () => {
        if (!Combat.salvage) return;
        Combat.salvage.previewKind = null; Combat.salvage.previewId = null;
        Combat.openSalvageModal();
      },
      'confirm-salvage': () => {
        const s = Combat.salvage, r = SB.run;
        if (!s || !r || !s.previewId) return;
        SB.Audio.playSfx('confirm');
        if (s.previewKind === 'card' && !s.cardClaimed) {
          r.deck.push(s.previewId);
          s.cardClaimed = true;
          Combat.refreshDeckMounts();
        } else if (s.previewKind === 'subsys' && !s.subsysClaimed) {
          r.subsystems.push(s.previewId);
          s.subsysClaimed = true;
        }
        s.previewKind = null; s.previewId = null;
        SB.saveAll();
        Combat.openSalvageModal();
      },
      'finish-salvage': (btn, force) => {
        const s = Combat.salvage, r = SB.run;
        /* v3.11: never let rewards slip away silently */
        if (s && r && force !== true && !s.skipOk) {
          const miss = [];
          if (!s.cardClaimed && (s.cards.length || s.officerCard)) miss.push('a new card');
          if (s.subsystems.length && !s.subsysClaimed) miss.push('a subsystem');
          if (miss.length) {
            SB.askConfirm({ title: '⚠ UNCLAIMED SALVAGE',
              text: `You haven't taken ${miss.join(' or ')} yet. Leave without ${miss.length > 1 ? 'them' : 'it'}? (Skipping a card keeps your deck lean, so it can be the right call.) Credits and fuel are collected automatically.`,
              no: '← BACK TO SALVAGE', yes: 'UNDOCK WITHOUT IT',
              onNo: () => Combat.openSalvageModal(),
              onYes: () => {
                s.skipOk = true;
                if (!s.creditsClaimed) { r.credits += s.credits; s.creditsClaimed = true; }
                if (s.fuel > 0 && !s.fuelClaimed) { r.fuel += s.fuel; s.fuelClaimed = true; }
                SB.Audio.playSfx('confirm'); Combat.advanceAfterBattle();
              } });
            return;
          }
        }
        if (s && r) {
          if (!s.creditsClaimed) { r.credits += s.credits; s.creditsClaimed = true; }
          if (s.fuel > 0 && !s.fuelClaimed) { r.fuel += s.fuel; s.fuelClaimed = true; }
        }
        SB.Audio.playSfx('confirm');
        Combat.advanceAfterBattle();
      },
      'defeat-reset': () => { SB.closeModal(); SB.showScreen('screen-title'); }
    });
  }


  /* UNIVERSAL [data-tip] FLOATING TOOLTIP DELEGATE (DESKTOP HOVER + MOBILE TAP) */
  if (!SB._tipBound) {
    SB._tipBound = true;
    SB.showTip = function(el, clientX, clientY) {
      const box = document.getElementById('sb-tooltip');
      if (!box || !el) return;
      const title = el.getAttribute('data-tip-title') || '';
      const body = el.getAttribute('data-tip') || '';
      if (!body && !title) return;
      box.innerHTML = (title ? `<div class="tt-title"><span>${title}</span></div>` : '') + `<div>${body}</div>`;
      box.style.display = 'block';
      const rect = el.getBoundingClientRect();
      const bw = box.offsetWidth || 260, bh = box.offsetHeight || 72;
      let lx = (clientX || (rect.left + rect.width / 2)) - bw / 2;
      lx = Math.max(8, Math.min(window.innerWidth - bw - 8, lx));
      let ly = rect.bottom + 8;
      if (ly + bh > window.innerHeight - 8) ly = Math.max(8, rect.top - bh - 8);
      box.style.left = Math.round(lx) + 'px';
      box.style.top = Math.round(ly) + 'px';
    };
    SB.hideTip = function() {
      const box = document.getElementById('sb-tooltip');
      if (box) box.style.display = 'none';
    };
    document.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse') return;
      const t = e.target.closest('[data-tip]');
      if (t) SB.showTip(t, e.clientX, e.clientY);
    });
    document.addEventListener('pointerout', (e) => {
      if (e.pointerType !== 'mouse') return;
      const t = e.target.closest('[data-tip]');
      if (t && (!e.relatedTarget || !t.contains(e.relatedTarget))) SB.hideTip();
    });
    document.addEventListener('pointerdown', (e) => {
      const t = e.target.closest('[data-tip]');
      if (t && !t.hasAttribute('data-action')) {
        SB.showTip(t, e.clientX, e.clientY);
      } else {
        SB.hideTip();
      }
    });
  }

  SB.Combat = Combat;
  if (typeof SB.renderModulePills === 'function') SB.renderModulePills();
})();
