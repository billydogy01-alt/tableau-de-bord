/* Accueil « Maison » : widgets posés sur le ciel vivant. Disposition mémorisée dans R.widgets (appui long = édition). */
let COLS = 8, ROWS = 5, MODE = "l"; const MIN = {horloge: [2, 1], meteo: [2, 2], mois: [3, 2], portail: [1, 1]}, DEF = {horloge: [3, 2], meteo: [3, 2], mois: [5, 3], portail: [2, 1]};
const defautL = () => { const w = [{id: 1, t: "horloge", x: 0, y: 0, w: 4, h: 3}, {id: 2, t: "meteo", x: 4, y: 0, w: 4, h: 3}, {id: 3, t: "portail", x: 0, y: 3, w: 4, h: 2}];
  if (R.villes.length > 1) w.push({id: 4, t: "meteo", v: R.villes[1].nom, x: 4, y: 3, w: 4, h: 2}); return w; };
/* écran partagé : une disposition par largeur (s ≈ 1/3, m ≈ 1/2, t ≈ 2/3, l = plein écran) */
const GRILLE = {l: [8, 5], t: [6, 5], m: [4, 5], s: [2, 5]}, SLOT = {l: "widgets", t: "widgetsT", m: "widgetsM", s: "widgetsS"};
const DEFS = {t: [["horloge", 0, 0, 3, 2], ["meteo", 3, 0, 3, 3], ["portail", 0, 2, 3, 2]], m: [["horloge", 0, 0, 4, 2], ["meteo", 0, 2, 4, 2], ["portail", 0, 4, 4, 1]], s: [["horloge", 0, 0, 2, 1], ["meteo", 0, 1, 2, 2], ["portail", 0, 3, 2, 1]]};
const defaut = m => m === "l" || !m ? defautL() : DEFS[m].map((d, i) => ({id: i + 1, t: d[0], x: d[1], y: d[2], w: d[3], h: d[4]}));
const SL = () => SLOT[MODE], LW = () => R[SL()];
const modeLarg = () => innerWidth < 420 ? "s" : innerWidth < 600 ? "m" : innerWidth < 800 ? "t" : "l";
const ANCIEN = '[{"id":1,"t":"horloge","x":0,"y":0,"w":3,"h":2},{"id":2,"t":"meteo","x":3,"y":0,"w":3,"h":2},{"id":3,"t":"portail","x":6,"y":0,"w":2,"h":1},{"id":4,"t":"mois","x":0,"y":2,"w":5,"h":3}]';
if (!Array.isArray(R.widgets) || !R.widgets.length || JSON.stringify(R.widgets) === ANCIEN) { R.widgets = defaut(); sauver(); }
else if (!R.moisMasque) { R.moisMasque = 1; if (!R.agendaMaj) R.widgets = R.widgets.filter(z => z.t !== "mois"); sauver(); } // le mois vide est retiré une fois, ré-ajoutable
const gril = $("#gril"), maj = new Map(); let cw = 0, ch = 0, edit = false, lp = 0, longue = 0, gest = null;
const nomMaison = () => R.nom || "Maison";
function regler() { MODE = modeLarg(); [COLS, ROWS] = GRILLE[MODE]; if (!Array.isArray(R[SL()]) || !R[SL()].length) { R[SL()] = defaut(MODE); sauver(); } document.body.dataset.larg = MODE; }
const mesure = () => { const r = gril.getBoundingClientRect(); cw = r.width / COLS; ch = r.height / ROWS; };
const place = (e, w) => { e.style.left = w.x * cw + "px"; e.style.top = w.y * ch + "px"; e.style.width = w.w * cw + "px"; e.style.height = w.h * ch + "px"; };
const ville_ = w => R.villes.find(x => x.nom === w.v) || R.villes[0];
const donnee_ = v => v && cache[cle(v)] ? cache[cle(v)] : null;

/* ---- ouverture plein écran de la météo (transition depuis le widget) ---- */
function ouvrirMeteo(v, de) {
  const i = Math.max(0, R.villes.findIndex(x => v && x.nom === v.nom)); ville = i; maintenant = true; construirePuces(); afficher(true);
  const r = de ? de.getBoundingClientRect() : null; $("#app").style.transformOrigin = r ? (r.left + r.width / 2) + "px " + (r.top + r.height / 2) + "px" : "50% 50%";
  document.body.classList.add("meteo");
}
$("#bretour").onclick = () => { $("#detail").classList.remove("ouvert"); document.body.classList.remove("meteo"); };

/* ---- widgets ---- */
const B = {
  horloge(w, c) {
    const h = el("div", "hh"), d = el("div", "hd"); h.style.fontSize = Math.min(w.h * ch * .5, w.w * cw * .26) + "px"; c.append(h, d);
    const o = R.horloge || {}; h.style.fontWeight = o.gras ? 500 : 200;
    return () => { const n = new Date(); h.textContent = n.toLocaleTimeString("fr-FR", {hour: "2-digit", minute: "2-digit", hour12: !!o.h12}); d.textContent = o.date === false ? "" : n.toLocaleDateString("fr-FR", {weekday: "long", day: "numeric", month: "long"}); };
  },
  portail(w, c) {
    const a = el("a", "pt"); a.href = R.portail.lien; a.append(el("span", null, "🚪"), el("b", null, "Portail")); c.append(a); return () => {};
  },
  meteo(w, c) {
    const nm = el("div", "mv"), t = el("div", "mtp"), cd = el("div", "mcd"), sl = el("input"), lb = el("small"), dn = el("small", "mdn"); let k = 0, rien = 0;
    sl.type = "range"; sl.min = 0; sl.max = 23; sl.value = 0; sl.className = "mrg"; t.style.fontSize = Math.min(w.h * ch * .34, w.w * cw * .3) + "px";
    c.append(nm, t, cd); if (w.h >= 2) c.append(sl, lb); c.append(dn);
    c.onclick = e => { if (edit || Date.now() - longue < 500 || e.target === sl) return; ouvrirMeteo(ville_(w), c.parentNode); };
    const f = () => { const v = ville_(w), D = donnee_(v); nm.textContent = v ? v.nom : "Aucune ville"; if (!D) { t.textContent = "–"; cd.textContent = v ? "Pas encore de données" : "⚙ pour ajouter une ville"; lb.textContent = dn.textContent = ""; return; }
      const d = D.d, x = d.h[k] || d.h[0], now = k === 0, T0 = now ? d.cur.T : x.T, cc = now ? d.cur.c : x.c, nuit = now ? d.cur.n : x.n;
      t.textContent = Math.round(T0) + "°"; cd.textContent = emoji(cc, nuit) + " " + (WMO[cc] || "—"); lb.textContent = now ? "Glisse pour voir les heures" : new Date(x.t).toLocaleDateString("fr-FR", {weekday: "short"}) + " " + x.t.slice(11, 13) + " h · pluie " + x.p + " %";
      dn.textContent = "Données de " + hhmm(D.t) + (etat[cle(v)] === false ? " · hors ligne" : ""); };
    sl.oninput = () => { k = +sl.value; f(); clearTimeout(rien); rien = setTimeout(() => { k = 0; sl.value = 0; f(); }, 8000); };
    return () => { if (!k) f(); };
  },
  mois(w, c) {
    const st = {m: new Date()}; st.m.setDate(1);
    const tete = el("div", "mt"), pr = el("button", null, "‹"), sv = el("button", null, "›"), tt = el("b"), sem = el("div", "ms"), g = el("div", "mg"), pied = el("small"); let swipe = 0;
    ["L", "M", "M", "J", "V", "S", "D"].forEach(n => sem.append(el("span", null, n))); tete.append(pr, tt, sv); c.append(tete, sem, g, pied);
    const f = () => {
      const an = st.m.getFullYear(), mo = st.m.getMonth(), deb = new Date(an, mo, 1 - ((new Date(an, mo, 1).getDay() + 6) % 7)), nb = Math.ceil((new Date(an, mo + 1, 0).getDate() + ((new Date(an, mo, 1).getDay() + 6) % 7)) / 7), ev = (R.agenda || []).filter(e => e && e.d && e.t), auj = cleJ(new Date());
      tt.textContent = st.m.toLocaleDateString("fr-FR", {month: "long", year: "numeric"}); g.replaceChildren(); g.style.gridTemplateRows = "repeat(" + nb + ",1fr)";
      for (let n = 0; n < nb * 7; n++) {
        const j = new Date(deb); j.setDate(deb.getDate() + n); const k = cleJ(j), b = el("button", "mj" + (j.getMonth() !== mo ? " hors" : "") + (k === auj ? " auj" : "")), du = ev.filter(e => e.d <= k && (e.f || e.d) >= k);
        b.append(el("b", null, j.getDate()));
        if (w.h >= 4) du.slice(0, 2).forEach(e => { const p = el("i", null, e.t); p.style.background = e.c || "#2e7d32"; b.append(p); }); else { const r = el("span"); du.slice(0, 3).forEach(e => { const p = el("u"); p.style.background = e.c || "#2e7d32"; r.append(p); }); b.append(r); }
        b.onclick = () => { if (edit || Date.now() - swipe < 400) return; detailJour(j, du); const d = $("#pa"); if (!d.open) d.showModal(); }; g.append(b);
      }
      pied.textContent = !R.agendaCle ? "Agenda non relié à TimeTree" : R.agendaMaj ? "TimeTree · mis à jour à " + hhmm(R.agendaMaj * 1000) : "TimeTree · en attente de la première mise à jour";
    };
    pr.onclick = () => { st.m.setMonth(st.m.getMonth() - 1); f(); }; sv.onclick = () => { st.m.setMonth(st.m.getMonth() + 1); f(); };
    tt.onclick = () => { if (!edit) { moisA = new Date(st.m); agenda(); } };
    let p0 = null; g.addEventListener("pointerdown", e => { p0 = e.clientX; }); g.addEventListener("pointerup", e => { if (p0 === null) return; const dx = e.clientX - p0; p0 = null; if (Math.abs(dx) > 50) { swipe = Date.now(); st.m.setMonth(st.m.getMonth() + (dx < 0 ? 1 : -1)); f(); } });
    return f;
  }
};
function monter(w) {
  const e = el("div", "w"), c = el("div", "wi"); e.dataset.id = w.id; e.dataset.t = w.t; place(e, w);
  const x = el("button", "x", "✕"); x.onclick = () => { R[SL()] = LW().filter(z => z !== w); maj.delete(w.id); e.remove(); sauver(); };
  e.append(c, x, el("i", "rz", "◢")); maj.set(w.id, B[w.t](w, c)); maj.get(w.id)();
  const vieux = gril.querySelector('.w[data-id="' + w.id + '"]'); if (vieux) vieux.replaceWith(e); else gril.append(e);
}
const monterTout = () => { regler(); mesure(); gril.replaceChildren(); maj.clear(); LW().forEach(monter); };
const tick = () => { maj.forEach(f => f()); accent();
  const D = donnee_(R.villes[0]); document.body.classList.toggle("nuit", !!(D && D.d.cur.n));
  const k = Math.floor(Date.now() / 6e5) % 7; $("#accueil").style.transform = "translate(" + (k % 3 * 2 - 2) + "px," + (k % 4 - 1) + "px)"; }; // décalage de ±2 px toutes les 10 min : évite le marquage de l'écran
addEventListener("resize", () => { if (edit) return; clearTimeout(rz_); rz_ = setTimeout(monterTout, 150); });
let rz_ = 0;

/* ---- édition : appui long, glisser, coin = redimensionner ---- */
const libre = n => LW().every(z => z.id === n.id || n.x + n.w <= z.x || z.x + z.w <= n.x || n.y + n.h <= z.y || z.y + z.h <= n.y);
function edition(on) { edit = on; document.body.classList.toggle("edit", on); }
gril.addEventListener("pointerdown", e => {
  if (!edit) { clearTimeout(lp); gril._p = [e.clientX, e.clientY]; lp = setTimeout(() => { lp = 0; longue = Date.now(); edition(true); }, 600); return; }
  const we = e.target.closest(".w"); if (!we || e.target.closest(".x")) return;
  gest = {w: LW().find(z => z.id == we.dataset.id), we, rz: !!e.target.closest(".rz"), x0: e.clientX, y0: e.clientY}; we.classList.add("tire"); we.setPointerCapture(e.pointerId); e.preventDefault();
});
gril.addEventListener("pointermove", e => {
  if (lp && Math.hypot(e.clientX - gril._p[0], e.clientY - gril._p[1]) > 10) { clearTimeout(lp); lp = 0; }
  if (!gest) return; const dx = e.clientX - gest.x0, dy = e.clientY - gest.y0, s = gest.we.style;
  if (gest.rz) { s.width = Math.max(cw, gest.w.w * cw + dx) + "px"; s.height = Math.max(ch, gest.w.h * ch + dy) + "px"; } else s.transform = "translate(" + dx + "px," + dy + "px)";
});
const fin_ = e => {
  clearTimeout(lp); lp = 0; if (!gest) return; const {w, we, rz, x0, y0} = gest, dx = e.clientX - x0, dy = e.clientY - y0, n = Object.assign({}, w), cl = (v, a, b) => Math.max(a, Math.min(b, v)); gest = null;
  if (rz) { n.w = cl(Math.round((w.w * cw + dx) / cw), MIN[w.t][0], COLS - w.x); n.h = cl(Math.round((w.h * ch + dy) / ch), MIN[w.t][1], ROWS - w.y); } else { n.x = cl(Math.round((w.x * cw + dx) / cw), 0, COLS - w.w); n.y = cl(Math.round((w.y * ch + dy) / ch), 0, ROWS - w.h); }
  if (libre(n)) { Object.assign(w, n); sauver(); } we.classList.remove("tire"); we.style.transform = ""; monter(w);
};
gril.addEventListener("pointerup", fin_); gril.addEventListener("pointercancel", fin_);
$("#bfini").onclick = () => edition(false);
function ajouter() {
  panneau("Ajouter un widget", d => {
    const l = el("div", "apps"), msg = el("small"), mk = (nom, t, v) => { const b = el("button", null, nom); b.onclick = () => {
      const W = Math.min(DEF[t][0], COLS), H = Math.min(DEF[t][1], ROWS); let p = null; for (let y = 0; y + H <= ROWS && !p; y++) for (let x = 0; x + W <= COLS && !p; x++) if (libre({id: -1, x, y, w: W, h: H})) p = {x, y};
      if (!p) { msg.textContent = "Pas de place : retire un widget ou réduis-en un."; return; }
      const w = Object.assign({id: Math.max(0, ...LW().map(z => z.id)) + 1, t, w: W, h: H}, p); if (v) w.v = v; LW().push(w); sauver(); monter(w); d.close(); }; l.append(b); };
    mk("🕘 Horloge", "horloge"); mk("📅 Mois TimeTree", "mois"); mk("🚪 Portail", "portail"); R.villes.forEach(v => mk("🌤 Météo · " + v.nom, "meteo", v.nom)); d.append(l, msg);
  });
}
$("#bplus").onclick = ajouter;

/* ---- barre d'applications (modifiable) ---- */
function barre() {
  const b = $("#barre"); b.replaceChildren();
  (R.apps || APPS).filter(x => x.on !== false && x.lien).forEach(x => { const a = el("a"), i = el("i", null, (x.nom || "?")[0].toUpperCase()); a.href = x.lien; i.style.background = x.couleur || "#475569"; a.append(i, el("b", null, x.nom)); b.append(a); });
}
$("#bnom").onclick = () => { reglages(); $("#reg").showModal(); };

/* ---- couleur d'accent : choisie à la main, ou tirée du ciel (nuit, aube/crépuscule, jour, pluie) ---- */
function accent() {
  let c = R.accent; if (!c) { const v = R.villes[ville], D = donnee_(v), d = D && D.d, n = new Date(), hr = n.getHours() + n.getMinutes() / 60; let h = 205;
    if (d) h = d.cur.n ? 245 : (Math.abs(hr - d.sr) < 1.2 || Math.abs(hr - d.ss) < 1.2) ? 24 : d.cur.c >= 51 ? 220 : 200; c = "hsl(" + h + " 80% 66%)"; }
  document.documentElement.style.setProperty("--acc", c);
  $("#bnom").firstChild.textContent = nomMaison(); document.title = nomMaison();
}

/* ---- réglages : nom, couleur, disposition, barre d'applications ---- */
const reglages0 = reglages;
reglages = function () {
  reglages0(); const d = $("#reg"), fin = d.lastChild, s = el("div"); s.append(el("h3", null, "Maison"));
  const r1 = el("div", "rang"), nom = el("input"); nom.value = nomMaison(); nom.onchange = () => { R.nom = nom.value.trim() || "Maison"; sauver(); accent(); }; r1.append(el("span", null, "Nom"), nom); s.append(r1);
  const r2 = el("div", "rang"); r2.append(el("span", null, "Couleur"));
  [["Ciel", null], ["Bleu", "#7dd3fc"], ["Vert", "#86efac"], ["Rose", "#f9a8d4"], ["Ambre", "#fcd34d"], ["Violet", "#c4b5fd"]].forEach(([n, v]) => { const b = el("button", null, n); b.style.outline = (R.accent || null) === v ? "2px solid #fff" : "none"; b.onclick = () => { R.accent = v; if (!v) delete R.accent; sauver(); accent(); reglages(); }; r2.append(b); }); s.append(r2);
  const ho = R.horloge || (R.horloge = {}), r4 = el("div", "rang"); r4.append(el("span", null, "Horloge"));
  [["12 h", "h12"], ["Gras", "gras"], ["Date", "date"]].forEach(([n, k]) => { const b = el("button", null, n + " : " + ((k === "date" ? ho.date !== false : ho[k]) ? "oui" : "non")); b.onclick = () => { ho[k] = k === "date" ? ho.date === false : !ho[k]; sauver(); monterTout(); reglages(); }; r4.append(b); }); s.append(r4);
  const r3 = el("div", "rang"), be = el("button", null, "Modifier les widgets"), br = el("button", null, "Disposition d'origine");
  be.onclick = () => { d.close(); edition(true); }; br.onclick = () => { R[SL()] = defaut(MODE); sauver(); monterTout(); }; r3.append(be, br); s.append(r3, el("h3", null, "Barre d'applications"));
  const L = R.apps || APPS; if (!R.apps) R.apps = L.map(x => Object.assign({}, x));
  R.apps.forEach(x => { const r = el("div", "rang"), on = el("input"), n = el("input"), l = el("input"), c = el("input");
    on.type = "checkbox"; on.checked = x.on !== false; n.value = x.nom; n.size = 9; l.value = x.lien; l.size = 18; c.type = "color"; c.value = x.couleur || "#475569";
    const sv = () => { x.on = on.checked; x.nom = n.value; x.lien = l.value; x.couleur = c.value; sauver(); barre(); }; [on, n, l, c].forEach(z => z.onchange = sv); r.append(on, n, l, c); s.append(r); });
  const ba = el("button", null, "＋ Ajouter une app"); ba.onclick = () => { R.apps.push({nom: "Nouvelle", lien: "", couleur: "#475569"}); sauver(); reglages(); }; s.append(ba, el("small", null, "Le lien d'une app est son adresse de lancement (ex. googlegmail://). Les logos de marque ne sont pas copiés : chaque app a une pastille de couleur."));
  d.insertBefore(s, fin);
};

/* ---- démarrage ---- */
barre(); monterTout(); accent(); setInterval(tick, 15000); document.addEventListener("visibilitychange", () => { if (!document.hidden) { rafraichir(); tick(); } });
window.__ok = 1; document.documentElement.dataset.ok = 1;

/* « Tourne l'iPad » : d'après l'orientation réelle de l'appareil, jamais d'après la largeur de la fenêtre (écran partagé) */
const portrait = () => screen.orientation && screen.orientation.type ? screen.orientation.type.startsWith("portrait") : (typeof orientation === "number" ? orientation === 0 || orientation === 180 : innerHeight > innerWidth && innerWidth > 700);
const orient = () => document.body.classList.toggle("portrait", portrait());
orient(); addEventListener("orientationchange", () => setTimeout(orient, 100)); if (screen.orientation) screen.orientation.addEventListener("change", orient);
