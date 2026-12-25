/* Accueil « Maison » : widgets posés sur le ciel vivant. Disposition mémorisée dans R.widgets (appui long = édition). */
let COLS = 8, ROWS = 5, MODE = "l"; const MIN = {horloge: [2, 1], meteo: [2, 2], mois: [3, 2], portail: [1, 1], cle2: [1, 1], camera: [2, 2]}, DEF = {horloge: [3, 2], meteo: [3, 2], mois: [5, 3], portail: [2, 1], cle2: [2, 1], camera: [5, 4]};
const defautL = () => [{id: 1, t: "horloge", x: 0, y: 0, w: 3, h: 2}, {id: 2, t: "meteo", x: 0, y: 2, w: 3, h: 2}, {id: 3, t: "portail", x: 0, y: 4, w: 3, h: 1}, {id: 4, t: "mois", x: 3, y: 0, w: 5, h: 5}];
/* écran partagé : une disposition par largeur (s ≈ 1/3, m ≈ 1/2, t ≈ 2/3, l = plein écran) */
const GRILLE = {l: [8, 5], t: [6, 5], m: [4, 5], s: [2, 5]}, SLOT = {l: "widgets", t: "widgetsT", m: "widgetsM", s: "widgetsS"};
const DEFS = {t: [["horloge", 0, 0, 3, 2], ["meteo", 3, 0, 3, 3], ["portail", 0, 2, 3, 2]], m: [["horloge", 0, 0, 4, 2], ["meteo", 0, 2, 4, 2], ["portail", 0, 4, 4, 1]], s: [["horloge", 0, 0, 2, 1], ["meteo", 0, 1, 2, 2], ["portail", 0, 3, 2, 1]]};
const defaut = m => m === "l" || !m ? defautL() : DEFS[m].map((d, i) => ({id: i + 1, t: d[0], x: d[1], y: d[2], w: d[3], h: d[4]}));
const SL = () => SLOT[MODE], LW = () => R[SL()];
const modeLarg = () => innerWidth < 420 ? "s" : innerWidth < 600 ? "m" : innerWidth < 800 ? "t" : "l";
/* pages : w.p = numéro de page (absent ou 0 = première), R.pages = nombre de pages */
const PAGES_MAX = 8, piste = $("#piste"); let pgs = [], page = 0, glisse = 0;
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

/* ---- caméra : R.camera = {hote, jeton}, jamais en ligne ; vidéo servie par le relais du Mac, sur le Wi-Fi de la maison seulement ---- */
const VIDE = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==", CAM_SEC = 60;
let camSrc = b => "https://" + R.camera.hote + ":8443/flux?b=" + b, camStop = null;
async function camBillet() { const c = new AbortController(), t = setTimeout(() => c.abort(), 5000); try { const r = await fetch("https://" + R.camera.hote + ":8443/billet", {method: "POST", headers: {Authorization: "Bearer " + R.camera.jeton}, signal: c.signal}); if (!r.ok) throw new Error(r.status); return r.text(); } finally { clearTimeout(t); } }
document.addEventListener("visibilitychange", () => { if (document.hidden && camStop) camStop(); });

/* ---- widgets ---- */
const B = {
  camera(w, c) {
    const im = el("img"), m = el("button", "cmsg"), gr = el("button", "cgr", "⛶"), st = el("button", "cst", "✕"), bo = el("div", "cam"); let fin = 0, tour = 0;
    im.alt = "Caméra d'entrée en direct"; gr.setAttribute("aria-label", "Plein écran"); st.setAttribute("aria-label", "Arrêter la caméra"); bo.append(im, m, gr, st); c.append(bo);
    const dire = (t, direct) => { m.textContent = t; bo.classList.toggle("direct", !!direct); };
    const stop = t => { tour++; clearTimeout(fin); im.onload = im.onerror = null; im.src = VIDE; if (camStop === stop) camStop = null; const d = $("#pa"); if (d.contains(bo)) d.close(); dire(typeof t === "string" ? t : "📷 Touche pour voir l'entrée"); };
    m.onclick = async () => {
      if (edit) return; if (!R.camera) return dire("📷 Caméra pas encore reliée"); if (camStop) camStop();
      const n = ++tour; camStop = stop; dire("Connexion…"); let b; try { b = await camBillet(); } catch (e) { if (n === tour) stop(e.message === "401" ? "Accès refusé par le relais" : "Mac éteint ou injoignable · touche pour réessayer"); return; }
      if (n !== tour) return; im.onload = () => { if (n === tour) dire("", true); }; im.onerror = () => { if (n === tour) stop("Caméra indisponible · touche pour réessayer"); }; im.src = camSrc(b);
      fin = setTimeout(() => { if (n === tour) stop("Arrêt automatique · touche pour relancer"); }, CAM_SEC * 1000);
    };
    st.onclick = () => stop(); gr.onclick = () => { const d = $("#pa"); if (d.contains(bo)) return d.close(); d.replaceChildren(bo); d.classList.add("plein"); d.showModal(); d.addEventListener("close", () => { d.classList.remove("plein"); c.append(bo); }, {once: true}); };
    dire(R.camera ? "📷 Touche pour voir l'entrée" : "📷 Caméra pas encore reliée"); return () => {};
  },
  horloge(w, c) {
    const h = el("div", "hh"), d = el("div", "hd"); h.style.fontSize = Math.min(w.h * ch * .5, w.w * cw * .26) + "px"; c.append(h, d);
    const o = R.horloge || {}; h.style.fontWeight = o.gras ? 500 : 200;
    return () => { const n = new Date(); h.textContent = n.toLocaleTimeString("fr-FR", {hour: "2-digit", minute: "2-digit", hour12: !!o.h12}); d.textContent = o.date === false ? "" : n.toLocaleDateString("fr-FR", {weekday: "long", day: "numeric", month: "long"}); };
  },
  portail(w, c) {
    const a = el("a", "pt"); a.href = R.portail.lien; a.append(el("span", null, "🚪"), el("b", null, "Portail")); c.append(a); return () => {};
  },
  cle2(w, c) { // le raccourci demande confirmation avant d'ouvrir ; son nom sur l'iPad doit être exactement celui-ci
    const a = el("a", "pt"); a.href = "shortcuts://run-shortcut?name=" + encodeURIComponent("Portail cl\u00e9 2"); a.onclick = e => { if (edit || Date.now() - longue < 500) e.preventDefault(); }; a.append(el("span", null, "🔑"), el("b", null, "Clé 2")); c.append(a); return () => {};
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
      pied.textContent = !R.agendaCle || !R.agendaMaj ? "TimeTree non relié" : "TimeTree · mis à jour à " + hhmm(R.agendaMaj * 1000);
    };
    pr.onclick = () => { st.m.setMonth(st.m.getMonth() - 1); f(); }; sv.onclick = () => { st.m.setMonth(st.m.getMonth() + 1); f(); };
    pied.onclick = () => { if (!edit) location.href = "timetree://"; }; pied.style.cursor = "pointer";
    tt.onclick = () => { if (!edit) { moisA = new Date(st.m); agenda(); } };
    let p0 = null; g.addEventListener("pointerdown", e => { p0 = e.clientX; }); g.addEventListener("pointerup", e => { if (p0 === null) return; const dx = e.clientX - p0; p0 = null; if (Math.abs(dx) > 50) { swipe = Date.now(); st.m.setMonth(st.m.getMonth() + (dx < 0 ? 1 : -1)); f(); } });
    return f;
  }
};
function monter(w) {
  if (!B[w.t]) return; // widget d'une version plus récente (après un retour arrière) : ignoré, gardé en mémoire
  const e = el("div", "w"), c = el("div", "wi"); e.dataset.id = w.id; e.dataset.t = w.t; place(e, w);
  const x = el("button", "x", "✕"); x.onclick = () => { if (camStop && w.t === "camera") camStop(); R[SL()] = LW().filter(z => z !== w); maj.delete(w.id); e.remove(); sauver(); vides(); };
  e.append(c, x, el("i", "rz", "◢")); maj.set(w.id, B[w.t](w, c)); maj.get(w.id)();
  const vieux = gril.querySelector('.w[data-id="' + w.id + '"]'); if (vieux) vieux.remove(); pgs[w.p || 0].append(e); vides();
}
const monterTout = () => { if (camStop) camStop(); regler(); mesure(); batirPages(); maj.clear(); LW().forEach(monter); vides(); allerPage(page); };
const tick = () => { maj.forEach(f => f()); accent();
  const D = donnee_(R.villes[0]); document.body.classList.toggle("nuit", !!(D && D.d.cur.n));
  const k = Math.floor(Date.now() / 6e5) % 7; $("#accueil").style.transform = "translate(" + (k % 3 * 2 - 2) + "px," + (k % 4 - 1) + "px)"; }; // décalage de ±2 px toutes les 10 min : évite le marquage de l'écran
addEventListener("resize", () => { if (edit) return; clearTimeout(rz_); rz_ = setTimeout(monterTout, 150); });
let rz_ = 0;

/* ---- pages : balayer hors des zones qui ont leur propre geste (jours du mois, curseur météo) ; les bords de l'écran changent toujours de page ---- */
function batirPages() {
  const n = R.pages = Math.min(PAGES_MAX, Math.max(1, R.pages || 3, ...Object.values(SLOT).flatMap(k => (R[k] || []).map(w => (w.p || 0) + 1))));
  pgs = Array.from({length: n}, (_, i) => { const p = el("div", "pg"), b = el("button", "pvide", "＋ Ajouter un widget"); p.style.left = i * 100 + "vw"; p.style.right = -i * 100 + "vw"; b.onclick = ajouter; p.append(b); return p; });
  piste.replaceChildren(...pgs); $("#points").replaceChildren(...pgs.map(() => el("i")));
}
const vides = () => pgs.forEach((p, i) => p.classList.toggle("vide", !LW().some(w => (w.p || 0) === i)));
const glisser = dx => { piste.style.transform = "translateX(calc(" + -page * 100 + "vw + " + dx + "px))"; };
function allerPage(n) {
  page = Math.max(0, Math.min(pgs.length - 1, n)); piste.classList.remove("suit"); glisser(0);
  $("#points").setAttribute("aria-label", "Page " + (page + 1) + " sur " + pgs.length); $("#bpmoins").hidden = !page; $("#bpplus").hidden = pgs.length >= PAGES_MAX; [...$("#points").children].forEach((d, i) => d.classList.toggle("on", i === page));
  if (!gest) pgs.forEach((p, i) => { p.inert = i !== page; });
}
const acc = $("#accueil"); let bal = null;
acc.addEventListener("pointerdown", e => {
  const bord = e.clientX < 40 || e.clientX > innerWidth - 40; bal = null;
  if (!e.isPrimary || e.target.closest(".mrg") || (e.target.closest(".mg") && !bord) || (edit && e.target.closest(".w"))) return;
  bal = {x: e.clientX, y: e.clientY, ok: false};
});
acc.addEventListener("pointermove", e => {
  if (!bal || !e.isPrimary || gest) return; const dx = e.clientX - bal.x, dy = e.clientY - bal.y;
  if (!bal.ok) { if (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx)) { bal = null; return; } if (Math.abs(dx) < 12) return; bal.ok = true; acc.setPointerCapture(e.pointerId); piste.classList.add("suit"); }
  glisser((dx < 0 ? page === pgs.length - 1 : page === 0) ? dx / 4 : dx);
});
const finBal = e => { const b = bal; bal = null; if (!b || !b.ok) return; glisse = Date.now(); const dx = e.clientX - b.x; allerPage(page + (e.type === "pointerup" && Math.abs(dx) > 60 ? (dx < 0 ? 1 : -1) : 0)); };
acc.addEventListener("pointerup", finBal); acc.addEventListener("pointercancel", finBal);
acc.addEventListener("click", e => { if (Date.now() - glisse < 400) { e.preventDefault(); e.stopPropagation(); } }, true); // un balayage n'ouvre jamais une app ni la météo

/* ---- édition : appui long, glisser, coin = redimensionner ---- */
const libre = n => LW().every(z => z.id === n.id || (z.p || 0) !== (n.p || 0) || n.x + n.w <= z.x || z.x + z.w <= n.x || n.y + n.h <= z.y || z.y + z.h <= n.y);
function edition(on) { edit = on; document.body.classList.toggle("edit", on); }
gril.addEventListener("pointerdown", e => {
  if (!edit) { clearTimeout(lp); gril._p = [e.clientX, e.clientY]; lp = setTimeout(() => { lp = 0; longue = Date.now(); edition(true); }, 600); return; }
  const we = e.target.closest(".w"); if (!we || e.target.closest(".x")) return;
  gest = {w: LW().find(z => z.id == we.dataset.id), we, rz: !!e.target.closest(".rz"), x0: e.clientX, y0: e.clientY, p0: page, bord: 0}; we.classList.add("tire"); we.setPointerCapture(e.pointerId); e.preventDefault();
});
gril.addEventListener("pointermove", e => {
  if (lp && Math.hypot(e.clientX - gril._p[0], e.clientY - gril._p[1]) > 10) { clearTimeout(lp); lp = 0; }
  if (!gest) return; const dx = e.clientX - gest.x0, dy = e.clientY - gest.y0, s = gest.we.style;
  const sens = gest.rz || Math.abs(dx) < 40 ? 0 : e.clientX > innerWidth - 40 ? 1 : e.clientX < 40 ? -1 : 0;   // tenu au bord une demi-seconde : passe à l'autre page
  if (!sens) { clearTimeout(gest.bord); gest.bord = 0; } else if (!gest.bord) gest.bord = setTimeout(() => { if (!gest) return; gest.bord = 0; allerPage(page + sens); s.transform = "translate(" + (gest.dx + (page - gest.p0) * innerWidth) + "px," + gest.dy + "px)"; }, 500);
  gest.dx = dx; gest.dy = dy;
  if (gest.rz) { s.width = Math.max(cw, gest.w.w * cw + dx) + "px"; s.height = Math.max(ch, gest.w.h * ch + dy) + "px"; } else s.transform = "translate(" + (dx + (page - gest.p0) * innerWidth) + "px," + dy + "px)";
});
const fin_ = e => {
  clearTimeout(lp); lp = 0; if (!gest) return; const {w, we, rz, x0, y0, p0} = gest, dx = e.clientX - x0, dy = e.clientY - y0, n = Object.assign({}, w), cl = (v, a, b) => Math.max(a, Math.min(b, v)); clearTimeout(gest.bord); gest = null;
  if (rz) { n.w = cl(Math.round((w.w * cw + dx) / cw), MIN[w.t][0], COLS - w.x); n.h = cl(Math.round((w.h * ch + dy) / ch), MIN[w.t][1], ROWS - w.y); } else { n.x = cl(Math.round((w.x * cw + dx) / cw), 0, COLS - w.w); n.y = cl(Math.round((w.y * ch + dy) / ch), 0, ROWS - w.h); n.p = e.type === "pointercancel" ? p0 : page; if (n.p !== p0 && !libre(n)) Object.assign(n, trou(n.w, n.h, n.p)); }
  if (libre(n)) { Object.assign(w, n); sauver(); } allerPage(w.p || 0); we.classList.remove("tire"); we.style.transform = ""; monter(w);
};
gril.addEventListener("pointerup", fin_); gril.addEventListener("pointercancel", fin_);
/* première place libre de cette taille sur une page */
function trou(w, h, p) { for (let y = 0; y + h <= ROWS; y++) for (let x = 0; x + w <= COLS; x++) if (libre({id: -1, x, y, w, h, p})) return {x, y}; return null; }
$("#bfini").onclick = () => edition(false);
function ajouter() {
  panneau("Ajouter un widget", d => {
    const l = el("div", "apps"), msg = el("small"), mk = (nom, t, v) => { const b = el("button", null, nom); b.onclick = () => {
      const W = Math.min(DEF[t][0], COLS), H = Math.min(DEF[t][1], ROWS), p = trou(W, H, page);
      if (!p) { msg.textContent = "Pas de place sur cette page : retire ou réduis un widget, ou change de page."; return; }
      const w = Object.assign({id: Math.max(0, ...LW().map(z => z.id)) + 1, t, p: page, w: W, h: H}, p); if (v) w.v = v; LW().push(w); sauver(); monter(w); d.close(); }; l.append(b); };
    mk("🕘 Horloge", "horloge"); mk("📅 Mois TimeTree", "mois"); mk("🚪 Portail", "portail"); mk("🔑 Clé 2 du portail", "cle2"); mk("📷 Caméra d'entrée", "camera"); R.villes.forEach(v => mk("🌤 Météo · " + v.nom, "meteo", v.nom)); d.append(l, msg);
  });
}
$("#bplus").onclick = ajouter;
$("#bpplus").onclick = () => { R.pages = pgs.length + 1; sauver(); page = R.pages - 1; monterTout(); };
function retirerPage(n) { // la première page ne se retire pas
  if (!n) return; Object.values(SLOT).forEach(k => { if (R[k]) R[k] = R[k].filter(w => (w.p || 0) !== n).map(w => (w.p || 0) > n ? Object.assign({}, w, {p: w.p - 1}) : w); });
  R.pages = pgs.length - 1; sauver(); page = n - 1; monterTout();
}
$("#bpmoins").onclick = () => {
  const n = page, nb = Math.max(...Object.values(SLOT).map(k => (R[k] || []).filter(w => (w.p || 0) === n).length)); if (!nb) return retirerPage(n);
  panneau("Retirer la page " + (n + 1) + " ?", d => { const b = el("button", "danger", "Retirer la page"); b.onclick = () => { d.close(); retirerPage(n); }; d.append(el("p", null, nb > 1 ? "Ses " + nb + " widgets seront retirés aussi." : "Son widget sera retiré aussi."), b); });
};

/* ---- barre d'applications (modifiable) ---- */
function barre() {
  const b = $("#barre"); b.replaceChildren(); b.hidden = !R.barre; // masquée sauf choix contraire dans les réglages
  (R.apps || APPS).filter(x => x.on !== false && x.lien).forEach(x => { const a = el("a"), i = el("i", null, (x.nom || "?")[0].toUpperCase()); a.href = x.lien; i.style.background = x.couleur || "#475569"; a.append(i, el("b", null, x.nom)); b.append(a); });
}
/* ---- plein écran : iPadOS ne l'accorde qu'après un toucher, et le quitte au rechargement ; repris au toucher suivant ---- */
const plein = () => document.fullscreenElement || document.webkitFullscreenElement;
document.addEventListener("click", e => {
  if (R.plein === false || edit || plein() || document.querySelector("dialog[open]") || e.target.closest("a[href],.cam,#bnom")) return;
  const h = document.documentElement, f = h.requestFullscreen || h.webkitRequestFullscreen; if (f) try { const p = f.call(h); if (p) p.catch(() => {}); } catch (x) {}
});
function quitterPlein() { const f = document.exitFullscreen || document.webkitExitFullscreen; if (plein() && f) { const p = f.call(document); if (p) p.catch(() => {}); } }
$("#bnom").onclick = () => { quitterPlein(); /* le clavier d'iPadOS gêne en plein écran */ reglages(); $("#reg").showModal(); };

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
  const r5 = el("div", "rang"); r5.append(el("span", null, "Écran"));
  [["Plein écran", () => R.plein !== false, v => { R.plein = v; }], ["Barre du bas", () => !!R.barre, v => { R.barre = v; barre(); monterTout(); }]].forEach(([n, lire, mettre]) => { const b = el("button", null, n + " : " + (lire() ? "oui" : "non")); b.onclick = () => { mettre(!lire()); sauver(); reglages(); }; r5.append(b); }); s.append(r5);
  const r3 = el("div", "rang"), be = el("button", null, "Modifier les widgets"), br = el("button", null, "Page 1 d'origine");
  be.onclick = () => { d.close(); edition(true); }; br.onclick = () => { R[SL()] = defaut(MODE).concat(LW().filter(w => w.p)).map((w, i) => Object.assign({}, w, {id: i + 1})); sauver(); monterTout(); }; r3.append(be, br); s.append(r3, el("h3", null, "Barre d'applications"));
  const L = R.apps || APPS; if (!R.apps) R.apps = L.map(x => Object.assign({}, x));
  R.apps.forEach(x => { const r = el("div", "rang"), on = el("input"), n = el("input"), l = el("input"), c = el("input");
    on.type = "checkbox"; on.checked = x.on !== false; n.value = x.nom; n.size = 9; l.value = x.lien; l.size = 18; c.type = "color"; c.value = x.couleur || "#475569";
    const sv = () => { x.on = on.checked; x.nom = n.value; x.lien = l.value; x.couleur = c.value; sauver(); barre(); }; [on, n, l, c].forEach(z => z.onchange = sv); r.append(on, n, l, c); s.append(r); });
  const ba = el("button", null, "＋ Ajouter une app"); ba.onclick = () => { R.apps.push({nom: "Nouvelle", lien: "", couleur: "#475569"}); sauver(); reglages(); }; s.append(ba, el("small", null, "Le lien d'une app est son adresse de lancement (ex. googlegmail://). Les logos de marque ne sont pas copiés : chaque app a une pastille de couleur."));
  d.insertBefore(s, fin);
};

/* ---- démarrage ---- */
barre(); regler();
if (R.camera && !R.camVu) { R.camVu = 1; const [w, h] = [Math.min(DEF.camera[0], COLS), Math.min(DEF.camera[1], ROWS)], p = trou(w, h, 1); if (p && !LW().some(z => z.t === "camera")) LW().push(Object.assign({id: Math.max(0, ...LW().map(z => z.id)) + 1, t: "camera", p: 1, w, h}, p)); sauver(); } // posée une fois en page 2
monterTout(); allerPage(0); accent(); setInterval(tick, 15000); document.addEventListener("visibilitychange", () => { if (!document.hidden) { rafraichir(); tick(); } });
window.__ok = 1; document.documentElement.dataset.ok = 1;

/* « Tourne l'iPad » : d'après l'orientation réelle de l'appareil, jamais d'après la largeur de la fenêtre (écran partagé) */
const portrait = () => screen.orientation && screen.orientation.type ? screen.orientation.type.startsWith("portrait") : (typeof orientation === "number" ? orientation === 0 || orientation === 180 : innerHeight > innerWidth && innerWidth > 700);
const orient = () => document.body.classList.toggle("portrait", portrait());
orient(); addEventListener("orientationchange", () => setTimeout(orient, 100)); if (screen.orientation) screen.orientation.addEventListener("change", orient);
