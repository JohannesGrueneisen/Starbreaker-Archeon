/* STARBREAKER: ARCHEON — MODULE 5 sb_i18n.js — v3.16.0 (game build 3.16.0, 2026-12-22)
   v3.16.0: build bump.
   v3.15.0: build bump.
   v3.14.0: build bump.
   v3.13.2: records whether the story translation file loaded (version, officer text) or failed (HTTP status) for the title-screen pill.
   v3.12.1: officer bios and roles of any length are registered for translation (older saves show German bios).
   v3.12.0: NEW. Language selector (English / Deutsch). How it works:
     • The choice lives in localStorage 'sb_lang' and the page reloads when it changes (clean and predictable).
     • Story text comes from starbreaker_story_de.json, an overlay keyed by ids; anything missing stays English.
     • Game data (cards, ships, subsystems, enemies, keywords, glossary) is overlaid from SB_LANG.de.data.
     • Interface text is translated where it is shown: DOM text nodes, tooltip/title attributes and canvas text
       are looked up in SB_LANG.de.ui (numbers become {n}) and SB_LANG.de.patterns (regex).
   Loaded after the other modules and after sb_lang_de.js. */
(function () {
  'use strict';
  const SB = window.SB;
  if (!SB) return;

  const LANGS = { en: 'English', de: 'Deutsch' };
  let lang = 'en';
  try { lang = localStorage.getItem('sb_lang') || 'en'; } catch (_) {}
  if (!LANGS[lang]) lang = 'en';
  SB.lang = lang;
  SB.LANGS = LANGS;
  document.documentElement.setAttribute('lang', lang);

  SB.setLanguage = function (l) {
    if (!LANGS[l] || l === SB.lang) return;
    try { localStorage.setItem('sb_lang', l); } catch (_) {}
    try { if (SB.saveAll) SB.saveAll(); } catch (_) {}
    location.reload();
  };

  /* ---------------- dictionary lookup ---------------- */
  const PACK = (window.SB_LANG && window.SB_LANG[lang]) || null;
  const UI = (PACK && PACK.ui) || {};
  const PATTERNS = ((PACK && PACK.patterns) || []).map(p => [p[0] instanceof RegExp ? p[0] : new RegExp(p[0]), p[1]]);
  const NUM = /[+-]?\d+(?:[.,]\d+)?/g;
  const cache = new Map();
  const missing = new Set();
  /* strings that are already German (dictionary values, data tables) pass straight through */
  const KNOWN = new Set();
  (function collect(o) {
    if (o == null) return;
    if (typeof o === 'string') { KNOWN.add(o.trim().replace(/\s+/g, ' ')); return; }
    if (Array.isArray(o)) { o.forEach(collect); return; }
    if (typeof o === 'object') Object.values(o).forEach(collect);
  })([Object.values(UI), PACK && PACK.data]);
  if (PACK && PACK.data && PACK.data.glossary) PACK.data.glossary.forEach(sec => Object.values(sec.items).forEach(v => KNOWN.add('— ' + v)));

  function lookup(core) {
    if (UI[core] != null) return UI[core];
    const nums = core.match(NUM) || [];
    const key = core.replace(NUM, m => (/^[+-]/.test(m) ? m[0] : '') + '{n}');
    if (UI[key] != null) {
      let i = 0;
      return UI[key].replace(/\{n\}/g, () => { const v = nums[i++] || ''; return v.replace(/^[+-]/, ''); });
    }
    /* quoted lines (“…” or "…"), bullet or emoji prefixes, trailing colon */
    const q = core.match(/^([“"'‘]|[^A-Za-z0-9“"'‘(\[]{1,4}\s)(.+?)([”"'’]?)$/);
    if (q) { const inner = lookup(q[2]); if (inner != null) return q[1] + inner + q[3]; }
    const c = core.match(/^(.+?)(:|\.|!)$/);
    if (c && UI[c[1]] != null) return UI[c[1]] + c[2];
    for (const [re, rep] of PATTERNS) {
      const m = core.match(re);
      if (!m) continue;
      /* captured pieces are translated too when possible (names stay as they are) */
      const out = rep.replace(/\$(\d)/g, (_, i) => { const g = m[+i]; if (g == null) return ''; const t = g.trim(); const x = /[A-Za-z]{2,}/.test(t) ? translateCore(t, 2) : null; return x != null ? g.replace(t, x) : g; });
      if (out !== core) return out;
    }
    return null;
  }
  /* compound strings: "A • B", "A — B", "A → B" … are translated piece by piece; proper names pass through */
  const SEPS = [' // ', ' • ', ' — ', ' → ', ' | ', ' / ', ' + ', ', '];
  const nameLike = t => t.length <= 40 && !/(^|\s)[a-z]{3,}/.test(t.replace(/\([^)]*\)/g, ''));
  function translateCore(core, depth) {
    if (KNOWN.has(core)) return core;
    const r = lookup(core);
    if (r != null) return r;
    if (depth > 3) return null;
    for (const sep of SEPS) {
      if (!core.includes(sep)) continue;
      const parts = core.split(sep);
      let any = false, ok = true;
      const out = parts.map(p => {
        const t = p.trim();
        if (!t || !/[A-Za-z]{2,}/.test(t) || KNOWN.has(t)) return p;
        const x = translateCore(t, depth + 1);
        if (x != null) { any = true; return p.replace(t, x); }
        if (nameLike(t)) return p;
        ok = false; return p;
      });
      if (ok && any) return out.join(sep);
    }
    return null;
  }
  function translate(raw) {
    if (lang === 'en' || raw == null) return raw;
    const s = String(raw);
    if (!/[A-Za-z]{2,}/.test(s)) return s;
    if (cache.has(s)) return cache.get(s);
    const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0];
    const core = s.trim().replace(/\s+/g, ' ');
    if (KNOWN.has(core)) { cache.set(s, s); return s; }
    let out = translateCore(core, 0);
    if (out == null && /<[a-z][^>]*>/i.test(core)) {
      /* HTML tooltips: translate each text run between tags */
      let any = false;
      out = core.split(/(<[^>]+>)/).map(seg => {
        if (!seg || seg[0] === '<' || !/[A-Za-z]{2,}/.test(seg)) return seg;
        const t = seg.trim(); if (KNOWN.has(t)) return seg;
        const x = translateCore(t, 0);
        if (x != null) { any = true; return seg.replace(t, x); }
        if (!nameLike(t)) missing.add(t);
        return seg;
      }).join('');
      if (!any) out = null; else { cache.set(s, lead + out + trail); return lead + out + trail; }
    }
    if (out == null) { if (!/[äöüßÄÖÜ]/.test(core) && !nameLike(core)) missing.add(core); out = s; } else out = lead + out + trail;
    if (cache.size > 6000) cache.clear();
    cache.set(s, out);
    cache.set(out, out); /* translated output is never translated again */
    return out;
  }
  /* runtime additions (story names, roles, card names) */
  SB.addTranslation = (en, de) => {
    if (!en || !de || en === de) return;
    const k = String(en).trim().replace(/\s+/g, ' ');
    if (UI[k] == null) UI[k] = de;
    KNOWN.add(String(de).trim().replace(/\s+/g, ' '));
    cache.delete(en);
  };
  SB.t = translate;
  SB.i18nMissing = () => Array.from(missing);

  /* ---------------- story overlay ----------------
     starbreaker_story_<lang>.json mirrors the story's shape with only text fields. Arrays of objects with ids
     are keyed by id ({ "kael": {...} }), other arrays by index ("0", "1" …). Anything missing stays English. */
  function mergeText(target, de, stats) {
    if (!target || !de || typeof de !== 'object') return;
    if (Array.isArray(target)) {
      Object.entries(de).forEach(([k, v]) => {
        let item = target.find(x => x && typeof x === 'object' && x.id === k);
        if (!item && /^\d+$/.test(k)) item = target[+k];
        if (item && typeof item === 'object') mergeText(item, v, stats);
      });
      return;
    }
    Object.entries(de).forEach(([k, v]) => {
      const cur = target[k];
      if (typeof v === 'string') {
        if (typeof cur === 'string' && v.trim()) {
          if (cur.length < 90 || k === 'bio' || k === 'role') SB.addTranslation(cur, v);
          target[k] = v; stats.n++;
        }
      } else if (cur && typeof cur === 'object') mergeText(cur, v, stats);
    });
  }
  function overlayStory(story, de) {
    if (!story || !de) return 0;
    const stats = { n: 0 };
    ['premise', 'title'].forEach(k => { if (typeof de[k] === 'string' && de[k]) { story[k] = de[k]; stats.n++; } });
    /* cardDefs are NOT merged here: card effects are parsed from the English text, so German card text is
       applied to the compiled cards after every SB.Data.syncStoryData (see applyCardText). */
    ['crew', 'cutscenes', 'nodes', 'awayMissions', 'awayRooms', 'awayCombos'].forEach(k => {
      if (de[k] && story[k]) mergeText(story[k], de[k], stats);
    });
    return stats.n;
  }
  SB.overlayStory = overlayStory;

  let storyDE = null;
  if (lang !== 'en' && typeof SB.ingestStoryJSON === 'function') {
    const origIngest = SB.ingestStoryJSON.bind(SB);
    SB.ingestStoryJSON = function (raw, label) {
      /* work on a copy so cached English packs are never overwritten */
      let copy = raw;
      try { copy = JSON.parse(JSON.stringify(raw)); } catch (_) {}
      const res = origIngest(copy, label);
      if (storyDE && SB.story) overlayStory(SB.story, storyDE);
      return res;
    };
    /* v3.13.2: the title screen shows whether the story translation file actually loaded, and which version */
    SB.storyLangStatus = { state: 'loading', file: `starbreaker_story_${lang}.json` };
    const showStatus = () => { try { if (typeof SB.renderModulePills === 'function') SB.renderModulePills(); } catch (_) {} };
    fetch(`./starbreaker_story_${lang}.json?v=${encodeURIComponent(SB.BUILD || '')}`, { cache: 'no-store' })
      .then(r => { if (!r.ok) { SB.storyLangStatus = { state: 'missing', file: SB.storyLangStatus.file, http: r.status }; showStatus(); return null; } return r.json(); })
      .then(j => {
        if (!j) return;
        SB.storyLangStatus = { state: 'ok', file: SB.storyLangStatus.file, version: j.version || '?', crew: !!(j.crew && Object.values(j.crew).some(c => c && c.bio)) };
        showStatus();
        storyDE = j;
        SB.storyLangPack = j;
        if (SB.story) {
          overlayStory(SB.story, j);
          if (SB.Data && SB.Data.syncStoryData) { try { SB.Data.syncStoryData(); } catch (_) {} }
          applyAllCardText();
          if (typeof SB.renderTitle === 'function' && !document.getElementById('screen-title').classList.contains('hidden')) SB.renderTitle();
        }
      })
      .catch(() => { if (SB.storyLangStatus && SB.storyLangStatus.state === 'loading') { SB.storyLangStatus = { state: 'missing', file: SB.storyLangStatus.file, http: 'error' }; showStatus(); } });
  }

  /* ---------------- data overlays ---------------- */
  /* German card text goes onto compiled cards (their fx are already parsed from English). */
  function applyCardText(table) {
    const Data = SB.Data;
    if (!table || !Data || !Data.CARDS) return;
    Object.entries(table).forEach(([id, d]) => {
      const c = Data.CARDS[id]; if (!c || !d) return;
      if (d.name && c.name !== d.name) { SB.addTranslation(c.name, d.name); SB.addTranslation(c.name + '+', d.name + '+'); c.name = d.name; }
      if (d.desc) c.desc = d.desc;
      ['up', 'evolved', 'corrupted'].forEach(k => { if (c[k] && d[k]) { if (d[k].name) c[k].name = d[k].name; if (d[k].desc) c[k].desc = d[k].desc; } });
      /* crew cards without authored ★/⚠ states get engine-made ones; give those German text too */
      if (c.evolved && !d.evolved && d.name) {
        if (/ ★$/.test(c.evolved.name || '')) c.evolved.name = d.name + ' ★';
        const m = /^\[Loyal ★\] .* Draw \+1 card\.$/.test(c.evolved.desc || '');
        if (m && d.desc) c.evolved.desc = '[Loyal ★] ' + d.desc.replace(/^\[[^\]]+\]\s*/, '') + ' Ziehe +1 Karte.';
      }
      if (c.corrupted && !d.corrupted && d.name) {
        if (/ ⚠$/.test(c.corrupted.name || '')) c.corrupted.name = d.name + ' ⚠';
        c.corrupted.desc = String(c.corrupted.desc || '')
          .replace('[Fractured ⚠]', '[Gebrochen ⚠]')
          .replace(/Unstable fire: Deal (\d+) damage, Flagship loses (\d+) Hull HP\./, 'Instabiles Feuer: Verursache $1 Schaden, das Flaggschiff verliert $2 Rumpf.')
          .replace(/Watch protest: Gain only \+(\d+) Shields\./, 'Wachprotest: Erhalte nur +$1 Schilde.');
      }
    });
  }
  function applyAllCardText() {
    applyCardText(PACK && PACK.data && PACK.data.cards);
    applyCardText(storyDE && (storyDE.cardDefs || storyDE.cards));
  }
  SB.applyCardText = applyAllCardText;
  const SHIP_BY_NAME = {};
  function overlayData() {
    const D = PACK && PACK.data;
    if (!D || !SB.Data) return;
    const Data = SB.Data;
    applyAllCardText();
    SB.afterStorySync = applyAllCardText; /* called by sb_data at the end of every syncStoryData */
    const tbl = (src, dst, keys) => { if (src && dst) Object.entries(src).forEach(([id, d]) => { const o = dst[id]; if (o) keys.forEach(k => { if (d[k]) o[k] = d[k]; }); }); };
    tbl(D.subsystems, Data.SUBSYSTEMS, ['name', 'desc']);
    tbl(D.enemies, Data.ENEMIES, ['name']);
    if (D.ships && Array.isArray(Data.SHIPS)) Data.SHIPS.forEach(sh => { SHIP_BY_NAME[sh.name] = sh.id; const d = D.ships[sh.id]; if (d) ['name', 'desc', 'role', 'cls', 'tagline'].forEach(k => { if (d[k]) sh[k] = d[k]; }); SHIP_BY_NAME[sh.name] = sh.id; });
    if (D.keywords && Data.KEYWORDS) Object.entries(D.keywords).forEach(([k, v]) => { if (Data.KEYWORDS[k] != null) Data.KEYWORDS[k] = v.def || v; });
    if (D.glossary && Array.isArray(Data.GLOSSARY)) { Data.GLOSSARY.length = 0; D.glossary.forEach(sec => Data.GLOSSARY.push(sec)); }
    /* keyword lookups: find German terms in German card text and show the German term */
    if (D.keywords && typeof Data.extractKeywords === 'function') {
      const terms = Object.entries(D.keywords).map(([k, v]) => ({ k, term: (v.term || k), match: (v.match || [v.term || k]).map(x => x.toLowerCase()) }));
      const MOUNT = { dorsal_turret: 'Dorsal Mount', ventral_turret: 'Ventral Mount', dual_turret: 'Dual-Arc', spinal_mount: 'Spinal Mount', torpedo_bay: 'Torpedo Bay', hangar_bay: 'Hangar Bay' };
      Data.extractKeywords = function (text, cardObj) {
        const out = []; const seen = new Set();
        const push = (k) => { const t = terms.find(x => x.k === k); if (t && !seen.has(k)) { seen.add(k); out.push({ term: t.term, def: Data.KEYWORDS[k], key: k }); } };
        if (cardObj && MOUNT[cardObj.mount]) push(MOUNT[cardObj.mount]);
        if (text) {
          const low = String(text).toLowerCase();
          terms.forEach(t => { if (t.match.some(m => low.includes(m))) push(t.k); });
        }
        return out;
      };
      Data.renderKeywordBox = function (text) {
        return Data.extractKeywords(text).map(t => `<div class="kw-box"><strong>${t.term}:</strong> ${t.def}</div>`).join('');
      };
    }
  }

  /* ---------------- live interface translation ---------------- */
  const ATTRS = ['data-tip', 'data-tip-title', 'title', 'placeholder', 'aria-label'];
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'INPUT']);
  function tNode(n) {
    if (n.nodeType === 3) {
      const p = n.parentNode;
      if (!p || SKIP.has(p.nodeName) || p.closest && p.closest('[data-no-i18n]')) return;
      const v = n.nodeValue;
      const t = translate(v);
      if (t !== v) n.nodeValue = t;
      return;
    }
    if (n.nodeType !== 1 || SKIP.has(n.nodeName) || n.hasAttribute('data-no-i18n')) return;
    for (const a of ATTRS) {
      if (n.hasAttribute(a)) { const v = n.getAttribute(a); const t = translate(v); if (t !== v) n.setAttribute(a, t); }
    }
    if (n.nodeName === 'INPUT' && (n.type === 'button' || n.type === 'submit') && n.value) n.value = translate(n.value);
    let c = n.firstChild;
    while (c) { tNode(c); c = c.nextSibling; }
  }
  SB.translateDom = (root) => tNode(root || document.body);

  function startObserver() {
    tNode(document.body);
    document.title = translate(document.title);
    const mo = new MutationObserver(muts => {
      for (const m of muts) {
        if (m.type === 'characterData') { tNode(m.target); continue; }
        if (m.type === 'attributes') { const el = m.target; const v = el.getAttribute(m.attributeName); const t = translate(v); if (v != null && t !== v) el.setAttribute(m.attributeName, t); continue; }
        m.addedNodes.forEach(tNode);
      }
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  /* canvas text (combat HUD, map labels, popups) */
  function patchCanvas() {
    const P = CanvasRenderingContext2D.prototype;
    ['fillText', 'strokeText'].forEach(fn => {
      const orig = P[fn];
      P[fn] = function (text, ...rest) { return orig.call(this, translate(text), ...rest); };
    });
    const mt = P.measureText;
    P.measureText = function (text) { return mt.call(this, translate(text)); };
  }

  /* ---------------- settings & title selectors ---------------- */
  function langButtons() {
    return Object.entries(LANGS).map(([k, v]) => `<button data-action="set-language" data-lang="${k}" class="${k === lang ? 'btn-gold' : ''}" data-no-i18n>${k === 'en' ? '🇬🇧' : '🇩🇪'} ${v}</button>`).join('');
  }
  if (typeof SB.openSettingsModal === 'function') {
    const origSettings = SB.openSettingsModal.bind(SB);
    SB.openSettingsModal = function (...args) {
      origSettings(...args);
      const body = document.getElementById('modal-body');
      if (body && !body.querySelector('[data-action="set-language"]')) {
        const box = document.createElement('div');
        box.className = 'card-box';
        box.style.cssText = 'margin-bottom:10px;border-color:var(--cyan);';
        box.innerHTML = `<strong style="font-size:12px;color:var(--cyan);letter-spacing:0.08em;" data-no-i18n>🌐 LANGUAGE / SPRACHE</strong>
          <div class="pill-row" style="margin-top:8px;">${langButtons()}</div>
          ${lang !== 'en' ? `<div style="font-size:11px;color:var(--muted);margin-top:6px;" data-no-i18n>${lang === 'de' ? 'Noch nicht übersetzte Texte erscheinen auf Englisch.' : ''}</div>` : ''}`;
        body.insertBefore(box, body.firstChild);
      }
    };
  }
  if (typeof SB.registerActions === 'function') {
    SB.registerActions({ 'set-language': (b) => SB.setLanguage(b.getAttribute('data-lang')) });
  }
  function titleToggle() {
    const anchor = document.getElementById('tachyon-badge');
    if (!anchor || document.getElementById('lang-toggle')) return;
    const b = document.createElement('button');
    b.id = 'lang-toggle';
    b.setAttribute('data-action', 'set-language');
    b.setAttribute('data-lang', lang === 'en' ? 'de' : 'en');
    b.setAttribute('data-no-i18n', '');
    b.style.cssText = 'font-size:12px;padding:4px 10px;';
    b.textContent = lang === 'en' ? '🇩🇪 Deutsch' : '🇬🇧 English';
    anchor.parentNode.insertBefore(b, anchor.nextSibling);
  }

  /* story tokens: German text says "die {shipName}", so the ship gets its short name; English fallbacks too */
  function patchInterpolate() {
    const C = SB.Cutscene;
    if (!C || typeof C.interpolate !== 'function' || C.interpolate.__i18n) return;
    const orig = C.interpolate;
    const ships = (PACK && PACK.data && PACK.data.ships) || {};
    C.interpolate = function (str, ctx = {}) {
      const r = SB.run;
      const c = Object.assign({}, ctx);
      const sid = c.shipId || SHIP_BY_NAME[c.shipName] || (r && r.shipId);
      if (sid && ships[sid] && ships[sid].short) c.shipName = ships[sid].short;
      else if (!c.shipName && !(r && r.shipName)) c.shipName = 'Exodus';
      if (!c.officerName && !c.officer) c.officerName = 'der diensthabende Offizier';
      if (!c.officerRole && !c.officer) c.officerRole = 'Offizier';
      if (!c.bossName) c.bossName = 'Sektorwächter';
      return orig.call(this, str, c);
    };
    C.interpolate.__i18n = true;
  }

  /* ---------------- boot ---------------- */
  function boot() {
    titleToggle();
    if (lang === 'en' || !PACK) return;
    overlayData();
    patchInterpolate();
    patchCanvas();
    startObserver();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
