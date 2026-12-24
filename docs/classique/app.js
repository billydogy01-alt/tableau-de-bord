"use strict";
/* Tableau de bord iPad : page statique, réglages dans localStorage, aucune donnée personnelle dans le code. */
const CLE = "tableau.reglages.v1", CACHE = "tableau.cache.v1";
const DEFAUT = {
  cartes: [{id: "meteo", on: true}, {id: "actus", on: true}, {id: "apps", on: true}, {id: "taches", on: true}],
  villes: [],                                   // {nom, lat, lon}
  sujets: ["une"],                              // sujets de news.json
  apps: [                                       // schémas lus dans les Info.plist des apps ; à tester sur l'iPad
    {nom: "Gmail", lien: "googlegmail://", logo: "✉️", couleur: "#c5221f", on: true},
    {nom: "Outlook", lien: "ms-outlook://", logo: "📧", couleur: "#0f6cbd", on: true},
    {nom: "TimeTree", lien: "timetree://", logo: "📅", couleur: "#2e7d32", on: true},
    {nom: "Starlink", lien: "com.starlink.mobile://", logo: "🛰️", couleur: "#374151", on: true},
    {nom: "Deco", lien: "decotoolbox://", logo: "📶", couleur: "#0e7490", on: true}],
  taches: [],
  couleurs: {fond: "#0f172a", carte: "#1e293b", texte: "#f8fafc", accent: "#38bdf8"},
  taille: 20, nuit: {mode: "auto", de: 22, a: 7}, rotation: 0, parPage: 2
};
const clone = o => JSON.parse(JSON.stringify(o));
let R = clone(DEFAUT);
try { R = Object.assign(clone(DEFAUT), JSON.parse(localStorage.getItem(CLE) || "{}")); } catch (e) {}
const sauver = () => localStorage.setItem(CLE, JSON.stringify(R));
let cache = {}; try { cache = JSON.parse(localStorage.getItem(CACHE) || "{}"); } catch (e) {}
const garder = (k, d) => { cache[k] = {t: Date.now(), d}; try { localStorage.setItem(CACHE, JSON.stringify(cache)); } catch (e) {} };

const $ = s => document.querySelector(s);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const hhmm = t => new Date(t).toLocaleTimeString("fr-FR", {hour: "2-digit", minute: "2-digit"});
const age = (t, max) => t && Date.now() - t > max;
const sur = (url, ms = 10000) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return fetch(url, {signal: c.signal, cache: "no-store"}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }); };
const lienOk = u => /^https?:\/\//i.test(u);

/* ---- réglages importés par lien privé : #cfg=<base64 JSON> ---- */
(function () {
  const m = location.hash.match(/cfg=([^&]+)/); if (!m) return;
  // une seule importation par lien : les changements faits ensuite sur l'iPad ne sont plus écrasés
  const vu = localStorage.getItem("tableau.cfgvu");
  if (vu !== m[1]) {
    try { R = Object.assign(clone(DEFAUT), JSON.parse(decodeURIComponent(escape(atob(m[1]))))); sauver(); localStorage.setItem("tableau.cfgvu", m[1]); } catch (e) {}
  }
  history.replaceState(null, "", location.pathname + location.search);
})();

/* ---- thème, nuit ---- */
const lum = h => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
function theme() {
  const s = document.documentElement.style, c = R.couleurs;
  s.setProperty("--fond", c.fond); s.setProperty("--carte", c.carte); s.setProperty("--texte", c.texte); s.setProperty("--alerte", lum(c.carte) > .5 ? "#b91c1c" : "#f87171"); s.setProperty("--accent", c.accent);
  s.setProperty("--base", R.taille + "px");
  const h = new Date().getHours(), n = R.nuit;
  const nuit = n.mode === "toujours" || (n.mode === "auto" && (n.de > n.a ? h >= n.de || h < n.a : h >= n.de && h < n.a));
  document.body.classList.toggle("nuit", nuit);
}

/* ---- horloge et synthèse ---- */
function horloge() {
  const d = new Date();
  $("#heure").textContent = d.toLocaleTimeString("fr-FR", {hour: "2-digit", minute: "2-digit"});
  $("#date").textContent = d.toLocaleDateString("fr-FR", {weekday: "long", day: "numeric", month: "long"});
}
function synthese() {
  const p = [];
  if (!navigator.onLine) p.push("Hors ligne");
  const cm = cache.meteo, cn = cache.actus;
  if (R.cartes.some(c => c.id === "meteo" && c.on) && R.villes.length && age(cm && cm.t, 3 * 36e5)) p.push("Météo ancienne");
  if (R.cartes.some(c => c.id === "actus" && c.on) && age(cn && cn.t, 6 * 36e5)) p.push("Actualités anciennes");
  const e = $("#etat"); e.textContent = p.length ? p.join(" · ") : "Tout va bien"; e.className = p.length ? "alerte" : "";
}

/* ---- cartes ---- */
const WMO = {0: ["☀️", "Dégagé"], 1: ["🌤", "Peu nuageux"], 2: ["⛅", "Éclaircies"], 3: ["☁️", "Couvert"], 45: ["🌫", "Brouillard"], 48: ["🌫", "Brouillard givrant"],
  51: ["🌦", "Bruine"], 53: ["🌦", "Bruine"], 55: ["🌧", "Bruine forte"], 61: ["🌧", "Pluie faible"], 63: ["🌧", "Pluie"], 65: ["🌧", "Pluie forte"],
  66: ["🌧", "Pluie verglaçante"], 67: ["🌧", "Pluie verglaçante"], 71: ["🌨", "Neige faible"], 73: ["🌨", "Neige"], 75: ["❄️", "Neige forte"], 77: ["🌨", "Grains de neige"],
  80: ["🌦", "Averses"], 81: ["🌧", "Averses"], 82: ["⛈", "Averses violentes"], 85: ["🌨", "Averses de neige"], 86: ["🌨", "Averses de neige"],
  95: ["⛈", "Orage"], 96: ["⛈", "Orage et grêle"], 99: ["⛈", "Orage et grêle"]};
const wmo = c => WMO[c] || ["❔", "—"];

function carte(id, titre, src) {
  const c = el("section", "carte"); c.dataset.id = id;
  const h = el("h2"); h.append(el("span", null, titre)); const mj = el("small"); h.append(mj); c.append(h);
  const corps = el("div", "corps"); c.append(corps);
  return {c, corps, maj: (t, max) => { mj.textContent = (src ? src + " · " : "") + (t ? hhmm(t) : "pas de donnée"); mj.className = age(t, max) || !navigator.onLine && t ? "vieux" : ""; }};
}

const rendus = {
  meteo() {
    const k = carte("meteo", "Météo", "Open-Meteo"); k.c.onclick = () => { location.href = "weather://"; }; k.c.title = "Ouvrir l'app Météo d'Apple";
    const dessiner = () => {
      k.corps.replaceChildren();
      if (!R.villes.length) { k.corps.append(el("p", "vide", "Aucune ville : ouvre ⚙ Réglages, ajoute-en ou colle ton lien privé dans « Importer ».")); return; }
      const m = cache.meteo; if (!m) { k.corps.append(el("p", "vide", "Pas de donnée pour l'instant.")); return; }
      k.maj(m.t, 3 * 36e5);
      m.d.forEach(v => {
        const [ico, lib] = wmo(v.code), r = el("div", "ville");
        r.append(el("div", "ico", ico), el("div", "nom", v.nom), el("div", "t", Math.round(v.temp) + "°"), el("div", "d", lib + " · vent " + Math.round(v.vent) + " km/h"));
        const j = el("div", "j"); v.jours.forEach(x => j.append(el("span", null, x.j + " " + wmo(x.code)[0] + " " + Math.round(x.min) + "/" + Math.round(x.max) + "°")));
        r.append(j); k.corps.append(r);
      });
    };
    k.maj_ = dessiner; dessiner(); return k;
  },
  actus() {
    const k = carte("actus", "Actualités");
    const dessiner = () => {
      k.corps.replaceChildren(); const n = cache.actus;
      if (!n) { k.corps.append(el("p", "vide", "Pas de donnée pour l'instant.")); return; }
      k.maj(n.t, 6 * 36e5);
      const vus = new Set(); let nb = 0;
      R.sujets.forEach(s => (n.d.sujets[s] || []).forEach(a => {
        if (vus.has(a.t) || nb >= 12) return; vus.add(a.t); nb++;
        const l = el(lienOk(a.u) ? "a" : "div", "actu", a.t); if (lienOk(a.u)) { l.href = a.u; l.target = "_blank"; l.rel = "noopener"; }
        l.append(el("small", null, a.s || "")); k.corps.append(l);
      }));
      if (!nb) k.corps.append(el("p", "vide", "Aucun article pour ces sujets."));
    };
    k.maj_ = dessiner; dessiner(); return k;
  },
  apps() {
    const k = carte("apps", "Applications"), g = el("div", "apps");
    R.apps.filter(a => a.on).forEach(a => {
      const b = el("button", "app"); b.style.background = a.couleur; b.setAttribute("aria-label", a.nom);
      const l = el("div", "l"); if (/^data:image\//.test(a.logo || "")) { const i = el("img"); i.src = a.logo; i.alt = ""; l.append(i); } else l.textContent = a.logo || a.nom[0];
      b.append(l, el("div", "n", a.nom)); b.onclick = () => { location.href = a.lien; }; g.append(b);
    });
    if (!g.children.length) g.append(el("p", "vide", "Aucun bouton : ajoute-en dans ⚙ Réglages."));
    k.corps.append(g); return k;
  },
  taches() {
    const k = carte("taches", "À faire / courses"), liste = el("div"), f = el("form", "ajout"), i = el("input");
    i.placeholder = "Ajouter…"; i.setAttribute("aria-label", "Nouvelle tâche"); const ok = el("button", null, "＋"); ok.type = "submit"; f.append(i, ok);
    const dessiner = () => {
      liste.replaceChildren(); if (!R.taches.length) liste.append(el("p", "vide", "Rien à faire."));
      R.taches.forEach((t, n) => {
        const r = el("div", "tache" + (t.fait ? " fait" : "")), c = el("button", "coche", t.fait ? "✓" : ""); c.setAttribute("aria-label", "Cocher");
        c.onclick = () => { t.fait = !t.fait; sauver(); dessiner(); };
        const x = el("button", null, "✕"); x.setAttribute("aria-label", "Supprimer"); x.onclick = () => { R.taches.splice(n, 1); sauver(); dessiner(); };
        r.append(c, el("span", null, t.txt), x); liste.append(r);
      });
    };
    f.onsubmit = e => { e.preventDefault(); const v = i.value.trim(); if (v) { R.taches.push({txt: v, fait: false}); i.value = ""; sauver(); dessiner(); } };
    dessiner(); k.corps.append(liste); k.c.append(f); return k;
  }
};
const TITRES = {meteo: "Météo (source Open-Meteo, touche = app Météo Apple)", actus: "Actualités", apps: "Applications", taches: "À faire / courses"};

let page = 0, vivantes = {};
function monter() {
  const g = $("#grille"); g.replaceChildren(); vivantes = {};
  const actives = R.cartes.filter(c => c.on && rendus[c.id]);
  const n = R.rotation > 0 ? Math.max(1, R.parPage) : actives.length || 1, pages = Math.max(1, Math.ceil(actives.length / n));
  page = page % pages;
  (R.rotation > 0 ? actives.slice(page * n, page * n + n) : actives).forEach(c => { const k = rendus[c.id](); vivantes[c.id] = k; g.append(k.c); });
  const p = $("#points"); p.replaceChildren(); if (R.rotation > 0 && pages > 1) for (let i = 0; i < pages; i++) p.append(el("i", i === page ? "on" : ""));
  g.classList.toggle("large", g.children.length > 4);
  g.style.gridTemplateColumns = R.rotation > 0 && n === 1 ? "1fr" : "";
}
let minuteurRot; function rotation() {
  clearInterval(minuteurRot); if (R.rotation > 0) minuteurRot = setInterval(() => { page++; monter(); }, R.rotation * 1000);
}

/* ---- données ---- */
async function majMeteo() {
  if (!R.villes.length) return;
  try {
    const d = await Promise.all(R.villes.map(async v => {
      const j = await sur("https://api.open-meteo.com/v1/forecast?latitude=" + v.lat + "&longitude=" + v.lon + "&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=4");
      return {nom: v.nom, temp: j.current.temperature_2m, code: j.current.weather_code, vent: j.current.wind_speed_10m,
        jours: j.daily.time.slice(1).map((t, i) => ({j: new Date(t).toLocaleDateString("fr-FR", {weekday: "short"}), code: j.daily.weather_code[i + 1], min: j.daily.temperature_2m_min[i + 1], max: j.daily.temperature_2m_max[i + 1]}))};
    }));
    garder("meteo", d);
  } catch (e) {}
  vivantes.meteo && vivantes.meteo.maj_(); synthese();
}
async function majActus() {
  try { garder("actus", await sur("../news.json")); } catch (e) {}
  vivantes.actus && vivantes.actus.maj_(); synthese();
}
function toutMaj() { majMeteo(); majActus(); }

/* ---- réglages ---- */
function ouvrirReglages() {
  const d = $("#reglages"); d.replaceChildren();
  const form = el("div"); d.append(form);
  const sect = t => form.append(el("h3", null, t));
  const rang = () => { const r = el("div", "rang"); form.append(r); return r; };
  const champ = (r, v, ph, fn, type) => { const i = el("input"); i.value = v; i.placeholder = ph; if (type) i.type = type; i.onchange = () => fn(i.value); r.append(i); return i; };

  sect("Cartes (ordre et affichage)");
  R.cartes.forEach((c, n) => {
    const r = rang(), cb = el("input"); cb.type = "checkbox"; cb.checked = c.on; cb.onchange = () => { c.on = cb.checked; };
    const lab = el("label"); lab.append(cb, el("span", null, TITRES[c.id])); r.append(lab);
    [["↑", -1], ["↓", 1]].forEach(([s, dlt]) => { const b = el("button", null, s); b.onclick = () => { const m = n + dlt; if (m < 0 || m >= R.cartes.length) return; [R.cartes[n], R.cartes[m]] = [R.cartes[m], R.cartes[n]]; ouvrirReglages(); }; r.append(b); });
  });

  sect("Villes (météo sans clé)");
  R.villes.forEach((v, n) => { const r = rang(); r.append(el("span", null, v.nom)); const b = el("button", null, "Retirer"); b.onclick = () => { R.villes.splice(n, 1); ouvrirReglages(); }; r.append(b); });
  const rv = rang(), iv = champ(rv, "", "Nom de la ville…", () => {}), res = el("div"); const bv = el("button", null, "Chercher"); rv.append(bv); form.append(res);
  bv.onclick = async () => {
    res.replaceChildren(el("span", "note", "Recherche…"));
    try { const j = await sur("https://geocoding-api.open-meteo.com/v1/search?count=5&language=fr&name=" + encodeURIComponent(iv.value)); res.replaceChildren();
      (j.results || []).forEach(x => { const b = el("button", null, x.name + (x.admin1 ? ", " + x.admin1 : "") + " (" + x.country_code + ")"); b.style.margin = "4px"; b.onclick = () => { R.villes.push({nom: x.name, lat: x.latitude, lon: x.longitude}); ouvrirReglages(); }; res.append(b); });
      if (!(j.results || []).length) res.append(el("span", "note", "Aucun résultat.")); } catch (e) { res.replaceChildren(el("span", "note", "Recherche impossible (hors ligne ?).")); }
  };

  sect("Actualités : sujets");
  const sujets = {une: "À la une", monde: "Monde", france: "France", economie: "Économie", tech: "Technologie", sciences: "Sciences", sante: "Santé", sport: "Sport", culture: "Culture"};
  const rs = rang(); Object.keys(sujets).forEach(k => { const lab = el("label"), cb = el("input"); cb.type = "checkbox"; cb.checked = R.sujets.includes(k);
    cb.onchange = () => { R.sujets = R.sujets.filter(x => x !== k); if (cb.checked) R.sujets.push(k); }; lab.append(cb, el("span", null, sujets[k])); rs.append(lab); });

  sect("Boutons d'applications");
  form.append(el("p", "note", "Lien d'ouverture de l'app (ex. monapp://) ou adresse https. Logo : un emoji, une lettre ou une image."));
  R.apps.forEach((a, n) => {
    const r = rang(), cb = el("input"); cb.type = "checkbox"; cb.checked = a.on; cb.onchange = () => { a.on = cb.checked; }; r.append(cb);
    champ(r, a.nom, "Nom", v => { a.nom = v; }).size = 9; champ(r, a.lien, "Lien", v => { a.lien = v; }).size = 18;
    champ(r, /^data:/.test(a.logo) ? "🖼" : a.logo, "Logo", v => { if (v !== "🖼") a.logo = v; }).size = 3; champ(r, a.couleur, "", v => { a.couleur = v; }, "color");
    const f = el("input"); f.type = "file"; f.accept = "image/*"; f.style.width = "110px"; f.onchange = () => { const im = new Image(); im.onload = () => { const c = el("canvas"); c.width = c.height = 96; c.getContext("2d").drawImage(im, 0, 0, 96, 96); a.logo = c.toDataURL("image/png"); }; im.src = URL.createObjectURL(f.files[0]); }; r.append(f);
    const b = el("button", null, "✕"); b.onclick = () => { R.apps.splice(n, 1); ouvrirReglages(); }; r.append(b);
  });
  const ba = el("button", null, "＋ Ajouter un bouton"); ba.onclick = () => { R.apps.push({nom: "Nouveau", lien: "https://", logo: "⭐", couleur: "#475569", on: true}); ouvrirReglages(); }; form.append(ba);

  sect("Apparence");
  [["fond", "Fond"], ["carte", "Cartes"], ["texte", "Texte"], ["accent", "Accent"]].forEach(([k, t]) => { const r = rang(); r.append(el("span", null, t)); champ(r, R.couleurs[k], "", v => { R.couleurs[k] = v; }, "color"); });
  const rt = rang(); rt.append(el("span", null, "Taille du texte")); champ(rt, R.taille, "", v => { R.taille = Math.min(32, Math.max(14, +v || 20)); }, "number").style.width = "80px";
  const rn = rang(); rn.append(el("span", null, "Mode nuit")); const sn = el("select"); [["auto", "Automatique"], ["toujours", "Toujours"], ["jamais", "Jamais"]].forEach(([v, t]) => { const o = el("option", null, t); o.value = v; sn.append(o); }); sn.value = R.nuit.mode; sn.onchange = () => { R.nuit.mode = sn.value; }; rn.append(sn);
  rn.append(el("span", null, "de")); champ(rn, R.nuit.de, "", v => { R.nuit.de = +v; }, "number").style.width = "64px"; rn.append(el("span", null, "h à")); champ(rn, R.nuit.a, "", v => { R.nuit.a = +v; }, "number").style.width = "64px"; rn.append(el("span", null, "h"));
  const rr = rang(); rr.append(el("span", null, "Rotation des pages (secondes, 0 = tout afficher)")); champ(rr, R.rotation, "", v => { R.rotation = Math.max(0, +v || 0); }, "number").style.width = "80px";
  rr.append(el("span", null, "cartes par page")); champ(rr, R.parPage, "", v => { R.parPage = Math.max(1, +v || 2); }, "number").style.width = "64px";

  sect("Sauvegarde");
  const ta = el("textarea"); ta.value = JSON.stringify(R); form.append(ta);
  const r2 = rang(); const bi = el("button", null, "Importer (texte ou lien privé)"); bi.onclick = () => { try { const t = ta.value.trim(), m = t.match(/cfg=([^&\s]+)/); R = Object.assign(clone(DEFAUT), JSON.parse(m ? decodeURIComponent(escape(atob(m[1]))) : t)); sauver(); location.reload(); } catch (e) { alert("Texte invalide."); } };
  const bc = el("button", null, "Copier"); bc.onclick = () => { ta.select(); try { document.execCommand("copy"); } catch (e) {} }; r2.append(bi, bc);
  const rz = rang(); const bz = el("button", null, "Tout remettre par défaut"); bz.onclick = () => { if (confirm("Effacer tous les réglages ?")) { localStorage.removeItem(CLE); location.reload(); } }; rz.append(bz);
  const fin = rang(); const ok = el("button", "p", "Enregistrer et fermer"); ok.onclick = () => { sauver(); d.close(); theme(); monter(); rotation(); toutMaj(); }; fin.append(ok);
  if (!d.open) d.showModal();
}

/* ---- démarrage ---- */
$("#btnReglages").onclick = ouvrirReglages;
addEventListener("online", () => { synthese(); toutMaj(); });
addEventListener("offline", synthese);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { horloge(); theme(); toutMaj(); } });
theme(); horloge(); monter(); rotation(); synthese(); toutMaj();
setInterval(() => { horloge(); theme(); synthese(); }, 20000);
setInterval(majMeteo, 30 * 60000); setInterval(majActus, 15 * 60000);
// Rechargement complet une fois par nuit, pour éviter une page figée après des semaines.
setInterval(() => { const d = new Date(); if (d.getHours() === 4 && d.getMinutes() < 1 && !$("#reglages").open) location.reload(); }, 60000);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
