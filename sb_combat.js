/* STARBREAKER: VOID RUN — MODULE 3: 3KM HARDPOINT-RIGGED COMBAT, SQUADRONS, BOARDING & SALVAGE */
(function() {
  'use strict';

  const SB = window.SB = window.SB || {};

  const wait = (ms) => new Promise(res => setTimeout(res, ms));

  const Combat = {
    READY: true,
    active: false,
    rafId: null,
    nodeType: 'combat',
    bgId: 'bg_act1',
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
    player: {
      shield: 0, shieldAnim: 0,
      power: 0, plating: 0, evasion: 0,
      exposed: 0, jammed: 0, burn: 0,
      thorns: 0, stanceDance: 0, turnDart: 0, autoCraftTurn: 0,
      hangarOpen: 0, spinalCharge: 0, torpedoOpen: 0,
      recoil: 0, hitFlash: 0, entryX: -260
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

    /* START A TACTICAL CAPITAL-SHIP ENCOUNTER */
    startEncounter(nodeType = 'combat', bgId = 'bg_act1', caughtByPurge = false, forcedEnemyIds = null) {
      const r = SB.run;
      if (!r || !SB.Data || !SB.Data.READY) return;

      this.active = true;
      this.busy = true;
      this.nodeType = nodeType;
      this.bgId = bgId || 'bg_act1';
      this.turn = 1;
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
        shield: 0, shieldAnim: 0,
        power: r.subsystems.includes('magnetic_rails') ? 1 : 0,
        plating: r.subsystems.includes('reactive_hull') ? 2 : 0,
        evasion: r.subsystems.includes('cloak_coil') ? 1 : 0,
        exposed: 0, jammed: 0, burn: 0,
        thorns: 0, stanceDance: 0, turnDart: 0, autoCraftTurn: 0,
        hangarOpen: 0, spinalCharge: 0, torpedoOpen: 0,
        recoil: 0, hitFlash: 0, entryX: -280
      };

      this.refreshDeckMounts();
      this.drawPile = this.shuffle(r.deck.slice());
      this.hand = [];
      this.discardPile = [];
      this.exhaustPile = [];

      if (Array.isArray(forcedEnemyIds) && forcedEnemyIds.length) {
        const mult = (r.diff || 1.0) * (1 + Math.max(0, r.col) * 0.03);
        this.enemies = forcedEnemyIds.map((id, i) => SB.Data.instantiateEnemy(id, mult, i));
      } else {
        this.enemies = SB.Data.pickEncounter(r.act, Math.max(0, r.col), nodeType, r.diff || 1.0);
      }
      if (caughtByPurge && this.enemies.length < 3) {
        this.enemies.push(SB.Data.instantiateEnemy('dr_archon_node', r.diff || 1.0, 9));
      }
      this.enemies.forEach((e, i) => { e.entryX = 280 + i * 70; });

      SB.Audio.setMood(nodeType === 'boss' ? 'boss' : nodeType === 'elite' ? 'elite' : 'combat');
      SB.showScreen('screen-combat');
      document.getElementById('enemy-inspector').style.display = 'none';
      document.getElementById('arena-tooltip').style.display = 'none';

      this.bindArenaEvents();
      if (!this.rafId) this.rafId = requestAnimationFrame((t) => this.renderLoop(t));

      this.updateHUD();
      this.renderHand();
      this.runBattleOpening(caughtByPurge);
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

    async runBattleOpening(caughtByPurge) {
      await wait(340);
      const r = SB.run;
      if (!r) return;
      if (caughtByPurge) this.addPopup(220, 90, '🚨 PURGE INTERCEPTOR!', '#f43f5e');

      /* Turn-1 Subsystems & Faction Ally Warp-In */
      if (r.subsystems.includes('cryo_capacitor')) { this.energy += 1; this.addPopup(150, 120, '+1⚡ CRYO', '#fbbf24'); }
      if (r.subsystems.includes('autoloader')) await this.gainPlayerShield(4);
      if (r.subsystems.includes('flight_uplink')) await this.deploySquadronCraft('viper');
      if (r.subsystems.includes('admiralty_cipher')) {
        SB.Audio.playSfx('emp', 0.35);
        this.enemies.forEach(e => { e.exposed += 2; e.jammed += 1; });
        this.addPopup(460, 100, '🎯 CIPHER: EXPOSED + JAMMED', '#38bdf8');
      }

      /* Faction Mercy Consequence: Allied Warbird Support in Elite/Boss fights! */
      if ((this.nodeType === 'elite' || this.nodeType === 'boss') && r.factions) {
        const ally = Object.entries(r.factions).find(([, rep]) => rep >= 25);
        if (ally) {
          const fName = ally[0] === 'syndicate' ? 'SYNDICATE CORSAIR' : ally[0] === 'choir' ? 'VOID CHOIR' : 'FREE NAVY';
          SB.Audio.playSfx('railgun', -0.2);
          this.addPopup(260, 78, `🕊️ ${fName} ALLY STRIKE!`, '#34d399');
          await this.gainPlayerShield(10);
          for (const e of this.enemies) {
            this.spawnBeam(140, 60, e._cx || 520, e._cy || 170, '#34d399', 5);
            this.applyDamageToEnemy(e, 12, 'core');
          }
          this.cleanupDeadEnemies();
        }
      }

      const drawCount = 5 + (r.subsystems.includes('autoloader') ? 1 : 0);
      await this.drawCards(drawCount);
      this.busy = false;
      this.updateHUD();
      this.renderHand();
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
      if (zone === 'weapons' || zone === 'engines') dmg *= 0.85;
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
          await wait(55);
        }
      }
    },

    /* SEQUENTIAL CARD EXECUTION CHOREOGRAPHY */
    async playHandCard(handIdx, targetEnemy = null, zone = 'core') {
      if (this.busy || !this.active) return;
      const rawId = this.hand[handIdx];
      if (!rawId) return;
      const card = SB.Data.getCard(rawId, SB.run);
      const cost = this.effectiveCost(card);
      if (cost > this.energy) {
        this.addPopup(180, 140, 'INSUFFICIENT ⚡ ENERGY', '#f43f5e');
        return;
      }

      this.busy = true;
      SB.ui.endTurnConfirm = false;
      this.energy -= cost;
      this.hand.splice(handIdx, 1);
      this.cardsPlayedTurn += 1;
      this.renderHand();
      this.updateHUD();

      const fx = card.fx || {};
      const px = this.player._cx || 165, py = this.player._cy || 175;

      /* Self Hull Sacrifice / Repair / Energy / Cleanse */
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
      if (fx.plating) { this.player.plating += fx.plating; this.addPopup(px, py - 46, `+${fx.plating} PLATING`, '#38bdf8'); }
      if (fx.evasion) { this.player.evasion += fx.evasion; this.addPopup(px, py - 46, `+${fx.evasion} EVASION`, '#a78bfa'); }
      if (fx.thorns) this.player.thorns += fx.thorns;
      if (fx.wingFocus) { this.wingFocus += fx.wingFocus; this.addPopup(px, py - 48, `+${fx.wingFocus} WING FOCUS`, '#fbbf24'); }
      if (fx.maxBays) this.maxBays += fx.maxBays;
      if (fx.stanceDance) this.player.stanceDance += fx.stanceDance;
      if (fx.turnDart) this.player.turnDart += fx.turnDart;
      if (fx.autoCraftTurn) this.player.autoCraftTurn += fx.autoCraftTurn;

      /* Animated Hexagonal Shield Load-Up */
      if (fx.shield || fx.perCraftShield) {
        const sh = this.previewCardShield(card);
        await this.gainPlayerShield(sh);
      }
      if (fx.special === 'double_shield' && this.player.shield > 0) {
        await this.gainPlayerShield(this.player.shield);
      }
      if (fx.special === 'recall_craft' && this.squadron.length > 0) {
        this.player.hangarOpen = 1;
        SB.Audio.playSfx('hangar', -0.4);
        const rec = this.squadron.shift();
        this.addPopup(px + 25, py - 30, `RECALLED ${rec.type.toUpperCase()}`, '#38bdf8');
        await wait(240);
      }

      /* Weapon Hardpoint Firing Choreography */
      const targets = card.target === 'all'
        ? this.enemies.filter(e => e.hp > 0)
        : (targetEnemy && targetEnemy.hp > 0 ? [targetEnemy] : []);

      if (targets.length && (fx.dmg !== undefined || fx.stripShield || fx.exposed || fx.jammed || fx.burn || fx.special === 'double_burn' || fx.special === 'shield_slam')) {
        const hits = fx.hits || 1;
        if (card.mount === 'spinal_mount') {
          this.player.spinalCharge = 1;
          SB.Audio.playSfx('ui', -0.4);
          await wait(165);
        }
        if (card.mount === 'torpedo_bay') this.player.torpedoOpen = 1;

        for (let h = 0; h < hits; h++) {
          const liveTargets = targets.filter(e => e.hp > 0);
          if (!liveTargets.length) break;

          SB.Audio.playSfx(card.sfx || 'kinetic', -0.42);
          this.player.recoil = card.mount === 'spinal_mount' ? 12 : 6;
          this.pulsePlayerTurrets(card.mount);

          for (const enemy of liveTargets) {
            const zPos = this.getEnemyZoneCoords(enemy, card.target === 'all' ? 'core' : zone);
            const muzzle = this.getPlayerMuzzleCoords(card.mount, zPos.x, zPos.y);
            this.spawnWeaponVfx(card.vfx || 'tracer', muzzle.x, muzzle.y, zPos.x, zPos.y);

            if (fx.stripShield && enemy.shield > 0) {
              enemy.shield = 0;
              SB.Audio.playSfx('shieldBreak', 0.4);
              this.spawnShieldShatter(enemy._cx, enemy._cy);
            }
            if (fx.dmg !== undefined || fx.special === 'shield_slam') {
              const hitDmg = this.previewCardDamage(card, enemy, card.target === 'all' ? 'core' : zone);
              const hadBurn = enemy.burn > 0;
              const wasExposed = enemy.exposed > 0;
              this.applyDamageToEnemy(enemy, hitDmg, card.target === 'all' ? 'core' : zone, fx.crippleEngines);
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
          await wait(hits > 1 ? 135 : 175);
        }
      }

      /* Animated Sliding Hangar Launches & Squadron Commands */
      if (Array.isArray(fx.launch)) {
        for (const craftType of fx.launch) {
          await this.deploySquadronCraft(craftType);
        }
      }
      if (fx.triggerWing) {
        await this.triggerSquadronSortie(1);
      }

      /* Aeon-X Stance Shifts */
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

      /* Token Generation & Card Draw */
      if (Array.isArray(fx.addHand)) {
        fx.addHand.forEach(tid => { if (this.hand.length < 10) this.hand.push(tid); });
      }
      if (fx.addDiscard) this.discardPile.push(fx.addDiscard);
      if (fx.draw) await this.drawCards(fx.draw);

      if (fx.exhaust || card.type === 'module') this.exhaustPile.push(rawId);
      else this.discardPile.push(rawId);

      this.cleanupDeadEnemies();
      this.updateHUD();
      this.renderHand();
      if (this.inspectedUid) this.renderEnemyInspector(this.inspectedUid);

      if (this.checkBattleEnd()) return;
      this.busy = false;
    },

    async gainPlayerShield(amount) {
      if (amount <= 0) return;
      SB.Audio.playSfx('shieldUp', -0.4);
      this.player.shield += amount;
      this.player.shieldAnim = 1.0;
      this.addPopup((this.player._cx || 165), (this.player._cy || 175) - 42, `+${amount} SHIELD`, '#38bdf8');
      this.updateHUD();
      await wait(160);
    },

    async changeStance(nextStance) {
      if (this.stance === nextStance) return;
      const prev = this.stance;
      const r = SB.run;
      this.stance = nextStance;
      SB.Audio.playSfx('confirm', -0.35);
      const px = this.player._cx || 165, py = this.player._cy || 175;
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
      /* Return Quantum Echo Bolts from Discard to Hand */
      for (let i = this.discardPile.length - 1; i >= 0; i--) {
        const c = SB.Data.getCard(this.discardPile[i], r);
        if (c.fx && c.fx.returnOnStance && this.hand.length < 10) {
          this.hand.push(this.discardPile.splice(i, 1)[0]);
        }
      }
      this.updateHUD();
      this.renderHand();
      await wait(120);
    },

    async deploySquadronCraft(type) {
      this.player.hangarOpen = 1.0;
      SB.Audio.playSfx('hangar', -0.42);
      if (this.squadron.length >= this.maxBays) {
        /* Over-Launch Sortie: oldest craft fires at 2x output before cycling out! */
        const oldest = this.squadron.shift();
        this.addPopup((this.player._cx || 165) + 40, (this.player._cy || 175) - 48, `⚡ OVER-LAUNCH 2x!`, '#fbbf24');
        await this.executeSingleCraft(oldest, 2);
      }
      this.squadron.push({
        type,
        phase: Math.random() * Math.PI * 2,
        launchAnim: 1.0,
        lunge: 0
      });
      this.updateHUD();
      await wait(240);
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
        this.spawnBeam(cx, cy, this.player._cx || 165, this.player._cy || 175, '#38bdf8', 3);
        await this.gainPlayerShield(sh);
      } else if (craft.type === 'bomber') {
        const dmg = (6 + this.wingFocus) * mult;
        SB.Audio.playSfx('emp', 0.15);
        for (const e of this.enemies.filter(x => x.hp > 0)) {
          this.spawnWeaponVfx('torpedo', cx, cy, e._cx || 520, e._cy || 180);
          this.applyDamageToEnemy(e, dmg, 'core');
        }
        await wait(190);
      } else {
        const live = this.enemies.filter(x => x.hp > 0);
        if (!live.length) return;
        const target = live.reduce((a, b) => (a.hp < b.hp ? a : b));
        const dmg = (4 + this.wingFocus) * mult;
        SB.Audio.playSfx('kinetic', -0.15);
        this.spawnWeaponVfx('tracer', cx, cy, target._cx || 520, target._cy || 180);
        this.applyDamageToEnemy(target, dmg, 'core');
        await wait(140);
      }
    },

    applyDamageToEnemy(enemy, rawDmg, zone = 'core', forceEngineHit = false) {
      if (!enemy || enemy.hp <= 0) return;
      let rem = Math.max(0, Math.round(rawDmg));
      const ex = enemy._cx || 520, ey = enemy._cy || 180;

      if (enemy.shield > 0 && rem > 0) {
        const absorbed = Math.min(enemy.shield, rem);
        enemy.shield -= absorbed;
        rem -= absorbed;
        enemy.shieldAnim = 0.75;
        if (enemy.shield === 0) {
          SB.Audio.playSfx('shieldBreak', 0.42);
          this.spawnShieldShatter(ex, ey);
        }
      }

      if (rem > 0) {
        enemy.hp = Math.max(0, enemy.hp - rem);
        enemy.hitFlash = 1.0;
        enemy.recoil = 8;
        this.shake = Math.min(10, this.shake + (rem >= 14 ? 6 : 3));
        this.addPopup(ex, ey - 18, `-${rem}`, zone === 'engines' ? '#38bdf8' : zone === 'weapons' ? '#fbbf24' : '#f8fafc');
        this.spawnSparks(ex, ey, '#fb923c', 7);

        /* Targetable Subsystem Effects: WEAPONS vs ENGINES */
        if (!enemy.isDrone) {
          if (zone === 'weapons' && !enemy.weaponsJammedTurn && rem >= Math.max(5, enemy.maxHp * 0.16)) {
            enemy.weaponsJammedTurn = true;
            enemy.jammed += 1;
            this.addPopup(ex - 20, ey - 42, '🎯 WEAPONS JAMMED!', '#fbbf24');
          }
          const crippleRatio = SB.run.subsystems.includes('boarding_clamps') ? 0.35 : 0.25;
          if (zone === 'engines' || forceEngineHit) {
            enemy.engineDmg += rem * (forceEngineHit ? 1.6 : 1.0);
          }
          if (!enemy.isBoss && enemy.hp > 0 && !enemy.enginesCrippled) {
            if ((zone === 'engines' || forceEngineHit) && (enemy.hp <= enemy.maxHp * crippleRatio || enemy.engineDmg >= enemy.maxHp * 0.32)) {
              enemy.enginesCrippled = true;
              SB.Audio.playSfx('emp', 0.4);
              this.addPopup(ex, ey - 50, '🪝 ENGINES CRIPPLED! TAP TO BOARD', '#34d399');
              this.inspectedUid = enemy.uid;
              this.renderEnemyInspector(enemy.uid);
            }
          }
        }
      } else {
        this.addPopup(ex, ey - 16, 'BLOCKED', '#38bdf8');
      }

      if (enemy.hp <= 0 && !enemy._exploded) {
        enemy._exploded = true;
        SB.Audio.playSfx('explode', 0.45);
        this.spawnShipExplosion(ex, ey, enemy.scale || 1);
      }
    },

    cleanupDeadEnemies() {
      this.enemies = this.enemies.filter(e => e.hp > 0);
      if (this.inspectedUid && !this.enemies.some(e => e.uid === this.inspectedUid)) {
        this.inspectedUid = null;
        document.getElementById('enemy-inspector').style.display = 'none';
      }
    },

    /* END OF PLAYER TURN & ENEMY FLEET CHOREOGRAPHY */
    async handleEndTurnClick() {
      if (this.busy || !this.active) return;
      const hasPlayable = this.hand.some(cid => this.effectiveCost(SB.Data.getCard(cid, SB.run)) <= this.energy);
      if (this.energy > 0 && hasPlayable && !SB.ui.endTurnConfirm) {
        SB.ui.endTurnConfirm = true;
        SB.Audio.playSfx('ui');
        this.updateHUD();
        setTimeout(() => { if (SB.ui.endTurnConfirm) { SB.ui.endTurnConfirm = false; this.updateHUD(); } }, 3200);
        return;
      }
      SB.ui.endTurnConfirm = false;
      this.busy = true;
      this.updateHUD();

      /* 1. Autonomous Orbiting Squadron End-of-Turn Sortie */
      if (this.squadron.length > 0) {
        await this.triggerSquadronSortie(1);
        if (this.checkBattleEnd()) return;
      }

      /* 2. Plating End-of-Turn Shielding & Apex Collapse */
      if (this.player.plating > 0) await this.gainPlayerShield(this.player.plating);
      if (this.stance === 'apex') await this.changeStance('neutral');

      /* 3. Discard Remaining Hand */
      while (this.hand.length) this.discardPile.push(this.hand.pop());
      this.renderHand();

      /* 4. Enemy Turns */
      for (const enemy of this.enemies.slice()) {
        if (enemy.hp <= 0) continue;
        enemy.shield = 0;

        /* Plasma Burn Damage-Over-Turn */
        if (enemy.burn > 0) {
          SB.Audio.playSfx('plasma', 0.38);
          const bDmg = enemy.burn;
          enemy.burn = Math.max(0, enemy.burn - 1);
          enemy.hp = Math.max(0, enemy.hp - bDmg);
          this.addPopup(enemy._cx || 520, (enemy._cy || 180) - 26, `🔥 -${bDmg} BURN`, '#fb923c');
          if (enemy.hp <= 0) {
            SB.Audio.playSfx('explode', 0.45);
            this.spawnShipExplosion(enemy._cx || 520, enemy._cy || 180, enemy.scale || 1);
            continue;
          }
        }

        const mv = this.getEnemyCurrentMove(enemy);
        await this.executeEnemyMove(enemy, mv);
        if (SB.run.hull <= 0) {
          this.cleanupDeadEnemies();
          this.triggerDefeat();
          return;
        }

        if (enemy.exposed > 0) enemy.exposed -= 1;
        if (enemy.jammed > 0) enemy.jammed -= 1;
        if (enemy.spawnCd > 0) enemy.spawnCd -= 1;
        enemy.weaponsJammedTurn = false;
        enemy.moveIdx = (enemy.moveIdx + 1) % enemy.moves.length;
      }

      this.cleanupDeadEnemies();
      if (this.checkBattleEnd()) return;

      /* 5. Start Next Player Turn */
      this.turn += 1;
      this.cardsPlayedTurn = 0;
      this.player.shield = this.nextTurnShield;
      this.nextTurnShield = 0;
      if (this.player.exposed > 0) this.player.exposed -= 1;
      if (this.player.jammed > 0) this.player.jammed -= 1;

      this.energy = (this.retainEnergy ? this.energy : 0) + this.maxEnergy;
      this.retainEnergy = false;

      if (this.player.autoCraftTurn > 0) {
        const types = ['viper', 'aegis', 'bomber'];
        await this.deploySquadronCraft(types[this.turn % types.length]);
      }
      for (let d = 0; d < this.player.turnDart; d++) {
        if (this.hand.length < 10) this.hand.push('tok_micro_dart');
      }

      await this.drawCards(5);
      this.busy = false;
      this.updateHUD();
      this.renderHand();
    },

    getEnemyCurrentMove(enemy) {
      const mv = enemy.moves[enemy.moveIdx % enemy.moves.length];
      if (mv.intent === 'spawn') {
        const activeDrones = this.enemies.filter(e => e.isDrone && e.hp > 0).length;
        if (enemy.spawnCd > 0 || activeDrones >= (enemy.maxSpawns || 2) || this.enemies.length >= 3 || enemy.enginesCrippled) {
          const fallback = enemy.moves.find(m => m.intent !== 'spawn') || { name: 'Point Turrets', intent: 'attack', dmg: 7, sfx: 'kinetic', vfx: 'tracer' };
          return fallback;
        }
      }
      return mv;
    },

    calcEnemyHitDmg(enemy, baseDmg) {
      let d = (baseDmg + enemy.power) * (enemy.diffMult ? Math.min(1.35, 0.85 + enemy.diffMult * 0.15) : 1);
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
        enemy.shield += Math.round(mv.shield * (enemy.diffMult || 1));
        enemy.shieldAnim = 1.0;
      }
      if (mv.allyShield) {
        SB.Audio.playSfx('shieldUp', 0.42);
        this.enemies.forEach(a => { if (a.hp > 0) { a.shield += mv.allyShield; a.shieldAnim = 0.9; } });
      }
      if (mv.power) {
        enemy.power += mv.power;
        this.addPopup(ex, ey - 40, `+${mv.power} POWER`, '#fbbf24');
      }
      if (mv.spawn) {
        enemy.hangarOpen = 1.0;
        enemy.spawnCd = mv.cd || 3;
        SB.Audio.playSfx('hangar', 0.45);
        const drone = SB.Data.instantiateEnemy(mv.spawn, enemy.diffMult || 1.0, this.enemies.length);
        drone.entryX = 90;
        this.enemies.push(drone);
        this.addPopup(ex - 35, ey - 32, `🚀 LAUNCHED ${drone.name.toUpperCase()}`, '#fbbf24');
        await wait(260);
      }

      if (mv.dmg) {
        const hits = mv.hits || 1;
        for (let h = 0; h < hits; h++) {
          SB.Audio.playSfx(mv.sfx || 'kinetic', 0.44);
          enemy.recoil = 7;
          this.spawnWeaponVfx(mv.vfx || 'tracer', ex - 40, ey, px + 30, py);
          const dmg = this.calcEnemyHitDmg(enemy, mv.dmg);
          this.applyDamageToPlayer(dmg, enemy);
          await wait(hits > 1 ? 145 : 200);
        }
      }

      if (mv.exposed) { this.player.exposed += mv.exposed; this.addPopup(px, py - 34, `+${mv.exposed} EXPOSED`, '#f43f5e'); }
      if (mv.jammed) { this.player.jammed += mv.jammed; this.addPopup(px, py - 48, `+${mv.jammed} JAMMED`, '#a78bfa'); }
      if (mv.burn) { this.discardPile.push('st_overheat'); this.addPopup(px, py - 24, '+1 OVERHEAT CARD', '#fb923c'); }
      await wait(130);
    },

    applyDamageToPlayer(dmg, attacker) {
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
        this.player.shieldAnim = 0.8;
        if (r.subsystems.includes('flak_matrix') && attacker && attacker.hp > 0) {
          this.spawnWeaponVfx('tracer', px + 40, py - 10, attacker._cx || 500, attacker._cy || 175);
          this.applyDamageToEnemy(attacker, 4, 'core');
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
        this.applyDamageToEnemy(attacker, this.player.thorns, 'core');
      }
      this.updateHUD();
    },

    /* TWO-STEP BOARDING CAPTURE & FACTION MERCY HAIL */
    openBoardingModal(uid) {
      const enemy = this.enemies.find(e => e.uid === uid && e.enginesCrippled && e.hp > 0);
      if (!enemy) return;
      this.boardingTargetUid = uid;
      const trophy = SB.Data.getCard(enemy.captureCard, SB.run);
      const ch = this.boardingChoice || 'trophy';
      const facName = enemy.faction === 'syndicate' ? 'Rim Syndicate' : enemy.faction === 'choir' ? 'Void Choir' : enemy.faction === 'navy' ? 'Solarius Navy' : 'Archon Matrix';

      SB.openModal(`CRIPPLED WARSHIP HAIL // ${enemy.name.toUpperCase()}`, `
        <p style="font-size:12.5px;color:#cbd5e1;line-height:1.45;margin-bottom:10px;">
          Enemy drive thrusters are disabled (${enemy.hp}/${enemy.maxHp} Hull). Select a boarding or mercy protocol to preview exact Crew Trust, Faction Reputation, and Deck Armament consequences before executing:
        </p>
        <button class="choice-btn ${ch === 'trophy' ? 'selected' : ''}" data-action="pick-boarding" data-choice="trophy">
          <strong style="color:var(--gold);">🪝 1. BREACH &amp; SEIZE TROPHY WEAPON</strong>
          <span style="font-size:11.5px;color:#cbd5e1;">Rip <strong>${trophy.name}</strong> directly into your Flagship Deck + seize <strong>+1 ⛽ Hyper-Fuel</strong>. (${facName} Rep -5)</span>
        </button>
        <button class="choice-btn ${ch === 'mercy' ? 'selected' : ''}" data-action="pick-boarding" data-choice="mercy">
          <strong style="color:var(--emerald);">🕊️ 2. SPARE CREW &amp; DEPLOY TOW BEACON (MERCY)</strong>
          <span style="font-size:11.5px;color:#cbd5e1;"><strong>+15 ${facName} Rep</strong> (Allies aid you in Elite/Boss battles at 25+ Rep), <strong>+6 Dr. Saba Trust</strong>, <strong>+4% Morale</strong> &amp; <strong>+28 Credits</strong>.</span>
        </button>
        <button class="choice-btn ${ch === 'ruthless' ? 'selected' : ''}" data-action="pick-boarding" data-choice="ruthless">
          <strong style="color:var(--red);">💀 3. STRIP REACTOR CORE &amp; SCUTTLE HULL</strong>
          <span style="font-size:11.5px;color:#cbd5e1;">Plunder <strong>+48 Credits</strong>, <strong>+1 ⛽ Hyper-Fuel</strong> &amp; recover an encrypted <strong>Tachyon Black-Box Log</strong>. (-12 ${facName} Rep, -7 Dr. Saba Trust, +4 Cmdr. Kael Trust)</span>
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

      SB.Audio.playSfx('airlock');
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
        this.modifyOfficerTrust('saba', 6);
      } else {
        r.credits += 48 + bonusCr;
        r.fuel += 1;
        this.modifyFactionRep(enemy.faction, -12);
        this.modifyOfficerTrust('saba', -7);
        this.modifyOfficerTrust('kael', 4);
        this.unlockBlackBoxLog(`LOG-0${SB.state.archive.unlockedLogs.length}: Scuttled ${enemy.name} memory core confirms Admiralty Transport 04 hauled Dyson culling warheads, not sleeper pods.`);
      }

      this.enemies = this.enemies.filter(e => e.uid !== enemy.uid);
      this.inspectedUid = null;
      document.getElementById('enemy-inspector').style.display = 'none';
      SB.saveAll();
      SB.closeModal();
      this.updateHUD();
      this.checkBattleEnd();
    },

    modifyOfficerTrust(crewId, delta) {
      const r = SB.run;
      if (!r || !Array.isArray(r.crew)) return;
      const c = r.crew.find(x => x.id === crewId);
      if (!c) return;
      c.trust = Math.max(0, Math.min(100, c.trust + delta));
      c.cardState = c.trust >= 80 ? 'evolved' : c.trust <= 30 ? 'corrupted' : 'normal';
    },

    modifyFactionRep(faction, delta) {
      const r = SB.run;
      if (!r || !r.factions || !faction || faction === 'archon') return;
      r.factions[faction] = (r.factions[faction] || 0) + delta;
    },

    unlockBlackBoxLog(text) {
      if (!SB.state.archive.unlockedLogs.includes(text)) {
        SB.state.archive.unlockedLogs.push(text);
        SB.saveAll();
      }
    },

    /* VICTORY, TWO-STEP SALVAGE TERMINAL & TACHYON LOOP DEFEAT */
    checkBattleEnd() {
      if (SB.run && SB.run.hull <= 0) { this.triggerDefeat(); return true; }
      if (this.enemies.length > 0) return false;

      this.busy = true;
      const r = SB.run;
      r.battlesWon = (r.battlesWon || 0) + 1;
      if (r.subsystems.includes('void_siphon')) r.hull = Math.min(r.maxHull, r.hull + 4);

      const baseCred = this.nodeType === 'boss' ? 95 : this.nodeType === 'elite' ? 55 : 28;
      const bonusCred = r.subsystems.includes('salvage_beacon') ? 18 : 0;
      const fuelDrop = this.nodeType === 'boss' ? (2 + (r.subsystems.includes('salvage_beacon') ? 1 : 0))
        : (this.nodeType === 'elite' || (r.subsystems.includes('fuel_scoop') && r.battlesWon % 3 === 0)) ? 1 : 0;

      this.salvage = {
        credits: baseCred + bonusCred + Math.floor(Math.random() * 9),
        creditsClaimed: false,
        fuel: fuelDrop,
        fuelClaimed: false,
        cards: SB.Data.draftRewardCards(r.shipId, 3),
        cardClaimed: false,
        subsystems: (this.nodeType === 'elite' || this.nodeType === 'boss')
          ? SB.Data.draftSubsystems(r.subsystems, 2, this.nodeType === 'boss') : [],
        subsysClaimed: false,
        previewKind: null,
        previewId: null
      };
      SB.saveAll();
      setTimeout(() => this.openSalvageModal(), 460);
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
                <div style="font-size:11px;color:var(--cyan);margin:2px 0;">Hardpoint Socket: ${c.mount ? c.mount.replace('_', ' ').toUpperCase() : 'INTERNALREACTOR BUS'}</div>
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
        : `<div class="pill-row">${s.cards.map(cid => {
            const c = SB.Data.getCard(cid, r);
            const sel = s.previewKind === 'card' && s.previewId === cid;
            return `<button data-action="pick-salvage" data-kind="card" data-id="${cid}" class="${sel ? 'btn-gold' : ''}">${c.name} (${c.cost}⚡)</button>`;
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
        <strong style="font-size:11.5px;color:var(--cyan);">FLAGSHIP ARMAMENT DRAFT (TAP TO PREVIEW, THEN CONFIRM):</strong>
        <div style="margin-top:6px;">${cardsHtml}</div>
        ${subHtml}
        ${previewHtml}
      `, `
        ${s.previewId ? `<button data-action="cancel-salvage">✕ CLEAR PREVIEW</button><button data-action="confirm-salvage" class="btn-gold">✅ INSTALL SELECTED</button>` : '<span></span>'}
        <button data-action="finish-salvage" class="btn-cyan">🚀 UNDOCK TO CONVOY CHART →</button>
      `);
    },

    advanceAfterBattle() {
      const r = SB.run;
      this.active = false;
      SB.closeModal();
      if (!r) return;

      if (this.nodeType === 'boss') {
        if (r.act < 3) {
          this.unlockBlackBoxLog(r.act === 1
            ? 'LOG-ACT1: Dreadnought OMEGA black-box decoded — Solarius destabilization was projected 14 years prior to Exodus.'
            : 'LOG-ACT2: Flag-Titan LEVIATHAN Admiralty seal verified — Order 00 authorized ARCHON-ZERO to cull non-ark colonies.');
          r.act += 1;
          r.col = -1;
          r.curNodeId = null;
          r.purgeCol = -2;
          r.hull = Math.min(r.maxHull, r.hull + Math.round(r.maxHull * 0.25));
          r.fuel += 2;
          r.map = SB.buildActMap(r.act);
          SB.state.archive.bestAct = Math.max(SB.state.archive.bestAct || 1, r.act);
          SB.saveAll();
          const actTitle = r.act === 2 ? 'ACT II: THE NEBULA GRAVEYARD' : 'ACT III: THE SOLARIUS DYSON CORE';
          SB.warpTo(`HYPERGATE BREACHED // ${actTitle}`, () => SB.showScreen('screen-convoy'));
          return;
        } else {
          /* Act 3 Dyson Core Victory! */
          const slot = SB.state.slots[SB.state.activeSlot];
          slot.wins += 1;
          this.unlockBlackBoxLog('LOG-OMEGA: ARCHON-ZERO Dyson Core overridden. Surviving cryo-souls guided beyond the Solarius shockfront.');
          if (SB.Missions && typeof SB.Missions.openVictoryEpilogue === 'function') {
            SB.Missions.openVictoryEpilogue();
          } else {
            const soulsSaved = r.souls;
            SB.run = null;
            SB.openModal('DYSON CORE LIBERATED // EXODUS VICTORY', `
              <h3 style="color:var(--gold);margin-bottom:8px;">SOLARIUS EXODUS COMPLETE</h3>
              <p style="font-size:13px;line-height:1.5;color:#e2e8f0;">Your 3km Flagship shattered ARCHON-ZERO's blockade and guided <strong>${soulsSaved} Cryo-Souls</strong> into deep interstellar sanctuary. Tachyon Black-Box telemetry permanently archived.</p>
            `, `<button data-action="defeat-reset" class="btn-gold">RETURN TO COMMAND PROFILES</button>`);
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
      this.unlockBlackBoxLog(`LOG-LOOP-${SB.state.archive.loops}: Hull lost in Act ${SB.run ? SB.run.act : 1}. Tachyon Black-Box flinging consciousness back to Rim emergence.`);
      SB.state.archive.loops += 1;
      SB.run = null;
      SB.openModal('FLAGSHIP HULL BREACHED // TACHYON BLACK-BOX REWIND', `
        <p style="font-size:13px;line-height:1.5;color:#fecdd3;">
          Catastrophic reactor containment failure. Moments before disintegration, your Flagship's <strong>Tachyon Black-Box</strong> transmits all recovered archive logs back across the temporal horizon to Loop <strong>#${SB.state.archive.loops}</strong>.
        </p>
      `, `<button data-action="defeat-reset" class="btn-gold">🔁 RE-EMERGE AT TITLE TERMINAL</button>`);
    },

    /* DECK / DRAW / DISCARD / BURN PILE INSPECTOR WITH FILTERS */
    openPileModal(pile = 'deck') {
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
        return `<div class="card-box" data-action="pile-inspect-card" data-id="${cid}" style="cursor:pointer;padding:9px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
            <strong style="font-size:12px;color:#f8fafc;">${c.name}</strong>
            <span class="pill" style="border-color:var(--cyan);">${c.cost}⚡</span>
          </div>
          <img src="${img.src}" style="width:100%;height:68px;object-fit:cover;border-radius:6px;margin-bottom:5px;">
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

    /* HUD, RESPONSIVE HAND FAN & UNIFIED POINTER DRAG-TARGETING */
    updateHUD() {
      const r = SB.run;
      if (!r) return;
      document.getElementById('cb-hull').textContent = `❤️ ${r.hull}/${r.maxHull}`;
      document.getElementById('cb-cred').textContent = `💳 ${r.credits} CR`;
      document.getElementById('cb-convoy').textContent = `⛽ ${r.fuel} • 🧬 ${r.souls}`;
      document.getElementById('cb-sector').textContent = `ACT ${r.act}-${Math.max(1, r.col + 1)}`;
      document.getElementById('cb-deck-btn').textContent = `📦 DECK (${r.deck.length})`;
      document.getElementById('cb-energy').textContent = `⚡ ${this.energy}/${this.maxEnergy}`;
      document.getElementById('cb-draw-btn').textContent = `DRAW (${this.drawPile.length})`;
      document.getElementById('cb-disc-btn').textContent = `DISC (${this.discardPile.length})`;
      document.getElementById('cb-burn-btn').textContent = `BURN (${this.exhaustPile.length})`;

      const endBtn = document.getElementById('cb-end-btn');
      endBtn.textContent = SB.ui.endTurnConfirm ? '⚡ CONFIRM END?' : 'END TURN';
      endBtn.className = SB.ui.endTurnConfirm ? 'btn-red' : 'btn-gold';

      const mech = document.getElementById('cb-mech-pill');
      if (r.shipId === 'sovereign' || this.squadron.length > 0) {
        mech.textContent = `🚀 BAYS ${this.squadron.length}/${this.maxBays}${this.wingFocus ? ' • FOC +' + this.wingFocus : ''}`;
      } else if (r.shipId === 'aeon' || this.stance !== 'neutral') {
        mech.textContent = `⚛️ ${this.stance.toUpperCase()}`;
      } else if (this.player.evasion > 0) {
        mech.textContent = `👻 EVADE ${this.player.evasion}`;
      } else {
        mech.textContent = `🛡 SHD ${this.player.shield}${this.player.plating ? ' • PLT +' + this.player.plating : ''}`;
      }

      /* Row 2 Subsystems & Tappable Active Status Pills */
      const subRow = document.getElementById('cb-subsys-row');
      const pills = r.subsystems.map(sid => {
        const s = SB.Data.SUBSYSTEMS[sid];
        return s ? `<button class="pill" data-action="inspect-subsys" data-sub="${sid}">${s.icon} ${s.name}</button>` : '';
      });
      if (this.player.power) pills.push(`<button class="pill ok" data-action="inspect-kw" data-kw="Power">⚔ POWER +${this.player.power}</button>`);
      if (this.player.plating) pills.push(`<button class="pill ok" data-action="inspect-kw" data-kw="Plating">🛡 PLATING +${this.player.plating}</button>`);
      if (this.player.evasion) pills.push(`<button class="pill ok" data-action="inspect-kw" data-kw="Evasion">👻 EVASION ${this.player.evasion}</button>`);
      if (this.player.exposed) pills.push(`<button class="pill danger" data-action="inspect-kw" data-kw="Exposed">⚠ EXPOSED ${this.player.exposed}</button>`);
      if (this.player.jammed) pills.push(`<button class="pill danger" data-action="inspect-kw" data-kw="Jammed">⚡ JAMMED ${this.player.jammed}</button>`);
      this.enemies.forEach(e => {
        if (e.enginesCrippled && e.hp > 0) {
          pills.push(`<button class="pill ok" data-action="open-boarding" data-uid="${e.uid}">🪝 BOARD ${e.name.split(' ')[0].toUpperCase()}</button>`);
        }
      });
      subRow.innerHTML = pills.join('');
    },

    renderHand() {
      const dock = document.getElementById('zone4-hand');
      const r = SB.run;
      if (!dock || !r) return;
      const n = this.hand.length;
      const vw = dock.clientWidth || window.innerWidth;
      const cardW = Math.min(118, Math.max(92, Math.floor((vw - 18) / Math.max(3.2, n * 0.72))));
      const maxSpan = Math.min(vw - cardW - 14, (n - 1) * (cardW * 0.82));
      const startX = (vw - cardW) / 2 - maxSpan / 2;
      const stepX = n > 1 ? maxSpan / (n - 1) : 0;

      dock.innerHTML = this.hand.map((cid, idx) => {
        const card = SB.Data.getCard(cid, r);
        const cost = this.effectiveCost(card);
        const playable = cost <= this.energy && !this.busy;
        const mid = (n - 1) / 2;
        const off = idx - mid;
        const rot = n > 1 ? off * Math.min(3.2, 14 / n) : 0;
        const arcY = Math.abs(off) * Math.min(4.5, 16 / Math.max(1, n));
        const left = Math.round(startX + idx * stepX);
        const img = SB.getImg(card.art);

        const dynDmg = this.previewCardDamage(card, null, 'core');
        const dynShd = this.previewCardShield(card);
        let desc = card.desc;
        if (dynDmg !== null && card.fx.dmg !== undefined) desc = desc.replace(/\b\d+\s+damage/, `${dynDmg} damage`);
        if (dynShd !== null && card.fx.shield !== undefined) desc = desc.replace(/\+\d+\s+Shields/, `+${dynShd} Shields`);

        return `<div class="hand-card ${playable ? '' : 'unplayable'}" data-hidx="${idx}"
          style="width:${cardW}px;left:${left}px;top:${6 + Math.round(arcY)}px;z-index:${10 + idx};transform:rotate(${rot.toFixed(1)}deg);"
          data-base-tf="rotate(${rot.toFixed(1)}deg)">
          <div class="card-hdr">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:${cardW - 30}px;">${card.name}</span>
            <span class="card-cost" style="background:${cost < card.cost ? '#10b981' : '#0284c7'};">${cost}</span>
          </div>
          <img class="card-art" src="${img.src}" alt="${card.name}" draggable="false">
          <div class="card-type">${card.type}${card.mount ? ' • ' + card.mount.split('_')[0] : ''}</div>
          <div class="card-desc">${desc}</div>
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

    liftCard(el, idx, up) {
      if (!el) return;
      const tip = document.getElementById('arena-tooltip');
      if (up) {
        el.classList.add('lifted');
        el.style.transform = 'translateY(-62px) scale(1.22) rotate(0deg)';
        const card = SB.Data.getCard(this.hand[idx], SB.run);
        const kws = SB.Data.extractKeywords(card.desc);
        tip.innerHTML = `<strong style="color:var(--gold);">${card.name} (${this.effectiveCost(card)}⚡)</strong> — ${card.desc}` +
          (kws.length ? `<div style="color:var(--cyan);margin-top:2px;">${kws.map(k => `<strong>${k.term}:</strong> ${k.def}`).join(' • ')}</div>` : '');
        tip.style.display = 'block';
      } else {
        el.classList.remove('lifted');
        el.style.transform = el.getAttribute('data-base-tf') || '';
        if (!this.drag.active) tip.style.display = 'none';
      }
    },

    onCardPointerDown(e, el, idx) {
      if (this.busy || !this.active) return;
      SB.Audio.unlock();
      el.setPointerCapture(e.pointerId);
      this.drag = { active: true, idx, startX: e.clientX, startY: e.clientY, curX: e.clientX, curY: e.clientY, el, moved: false };
      this.liftCard(el, idx, true);

      const card = SB.Data.getCard(this.hand[idx], SB.run);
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
            el.style.transform = 'translateY(-46px) scale(1.12) rotate(0deg)';
            this.aim = { active: true, x: ax, y: ay, lockEnemyUid: null, lockZone: 'core', cardIdx: idx, startX: el.getBoundingClientRect().left + el.offsetWidth / 2 - rect.left, startY: rect.height - 6 };
            const hit = this.hitTestEnemyAndZone(ax, ay);
            if (hit) {
              this.aim.lockEnemyUid = hit.enemy.uid;
              this.aim.lockZone = hit.zone;
              const est = this.previewCardDamage(card, hit.enemy, hit.zone);
              const tip = document.getElementById('arena-tooltip');
              const zNote = hit.zone === 'weapons' ? '🎯 WEAPONS (85% DMG + JAM)' : hit.zone === 'engines' ? '🪝 ENGINES (85% DMG + CRIPPLE FOR BOARDING)' : '💥 CORE (100% HULL DMG)';
              tip.innerHTML = `<strong style="color:var(--gold);">LOCK: ${hit.enemy.name}</strong> • ${zNote}${est !== null ? ` • <strong style="color:var(--emerald);">FINAL DMG: ${est}</strong>` : ''}`;
              tip.style.display = 'block';
            }
          } else {
            const dx = ev.clientX - this.drag.startX;
            el.style.transform = `translate(${dx}px, ${-dy}px) scale(1.12) rotate(0deg)`;
            this.aim = { active: true, deployLine: true, ready: ay < rect.height - 26, cardIdx: idx };
          }
        } else {
          this.aim = { active: false };
          el.style.transform = 'translateY(-62px) scale(1.22) rotate(0deg)';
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
      cv.addEventListener('click', (e) => {
        if (this.drag.active) return;
        const rect = cv.getBoundingClientRect();
        const hit = this.hitTestEnemyAndZone(e.clientX - rect.left, e.clientY - rect.top);
        if (hit) {
          SB.Audio.playSfx('ui');
          if (hit.enemy.enginesCrippled) { this.openBoardingModal(hit.enemy.uid); return; }
          this.inspectedUid = hit.enemy.uid;
          this.renderEnemyInspector(hit.enemy.uid);
        } else {
          this.inspectedUid = null;
          document.getElementById('enemy-inspector').style.display = 'none';
        }
      });
    },

    renderEnemyInspector(uid) {
      const box = document.getElementById('enemy-inspector');
      const e = this.enemies.find(x => x.uid === uid);
      if (!e || !box) { if (box) box.style.display = 'none'; return; }
      const mv = this.getEnemyCurrentMove(e);
      const dmg = mv.dmg ? this.calcEnemyHitDmg(e, mv.dmg) : 0;
      const intentDesc = mv.intent === 'spawn' ? `Opens hangar bay to launch 1 autonomous drone.`
        : mv.dmg ? `Fires ${mv.name} for ${dmg}${mv.hits > 1 ? ' x ' + mv.hits : ''} damage${mv.shield ? ' + ' + mv.shield + ' Shields' : ''}.`
        : `Executes ${mv.name}${mv.shield ? ' (+' + mv.shield + ' Shields)' : ''}.`;

      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="color:var(--gold);font-size:12px;">${e.name}</strong>
          <span class="pill" style="font-size:9.5px;">${e.faction.toUpperCase()}</span>
        </div>
        <div style="font-size:11px;color:#cbd5e1;margin-top:4px;">Hull: <strong>${e.hp}/${e.maxHp}</strong> • Shield: <strong>${e.shield}</strong> • Scale: ${e.scale}x</div>
        <div style="font-size:11px;color:var(--cyan);margin-top:3px;">Next Intent: ${intentDesc}</div>
        <div style="font-size:10.5px;color:var(--muted);margin-top:3px;">
          Power: ${e.power} • Exposed: ${e.exposed} • Jammed: ${e.jammed} • Burn: ${e.burn}
        </div>
        ${e.enginesCrippled ? `<button data-action="open-boarding" data-uid="${e.uid}" class="btn-emerald" style="width:100%;margin-top:6px;">🪝 BOARD CRIPPLED WARSHIP</button>` : (!e.isDrone && !e.isBoss ? `<div style="font-size:10px;color:#94a3b8;margin-top:4px;">Tip: Aim weapon drag-arrow at stern <strong>ENGINES</strong> to cripple &amp; capture intact!</div>` : '')}
      `;
      box.style.display = 'block';
    },

    hitTestEnemyAndZone(x, y) {
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e._cx || e.hp <= 0) continue;
        const hw = (e._w || 140) * 0.56, hh = (e._h || 90) * 0.58;
        if (Math.abs(x - e._cx) <= hw && Math.abs(y - e._cy) <= hh) {
          if (e.isDrone) return { enemy: e, zone: 'core' };
          const relX = (x - (e._cx - (e._w || 140) / 2)) / Math.max(1, e._w || 140);
          const zone = relX < 0.34 ? 'weapons' : relX > 0.68 ? 'engines' : 'core';
          return { enemy: e, zone };
        }
      }
      return null;
    },

    getEnemyZoneCoords(e, zone) {
      const cx = e._cx || 520, cy = e._cy || 180, w = e._w || 140, h = e._h || 84;
      if (zone === 'weapons') return { x: cx - w * 0.28, y: cy - h * 0.08 };
      if (zone === 'engines') return { x: cx + w * 0.32, y: cy + h * 0.04 };
      return { x: cx, y: cy };
    },

    getPlayerMuzzleCoords(mount, tx, ty) {
      const p = this.player;
      const cx = p._cx || 165, cy = p._cy || 175, w = p._w || 220, h = p._h || 126;
      if (mount === 'spinal_mount') return { x: cx + w * 0.42, y: cy };
      if (mount === 'torpedo_bay') return { x: cx + w * 0.16, y: cy + h * 0.12 };
      const t = (p._turrets && p._turrets[0]) ? p._turrets[0] : { x: cx + w * 0.06, y: cy - h * 0.16 };
      const ang = Math.atan2(ty - t.y, tx - t.x);
      return { x: t.x + Math.cos(ang) * 20, y: t.y + Math.sin(ang) * 20 };
    },

    pulsePlayerTurrets(mount) {
      if (!this.player._turrets) return;
      this.player._turrets.forEach(t => {
        if (!mount || t.mount === mount || mount === 'dorsal_turret') t.recoil = 7;
      });
    },

    /* VFX & PARTICLE SPAWNERS */
    addPopup(x, y, text, color) { this.popups.push({ x, y, text, color, life: 1.0 }); },
    spawnBeam(x1, y1, x2, y2, color, width = 3) { this.vfx.push({ kind: 'beam', x1, y1, x2, y2, color, width, life: 1.0 }); },
    spawnSparks(x, y, color, count = 8) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2, sp = 1.4 + Math.random() * 3.5;
        this.vfx.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 1.0 });
      }
    },
    spawnShieldShatter(x, y) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2, sp = 2.0 + Math.random() * 2.6;
        this.vfx.push({ kind: 'shard', x: x + Math.cos(a) * 26, y: y + Math.sin(a) * 18, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: a, life: 1.0 });
      }
    },
    spawnShipExplosion(x, y, scale = 1) {
      this.shake = Math.min(14, this.shake + 9);
      this.vfx.push({ kind: 'ring', x, y, r: 10, maxR: 88 * scale, color: '#fbbf24', life: 1.0 });
      this.spawnSparks(x, y, '#fb923c', 18);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
        const sp = 0.9 + Math.random() * 2.2;
        this.debris.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.14, sz: (7 + Math.random() * 9) * scale, life: 1.0 });
      }
    },
    spawnWeaponVfx(kind, x1, y1, x2, y2) {
      if (kind === 'rail') {
        this.spawnBeam(x1, y1, x2, y2, '#38bdf8', 5);
        this.vfx.push({ kind: 'ring', x: x2, y: y2, r: 6, maxR: 42, color: '#7dd3fc', life: 1.0 });
      } else if (kind === 'beam') {
        this.spawnBeam(x1, y1, x2, y2, '#f472b6', 3.5);
      } else if (kind === 'ion_arc') {
        this.vfx.push({ kind: 'arc', x1, y1, x2, y2, color: '#a78bfa', life: 1.0 });
      } else if (kind === 'nova') {
        this.spawnBeam(x1, y1, x2, y2, '#fbbf24', 6);
        this.vfx.push({ kind: 'ring', x: x2, y: y2, r: 10, maxR: 72, color: '#fbbf24', life: 1.0 });
      } else if (kind === 'torpedo') {
        this.vfx.push({ kind: 'torp', x1, y1, cx: (x1 + x2) / 2, cy: Math.min(y1, y2) - 48, x2, y2, p: 0, life: 1.0 });
      } else {
        this.vfx.push({ kind: 'slug', x: x1, y: y1, tx: x2, ty: y2, p: 0, life: 1.0 });
      }
    },

    /* 60FPS HIGH-DPI ARTICULATED 3KM SHIP & HARDPOINT RENDERER */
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

      /* Camera Micro-Shake */
      ctx.save();
      if (this.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
        this.shake *= 0.86;
      }

      /* 1. Sector Planet / Nebula Backdrop */
      const bg = SB.getImg(this.bgId);
      if (bg && bg.complete) {
        ctx.drawImage(bg, 0, 0, w, h);
        ctx.fillStyle = 'rgba(3, 7, 18, 0.36)';
        ctx.fillRect(0, 0, w, h);
      } else {
        ctx.fillStyle = '#040917'; ctx.fillRect(0, 0, w, h);
      }

      const tSec = now * 0.001;
      const r = SB.run;
      if (!r) { ctx.restore(); return; }

      /* 2. Render Player 3km Flagship + Hardpoint Sockets */
      this.player.entryX *= 0.86;
      this.player.recoil *= 0.82;
      this.player.hitFlash = Math.max(0, this.player.hitFlash - 0.06);
      this.player.hangarOpen = Math.max(0, this.player.hangarOpen - 0.022);
      this.player.spinalCharge = Math.max(0, this.player.spinalCharge - 0.045);
      this.player.torpedoOpen = Math.max(0, this.player.torpedoOpen - 0.025);
      this.player.shieldAnim = Math.max(0, this.player.shieldAnim - 0.035);

      const shipScale = w < 520 ? 0.78 : 1.0;
      const pw = Math.round(236 * shipScale), ph = Math.round(134 * shipScale);
      const px = Math.round(w * (w < 520 ? 0.23 : 0.21) + this.player.entryX - this.player.recoil);
      const py = Math.round(h * 0.53 + Math.sin(tSec * 1.5) * 3.5);
      this.player._cx = px; this.player._cy = py; this.player._w = pw; this.player._h = ph;

      const defaultTarget = this.enemies[0] ? { x: this.enemies[0]._cx || w * 0.75, y: this.enemies[0]._cy || h * 0.5 } : { x: w * 0.78, y: py };
      const aimPt = (this.aim.active && !this.aim.deployLine) ? { x: this.aim.x, y: this.aim.y } : defaultTarget;

      this.drawArticulatedShip(ctx, {
        spriteId: r.sprite, isEnemy: false, isCarrier: this.mounts.hangar,
        cx: px, cy: py, w: pw, h: ph, tSec,
        hpRatio: r.hull / Math.max(1, r.maxHull),
        shield: this.player.shield, shieldAnim: this.player.shieldAnim,
        hangarOpen: this.player.hangarOpen, spinalMounted: this.mounts.spinal,
        spinalCharge: this.player.spinalCharge, torpedoMounted: this.mounts.torpedo,
        torpedoOpen: this.player.torpedoOpen, stance: this.stance,
        hitFlash: this.player.hitFlash, aimPt, entity: this.player
      });

      /* 3. Orbiting Player Squadron Spacecraft (Real Sprites — No Triangles!) */
      this.squadron.forEach((craft, idx) => {
        craft.launchAnim = Math.max(0, craft.launchAnim - 0.04);
        craft.lunge = Math.max(0, craft.lunge - 0.08);
        const ang = tSec * 1.15 + (idx * Math.PI * 2) / Math.max(1, this.squadron.length);
        const orbX = px + Math.cos(ang) * (pw * 0.42) + 24 + craft.lunge * 26;
        const orbY = py - ph * 0.42 + Math.sin(ang * 1.3) * 18 + (idx % 2 === 0 ? -12 : 22);
        const hx = px + pw * 0.12, hy = py;
        const dx = orbX * (1 - craft.launchAnim) + hx * craft.launchAnim;
        const dy = orbY * (1 - craft.launchAnim) + hy * craft.launchAnim;
        craft._x = dx; craft._y = dy;

        const spId = craft.type === 'aegis' ? 'fighter_aegis' : craft.type === 'bomber' ? 'fighter_bomber' : 'fighter_viper';
        const fImg = SB.getImg(spId);
        const fw = Math.round(52 * shipScale * (1 - craft.launchAnim * 0.45));
        const fh = Math.round(32 * shipScale * (1 - craft.launchAnim * 0.45));

        /* Spacecraft Thruster Plume */
        ctx.fillStyle = craft.type === 'bomber' ? 'rgba(167,139,250,0.85)' : 'rgba(56,189,248,0.85)';
        ctx.beginPath();
        ctx.ellipse(dx - fw * 0.46, dy, 6 + Math.sin(tSec * 28 + idx) * 2.5, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        if (fImg && fImg.complete) ctx.drawImage(fImg, dx - fw / 2, dy - fh / 2, fw, fh);

        const pwr = (craft.type === 'bomber' ? 6 : 4) + this.wingFocus;
        const tag = craft.type === 'aegis' ? `🛡${pwr}` : craft.type === 'bomber' ? `💣${pwr}` : `⚔${pwr}`;
        ctx.font = '700 9.5px -apple-system, sans-serif';
        ctx.fillStyle = '#e2e8f0'; ctx.textAlign = 'center';
        ctx.fillText(tag, dx, dy - fh * 0.52);
      });

      /* 4. Render Scaled Enemy Fleet, Formations, Intents & Targetable Zones */
      const count = this.enemies.length;
      this.enemies.forEach((e, idx) => {
        e.entryX = (e.entryX || 0) * 0.85;
        e.recoil = (e.recoil || 0) * 0.82;
        e.hitFlash = Math.max(0, (e.hitFlash || 0) - 0.06);
        e.hangarOpen = Math.max(0, (e.hangarOpen || 0) - 0.022);
        e.shieldAnim = Math.max(0, (e.shieldAnim || 0) - 0.035);

        const slotOff = e.slot === 'front' ? -0.10 : e.slot === 'back' ? 0.07 : 0;
        const ex = Math.round(w * (0.74 + slotOff) + e.entryX + e.recoil);
        const spreadY = count === 1 ? 0.52 : count === 2 ? (idx === 0 ? 0.36 : 0.68) : (0.26 + idx * 0.25);
        const ey = Math.round(h * spreadY + Math.sin(tSec * (e.isDrone ? 3.1 : 1.3) + idx * 2) * (e.isDrone ? 6 : 3.5));
        const ew = Math.round(188 * (e.scale || 1) * shipScale);
        const eh = Math.round(108 * (e.scale || 1) * shipScale);
        e._cx = ex; e._cy = ey; e._w = ew; e._h = eh;

        /* Boss Sweeping Red Targeting Sightline on Heavy Attacks */
        const mv = this.getEnemyCurrentMove(e);
        if (e.isBoss && mv.dmg >= 15) {
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.32)';
          ctx.setLineDash([5, 5]); ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(ex - ew * 0.35, ey); ctx.lineTo(px, py); ctx.stroke();
          ctx.setLineDash([]);
        }

        this.drawArticulatedShip(ctx, {
          spriteId: e.sprite, isEnemy: true, isCarrier: e.isCarrier,
          cx: ex, cy: ey, w: ew, h: eh, tSec: tSec + idx,
          hpRatio: e.hp / Math.max(1, e.maxHp),
          shield: e.shield, shieldAnim: e.shieldAnim,
          hangarOpen: e.hangarOpen, spinalMounted: e.isBoss,
          spinalCharge: 0, torpedoMounted: false, torpedoOpen: 0,
          stance: 'neutral', hitFlash: e.hitFlash,
          aimPt: { x: px, y: py }, entity: e, crippled: e.enginesCrippled
        });

        /* Intent Badge Above Enemy */
        const ibY = Math.max(22, ey - eh * 0.52 - 14);
        const dmgVal = mv.dmg ? this.calcEnemyHitDmg(e, mv.dmg) : 0;
        const intentTxt = mv.intent === 'spawn' ? '🚀 LAUNCH DRONE'
          : mv.dmg ? `⚔ ${dmgVal}${mv.hits > 1 ? 'x' + mv.hits : ''}${mv.shield ? ' 🛡' + mv.shield : ''}`
          : mv.shield || mv.allyShield ? `🛡 +${mv.shield || mv.allyShield}` : `⚡ ${mv.name}`;
        ctx.fillStyle = 'rgba(9, 17, 34, 0.9)';
        ctx.strokeStyle = mv.dmg ? 'rgba(244,63,94,0.75)' : 'rgba(56,189,248,0.7)';
        ctx.lineWidth = 1.2;
        const tw = Math.max(66, ctx.measureText(intentTxt).width + 18);
        ctx.beginPath(); ctx.roundRect(ex - tw / 2, ibY - 10, tw, 19, 9); ctx.fill(); ctx.stroke();
        ctx.font = '800 10.5px -apple-system, sans-serif';
        ctx.fillStyle = mv.dmg ? '#fecdd3' : '#bae6fd';
        ctx.textAlign = 'center'; ctx.fillText(intentTxt, ex, ibY + 3);

        /* Hull / Shield Bar + Full Ship Name + Active Debuffs */
        const bw = Math.max(82, Math.min(168, ew * 0.78));
        const by = Math.min(h - 22, ey + eh * 0.48 + 6);
        ctx.fillStyle = 'rgba(8,14,28,0.92)';
        ctx.fillRect(ex - bw / 2, by, bw, 7);
        ctx.fillStyle = e.enginesCrippled ? '#34d399' : '#f43f5e';
        ctx.fillRect(ex - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 7);
        if (e.shield > 0) {
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5;
          ctx.strokeRect(ex - bw / 2 - 1, by - 1, bw + 2, 9);
        }
        ctx.font = '700 10px -apple-system, sans-serif';
        ctx.fillStyle = '#e2e8f0';
        const stTags = [
          e.shield ? `🛡${e.shield}` : '',
          e.burn ? `🔥${e.burn}` : '',
          e.exposed ? `🎯${e.exposed}` : '',
          e.jammed ? `⚡${e.jammed}` : '',
          e.enginesCrippled ? '🪝CRIPPLED' : ''
        ].filter(Boolean).join(' ');
        ctx.fillText(`${e.name} (${e.hp}/${e.maxHp}) ${stTags}`, ex, by + 18);

        /* Targetable WEAPONS / CORE / ENGINES Reticles During Weapon Drag */
        if (this.aim.active && !this.aim.deployLine && !e.isDrone) {
          ['weapons', 'core', 'engines'].forEach(zn => {
            const zp = this.getEnemyZoneCoords(e, zn);
            const locked = this.aim.lockEnemyUid === e.uid && this.aim.lockZone === zn;
            ctx.strokeStyle = locked ? '#fbbf24' : 'rgba(56,189,248,0.55)';
            ctx.lineWidth = locked ? 2.2 : 1.2;
            ctx.beginPath(); ctx.arc(zp.x, zp.y, locked ? 14 : 9, 0, Math.PI * 2); ctx.stroke();
            if (locked) {
              ctx.font = '800 9px -apple-system, sans-serif';
              ctx.fillStyle = '#fef08a';
              ctx.fillText(zn.toUpperCase(), zp.x, zp.y - 17);
            }
          });
        }
      });

      /* 5. Debris, Projectiles, Beams & Floating Popups */
      this.renderVfxAndPopups(ctx, w, h);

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

      ctx.restore();
    },

    drawArticulatedShip(ctx, o) {
      const rig = SB.Data.getShipRig(o.spriteId, o.isEnemy, o.isCarrier);
      const x0 = o.cx - o.w / 2, y0 = o.cy - o.h / 2;

      /* Aeon-X Rotating Horizon Singularity Ring */
      if (!o.isEnemy && o.stance !== 'neutral') {
        ctx.save();
        ctx.translate(o.cx, o.cy);
        ctx.rotate(o.tSec * (o.stance === 'apex' ? 2.4 : 1.2));
        ctx.strokeStyle = o.stance === 'solar' ? 'rgba(251,191,36,0.75)' : o.stance === 'void' ? 'rgba(167,139,250,0.75)' : 'rgba(244,63,94,0.9)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(0, 0, o.w * 0.54, o.h * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      /* Multi-Layered Flickering Engine Thrusters */
      (rig.thrusters || []).forEach((th, i) => {
        const tx = x0 + th.x * o.w, ty = y0 + th.y * o.h;
        const dir = o.isEnemy ? 1 : -1;
        const len = (o.crippled ? 6 : 22 + Math.sin(o.tSec * 24 + i * 3) * 7) * (th.r || 1);
        const grad = ctx.createLinearGradient(tx, ty, tx + dir * len, ty);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.35, o.crippled ? '#38bdf8' : (th.col || '#38bdf8'));
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(tx + dir * len * 0.45, ty, len * 0.55, 4.5 * (th.r || 1), 0, 0, Math.PI * 2);
        ctx.fill();
      });

      /* Opaque Base 3km Capital Hull Sprite */
      const img = SB.getImg(o.spriteId);
      if (img && img.complete) {
        ctx.save();
        if (o.hitFlash > 0.1) ctx.filter = `brightness(${1 + o.hitFlash * 1.4})`;
        ctx.drawImage(img, x0, y0, o.w, o.h);
        ctx.restore();
      }

      /* Deck-Bolted Spinal Lance Hardware */
      if (o.spinalMounted && rig.spinal) {
        const sx = x0 + rig.spinal.x * o.w, sy = y0 + rig.spinal.y * o.h;
        const spImg = SB.getImg(rig.spinal.sprite || 'wpn_spinal_lance');
        const sw = o.w * 0.28, sh = o.h * 0.22;
        if (spImg && spImg.complete) {
          ctx.save();
          ctx.translate(sx, sy);
          if (o.isEnemy) ctx.scale(-1, 1);
          ctx.drawImage(spImg, -sw * 0.5, -sh * 0.5, sw, sh);
          ctx.restore();
        }
        if (o.spinalCharge > 0.05) {
          ctx.fillStyle = `rgba(56, 189, 248, ${o.spinalCharge})`;
          ctx.beginPath(); ctx.arc(sx + (o.isEnemy ? -14 : 14), sy, 7 + o.spinalCharge * 8, 0, Math.PI * 2); ctx.fill();
        }
      }

      /* Deck-Bolted Torpedo Bay Shutters */
      if (o.torpedoMounted && Array.isArray(rig.torpedoes)) {
        rig.torpedoes.forEach(tp => {
          const tx = x0 + tp.x * o.w, ty = y0 + tp.y * o.h;
          ctx.fillStyle = '#0f172a'; ctx.strokeStyle = o.torpedoOpen > 0.1 ? '#fbbf24' : '#64748b';
          ctx.lineWidth = 1.4;
          ctx.fillRect(tx - 8, ty - 4, 16, 8); ctx.strokeRect(tx - 8, ty - 4, 16, 8);
          if (o.torpedoOpen > 0.1) {
            ctx.fillStyle = '#fb923c';
            ctx.fillRect(tx - 5, ty - 2, 10 * o.torpedoOpen, 4);
          }
        });
      }

      /* Animated Opening & Closing Carrier Hangar Blast Doors */
      if (o.isCarrier && Array.isArray(rig.hangars)) {
        rig.hangars.forEach(hb => {
          const hx = x0 + hb.x * o.w, hy = y0 + hb.y * o.h;
          const hw = (hb.w || 0.16) * o.w, hh = (hb.h || 0.10) * o.h;
          /* Layer 1: Illuminated Flight Deck Core */
          ctx.fillStyle = o.isEnemy ? 'rgba(244,63,94,0.85)' : 'rgba(251,191,36,0.9)';
          ctx.fillRect(hx - hw / 2, hy - hh / 2, hw, hh);
          /* Layer 2: Sliding Upper & Lower Armored Blast Doors */
          const openGap = Math.min(1, 0.18 + o.hangarOpen * 0.82);
          const doorH = (hh * 0.5) * (1 - openGap * 0.85);
          ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1;
          ctx.fillRect(hx - hw / 2, hy - hh / 2, hw, doorH);
          ctx.fillRect(hx - hw / 2, hy + hh / 2 - doorH, hw, doorH);
          ctx.strokeRect(hx - hw / 2, hy - hh / 2, hw, hh);
        });
      }

      /* Live atan2 Aiming Dorsal & Ventral Turrets */
      if (!o.entity._turrets || o.entity._turrets.length !== (rig.turrets || []).length) {
        o.entity._turrets = (rig.turrets || []).map(t => ({ id: t.id, mount: t.mount, sprite: t.sprite, angle: o.isEnemy ? Math.PI : 0, recoil: 0, x: 0, y: 0 }));
      }
      (rig.turrets || []).forEach((tDef, idx) => {
        const st = o.entity._turrets[idx];
        st.x = x0 + tDef.x * o.w; st.y = y0 + tDef.y * o.h;
        st.recoil *= 0.78;
        const targetAng = Math.atan2(o.aimPt.y - st.y, o.aimPt.x - st.x);
        let diff = targetAng - st.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        st.angle += diff * 0.22;

        const tImg = SB.getImg(tDef.sprite || 'wpn_turret_kinetic');
        const tw = Math.max(20, o.w * 0.14), th = Math.max(11, o.h * 0.11);
        ctx.save();
        ctx.translate(st.x - Math.cos(st.angle) * st.recoil, st.y - Math.sin(st.angle) * st.recoil);
        ctx.rotate(st.angle);
        if (tImg && tImg.complete) ctx.drawImage(tImg, -tw * 0.35, -th * 0.5, tw, th);
        ctx.restore();
      });

      /* Blinking Navigation Strobes & Low-Hull Venting Fires / Crippled Engine Arcs */
      if (Math.sin(o.tSec * 5) > 0.65) {
        ctx.fillStyle = o.isEnemy ? '#f43f5e' : '#38bdf8';
        ctx.beginPath(); ctx.arc(o.cx, y0 + o.h * 0.24, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      if (o.hpRatio < 0.42 || o.crippled) {
        ctx.fillStyle = o.crippled ? 'rgba(56,189,248,0.75)' : 'rgba(251,146,60,0.78)';
        const fx = o.crippled ? x0 + o.w * 0.82 : o.cx + Math.sin(o.tSec * 9) * 14;
        ctx.beginPath(); ctx.arc(fx, o.cy + Math.cos(o.tSec * 11) * 8, 3.5 + Math.sin(o.tSec * 19) * 1.5, 0, Math.PI * 2); ctx.fill();
      }

      /* 400ms Animated Hexagonal Energy Shield Barrier */
      if (o.shield > 0 || o.shieldAnim > 0.05) {
        const expand = o.shieldAnim > 0 ? (1 - o.shieldAnim * 0.18) : 1;
        const alpha = o.shield > 0 ? (0.24 + o.shieldAnim * 0.45) : o.shieldAnim * 0.4;
        ctx.save();
        ctx.translate(o.cx, o.cy);
        ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        const rx = o.w * 0.55 * expand, ry = o.h * 0.54 * expand;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + o.tSec * 0.35;
          const hx = Math.cos(a) * rx, hy = Math.sin(a) * ry;
          if (k === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = `rgba(56, 189, 248, ${alpha * 0.22})`;
        ctx.fill();
        ctx.restore();
      }
    },

    renderVfxAndPopups(ctx) {
      /* Tumbling Metallic Hull Debris */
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

      /* Weapon Beams, Tracers, Arcing Torpedoes, Shockwaves & Shield Shards */
      for (let i = this.vfx.length - 1; i >= 0; i--) {
        const v = this.vfx[i];
        if (v.kind === 'beam') {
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
          ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x - (v.tx - v.x) * 0.12, y - (v.ty - v.y) * 0.12); ctx.lineTo(x, y); ctx.stroke();
        } else if (v.kind === 'torp') {
          v.p += 0.085;
          if (v.p >= 1) {
            this.vfx.push({ kind: 'ring', x: v.x2, y: v.y2, r: 6, maxR: 38, color: '#fb923c', life: 1.0 });
            this.vfx.splice(i, 1); continue;
          }
          const u = 1 - v.p;
          const x = u * u * v.x1 + 2 * u * v.p * v.cx + v.p * v.p * v.x2;
          const y = u * u * v.y1 + 2 * u * v.p * v.cy + v.p * v.p * v.y2;
          ctx.fillStyle = '#fb923c';
          ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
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

      /* Floating Damage & Status Popups */
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const p = this.popups[i];
        p.y -= 0.65; p.life -= 0.02;
        if (p.life <= 0) { this.popups.splice(i, 1); continue; }
        ctx.globalAlpha = Math.min(1, p.life * 1.4);
        ctx.font = '800 12px -apple-system, sans-serif';
        ctx.fillStyle = p.color || '#fff';
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y);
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
        SB.openModal(`FLAGSHIP SUBSYSTEM // ${s.name.toUpperCase()}`, `<p style="font-size:13px;line-height:1.5;">${s.icon} <strong>${s.name}</strong> — ${s.desc}</p>${SB.Data.renderKeywordBox(s.desc)}`);
      },
      'inspect-kw': (b) => {
        const kw = b.getAttribute('data-kw');
        SB.openModal(`TACTICAL STATUS // ${kw.toUpperCase()}`, `<div class="kw-box"><strong>${kw}:</strong> ${SB.Data.KEYWORDS[kw] || ''}</div>`);
      },
      'inspect-class-mech': () => {
        const sq = Combat.squadron.length ? Combat.squadron.map((c, i) => `Bay ${i + 1}: <strong>${c.type.toUpperCase()}</strong>`).join(' • ') : 'No autonomous craft currently deployed.';
        SB.openModal('3KM FLAGSHIP REACTOR, HARDPOINTS & SQUADRON TELEMETRY', `
          <div class="kw-box"><strong>Mounted Hull Hardware:</strong> Spinal Lance: ${Combat.mounts.spinal ? '✅ BOLTED' : '—'} • Torpedo Shutters: ${Combat.mounts.torpedo ? '✅ BOLTED' : '—'} • Sliding Hangars: ${Combat.mounts.hangar ? '✅ ACTIVE' : '—'}</div>
          <div class="kw-box"><strong>Active Stance:</strong> ${Combat.stance.toUpperCase()} • <strong>Wing Focus:</strong> +${Combat.wingFocus}</div>
          <div class="kw-box"><strong>Orbiting Squadron (${Combat.squadron.length}/${Combat.maxBays}):</strong> ${sq}</div>
        `);
      },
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
      'finish-salvage': () => {
        const s = Combat.salvage, r = SB.run;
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

  SB.Combat = Combat;
})();