"use strict";
/* Vivant · Météo : ciel animé qui suit l'heure et la météo réelle (Open-Meteo). Réglages en localStorage, aucune donnée personnelle dans le code. */
const CLE = "tableau.reglages.v1", CACHE = "vivant.cache.v1";
const $ = s => document.querySelector(s);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
let R = {villes: []};
try { R = Object.assign(R, JSON.parse(localStorage.getItem(CLE) || "{}")); } catch (e) {}
R.villes = R.villes || []; R.vivant = Object.assign({anim: null}, R.vivant || {});
const sauver = () => localStorage.setItem(CLE, JSON.stringify(R));
let cache = {}; try { cache = JSON.parse(localStorage.getItem(CACHE) || "{}"); } catch (e) {}
const garder = (k, d) => { cache[k] = {t: Date.now(), d}; try { localStorage.setItem(CACHE, JSON.stringify(cache)); } catch (e) {} };
const sur = (u, ms = 10000) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return fetch(u, {signal: c.signal, cache: "no-store"}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }); };
const hhmm = t => new Date(t).toLocaleTimeString("fr-FR", {hour: "2-digit", minute: "2-digit"});

/* lien privé #cfg= : importé une seule fois (même mécanisme que la page classique) */
(function () {
  const m = location.hash.match(/cfg=([^&]+)/); if (!m) return;
  if (localStorage.getItem("tableau.cfgvu") !== m[1]) {
    try { const j = JSON.parse(decodeURIComponent(escape(atob(m[1])))), v = R.villes; R = Object.assign({villes: []}, j, R, {villes: v.length ? v : j.villes || []}); ["agendaCle", "camera"].forEach(k => { if (j[k]) R[k] = j[k]; });   // un nouveau profil ne remplace que les accès, pas les choix faits sur l'iPad
      R.vivant = Object.assign({anim: null}, R.vivant || {}); sauver(); localStorage.setItem("tableau.cfgvu", m[1]); } catch (e) {}
  }
  history.replaceState(null, "", location.pathname + location.search);
})();

/* aperçu : ?ciel=pluie|neige|orage|brouillard|nuage|soleil&h=22 force seulement le décor (badge affiché) */
const P = new URLSearchParams(location.search), FORCE = P.get("ciel"), FORCE_H = P.get("h") != null ? +P.get("h") : null;

/* ---------- codes météo ---------- */
const WMO = {0: "Dégagé", 1: "Peu nuageux", 2: "Éclaircies", 3: "Couvert", 45: "Brouillard", 48: "Brouillard givrant", 51: "Bruine", 53: "Bruine", 55: "Bruine forte", 61: "Pluie faible", 63: "Pluie", 65: "Pluie forte", 66: "Pluie verglaçante", 67: "Pluie verglaçante", 71: "Neige faible", 73: "Neige", 75: "Neige forte", 77: "Grains de neige", 80: "Averses", 81: "Averses", 82: "Averses violentes", 85: "Averses de neige", 86: "Averses de neige", 95: "Orage", 96: "Orage et grêle", 99: "Orage et grêle"};
const genre = c => c <= 1 ? "soleil" : c <= 3 ? "nuage" : c <= 48 ? "brouillard" : c <= 67 ? "pluie" : c <= 77 ? "neige" : c <= 82 ? "pluie" : c <= 86 ? "neige" : "orage";
const emoji = (c, nuit) => ({soleil: nuit ? "🌙" : (c ? "🌤" : "☀️"), nuage: c === 2 ? "⛅" : "☁️", brouillard: "🌫", pluie: "🌧", neige: "🌨", orage: "⛈"})[genre(c)];
const INT = {51: .25, 53: .35, 55: .5, 61: .45, 63: .7, 65: 1, 66: .6, 67: .9, 80: .5, 81: .75, 82: 1, 95: .9, 96: 1, 99: 1, 71: .4, 73: .7, 75: 1, 77: .35, 85: .6, 86: 1};
const OVER = {soleil: 0, nuage: .5, brouillard: .6, pluie: .75, neige: .6, orage: .9};

/* ---------- données ---------- */
const cle = v => v.nom + "|" + v.lat + "," + v.lon;
const heureDe = s => +s.slice(11, 13) + (+s.slice(14, 16)) / 60;
async function charger(v) {
  const j = await sur("https://api.open-meteo.com/v1/forecast?latitude=" + v.lat + "&longitude=" + v.lon +
    "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day" +
    "&hourly=temperature_2m,apparent_temperature,weather_code,precipitation_probability,wind_speed_10m,is_day" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone=auto&forecast_days=7&wind_speed_unit=kmh");
  const now = j.current.time; let i0 = j.hourly.time.findIndex(t => t >= now.slice(0, 13) + ":00"); if (i0 < 0) i0 = 0;
  const n = Math.min(48, j.hourly.time.length - i0), h = [], Hh = j.hourly;
  for (let k = 0; k < n; k++) { const i = i0 + k; h.push({t: Hh.time[i], T: Hh.temperature_2m[i], A: Hh.apparent_temperature[i], c: Hh.weather_code[i], p: Hh.precipitation_probability[i] || 0, v: Hh.wind_speed_10m[i], n: Hh.is_day[i] ? 0 : 1}); }
  const D = j.daily;
  return {cur: {T: j.current.temperature_2m, A: j.current.apparent_temperature, c: j.current.weather_code, v: j.current.wind_speed_10m, u: j.current.relative_humidity_2m, n: j.current.is_day ? 0 : 1},
    h, f0: +now.slice(14, 16) / 60, now, sr: heureDe(D.sunrise[0]), ss: heureDe(D.sunset[0]),
    j: D.time.map((d, i) => ({d, c: D.weather_code[i], mx: D.temperature_2m_max[i], mn: D.temperature_2m_min[i], p: D.precipitation_probability_max[i] || 0, sr: D.sunrise[i].slice(11), ss: D.sunset[i].slice(11)}))};
}
const etat = {};   // clé de ville -> true/false (dernier essai réussi ?)
async function rafraichir() {
  await Promise.all(R.villes.map(async v => { try { garder(cle(v), await charger(v)); etat[cle(v)] = true; } catch (e) { etat[cle(v)] = false; } }));
  if (R.villes.length) { construirePuces(); afficher(true); }
}
const donnees = () => { const v = R.villes[ville]; return v && cache[cle(v)] ? cache[cle(v)].d : null; };

/* ---------- état de l'interface ---------- */
let ville = 0, f = 0, maintenant = true, retour = null;
const lerp = (a, b, x) => a + (b - a) * x;
function val(d, k, ff) { const i = Math.floor(ff), j = Math.min(d.h.length - 1, i + 1), x = ff - i; return lerp(d.h[i][k], d.h[j][k], x); }

/* ---------- ciel : cibles ---------- */
const T = {t: 12, over: 0, rain: 0, snow: 0, fog: 0, storm: 0, sr: 8, ss: 17, vent: 8}, S = Object.assign({}, T);
function cible() {
  const d = donnees(), nw = new Date();
  if (FORCE) {
    Object.assign(T, {t: FORCE_H != null ? FORCE_H : nw.getHours() + nw.getMinutes() / 60, over: OVER[FORCE] || 0, rain: FORCE === "pluie" ? .8 : FORCE === "orage" ? 1 : 0, snow: FORCE === "neige" ? .8 : 0, fog: FORCE === "brouillard" ? .8 : 0, storm: FORCE === "orage" ? 1 : 0, vent: 14});
  } else if (d && d.h.length) {
    const c = d.h[Math.round(f)].c, g = genre(c), it = INT[c] || 0, mc = c === 1 ? .12 : c === 2 ? .35 : 0;
    Object.assign(T, {t: +d.now.slice(11, 13) + f, over: Math.max(OVER[g], mc), rain: (g === "pluie" || g === "orage") ? Math.max(.3, it) : 0, snow: g === "neige" ? Math.max(.3, it) : 0, fog: g === "brouillard" ? .8 : 0, storm: g === "orage" ? 1 : 0, sr: d.sr, ss: d.ss, vent: val(d, "v", f)});
  } else Object.assign(T, {t: nw.getHours() + nw.getMinutes() / 60, over: .2, rain: 0, snow: 0, fog: 0, storm: 0});
  reveiller();
}

/* ---------- ciel : dessin (canvas à demi-résolution) ---------- */
const cv = $("#ciel"), cx = cv.getContext("2d"); let W = 0, H = 0;
function taille() { W = cv.width = Math.max(200, Math.round(innerWidth / 2)); H = cv.height = Math.max(200, Math.round(innerHeight / 2)); }
taille(); addEventListener("resize", () => { taille(); dessin(0); });
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const NUIT = [hex("#0a0f26"), hex("#1b2250")], AUBE = [hex("#45448c"), hex("#f4a67c")], CREP = [hex("#352c68"), hex("#e8795a")], JOUR = [hex("#2d6db3"), hex("#78b4e8")], GN = [[26, 31, 43], [42, 48, 61]], GJ = [[77, 88, 102], [125, 136, 150]];
const mixc = (a, b, x) => a.map((v, i) => v + (b[i] - v) * x), mix2 = (a, b, x) => [mixc(a[0], b[0], x), mixc(a[1], b[1], x)];
const lisse = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const rgb = (c, a) => "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + (a == null ? 1 : a) + ")";
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const etoiles = Array.from({length: 60}, () => ({x: rnd(), y: rnd() * .62, r: .5 + rnd() * 1.1, p: rnd() * 6}));
const nuages = Array.from({length: 8}, () => ({x: rnd(), y: .08 + rnd() * .42, s: .7 + rnd() * .9, v: .4 + rnd() * .8}));
const pluie = Array.from({length: 150}, () => ({x: rnd(), y: rnd(), l: 6 + rnd() * 9, v: .8 + rnd() * .6}));
const neige = Array.from({length: 100}, () => ({x: rnd(), y: rnd(), r: 1 + rnd() * 2, v: .08 + rnd() * .1, p: rnd() * 6}));
function sprite(couleur) { const c = document.createElement("canvas"); c.width = 220; c.height = 110; const g = c.getContext("2d");
  [[70, 62, 46], [115, 50, 52], [158, 64, 40], [110, 70, 60]].forEach(([x, y, r]) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(" + couleur + ",.55)"); gr.addColorStop(1, "rgba(" + couleur + ",0)"); g.fillStyle = gr; g.fillRect(0, 0, 220, 110); }); return c; }
const CL = sprite("255,255,255"), CS = sprite("52,60,74");
let eclair = 0, dernier = 0, boucle = false;
const mode = () => R.vivant.anim || (matchMedia("(prefers-reduced-motion: reduce)").matches ? "aucune" : "plein");
function dessin(dt) {
  const m = mode(), hh = ((S.t % 24) + 24) % 24;
  const jour = Math.min(lisse(S.sr - .75, S.sr + .75, hh), 1 - lisse(S.ss - .75, S.ss + .75, hh));
  let c = jour < .5 ? mix2(NUIT, hh < 12 ? AUBE : CREP, jour * 2) : mix2(hh < 12 ? AUBE : CREP, JOUR, (jour - .5) * 2);
  const gris = [mixc(GN[0], GJ[0], jour), mixc(GN[1], GJ[1], jour)], k = Math.min(.9, S.over * .95), sombre = 1 - .3 * S.storm;
  c = [mixc(c[0], gris[0], k).map(v => v * sombre), mixc(c[1], gris[1], k).map(v => v * sombre)];
  const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, rgb(c[0])); g.addColorStop(1, rgb(c[1])); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  const ciel = 1 - S.over * .9, t = performance.now() / 1000;
  if (jour < .6) { const a = (1 - jour / .6) * ciel; cx.fillStyle = "#fff"; etoiles.forEach(e => { cx.globalAlpha = a * (.5 + .5 * Math.sin(t * 1.5 + e.p)); cx.fillRect(e.x * W, e.y * H, e.r, e.r); }); cx.globalAlpha = 1; }
  const sol = hh >= S.sr - .5 && hh <= S.ss + .5, p0 = sol ? (hh - S.sr) / (S.ss - S.sr) : ((hh >= S.ss ? hh : hh + 24) - S.ss) / (S.sr + 24 - S.ss), p = Math.min(1, Math.max(0, p0));
  const px = W * (.12 + .76 * p), py = H * (.66 - .5 * Math.sin(Math.PI * p)), R0 = Math.min(W, H) * (sol ? .11 : .06);
  const gs = cx.createRadialGradient(px, py, 0, px, py, R0 * 4); gs.addColorStop(0, sol ? "rgba(255,236,170," + .95 * ciel + ")" : "rgba(225,235,255," + .8 * ciel + ")"); gs.addColorStop(.25, sol ? "rgba(255,200,110," + .35 * ciel + ")" : "rgba(180,200,255," + .25 * ciel + ")"); gs.addColorStop(1, "rgba(255,200,110,0)");
  cx.fillStyle = gs; cx.fillRect(px - R0 * 4, py - R0 * 4, R0 * 8, R0 * 8);
  const nb = m === "leger" ? 4 : 8, vit = (.3 + S.vent / 25) * 12;
  nuages.slice(0, nb).forEach((n, i) => { n.x += dt * n.v * vit / W * .5; if (n.x > 1.3) n.x = -.3;
    const w = W * .5 * n.s, h = w / 2, a = Math.min(1, .12 + S.over * 1.1) * (i < nb * (.3 + S.over * .7) ? 1 : 0);
    if (!a) return; cx.globalAlpha = a * (.3 + .7 * jour); cx.drawImage(CL, n.x * W - w / 2, n.y * H, w, h);
    cx.globalAlpha = Math.min(1, S.over * (S.rain + S.snow + S.storm + .25)); cx.drawImage(CS, n.x * W - w / 2, n.y * H + h * .1, w, h); });
  cx.globalAlpha = 1;
  if (S.fog > .02) { const gf = cx.createLinearGradient(0, H * .3, 0, H); gf.addColorStop(0, "rgba(220,228,236,0)"); gf.addColorStop(1, "rgba(220,228,236," + S.fog * .55 + ")"); cx.fillStyle = gf; cx.fillRect(0, 0, W, H); }
  if (m !== "aucune") {
    const fac = m === "leger" ? .5 : 1, nr = Math.floor(S.rain * 150 * fac), dx = Math.min(.5, S.vent / 60);
    if (nr) { cx.strokeStyle = "rgba(200,216,236,.5)"; cx.lineWidth = 1; cx.beginPath();
      for (let i = 0; i < nr; i++) { const r = pluie[i]; r.y += dt * r.v * 1.3; r.x -= dt * r.v * 1.3 * dx; if (r.y > 1) { r.y = -.05; r.x = Math.random() * 1.2; } const X = r.x * W, Y = r.y * H; cx.moveTo(X, Y); cx.lineTo(X - r.l * dx, Y + r.l); } cx.stroke(); }
    const ns = Math.floor(S.snow * 100 * fac);
    if (ns) { cx.fillStyle = "rgba(255,255,255,.9)"; for (let i = 0; i < ns; i++) { const q = neige[i]; q.y += dt * q.v * 1.2; q.p += dt; if (q.y > 1) { q.y = -.03; q.x = Math.random(); } cx.beginPath(); cx.arc((q.x + Math.sin(q.p) * .02) * W, q.y * H, q.r, 0, 6.3); cx.fill(); } }
    if (S.storm > .5 && Math.random() < dt * .25) eclair = 1;
    if (eclair > .02) { cx.fillStyle = "rgba(235,240,255," + eclair * .4 + ")"; cx.fillRect(0, 0, W, H); eclair *= .86; }
  }
}
function pas(ts) {
  boucle = false; const m = mode(); if (m === "aucune" || document.hidden) return;
  const fps = m === "leger" ? 15 : 30;
  if (ts - dernier >= 1000 / fps - 2) {
    const dt = Math.min(.1, (ts - dernier) / 1000); dernier = ts;
    ["t", "over", "rain", "snow", "fog", "storm", "sr", "ss", "vent"].forEach(k => { S[k] += (T[k] - S[k]) * Math.min(1, dt * 4.5); });
    dessin(dt);
  }
  boucle = true; requestAnimationFrame(pas);
}
function reveiller() {
  if (mode() === "aucune") { Object.assign(S, T); dessin(0); document.body.classList.add("sans-anim"); return; }
  document.body.classList.remove("sans-anim");
  if (!boucle && !document.hidden) { boucle = true; requestAnimationFrame(pas); }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) { reveiller(); rafraichir(); } });

/* ---------- interface ---------- */
const puces = $("#puces");
function construirePuces() {
  puces.replaceChildren();
  R.villes.forEach((v, i) => { const b = el("button", "puce" + (i === ville ? " on" : ""), v.nom); b.onclick = () => aller(i); puces.append(b); });
}
function aller(i, sens) {
  if (i < 0 || i >= R.villes.length || i === ville) return;
  const c = $("#contenu"), s = sens || (i > ville ? 1 : -1);
  c.classList.add(s > 0 ? "sort-g" : "sort-d");
  setTimeout(() => { ville = i; const d = donnees(); f = d ? d.f0 : 0; maintenant = true; construirePuces(); afficher(true); c.style.transition = "none"; c.classList.remove("sort-g", "sort-d"); c.classList.add(s > 0 ? "sort-d" : "sort-g"); void c.offsetWidth; c.style.transition = ""; c.classList.remove("sort-d", "sort-g"); }, 200);
}
function dessinerCourbe(d) {
  const zone = $("#courbe"), rep = $("#repere"), ic = $("#icones"); zone.replaceChildren(); rep.replaceChildren(); ic.replaceChildren(); if (!d) return;
  const n = d.h.length, ts = d.h.map(x => x.T), mn = Math.min(...ts), mx = Math.max(...ts), sp = Math.max(1, mx - mn);
  const pts = d.h.map((x, i) => (i / (n - 1) * 1000).toFixed(1) + "," + (100 - (x.T - mn) / sp * 80 - 10).toFixed(1));
  zone.innerHTML = '<svg viewBox="0 0 1000 100" preserveAspectRatio="none"><defs><linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><polygon points="0,100 ' + pts.join(" ") + ' 1000,100" fill="url(#gr)"/><polyline points="' + pts.join(" ") + '" fill="none" stroke="#fff" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>';
  d.h.forEach((x, i) => { const hr = +x.t.slice(11, 13), pos = i / (n - 1) * 100;
    if (hr % 6 === 0) { const s = el("span", null, hr === 0 ? new Date(x.t).toLocaleDateString("fr-FR", {weekday: "short"}) : hr + " h"); s.style.left = pos + "%"; rep.append(s); const l = el("i"); l.style.left = pos + "%"; rep.append(l); }
    if (hr % 3 === 0) { const s = el("span", null, emoji(x.c, x.n)); s.style.left = pos + "%"; ic.append(s); } });
}
function afficher(structure) {
  const d = donnees(), v = R.villes[ville];
  if (!v) { $("#ville").textContent = "Aucune ville"; $("#temp").textContent = ""; $("#cond").textContent = "Ouvre ⚙ pour ajouter une ville ou coller ton lien privé."; $("#quand").textContent = $("#infos").textContent = $("#maj").textContent = ""; cible(); return; }
  $("#ville").textContent = v.nom;
  if (!d) { $("#temp").textContent = "–"; $("#cond").textContent = "Pas encore de données"; $("#quand").textContent = $("#infos").textContent = $("#maj").textContent = ""; dessinerCourbe(null); cible(); return; }
  if (structure) { dessinerCourbe(d); if (maintenant) f = d.f0; }
  const x = d.h[Math.round(f)], now = maintenant;
  const T0 = now ? d.cur.T : val(d, "T", f), A = now ? d.cur.A : val(d, "A", f), c = now ? d.cur.c : x.c, vv = now ? d.cur.v : val(d, "v", f), p = Math.round(val(d, "p", f));
  $("#temp").textContent = Math.round(T0) + "°";
  $("#cond").textContent = emoji(c, now ? d.cur.n : x.n) + " " + (WMO[c] || "—");
  $("#quand").textContent = now ? "Maintenant" : new Date(x.t).toLocaleDateString("fr-FR", {weekday: "long"}) + " " + x.t.slice(11, 13) + " h";
  $("#infos").textContent = "Ressenti " + Math.round(A) + "° · Vent " + Math.round(vv) + " km/h · Pluie " + p + " %";
  $("#maj").textContent = "Données de " + hhmm(cache[cle(v)].t) + (etat[cle(v)] === false ? " · hors ligne, dernière valeur connue" : "");
  $("#pouce").style.left = (f / (d.h.length - 1) * 100) + "%"; $("#bmaint").hidden = now;
  cible();
}
/* glisser le doigt dans les heures */
const sc = $("#scrub");
function depuis(ev) { const d = donnees(); if (!d) return; const r = sc.getBoundingClientRect(); f = Math.min(d.h.length - 1, Math.max(0, (ev.clientX - r.left) / r.width * (d.h.length - 1))); maintenant = Math.abs(f - d.f0) < .2; if (maintenant) f = d.f0; clearTimeout(retour); afficher(false); }
sc.addEventListener("pointerdown", e => { sc.setPointerCapture(e.pointerId); sc.dragging = true; depuis(e); });
sc.addEventListener("pointermove", e => { if (sc.dragging) depuis(e); });
const fin = () => { sc.dragging = false; if (!maintenant) { clearTimeout(retour); retour = setTimeout(revenir, 30000); } };
sc.addEventListener("pointerup", fin); sc.addEventListener("pointercancel", fin);
function revenir() { const d = donnees(); if (!d) return; maintenant = true; f = d.f0; afficher(false); }
$("#bmaint").onclick = revenir;
/* balayer pour changer de ville, toucher pour le détail */
const ce = $("#centre"); let dep = null;
ce.addEventListener("pointerdown", e => { dep = {x: e.clientX, y: e.clientY}; });
ce.addEventListener("pointerup", e => { if (!dep) return; const dx = e.clientX - dep.x, dy = e.clientY - dep.y; dep = null;
  if (Math.abs(dx) > 55 && Math.abs(dx) > 1.5 * Math.abs(dy)) aller(ville + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) ouvrirDetail(); });
function ouvrirDetail() {
  const d = donnees(), v = R.villes[ville], b = $("#dcorps"); if (!d || !v) return; b.replaceChildren();
  b.append(el("h3", null, v.nom + " · 7 jours"), el("p", null, "Lever " + d.j[0].sr + " · coucher " + d.j[0].ss + " · données Open-Meteo"));
  const g = el("div", "grille"); [["Ressenti", Math.round(d.cur.A) + "°"], ["Humidité", d.cur.u + " %"], ["Vent", Math.round(d.cur.v) + " km/h"], ["Pluie (3 h)", Math.max(...d.h.slice(0, 3).map(x => x.p)) + " %"]].forEach(([a, z]) => { const q = el("div"); q.append(el("small", null, a), el("b", null, z)); g.append(q); }); b.append(g);
  b.append(el("h3", null, "Pluie heure par heure"));
  const pl = el("div", "pluie"); d.h.slice(0, 24).forEach((x, i) => { const c = el("div"), bar = el("i"); bar.style.height = Math.max(2, x.p) + "%"; c.append(bar, el("small", null, i % 3 ? "" : x.t.slice(11, 13) + "h")); pl.append(c); }); b.append(pl);
  const vm = d.h.slice(0, 24).reduce((m, x) => x.v > m.v ? x : m, d.h[0]);
  b.append(el("p", null, "Vent maximal sur 24 h : " + Math.round(vm.v) + " km/h vers " + vm.t.slice(11, 13) + " h · lever " + d.j[0].sr + " · coucher " + d.j[0].ss));
  const mn = Math.min(...d.j.map(x => x.mn)), mx = Math.max(...d.j.map(x => x.mx)), sp = Math.max(1, mx - mn);
  d.j.forEach((x, i) => { const r = el("div", "jour"), bar = el("div", "barre"), t = el("i"); t.style.left = (x.mn - mn) / sp * 100 + "%"; t.style.width = Math.max(4, (x.mx - x.mn) / sp * 100) + "%"; bar.append(t);
    r.append(el("span", null, i ? new Date(x.d).toLocaleDateString("fr-FR", {weekday: "long"}) : "Aujourd'hui"), el("span", null, emoji(x.c, 0)), el("small", null, Math.round(x.mn) + "°"), bar, el("span", null, Math.round(x.mx) + "°"), el("small", null, x.p + " %")); b.append(r); });
  const o = el("button", null, "Ouvrir l'app Météo d'Apple"); o.style.marginTop = "16px"; o.onclick = () => { location.href = "weather://"; }; b.append(o);
  $("#detail").classList.add("ouvert");
}
$("#fermer").onclick = () => $("#detail").classList.remove("ouvert");

/* ---------- réglages ---------- */
$("#bgear").onclick = () => { reglages(); $("#reg").showModal(); };
function reglages() {
  const d = $("#reg"); d.replaceChildren(); d.append(el("h2", null, "Réglages · Vivant"), el("h3", null, "Animations"));
  const sel = el("select"); [["plein", "Complètes (30 images/s)"], ["leger", "Légères (15 images/s, moins de pluie)"], ["aucune", "Aucune (ciel fixe)"]].forEach(([k, l]) => { const o = el("option", null, l); o.value = k; if (mode() === k) o.selected = true; sel.append(o); });
  sel.onchange = () => { R.vivant.anim = sel.value; sauver(); reveiller(); }; d.append(sel, el("h3", null, "Villes"));
  R.villes.forEach((v, i) => { const r = el("div", "rang"); r.append(el("span", null, v.nom)); const x = el("button", null, "✕"); x.onclick = () => { R.villes.splice(i, 1); ville = 0; sauver(); construirePuces(); afficher(true); reglages(); }; r.append(x); d.append(r); });
  const r = el("div", "rang"), iv = el("input"); iv.placeholder = "Ajouter une ville"; const bo = el("button", null, "Chercher"), res = el("div"); r.append(iv, bo); d.append(r, res);
  bo.onclick = async () => { try { const j = await sur("https://geocoding-api.open-meteo.com/v1/search?count=5&language=fr&name=" + encodeURIComponent(iv.value)); res.replaceChildren(); (j.results || []).forEach(p => { const b = el("button", null, p.name + " · " + (p.admin1 || p.country || "")); b.style.margin = "3px"; b.onclick = () => { R.villes.push({nom: p.name, lat: p.latitude, lon: p.longitude}); sauver(); construirePuces(); rafraichir(); reglages(); }; res.append(b); }); } catch (e) { res.textContent = "Recherche impossible (hors ligne ?)"; } };
  d.append(el("h3", null, "Importer un lien privé ou des réglages"));
  const ta = el("textarea"); ta.placeholder = "Colle ici le lien privé ou le texte exporté"; d.append(ta);
  const r2 = el("div", "rang"), bi = el("button", null, "Importer"), msg = el("span");
  bi.onclick = () => { try { const t = ta.value.trim(), m = t.match(/cfg=([^&\s]+)/); R = Object.assign({villes: []}, JSON.parse(m ? decodeURIComponent(escape(atob(m[1]))) : t)); R.villes = R.villes || []; R.vivant = Object.assign({anim: null}, R.vivant || {}); sauver(); ville = 0; construirePuces(); rafraichir(); reglages(); } catch (e) { msg.textContent = "Texte non reconnu"; } };
  r2.append(bi, msg); d.append(r2);
  const a = el("a", null, "↩ Revenir à la page classique"); a.href = "classique/"; const rf = el("div", "rang"); rf.append(a); d.append(rf);
  const f2 = el("div", "rang"), ok = el("button", null, "Fermer"); ok.onclick = () => d.close(); f2.append(ok); d.append(f2);
}

/* ---------- démarrage ---------- */
if (FORCE) document.body.append(el("div", "badge", "Aperçu du décor : " + FORCE + (FORCE_H != null ? " à " + FORCE_H + " h" : "") + " (pas la météo réelle)"));
construirePuces(); afficher(true);
rafraichir(); setInterval(rafraichir, 20 * 6e4); addEventListener("online", rafraichir);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

/* ---------- dock : Agenda, Portail, Apps (aucune fausse donnée) ---------- */
const APPS = [{nom: "Gmail", lien: "googlegmail://", couleur: "#c5221f"}, {nom: "Outlook", lien: "ms-outlook://", couleur: "#0f6cbd"}, {nom: "TimeTree", lien: "timetree://", couleur: "#2e7d32"}, {nom: "Starlink", lien: "com.starlink.mobile://", couleur: "#374151"}, {nom: "Deco", lien: "decotoolbox://", couleur: "#0e7490"}];
R.portail = R.portail || {lien: "G2CallApp://"};
const panneau = (titre, remplir) => { const d = $("#pa"); d.replaceChildren(el("h2", null, titre)); remplir(d); const f = el("div", "rang"), ok = el("button", null, "Fermer"); ok.onclick = () => d.close(); f.append(ok); d.append(f); if (!d.open) d.showModal(); };
let moisA = new Date(); moisA.setDate(1);
const cleJ = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
function agenda() {
  const ev = (R.agenda || []).filter(e => e && e.d && e.t), M = new Date(moisA), an = M.getFullYear(), mo = M.getMonth();
  const dec = (mo, an) => new Date(an, mo, 1), debut = new Date(an, mo, 1 - ((new Date(an, mo, 1).getDay() + 6) % 7));
  const d = $("#pa"); d.classList.add("ag"); d.onclose = () => d.classList.remove("ag"); d.replaceChildren();
  const tete = el("div", "agt"), pr = el("button", null, "‹"), sv = el("button", null, "›"), tt = el("h2", null, M.toLocaleDateString("fr-FR", {month: "long", year: "numeric"})), ax = el("button", null, "Aujourd'hui"), fm = el("button", null, "✕");
  pr.onclick = () => { moisA.setMonth(mo - 1); agenda(); }; sv.onclick = () => { moisA.setMonth(mo + 1); agenda(); }; ax.onclick = () => { moisA = new Date(); moisA.setDate(1); agenda(); }; fm.onclick = () => d.close();
  tete.append(pr, tt, sv, ax, fm); d.append(tete);
  const g = el("div", "agg"); ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].forEach(n => g.append(el("div", "agn", n)));
  const auj = cleJ(new Date()), sem = Math.ceil((((new Date(an, mo + 1, 0)).getDate()) + ((new Date(an, mo, 1).getDay() + 6) % 7)) / 7);
  for (let n = 0; n < sem * 7; n++) {
    const j = new Date(debut); j.setDate(debut.getDate() + n); const k = cleJ(j), c = el("button", "agj" + (j.getMonth() !== mo ? " hors" : "") + (k === auj ? " auj" : ""));
    c.append(el("b", null, j.getDate()));
    const du = ev.filter(e => e.d <= k && (e.f || e.d) >= k);
    du.slice(0, 3).forEach(e => { const b = el("i", null, e.t); b.style.background = e.c || "#2e7d32"; c.append(b); });
    if (du.length > 3) c.append(el("em", null, "+" + (du.length - 3)));
    c.onclick = () => detailJour(j, du); g.append(c);
  }
  d.append(g);
  const age = R.agendaMaj ? Math.round((Date.now() / 1000 - R.agendaMaj) / 3600) : null;
  d.append(el("small", null, !R.agendaCle ? "Agenda non relié à TimeTree." : age === null ? "En attente de la première mise à jour." : "Mis à jour à " + new Date(R.agendaMaj * 1000).toLocaleTimeString("fr-FR", {hour: "2-digit", minute: "2-digit"}) + (age >= 3 ? " (ancien : connexion TimeTree en échec ?)" : "")));
  const a = el("a", null, "Ouvrir TimeTree"); a.href = "timetree://"; d.append(a);
  if (!d.open) d.showModal();
}
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function majAgenda() { // chiffré AES-GCM, clé gardée sur l'iPad seulement ; en cas d'échec on garde le dernier mois connu
  if (!R.agendaCle) return;
  try { const j = await sur("agenda.enc"), k = await crypto.subtle.importKey("raw", b64(R.agendaCle), "AES-GCM", false, ["decrypt"]);
    const p = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: "AES-GCM", iv: b64(j.iv)}, k, b64(j.ct)))); R.agenda = p.ev; R.agendaMaj = p.maj; sauver(); } catch (e) {}
}
majAgenda(); setInterval(majAgenda, 36e5);
function detailJour(j, du) {
  const d = $("#pa"); d.replaceChildren(el("h2", null, j.toLocaleDateString("fr-FR", {weekday: "long", day: "numeric", month: "long"})));
  if (!du.length) d.append(el("p", null, "Rien de prévu."));
  du.forEach(e => { const r = el("div", "rang"), p = el("i", "pastille"); p.style.background = e.c || "#2e7d32"; r.append(p, el("span", null, e.t)); d.append(r); });
  const b = el("button", null, "‹ Mois"); b.onclick = agenda; d.append(b);
}
function appsPanneau() {
  panneau("Applications", d => { const g = el("div", "apps"); (R.apps || APPS).filter(x => x.on !== false).forEach(x => { const l = el("a", null, x.nom); l.style.background = x.couleur; l.href = x.lien; g.append(l); }); d.append(g); });
}

/* ---------- mise à jour automatique : version.json comparé toutes les 5 min, rechargement hors usage ---------- */
let VER = null, touche = Date.now();
addEventListener("pointerdown", () => { touche = Date.now(); }, true);
async function verifier() { try { const j = await sur("version.json"); if (VER === null) { VER = j.v; return; } if (j.v !== VER && Date.now() - touche > 6e4 && !document.querySelector("dialog[open]")) location.reload(); } catch (e) {} }
verifier(); setInterval(verifier, 5 * 6e4); document.addEventListener("visibilitychange", () => { if (!document.hidden) verifier(); });
