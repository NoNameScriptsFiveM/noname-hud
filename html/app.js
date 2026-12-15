'use strict';
/* =====================================================================
   noname_hud 2.0 - NUI
   ===================================================================== */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const RES = typeof GetParentResourceName === 'function' ? GetParentResourceName() : 'noname_hud';
const post = (ev, body = {}) => fetch(`https://${RES}/${ev}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
}).catch(() => {});

const STATS = ['health', 'armour', 'hunger', 'thirst', 'stamina', 'stress', 'oxygen', 'voice'];
const STYLES = ['line', 'chips', 'micro', 'orbit', 'prism', 'pulse', 'blade', 'capsule', 'frame'];
const PROFILE_V = 2; // profils plus vieux = ignorés (nouveaux défauts compacts)
const LAYOUTS = ['row', 'column', 'grid'];
const MINIMAP = ['always', 'vehicle', 'never'];
const ACCENTS = ['#65a1ff', '#2f6bff', '#4dd6ff', '#2ef2a4', '#b8ff3d', '#ffc857', '#ff8a3d', '#ff4d6d', '#ff3df2', '#a77bff', '#e8edf7'];
const HEX = 'M26 2 50 16v28L26 58 2 44V16z';
const WAVE = 'M-52 0q6.5-4 13 0t13 0 13 0 13 0 13 0 13 0 13 0 13 0 13 0 13 0 13 0 13 0V90h-156z';
const ECG = 'M1 16h33l6-8 6 19 8-26 8 15h57';
const ECG_FLAT = 'M1 16h118';

const hud = $('#hud'), status = $('#status'), inner = $('#status .inner');
let mapWasOn = null;

let L = window.LOCALES.en;
let DEF = null, prof = null, saved = null, presets = [];
let critical = 20, stressCritical = 80, allowCustomize = true;
let map = { left: 0.0115, top: 0.77, width: 0.141, height: 0.176, bottom: 0.946 };
let data = {
    visible: false, dead: false, vehicle: false, health: 100, armour: 0, stamina: 100,
    hunger: -1, thirst: -1, stress: -1, oxygen: 100, underwater: false,
    talking: false, voiceMode: 2, voiceDist: null, radio: 0,
};
let demo = null, studio = false, els = {}, shown = {};
let lastHealth = null;

const clone = o => JSON.parse(JSON.stringify(o));
const t = k => L[k] ?? window.LOCALES.en[k] ?? k;

/* ------------------------------------------------------------------ profile */
function merge(base, over) {
    const out = clone(base);
    if (!over || typeof over !== 'object') return out;
    for (const k in out) {
        if (!(k in over)) continue;
        const b = out[k], v = over[k];
        if (b && typeof b === 'object' && !Array.isArray(b)) out[k] = merge(b, v);
        else if (typeof v === typeof b) out[k] = v;
    }
    return out;
}

function sanitize(p) {
    if (!STYLES.includes(p.style)) p.style = DEF.style;
    if (!LAYOUTS.includes(p.layout)) p.layout = DEF.layout;
    if (!MINIMAP.includes(p.minimap)) p.minimap = DEF.minimap;
    if (!/^#[0-9a-f]{6}$/i.test(p.accent)) p.accent = DEF.accent;
    for (const k of STATS) if (!/^#[0-9a-f]{6}$/i.test(p.colors[k])) p.colors[k] = DEF.colors[k];
    const lim = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));
    p.scale = lim(p.scale, 60, 160); p.gap = lim(p.gap, 40, 220); p.opacity = lim(p.opacity, 30, 100);
    p.glow = lim(p.glow, 0, 100); p.smartAt = lim(p.smartAt, 50, 100);
    p.pos.status.x = lim(p.pos.status.x, -100, 100);
    p.pos.status.y = lim(p.pos.status.y, -100, 100);
    p.v = PROFILE_V;
    return p;
}

const luaSubset = p => ({ minimap: p.minimap, hideNative: p.hideNative });

/* ------------------------------------------------------------------ theme */
function hexRgb(h) {
    const n = parseInt(String(h).slice(1), 16);
    return `${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255}`;
}

function applyTheme() {
    const r = document.documentElement.style;
    r.setProperty('--accent', prof.accent);
    r.setProperty('--accent-rgb', hexRgb(prof.accent));
    r.setProperty('--scale', prof.scale / 100);
    r.setProperty('--gap', prof.gap / 100);
    r.setProperty('--op', prof.opacity / 100);
    r.setProperty('--glow', prof.glow / 100);
    hud.classList.toggle('noplate', !prof.plate);
    hud.classList.toggle('novalues', !prof.values);
    document.body.classList.toggle('noanim', !prof.fx.anim);
}

function statColor(k) {
    return prof.multicolor ? prof.colors[k] : prof.accent;
}

/* ------------------------------------------------------------------ build */
const ic = k => `<svg class="ic"><use href="#i-${k}"/></svg>`;
const TPL = {
    orbit: k => `<svg class="ring" viewBox="0 0 48 48"><circle class="tick" cx="24" cy="24" r="22.6"/><circle class="trk" cx="24" cy="24" r="18.5"/><circle class="bar" cx="24" cy="24" r="18.5" pathLength="100"/></svg>${ic(k)}<b class="val"></b>`,
    prism: (k, uid) => `<svg class="hex" viewBox="0 0 52 60"><defs><clipPath id="hc-${uid}"><path d="${HEX}"/></clipPath></defs><path class="hbg" d="${HEX}"/><g clip-path="url(#hc-${uid})"><g class="liq"><path class="w2" d="${WAVE}"/><path class="w1" d="${WAVE}"/></g></g><path class="hline" d="${HEX}"/></svg>${ic(k)}<b class="val"></b>`,
    blade: k => `<div class="chip">${ic(k)}</div><div class="segs">${'<i></i>'.repeat(10)}</div><b class="val"></b>`,
    capsule: k => `<b class="val"></b><div class="pill"><i></i></div>${ic(k)}`,
    chips: k => `${ic(k)}<b class="val"></b><span class="ul"><i></i></span>`,
    micro: k => `<svg class="ring" viewBox="0 0 48 48"><circle class="trk" cx="24" cy="24" r="19"/><circle class="bar" cx="24" cy="24" r="19" pathLength="100"/></svg>${ic(k)}`,
};
let uidSeq = 0;

function makeStat(k, style, extraClass = '') {
    const el = document.createElement('div');
    el.className = `st ${extraClass}`.trim();
    el.dataset.k = k;
    el.innerHTML = TPL[style](k, `${k}${++uidSeq}`);
    return el;
}

// Construit un style dans un conteneur, retourne { stat: element }
function buildInto(box, style, keys) {
    box.innerHTML = '';
    const out = {};
    if (style === 'pulse') {
        const head = document.createElement('div');
        head.className = 'st pl-head';
        head.dataset.k = 'health';
        head.innerHTML = `<svg class="ecg" viewBox="0 0 120 30" preserveAspectRatio="none"><path class="trace" d="${ECG}"/></svg><b class="val"></b><span class="pl-lbl">${t('vitals')}</span>`;
        box.append(head);
        out.health = head;
        const list = document.createElement('div');
        list.className = 'pl-list';
        for (const k of keys) {
            if (k === 'health') continue;
            const el = document.createElement('div');
            el.className = 'st';
            el.dataset.k = k;
            el.innerHTML = `${ic(k)}<span class="lbl">${t(k)}</span><div class="trk"><i></i></div><b class="val"></b>`;
            list.append(el);
            out[k] = el;
        }
        box.append(list);
        return out;
    }
    if (style === 'line') {
        // Vie + armure en grandes barres, le reste en mini-jauges sur une ligne
        box.innerHTML = '<div class="ln-main"></div><div class="ln-sub"></div>';
        const main = box.querySelector('.ln-main'), sub = box.querySelector('.ln-sub');
        for (const k of keys) {
            const el = document.createElement('div');
            el.className = 'st';
            el.dataset.k = k;
            const big = k === 'health' || k === 'armour';
            el.innerHTML = big
                ? `${ic(k)}<div class="trk"><i></i></div><b class="val"></b>`
                : `${ic(k)}<div class="trk"><i></i></div>`;
            (big ? main : sub).append(el);
            out[k] = el;
        }
        return out;
    }
    if (style === 'frame') {
        box.innerHTML = '<i class="cn tl"></i><i class="cn tr"></i><i class="cn bl"></i><i class="cn br"></i><div class="fr-top"></div><div class="fr-side"></div>';
        const top = box.querySelector('.fr-top'), side = box.querySelector('.fr-side');
        for (const k of keys) {
            const el = document.createElement('div');
            el.className = 'st';
            el.dataset.k = k;
            if (k === 'health' || k === 'armour') {
                el.innerHTML = `${ic(k)}<div class="trk"><i></i></div><b class="val"></b>`;
                top.append(el);
            } else {
                el.innerHTML = `<div class="vtrk"><i></i></div>${ic(k)}`;
                side.append(el);
            }
            out[k] = el;
        }
        return out;
    }
    for (const k of keys) {
        const el = makeStat(k, style);
        box.append(el);
        out[k] = el;
    }
    return out;
}

function build() {
    status.className = `mod s-${prof.style} l-${prof.layout}${studio ? ' edit' : ''}`;
    els = buildInto(inner, prof.style, STATS);
    shown = {};
    colorize(els);
    position();
    render();
}

function colorize(map) {
    for (const k in map) map[k].style.setProperty('--c', statColor(k));
}

/* ------------------------------------------------------------------ values */
const cur = () => demo ? demo.values : data;

function statState(k, d) {
    const smart = prof.smart && !studio;
    const on = prof.stats[k];
    let v = 0, show = on, crit = false, unk = false, txt = '';
    switch (k) {
        case 'health':
            v = d.health; crit = v <= critical; txt = v;
            break;
        case 'armour':
            v = d.armour; txt = v;
            if (smart && v <= 0) show = false;
            break;
        case 'hunger': case 'thirst': case 'stamina':
            v = d[k];
            if (v < 0) { unk = true; v = 0; txt = '--'; if (!studio) show = false; break; }
            crit = k !== 'stamina' && v <= critical; txt = v;
            if (smart && v >= prof.smartAt) show = false;
            break;
        case 'stress':
            v = d.stress;
            if (v < 0) { unk = true; v = 0; txt = '--'; if (!studio) show = false; break; }
            crit = v >= stressCritical; txt = v;
            if (smart && v < 5) show = false;
            break;
        case 'oxygen':
            v = d.oxygen; crit = v <= critical; txt = v;
            if (!d.underwater && !studio && !demo) show = false;
            break;
        case 'voice': {
            const mode = Math.max(1, Math.min(3, d.voiceMode || 2));
            v = d.talking ? 100 : mode * 33;
            txt = d.radio > 0 ? `${d.radio}` : (d.voiceDist ? `${Math.round(d.voiceDist)}m` : ['', 'I', 'II', 'III'][mode]);
            if (smart && !d.talking && !(d.radio > 0)) show = false;
            break;
        }
    }
    return { v: Math.max(0, Math.min(100, v)), show: !!show, crit, unk, txt };
}

function paintStat(el, k, s, d) {
    el.classList.toggle('crit', s.crit);
    el.classList.toggle('unk', s.unk);
    el.style.setProperty('--v', s.v / 100);
    const bar = el.querySelector('.bar');
    if (bar) bar.style.strokeDashoffset = 100 - s.v;
    const liq = el.querySelector('.liq');
    if (liq) liq.style.transform = `translateY(${61 - s.v * 0.64}px)`;
    const segs = el.querySelectorAll('.segs i');
    if (segs.length) {
        const n = Math.round(s.v / 10);
        segs.forEach((seg, i) => seg.classList.toggle('on', i < n));
    }
    const val = el.querySelector('.val');
    if (val && val.textContent !== String(s.txt)) val.textContent = s.txt;
    if (k === 'voice') {
        el.classList.toggle('talking', !!d.talking);
        el.classList.toggle('radio', d.radio > 0);
    }
    if (k === 'health') {
        el.classList.toggle('dead', !!d.dead || s.v === 0);
        const tr = el.querySelector('.trace');
        if (tr) tr.setAttribute('d', s.v === 0 ? ECG_FLAT : ECG);
    }
}

function render() {
    if (!prof) return;
    const d = cur();
    for (const k in els) {
        const el = els[k], s = statState(k, d);
        if (s.show !== shown[k]) {
            el.classList.toggle('off', !s.show);
            if (s.show && shown[k] === false) {
                el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
            }
            shown[k] = s.show;
        }
        paintStat(el, k, s, d);
    }
    // Statuts "bas" : on garde la plaque si au moins un statut est affiché
    status.classList.toggle('empty', !Object.values(shown).some(Boolean));

    const visible = data.visible || studio;
    hud.classList.toggle('hidden', !visible);
    // La minimap apparaît/disparaît (ex. : véhicule seulement) : le HUD suit
    const mapOn = isMapOn();
    hud.classList.toggle('nomap', !mapOn);
    if (mapOn !== mapWasOn) { mapWasOn = mapOn; position(); }

    // Glitch quand on perd de la vie
    if (lastHealth !== null && d.health < lastHealth - 1 && prof.fx.glitch && !demo) glitch();
    lastHealth = d.health;

    const vig = prof.fx.vignette && visible && d.health > 0 && d.health <= critical;
    $('#vignette').classList.toggle('on', vig);
}

function glitch() {
    status.classList.remove('glitch'); void status.offsetWidth; status.classList.add('glitch');
    clearTimeout(glitch.tm);
    glitch.tm = setTimeout(() => status.classList.remove('glitch'), 520);
}

/* ------------------------------------------------------------------ position */
function position() {
    if (!prof) return;
    const p = prof.pos.status;
    if (prof.style === 'frame') {
        status.style.left = `${map.left * 100 + p.x}%`;
        status.style.top = `${map.top * 100 + p.y}%`;
        status.style.bottom = 'auto';
        status.style.width = `${map.width * 100}%`;
        status.style.height = `${map.height * 100}%`;
        return;
    }
    // Ancré en bas à gauche : posé sur la minimap quand elle est là,
    // et descend dans le coin quand elle est cachée (à pied)
    // +2.6 % : la vraie minimap (avec son fond flou) dépasse un peu le haut calculé
    const bottom = isMapOn() ? (1 - map.top) * 100 + 2.6 : (1 - map.bottom) * 100;
    status.style.left = `${map.left * 100 + p.x}%`;
    status.style.bottom = `${bottom - p.y}%`;
    status.style.top = 'auto';
    status.style.height = '';
    // Le style "line" prend exactement la largeur de la minimap
    status.style.width = prof.style === 'line' ? `${map.width * 100 / (prof.scale / 100)}%` : '';
}

function isMapOn() {
    if (!prof) return true;
    return prof.minimap === 'always' || (prof.minimap === 'vehicle' && !!cur().vehicle);
}

/* ------------------------------------------------------------------ demo */
function startDemo() {
    const t0 = performance.now();
    demo = { values: { ...data }, tm: null };
    const tick = () => {
        const s = (performance.now() - t0) / 1000;
        const w = (spd, ph, lo = 0) => Math.round(lo + (100 - lo) * (0.5 + 0.5 * Math.sin(s * spd + ph)));
        Object.assign(demo.values, {
            health: w(0.55, 0.4, 5), armour: w(0.4, 2), hunger: w(0.3, 1), thirst: w(0.36, 3),
            stamina: w(0.9, 0.2), stress: w(0.25, 4), oxygen: w(0.7, 5), underwater: true,
            talking: Math.sin(s * 2.1) > 0.2, voiceMode: 1 + Math.floor((s / 3) % 3), radio: 0, dead: false,
        });
        render();
    };
    tick();
    demo.tm = setInterval(tick, 120);
}
function stopDemo() {
    if (!demo) return;
    clearInterval(demo.tm);
    demo = null;
    render();
}

/* ------------------------------------------------------------------ studio */
function setPath(path, value) {
    const parts = path.split('.');
    let o = prof;
    while (parts.length > 1) o = o[parts.shift()];
    o[parts[0]] = value;
}
function getPath(path) {
    return path.split('.').reduce((o, k) => o?.[k], prof);
}

function changed(rebuild) {
    sanitize(prof);
    applyTheme();
    if (rebuild) build(); else { colorize(els); position(); render(); }
    syncControls();
    post('preview', luaSubset(prof));
}

function translate() {
    $$('[data-t]').forEach(el => {
        const k = el.dataset.t;
        if (el.tagName === 'SPAN' && el.querySelector('small')) {
            el.firstChild.nodeType === 3 ? (el.firstChild.textContent = t(k)) : el.prepend(t(k));
        } else el.textContent = t(k);
    });
}

function buildStudioLists() {
    // Styles avec un vrai aperçu miniature
    const list = $('#styleList');
    list.innerHTML = '';
    for (const st of STYLES) {
        const card = document.createElement('button');
        card.className = 'scard';
        card.dataset.v = st;
        card.innerHTML = `<div class="prev"><div class="mini s-${st}"><div class="inner"></div></div></div><div class="meta"><b>${t('st_' + st)}</b><span>${t('st_' + st + '_sub')}</span></div>`;
        card.onclick = () => { prof.style = st; changed(true); };
        list.append(card);
    }
    // Couleurs
    const sw = $('#swatches');
    sw.innerHTML = '';
    for (const c of ACCENTS) {
        const b = document.createElement('button');
        b.style.setProperty('--sw', c);
        b.dataset.v = c;
        b.onclick = () => { prof.accent = c; changed(false); refreshPreviews(); };
        sw.append(b);
    }
    const sc = $('#statColors');
    sc.innerHTML = '';
    for (const k of STATS) {
        const row = document.createElement('label');
        row.className = 'crow';
        row.innerHTML = `${ic(k)}<span>${t(k)}</span><input type="color" data-stat="${k}">`;
        row.querySelector('input').oninput = e => { prof.colors[k] = e.target.value; changed(false); refreshPreviews(); };
        sc.append(row);
    }
    // Statuts on/off
    const tg = $('#statToggles');
    tg.innerHTML = '';
    for (const k of STATS) {
        const b = document.createElement('button');
        b.className = 'chipbtn';
        b.dataset.stat = k;
        b.innerHTML = `${ic(k)}<span>${t(k)}</span>`;
        b.onclick = () => { prof.stats[k] = !prof.stats[k]; changed(false); };
        tg.append(b);
    }
    // Préréglages
    const pl = $('#presetList');
    pl.innerHTML = '';
    for (const pr of presets) {
        const b = document.createElement('button');
        b.className = 'preset';
        const acc = pr.patch?.accent || DEF.accent;
        b.style.setProperty('--sw', acc);
        b.innerHTML = `<i></i><b>${pr.name}</b><span>${t('st_' + (pr.patch?.style || DEF.style))}</span>`;
        b.onclick = () => {
            const pos = clone(prof.pos);
            prof = sanitize(merge(DEF, { ...clone(DEF), ...pr.patch }));
            prof.pos = pos;
            changed(true);
            refreshPreviews();
        };
        pl.append(b);
    }
}

function refreshPreviews() {
    const demoVals = { health: 78, armour: 55, hunger: 64, thirst: 32, stamina: 90, stress: 20, oxygen: 70, voice: 66 };
    $$('.scard').forEach(card => {
        const st = card.dataset.v, box = card.querySelector('.mini .inner');
        const keys = (st === 'frame' || st === 'line') ? ['health', 'armour', 'hunger', 'thirst', 'stamina', 'voice']
            : st === 'pulse' ? ['health', 'armour', 'hunger', 'thirst']
            : (st === 'chips' || st === 'micro') ? ['health', 'armour', 'hunger', 'thirst', 'voice']
            : ['health', 'armour', 'thirst'];
        const m = buildInto(box, st, keys);
        colorize(m);
        for (const k in m) paintStat(m[k], k, { v: demoVals[k], txt: demoVals[k], crit: false, unk: false }, { talking: false, radio: 0 });
    });
}

function syncControls() {
    $$('.scard').forEach(c => c.classList.toggle('on', c.dataset.v === prof.style));
    $$('#swatches button').forEach(b => b.classList.toggle('on', b.dataset.v.toLowerCase() === prof.accent.toLowerCase()));
    $('#accentPick').value = prof.accent;
    $('#accentHex').textContent = prof.accent.toUpperCase();
    $$('#statColors input').forEach(i => { i.value = prof.colors[i.dataset.stat]; i.closest('.crow').classList.toggle('dim', !prof.multicolor); });
    $$('#statToggles .chipbtn').forEach(b => b.classList.toggle('on', !!prof.stats[b.dataset.stat]));
    $$('.seg').forEach(seg => seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', getPath(seg.dataset.k) === b.dataset.v)));
    $$('#studio input.tg[data-k]').forEach(i => { i.checked = !!getPath(i.dataset.k); });
    $$('#studio .slide input').forEach(i => { i.value = getPath(i.dataset.k); i.nextElementSibling.textContent = i.dataset.k === 'glow' ? i.value : `${i.value}%`; });
    $('#codeOut').value = encodeCode(prof);
}

function wireStudio() {
    $$('.tabs button').forEach(b => b.onclick = () => {
        $$('.tabs button').forEach(x => x.classList.toggle('on', x === b));
        $$('.body section').forEach(s => s.classList.toggle('on', s.dataset.pane === b.dataset.tab));
    });
    $$('.seg').forEach(seg => seg.querySelectorAll('button').forEach(b => b.onclick = () => {
        setPath(seg.dataset.k, b.dataset.v);
        changed(seg.dataset.k === 'layout');
    }));
    $$('#studio input.tg[data-k]').forEach(i => i.onchange = () => {
        setPath(i.dataset.k, i.checked);
        changed(false);
        if (i.dataset.k === 'multicolor') refreshPreviews();
    });
    $$('#studio .slide input').forEach(i => i.oninput = () => { setPath(i.dataset.k, Number(i.value)); changed(false); });
    $('#accentPick').oninput = e => { prof.accent = e.target.value; changed(false); refreshPreviews(); };
    $('#btnResetPos').onclick = () => { prof.pos = clone(DEF.pos); changed(false); };
    $('#btnTestHit').onclick = () => {
        glitch();
        if (prof.fx.vignette) { const v = $('#vignette'); v.classList.add('on'); setTimeout(() => render(), 1600); }
    };
    $('#demo').onchange = e => e.target.checked ? startDemo() : stopDemo();
    $('#btnSave').onclick = () => saveStudio();
    $('#btnCancel').onclick = () => closeStudio();
    $('#btnReset').onclick = () => { prof = clone(DEF); changed(true); refreshPreviews(); };
    $('#btnCopy').onclick = () => {
        const ta = $('#codeOut');
        ta.select();
        try { document.execCommand('copy'); toast(t('copied')); } catch (e) { /* ignore */ }
        window.getSelection().removeAllRanges();
    };
    $('#btnImport').onclick = () => {
        const p = decodeCode($('#codeIn').value);
        if (!p) return toast(t('bad_code'), true);
        prof = p;
        $('#codeIn').value = '';
        changed(true);
        refreshPreviews();
        toast(t('imported'));
    };
}

function openStudio() {
    if (!prof) return;
    studio = true;
    saved = clone(prof);
    $('#studio').classList.remove('hidden');
    $$('.mod').forEach(m => m.classList.add('edit'));
    refreshPreviews();
    syncControls();
    render();
}

function endStudio() {
    studio = false;
    stopDemo();
    $('#demo').checked = false;
    $('#studio').classList.add('hidden');
    $$('.mod').forEach(m => m.classList.remove('edit'));
}

function saveStudio() {
    sanitize(prof);
    saved = clone(prof);
    endStudio();
    build();
    post('close', { profile: prof });
}

function closeStudio() {
    prof = clone(saved);
    applyTheme();
    endStudio();
    build();
    post('close', {});
}

function toast(msg, bad) {
    const el = $('#toast');
    el.textContent = msg;
    el.className = `show${bad ? ' bad' : ''}`;
    clearTimeout(toast.tm);
    toast.tm = setTimeout(() => { el.className = ''; }, 1800);
}

/* ------------------------------------------------------------------ share codes */
function encodeCode(p) {
    try { return 'NNHUD1-' + btoa(unescape(encodeURIComponent(JSON.stringify(p)))); } catch (e) { return ''; }
}
function decodeCode(str) {
    try {
        const m = String(str).trim().match(/^NNHUD1-([A-Za-z0-9+/=]+)$/);
        if (!m) return null;
        const obj = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
        return sanitize(merge(DEF, obj));
    } catch (e) { return null; }
}

/* ------------------------------------------------------------------ drag & drop */
let drag = null;
$$('.mod').forEach(m => m.addEventListener('mousedown', e => {
    if (!studio || e.button !== 0) return;
    e.preventDefault();
    const key = m.dataset.mod;
    drag = { m, key, sx: e.clientX, sy: e.clientY, ox: prof.pos[key].x, oy: prof.pos[key].y };
    m.classList.add('dragging');
}));

window.addEventListener('mousemove', e => {
    if (!drag) return;
    const W = innerWidth, H = innerHeight;
    const pos = prof.pos[drag.key];
    pos.x = drag.ox + (e.clientX - drag.sx) / W * 100;
    pos.y = drag.oy + (e.clientY - drag.sy) / H * 100;
    position();
    // Aimantation au centre de l'écran
    const r = drag.m.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const snapX = Math.abs(cx - W / 2) < 12, snapY = Math.abs(cy - H / 2) < 12;
    if (snapX) pos.x += (W / 2 - cx) / W * 100;
    if (snapY) pos.y += (H / 2 - cy) / H * 100;
    // Garder à l'écran
    if (r.left < 0) pos.x -= r.left / W * 100;
    if (r.right > W) pos.x -= (r.right - W) / W * 100;
    if (r.top < 0) pos.y -= r.top / H * 100;
    if (r.bottom > H) pos.y -= (r.bottom - H) / H * 100;
    position();
    $('#guides .gx').classList.toggle('on', snapX);
    $('#guides .gy').classList.toggle('on', snapY);
});

window.addEventListener('mouseup', () => {
    if (!drag) return;
    drag.m.classList.remove('dragging');
    drag = null;
    $$('#guides i').forEach(g => g.classList.remove('on'));
});

window.addEventListener('keydown', e => {
    if (studio && e.key === 'Escape') closeStudio();
});

/* ------------------------------------------------------------------ messages */
window.addEventListener('message', ({ data: d }) => {
    if (!d || !d.action) return;
    switch (d.action) {
        case 'boot': {
            L = window.LOCALES[d.locale] || window.LOCALES.en;
            critical = d.critical ?? 20;
            stressCritical = d.stressCritical ?? 80;
            allowCustomize = d.allowCustomize !== false;
            DEF = clone(d.defaults || {});
            DEF.pos = { status: { x: 0, y: 0 } };
            DEF.v = PROFILE_V;
            presets = Array.isArray(d.presets) ? d.presets : [];
            let stored = null;
            try { stored = d.profile ? JSON.parse(d.profile) : null; } catch (e) { stored = null; }
            if (!stored || stored.v !== PROFILE_V) stored = null; // ancien profil 2.0 = repart des nouveaux défauts
            prof = sanitize(merge(DEF, stored));
            translate();
            buildStudioLists();
            applyTheme();
            build();
            break;
        }
        case 'layout':
            if (d.map) { map = d.map; position(); }
            break;
        case 'update':
            Object.assign(data, d);
            if (!demo) render(); else hud.classList.toggle('hidden', !(data.visible || studio));
            break;
        case 'studio':
            openStudio();
            break;
    }
});

wireStudio();
post('ready');
