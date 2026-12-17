/* Visor del deshielo de noviembre y diciembre de 2026 · ríos Blanco, de los Patos y Calingasta (DAMS S.R.L.) */
"use strict";

const Q = ["125", "200", "250", "300", "600"];
const Q_NOTA = { "125": "≈ 13/11", "200": "calibrado", "250": "si sube", "300": "si sube", "600": "pico 7/12" };
const HC = ["#f4de29", "#fa9e0f", "#ed540a", "#d1190a", "#8c0519", "#40001f"];
const HT = ["H1 · seguro para personas, vehículos y edificios", "H2 · inseguro para vehículos chicos", "H3 · inseguro para vehículos, niños y mayores",
            "H4 · inseguro para todas las personas y vehículos", "H5 · inseguro para todos; edificios con diseño especial", "H6 · cualquier edificio puede fallar"];
const CLS = { 1: ["#f4de29", "menos de 30 cm"], 2: ["#fa9e0f", "30 cm a 1 m"], 3: ["#d1190a", "más de 1 m"] };
const FECHAS = ["20241113", "20251113", "20251215", "20260407", "20260502", "20260820", "20260916", "20261014", "20261024", "20261103", "20261105", "20261108", "20261113", "20261208", "20261215"];
const WAYBACK = { "2014": 18691, "2020": 46399, "2025": 43291 };
const OBS_NOMBRE = { barreal_san_martin: "Barreal · calle San Martín (parador)", barreal_matadero: "Barreal · defensa del Matadero", tamberias_costanera: "Tamberías · costanera",
                     pioneros: "Pasarela Los Pioneros", rp400: "RP 400 (acceso a Las Hornillas)" };

const E = { q: "200", tab: "impacto", zona: null, capa: "prof", fecha: "20261208", fImp: "20261208", comp: "comp_rev2_200", R: null, RC: null, calExtra: "" };
const $ = (s, r = document) => r.querySelector(s);
const fmt = (v, d = 1) => v == null ? "–" : Number(v).toLocaleString("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d });
const fFecha = f => `${f.slice(6)}/${f.slice(4, 6)}/${f.slice(0, 4)}`;
const fCorta = f => `${+f.slice(6)}/${+f.slice(4, 6)}${f.slice(0, 4) === "2026" ? "" : "/" + f.slice(2, 4)}`;
const cache = {};
const traer = u => cache[u] || (cache[u] = fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); }));

/* ------------------------------------------------------------------ mapa */
const mapa = L.map("mapa", { zoomControl: true, preferCanvas: true, minZoom: 8, maxZoom: 18 });
const esri = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  { maxZoom: 19, attribution: "Imagen: Esri, Maxar, Earthstar Geographics" }).addTo(mapa);
const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" });
const nombres = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
  { maxZoom: 19, pane: "overlayPane", opacity: .85 });
mapa.attributionControl.addAttribution("Modelación © DAMS S.R.L. · Sentinel-2: Copernicus (ESA) · vías y edificios © OpenStreetMap");
L.control.scale({ imperial: false }).addTo(mapa);

["raster", "izq", "der", "vector", "puntos"].forEach((p, k) => { mapa.createPane(p); mapa.getPane(p).style.zIndex = 380 + k * 10; });

const teselas = (capa, o = {}) => L.tileLayer(`teselas/${capa}/{z}/{x}/{y}.png`, Object.assign({ minNativeZoom: 9, maxNativeZoom: capa.startsWith("s2_") ? 14 : capa.startsWith("cal_") ? 16 : 15, maxZoom: 18,
  pane: "raster", opacity: .85, errorTileUrl: "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" }, o));
const wayback = (anio, o = {}) => L.tileLayer(`https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/${WAYBACK[anio]}/{z}/{y}/{x}`,
  Object.assign({ maxZoom: 19, attribution: "Esri World Imagery Wayback" }, o));

const G = { raster: null, caminos: L.layerGroup().addTo(mapa), edificios: L.layerGroup().addTo(mapa), sat: L.layerGroup().addTo(mapa),
            ref: L.layerGroup().addTo(mapa), hitos: L.layerGroup().addTo(mapa), noticias: L.layerGroup().addTo(mapa), izq: null, der: null };

L.control.layers({ "Imagen satelital (Esri)": esri, "Mapa (OpenStreetMap)": osm }, { "Puntos de referencia": G.hitos, "Nombres de lugares": nombres }, { position: "topright" }).addTo(mapa);

function ponerRaster(capa, opac) {
  if (G.raster) mapa.removeLayer(G.raster);
  const capas = (Array.isArray(capa) ? capa : [capa]).filter(Boolean);
  G.raster = capas.length ? L.layerGroup(capas.map(c => teselas(c, { opacity: opac ?? .85 }))).addTo(mapa) : null;
}
const opacRaster = o => G.raster && G.raster.eachLayer(l => l.setOpacity(o));
const qCal = q => E.RC && E.RC.escenarios[q] ? q : null;                              // escenario equivalente en el río Calingasta

/* ------------------------------------------------------------------ cortina antes/después */
const cortina = $("#cortina"), rango = $("#cortina-rango");
function recortar() {
  if (cortina.hidden) return;
  const tam = mapa.getSize(), x = tam.x * rango.value / 100;
  const nw = mapa.containerPointToLayerPoint([0, 0]), se = mapa.containerPointToLayerPoint(tam), cx = nw.x + x;
  mapa.getPane("izq").style.clip = `rect(${nw.y}px, ${cx}px, ${se.y}px, ${nw.x}px)`;
  mapa.getPane("der").style.clip = `rect(${nw.y}px, ${se.x}px, ${se.y}px, ${cx}px)`;
  $(".cortina-linea").style.left = x + "px";
}
rango.addEventListener("input", recortar); mapa.on("move zoom resize", recortar);
function ponerCortina(izq, der, tIzq, tDer) {
  [G.izq, G.der].forEach(l => l && mapa.removeLayer(l)); G.izq = G.der = null;
  if (!izq) { cortina.hidden = true; ["izq", "der"].forEach(p => mapa.getPane(p).style.clip = ""); return; }
  G.izq = izq.addTo(mapa); G.der = der.addTo(mapa);
  $("#cortina-izq").textContent = "◀ " + tIzq; $("#cortina-der").textContent = tDer + " ▶";
  cortina.hidden = false; recortar();
}
const capaCortina = (clave, lado) => clave.startsWith("wb") ? wayback(clave.slice(2), { pane: lado }) :
  clave === "esri" ? L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, pane: lado }) :
  teselas(clave, { pane: lado, opacity: 1 });

/* ------------------------------------------------------------------ capas vectoriales */
async function caminos(q) {
  G.caminos.clearLayers();
  const gj = await traer(`datos/caminos_${q}.geojson`);
  L.geoJSON(gj, { pane: "vector", style: f => ({ color: CLS[f.properties.cls][0], weight: f.properties.zona === "camino" ? 5 : 4.5, opacity: 1, lineCap: "round" }),
    onEachFeature: (f, l) => { const p = f.properties;
      l.bindPopup(`<b>${p.via}</b><br>${p.clase}<br>${fmt(p.largo_m, 0)} m con agua · hasta ${fmt(p.h_max, 2)} m de profundidad<br><span class="nota">${q} m³/s sostenidos (Iber, malla de 15 m)</span>`); } }).addTo(G.caminos);
  // traza del camino a El Pachón (fina, blanca) para ver dónde NO llega el agua
  const tr = await traer("datos/camino_traza.geojson");
  L.geoJSON(tr, { pane: "vector", style: { color: "#ffffff", weight: 2, opacity: .7, dashArray: "1 0" }, interactive: false }).addTo(G.caminos).bringToBack();
  // río Calingasta: huella a Los Azules (blanca punteada) y tramos con agua
  const ta = await traer("datos/cal_camino_traza.geojson");
  L.geoJSON(ta, { pane: "vector", style: { color: "#ffffff", weight: 2, opacity: .75, dashArray: "5 4" }, interactive: false }).addTo(G.caminos).bringToBack();
  const qc = qCal(q); if (!qc) return;
  const gc = await traer(`datos/cal_caminos_${qc}.geojson`);
  L.geoJSON(gc, { pane: "vector", style: f => ({ color: CLS[f.properties.cls][0], weight: f.properties.zona === "azules" ? 5 : 4.5, opacity: 1, lineCap: "round" }),
    onEachFeature: (f, l) => { const p = f.properties;
      l.bindPopup(`<b>${p.via}</b><br>${p.clase}<br>${fmt(p.largo_m, 0)} m con agua · hasta ${fmt(p.h_max, 2)} m de profundidad${p.peligro ? " · H" + p.peligro : ""}<br><span class="nota">río Calingasta, ${E.RC.escenarios[qc].escenario} (Iber, malla de 10 m)</span>`); } }).addTo(G.caminos);
}
async function edificios(q) {
  G.edificios.clearLayers();
  const qc = qCal(q), gc = qc ? await traer(`datos/cal_edificios_${qc}.geojson`) : { features: [] };
  const g0 = await traer(`datos/edificios_${q}.geojson`), gj = { type: "FeatureCollection", features: g0.features.concat(gc.features).filter(f => f.properties.agua_a_m === 0) };
  L.geoJSON(gj, { pane: "puntos", pointToLayer: (f, ll) => L.circleMarker(ll, { radius: 6, color: "#fff", weight: 1.5, fillColor: f.properties.agua_a_m === 0 ? "#ff00c8" : "#b44dff", fillOpacity: .95 }),
    onEachFeature: (f, l) => l.bindPopup(`<b>${f.properties.barrio ? "Vivienda · barrio " + f.properties.barrio : "Construcción"}</b><br>con agua alrededor, de hasta ${fmt(f.properties.h_cerca, 2)} m<br><span class="nota">${q} m³/s · ${f.properties.barrio ? "techo relevado sobre imagen de alta resolución" : "edificios de OpenStreetMap"}</span>`) }).addTo(G.edificios);
}
async function aguaSat(fecha, estilo) {
  G.sat.clearLayers(); if (!fecha) return;
  const [g0, g1] = await Promise.all([traer(`datos/agua_sat_${fecha}.geojson`), traer(`datos/cal_agua_sat_${fecha}.geojson`).catch(() => ({ features: [] }))]);
  const gj = { type: "FeatureCollection", features: g0.features.concat(g1.features) };
  L.geoJSON(gj, { pane: "vector", interactive: false, style: Object.assign({ color: "#00e5ff", weight: 1.2, fillColor: "#00c8ff", fillOpacity: .35 }, estilo || {}) }).addTo(G.sat);
}
async function referencias() {
  const s = await traer("datos/sitios.geojson");
  L.geoJSON(s, { pane: "puntos", pointToLayer: (f, ll) => L.circleMarker(ll, { radius: 4.5, color: "#10203a", weight: 1.5, fillColor: "#f3c323", fillOpacity: 1 })
    .bindTooltip(f.properties.nombre.replace(/ \(.*\)/, ""), { className: "rotulo-mapa", direction: "right", offset: [6, 0] }),
    onEachFeature: (f, l) => l.on("click", () => l.bindPopup(popupSitio(f.properties.nombre)).openPopup()) }).addTo(G.hitos);
  const k = await traer("datos/camino_km.geojson");
  L.geoJSON(k, { pane: "puntos", pointToLayer: (f, ll) => L.circleMarker(ll, { radius: 2.5, color: "#fff", weight: 1, fillColor: "#10203a", fillOpacity: 1, interactive: false })
    .bindTooltip("km " + f.properties.km, { permanent: true, className: "km-mapa", direction: "right", offset: [4, 0] }) }).addTo(G.ref);
  const ka = await traer("datos/cal_camino_km.geojson");
  L.geoJSON(ka, { pane: "puntos", pointToLayer: (f, ll) => L.circleMarker(ll, { radius: 2.5, color: "#fff", weight: 1, fillColor: "#10203a", fillOpacity: 1, interactive: false })
    .bindTooltip("Los Azules km " + f.properties.km, { permanent: true, className: "km-mapa", direction: "right", offset: [4, 0] }) }).addTo(G.ref);
  const verKm = () => { const z = mapa.getZoom(); G.ref.eachLayer(g => g.eachLayer && g.eachLayer(m => { if (m.getTooltip && m.getTooltip()?.options.permanent) z >= 12 ? m.openTooltip() : m.closeTooltip(); })); };
  mapa.on("zoomend", verKm); verKm();
  const n = await traer("datos/noticias.geojson");
  L.geoJSON(n, { pane: "puntos", style: { color: "#f278e1", weight: 3, dashArray: "6 5" },
    pointToLayer: (f, ll) => L.marker(ll, { icon: L.divIcon({ className: "", html: '<div style="color:#f278e1;font-size:20px;text-shadow:0 0 3px #000">★</div>', iconSize: [20, 20], iconAnchor: [10, 10] }) }),
    onEachFeature: (f, l) => { const p = f.properties; l.bindPopup(`<b>${p.lugar}</b><br>${p.fecha}: «${p.noticia}»<br><span class="nota">${p.fuente}</span>`); } }).addTo(G.noticias);
}
function popupSitio(nom) {
  const filas = Q.map(q => { const h = E.R.escenarios[q].hitos[nom]; return h ? `<tr${q === E.q ? ' class="sel"' : ""}><td>${q}</td><td class="n">${h.agua_a_m === 0 || h.h > 0 ? fmt(h.h, 2) + " m" : "seco"}</td><td class="n">${fmt(h.v, 1)}</td><td class="n">${h.peligro ? "H" + h.peligro : "–"}</td></tr>` : ""; }).join("");
  return `<b>${nom}</b><table><tr><th>m³/s</th><th class="n">prof. (P90)</th><th class="n">vel. m/s</th><th class="n">peligro</th></tr>${filas}</table>`;
}

/* ------------------------------------------------------------------ leyenda */
const L_REF = `<h4>Puntos de referencia</h4><div class="it"><span class="sw" style="background:#f3c323;border:1.5px solid #10203a;border-radius:50%;width:11px"></span>pueblos, puentes, aforos y puntos de control: tocá uno para ver cuánta agua tiene con cada caudal</div>`;
function leyenda(bloques) {
  bloques = bloques.concat([L_REF]);
  $("#leyenda").innerHTML = bloques.filter(Boolean).map(b => `<div class="bloque">${b}</div>`).join("");
}
const L_PROF = `<h4>Profundidad del agua</h4><div class="grad" style="background:linear-gradient(90deg,#cfeeff,#7ccaf5 12%,#2b8fd6 24%,#0b4fa8 48%,#061f5c)"></div><div class="escala"><span>5 cm</span><span>0,6</span><span>1,2</span><span>2,5 m</span></div>`;
const L_PELI = `<h4>Peligrosidad (ARR 2019)</h4>` + HC.map((c, k) => `<div class="it"><span class="sw" style="background:${c}"></span>${HT[k]}</div>`).join("");
const L_CAM = `<h4>Vías con agua encima</h4>` + Object.values(CLS).map(([c, t]) => `<div class="it"><span class="sw linea" style="background:${c}"></span>${t}</div>`).join("") +
  `<div class="it"><span class="sw linea" style="background:#fff"></span>camino a El Pachón (seco)</div><div class="it"><span class="sw linea" style="background:repeating-linear-gradient(90deg,#fff 0 5px,transparent 5px 9px)"></span>camino a Los Azules (seco)</div>`;
const L_SAT = f => `<h4>Agua vista por Sentinel-2</h4><div class="it"><span class="sw" style="background:rgba(0,200,255,.45);border:1px solid #00e5ff"></span>${fFecha(f)}</div>`;
const F_IMP = { "20261113": "13/11 (≈ 125 m³/s)", "20261208": "8/12 (pico, ≈ 580 m³/s)", "20261215": "15/12" };
const L_COMP = f => `<h4>Modelo contra satélite (${f})</h4><div class="it"><span class="sw" style="background:#1a59d9"></span>agua en los dos</div><div class="it"><span class="sw" style="background:#e61a1a"></span>sólo el satélite (el modelo no la ve)</div><div class="it"><span class="sw" style="background:#ffa600"></span>sólo el modelo</div>`;

/* ------------------------------------------------------------------ selector de caudal */
function chips() {
  $("#chips-caudal").innerHTML = Q.map(q => `<button class="chip${q === E.q ? " activa" : ""}" data-q="${q}">${q}<small>m³/s · ${Q_NOTA[q]}</small></button>`).join("");
  $("#chips-caudal").querySelectorAll(".chip").forEach(b => b.onclick = () => { E.q = b.dataset.q; chips(); render(); });
}

/* ------------------------------------------------------------------ pestaña Impacto */
const camSat = s => s.caminos_1311.filter(c => c.via.startsWith("Camino a El Pachón") && c.con_agua_m >= 100);   // tramos con más de 100 m con agua encima (informe Rev. 2)
const ZONAS_ORDEN = ["barreal", "calingasta", "tamberias"];
function hojaImpacto() {
  const R = E.R, q = E.q, RC = E.RC, qc = qCal(q);
  const obs = id => (R.escenarios[q].observaciones.find(o => o.id === id) || {});
  const m = v => fmt(v, 2) + " m";
  const vias = z => R.zonas[z][q].vias.map(([n, l]) => [n, fmt(l, 0) + " m con agua"]);
  const tramos = t => { const p = t.filter(x => x.h_max >= 0.3), r = p.map(x => [`km ${fmt(x.km_ini, 1)} a ${fmt(x.km_fin, 1)}`, `hasta ${m(x.h_max)}${x.peligro ? " · H" + x.peligro : ""}`]);
    return t.length > p.length ? r.concat([[`${t.length - p.length} tramos más con menos de 30 cm`, ""]]) : r; };
  const Z = [
    ["barreal", "Barreal", fmt(R.zonas.barreal[q].agua_km2, 2), fmt(R.zonas.barreal[q].calles_km, 2),
      () => [["Defensa del Matadero", m(obs("barreal_matadero").h_cerca_m)], ["Calle San Martín (parador)", `agua a ${fmt(obs("barreal_san_martin").agua_a_m, 0)} m`]].concat(vias("barreal"))],
    ["calingasta", "Calingasta", fmt(R.zonas.calingasta[q].agua_km2, 2), fmt(R.zonas.calingasta[q].calles_km, 2),
      () => [["Aforo de Calingasta", m(R.escenarios[q].hitos["Aforo Los Patos en Calingasta (11213)"].h)]].concat(vias("calingasta"))],
    ["tamberias", "Tamberías y Los Pioneros", fmt(R.zonas.tamberias[q].agua_km2, 2), fmt(R.zonas.tamberias[q].calles_km, 2),
      () => [["Accesos a la pasarela Los Pioneros", m(obs("pioneros").h_cerca_m)], ["Costanera de Tamberías", `agua a ${fmt(obs("tamberias_costanera").agua_a_m, 0)} m`]].concat(vias("tamberias"))],
    ["camino", "Camino a El Pachón", "", fmt(R.camino[q].km_agua, 1), () => [["Con más de 30 cm", fmt(R.camino[q].km_30, 1) + " km"]].concat(tramos(R.camino[q].tramos))]
  ].concat(RC && qc ? [["azules", "Camino a Los Azules", "", fmt(RC.escenarios[qc].camino.km_agua, 1),
      () => [["Con más de 30 cm", fmt(RC.escenarios[qc].camino.km_30, 1) + " km"]].concat(tramos(RC.escenarios[qc].camino.tramos))]] : []);
  const z0 = Z.find(z => z[0] === E.zona);
  let h = `<div class="botones">${Object.entries(F_IMP).map(([f, t]) => `<button class="boton${E.fImp === f ? " activa" : ""}" data-fimp="${f}">Satélite ${t}</button>`).join("")}</div>
    <table><tr><th>Lugar</th><th class="n">km² con agua</th><th class="n">km de calles o camino con agua</th></tr>
    ${Z.map(([id, n, a, k]) => `<tr class="fila-zona${E.zona === id ? " sel" : ""}" data-zona="${id}"><td>${n}</td><td class="n">${a}</td><td class="n">${k}</td></tr>`).join("")}</table>
    <p class="nota">Tocá un lugar para verlo en el mapa.</p>`;
  if (z0) { const d = z0[4](); if (d.length) h += `<h3>${z0[1]} con ${q} m³/s</h3><table>${d.map(([a, b]) => `<tr><td>${a}</td><td class="n">${b}</td></tr>`).join("")}</table>`; }
  $("#tab-impacto").innerHTML = h;
  $("#tab-impacto").querySelectorAll("[data-fimp]").forEach(b => b.onclick = () => { E.fImp = b.dataset.fimp; render(); });
  $("#tab-impacto").querySelectorAll(".fila-zona").forEach(t => t.onclick = () => { E.zona = t.dataset.zona; hojaImpacto(); irZona(); });
}
const QC_NOM = { "125": "125", "200": "200", "250": "250", "300": "300", "600": "600", d025: "deshielo 25 años", d100: "deshielo 100 años" };
// encuadre de cada zona: entre el pueblo y el río (dos sitios de referencia), con zoom fijo
const ENCUADRE = { barreal: [["Barreal", "Barreal"], 14, -0.010], calingasta: [["Calingasta", "Aforo Los Patos en Calingasta (11213)"], 14, -0.004],
                   tamberias: [["Tamberías", "Puente Los Pioneros"], 14, 0] };
async function irZona() {
  const R = E.R;
  if (E.zona === "camino") { const b = R.camino.bbox; mapa.flyToBounds([[b[0], b[1]], [b[2], b[3]]], { duration: 1.2, padding: [20, 20] }); return; }
  if (E.zona === "azules") { const b = E.RC.bbox_rio; mapa.flyToBounds([[b[0], b[1]], [b[2], b[3]]], { duration: 1.2, padding: [20, 20] }); return; }
  const s = await traer("datos/sitios.geojson"), [pares, z, dlon] = ENCUADRE[E.zona];
  const c = pares.map(n => s.features.find(f => f.properties.nombre === n).geometry.coordinates);
  mapa.flyTo([(c[0][1] + c[1][1]) / 2, (c[0][0] + c[1][0]) / 2 + dlon], z, { duration: 1.2 });
}

/* ------------------------------------------------------------------ pestaña Escenarios */
function hojaEscenarios() {
  const R = E.R, q = E.q, e = R.escenarios[q];
  let h = `<h3>Capa</h3><div class="botones">${[["prof", "Profundidad · Iber"], ["peli", "Peligrosidad"], ["hecras", "Profundidad · HEC-RAS (200 y 600)"]].map(([k, t]) => `<button class="boton${E.capa === k ? " activa" : ""}" data-capa="${k}">${t}</button>`).join("")}</div>
    <label class="check">Transparencia <input type="range" id="opac" min="20" max="100" value="${Math.round((E.opac || .85) * 100)}"></label>
    <h2>${q} m³/s sostenidos</h2>
    <table><tr><td>Superficie con agua</td><td class="n">${fmt(e.area_km2, 1)} km²</td></tr><tr><td>… con más de 30 cm</td><td class="n">${fmt(e.area_30_km2, 1)} km²</td></tr>
      <tr><td>Caudal que sale en La Junta</td><td class="n">${fmt(e.q_salida, 0)} m³/s</td></tr><tr><td>Cultivos / construido con agua</td><td class="n">${fmt(e.cultivos_ha, 1)} / ${fmt(e.construido_ha, 1)} ha</td></tr></table>
    <h3>Peligrosidad (km²)</h3><div class="barras">${["H1", "H2", "H3", "H4", "H5", "H6"].map((k, i) => `<div class="bfila"><span>${HT[i].split(" · ")[0]} · ${HT[i].split(" · ")[1].slice(0, 22)}…</span><span class="bcaja"><span class="b" style="width:${100 * e.peligro_km2[k] / 16}%;background:${HC[i]}"></span></span><span class="v">${fmt(e.peligro_km2[k], 1)}</span></div>`).join("")}</div>
    <h3>Sitios de control</h3><table><tr><th>Sitio</th><th class="n">prof. P90</th><th class="n">vel.</th><th class="n">peligro</th></tr>${Object.entries(e.hitos).filter(([, v]) => v.h > 0 || v.agua_a_m < 120).map(([k, v]) => `<tr><td>${k.replace(/ \(.*\)/, "")}</td><td class="n">${v.h > 0 ? fmt(v.h, 2) + " m" : `seco (agua a ${v.agua_a_m} m)`}</td><td class="n">${fmt(v.v, 1)}</td><td class="n">${v.peligro ? "H" + v.peligro : "–"}</td></tr>`).join("")}</table>
    <h3>Cuándo llega el aumento (200 m³/s)</h3><p class="nota">Horas desde que el caudal empieza a subir en Sombreros (rampa de 6 h desde 40 m³/s).</p>
    <div class="barras">${Object.entries(R.llegada_200_h).map(([k, v]) => `<div class="bfila"><span>${k}</span><span class="bcaja"><span class="b" style="width:${100 * v / 30}%;background:#2b8fd6"></span></span><span class="v">${v} h</span></div>`).join("")}</div>
    <h3>Iber contra HEC-RAS (200 m³/s)</h3><table><tr><td>Superficie con agua</td><td class="n">Iber ${fmt(R.hecras_200.iber_km2, 1)} · HEC-RAS ${fmt(R.hecras_200.area_km2, 1)} km²</td></tr>
      <tr><td>Coincidencia de las manchas</td><td class="n">${fmt(100 * R.hecras_200.jaccard, 0)} %</td></tr><tr><td>Diferencia de profundidad (mediana)</td><td class="n">${fmt(R.hecras_200.dh_mediana_m, 2)} m</td></tr></table>
    ${R.hecras_600 ? `<h3>Iber contra HEC-RAS (600 m³/s)</h3><table><tr><td>Superficie con agua</td><td class="n">Iber ${fmt(R.hecras_600.iber_km2, 1)} · HEC-RAS ${fmt(R.hecras_600.area_km2, 1)} km²</td></tr>
      <tr><td>Coincidencia de las manchas</td><td class="n">${fmt(100 * R.hecras_600.jaccard, 0)} %</td></tr><tr><td>Diferencia de profundidad (mediana)</td><td class="n">${fmt(R.hecras_600.dh_mediana_m, 2)} m</td></tr></table>` : ""}
    <p class="nota">Iber 3.4 (GPU) en malla de 15 m; HEC-RAS 7.0.1 en celdas de 30 m con onda difusiva. Los dos usan el mismo terreno, la misma rugosidad y el lecho recalibrado con el satélite.</p>
    ${E.RC ? `<h2>Río Calingasta</h2><p class="nota">Malla de 10 m desde la quebrada de La Totora hasta la junta con Los Patos, 15 ingresos (el cauce y cada afluente de más de 5 km²). Con el caudal elegido arriba el mapa muestra los dos ríos; los deshielos del estudio del camino se ven con estos botones.</p>
      <div class="botones">${[["", "Según el caudal elegido"], ["d025", "Deshielo 25 años"], ["d100", "Deshielo 100 años"]].filter(([k]) => !k || E.RC.escenarios[k]).map(([k, t]) => `<button class="boton${E.calExtra === k ? " activa" : ""}" data-calx="${k}">${t}</button>`).join("")}</div>
      <table><tr><th>Escenario</th><th class="n">m³/s junta</th><th class="n">km²</th><th class="n">H5–H6 km²</th></tr>${Object.entries(E.RC.escenarios).map(([k, x]) => `<tr${k === (E.calExtra || qCal(q)) ? ' class="sel"' : ""}><td>${k.startsWith("d") ? QC_NOM[k] : "La Plateada " + k}</td><td class="n">${fmt(x.q_junta, 0)}</td><td class="n">${fmt(x.area_km2, 2)}</td><td class="n">${fmt(x.peligro_km2.H5 + x.peligro_km2.H6, 2)}</td></tr>`).join("")}</table>` : ""}`;
  $("#tab-escenarios").innerHTML = h;
  $("#tab-escenarios").querySelectorAll("[data-capa]").forEach(b => b.onclick = () => { E.capa = b.dataset.capa; render(); });
  $("#tab-escenarios").querySelectorAll("[data-calx]").forEach(b => b.onclick = () => { E.calExtra = b.dataset.calx; render(); });
  $("#opac").oninput = ev => { E.opac = ev.target.value / 100; opacRaster(E.opac); };
}

/* ------------------------------------------------------------------ pestaña Satélite */
const FEX = ["20261113", "20261208", "20261215"];                                   // fechas con exposición calculada
const fExpo = () => FEX.includes(E.fecha) ? E.fecha : "20261113";
function hojaSatelite() {
  const R = E.R, s = R.satelite;
  const tot = f => Object.values(s.serie[f] || {}).reduce((a, v) => a + v[0], 0), mx = Math.max(...FECHAS.map(tot));
  const obsF = Object.keys(s.observaciones).sort();
  let h = `<p>Agua detectada en imágenes <b>Sentinel-2</b> (10 m, gratuitas, Copernicus) con el índice MNDWI, que separa el agua turbia del deshielo de la grava. Tocá una fecha para ver el agua de ese día.</p>
    <div class="linea-tiempo">${FECHAS.map(f => `<div class="lt-col${f === E.fecha ? " activa" : ""}" data-f="${f}" title="${fFecha(f)}: ${fmt(tot(f), 1)} km²"><div class="lt-val">${fmt(tot(f), tot(f) < 10 ? 1 : 0)}</div><div class="lt-bar" style="height:${70 * tot(f) / mx}%"></div><span>${fCorta(f)}</span></div>`).join("")}</div>
    <p class="nota">km² de agua visible por fecha. En invierno (agosto a octubre) parte del río Blanco está bajo nieve o hielo y el agua se subestima allí.</p>
    ${E.RC ? `<p class="nota">Río Calingasta (no sumado en las barras): ${["20261113", "20261208", "20261215"].filter(f => E.RC.satelite[f]).map(f => `${fmt(E.RC.satelite[f].km2, 2)} km² el ${fCorta(f)}`).join(" · ")}. Es un río angosto: el satélite sólo ve el agua donde el cauce se abre.</p>` : ""}
    <h3>Antes y después</h3><p>Elegí qué comparar; arrastrá la línea amarilla sobre el mapa.</p>
    <div class="botones">${[["s2_20261113|s2_20261208", "13/11 → 8/12 (pico de diciembre)"], ["s2_20261208|s2_20261215", "8/12 → 15/12"], ["s2_20260502|s2_20261113", "2/5 → 13/11 (Sentinel-2)"], ["s2_20261108|s2_20261113", "8/11 → 13/11 (Sentinel-2)"], ["wb2014|wb2025", "Barreal 2014 → 2025 (alta resolución)"], ["wb2020|s2_20261113", "Barreal 2020 → 13/11/2026"]]
      .map(([k, t]) => `<button class="boton${E.cort === k ? " activa" : ""}" data-cort="${k}">${t}</button>`).join("")}<button class="boton" data-cort="">Sin cortina</button></div>
    <h3>Cuánto se acercó el agua (satélite)</h3><table><tr><th>Lugar</th>${obsF.map(f => `<th class="n">${fCorta(f)}</th>`).join("")}</tr>${Object.keys(OBS_NOMBRE).map(id => `<tr><td>${OBS_NOMBRE[id]}</td>${obsF.map(f => { const v = (s.observaciones[f].find(x => x[0] === id) || [])[1]; return `<td class="n">${typeof v === "number" ? (v === 0 ? "agua" : fmt(v, 0) + " m") : (v || "–")}</td>`; }).join("")}</tr>`).join("")}</table>
    <h3>Cuánto creció el agua por tramo (2/5 → 13/11)</h3><div class="barras">${s.tramos_antes_despues.map(t => `<div class="bfila"><span>${t.tramo.replace(" (camino a El Pachón)", "")}</span><span class="bcaja"><span class="b" style="width:${100 * t.despues_km2 / 4}%;background:#00c8ff"></span></span><span class="v">${fmt(t.despues_km2, 2)}</span></div>`).join("")}</div>
    <h3>Qué tocaba el agua</h3><table><tr><th></th>${FEX.map(f => `<th class="n">${fCorta(f)}</th>`).join("")}</tr>
      <tr><td>Tramos de calles, rutas y caminos con agua encima</td>${FEX.map(f => `<td class="n">${s.expo[f].vias_agua}</td>`).join("")}</tr>
      <tr><td>… del camino a El Pachón con más de 100 m con agua</td>${FEX.map(f => `<td class="n">${s.expo[f].pachon_tramos} (${fmt(s.expo[f].pachon_km, 1)} km)</td>`).join("")}</tr>
      <tr><td>Vegetación de ribera ocupada (seca en 2025)</td>${FEX.map(f => `<td class="n">${fmt(s.expo[f].focos_ha, 0)} ha</td>`).join("")}</tr></table>
    <p class="nota">El 8/12 parte del río Blanco y del cañadón estaba bajo nubes (se vio el 50 al 60 %), y el 15/12 la escena no cubre Sombreros: en esas fechas el camino a El Pachón está subcontado. El 15/12 el río ya había bajado (19 km² de agua contra 35 km² el 8/12).</p>
    <label class="check"><input type="checkbox" id="ver-focos" ${E.focos ? "checked" : ""}> Ver en el mapa las vías con agua y la vegetación ocupada (${fCorta(fExpo())})</label>`;
  $("#tab-satelite").innerHTML = h;
  $("#tab-satelite").querySelectorAll(".lt-col").forEach(c => c.onclick = () => { E.fecha = c.dataset.f; render(); });
  $("#tab-satelite").querySelectorAll("[data-cort]").forEach(b => b.onclick = () => { E.cort = b.dataset.cort; render(); if (E.cort.includes("wb")) {             // alta resolución: acercar al Matadero y al parador de calle San Martín
      traer("datos/noticias.geojson").then(n => { const f = n.features.find(x => x.properties.lugar.includes("Matadero")); const c = f.geometry.coordinates; mapa.flyTo([c[1], c[0] - 0.003], 16, { duration: 1.2 }); });
    } });
  $("#ver-focos").onchange = ev => { E.focos = ev.target.checked; render(); };
}
const T_CORT = { s2_20261208: "Sentinel-2 · 8/12/2026 (pico)", s2_20261215: "Sentinel-2 · 15/12/2026", s2_20260502: "Sentinel-2 · 2/5/2026", s2_20261108: "Sentinel-2 · 8/11/2026", s2_20261113: "Sentinel-2 · 13/11/2026", wb2014: "Alta resolución · 8/1/2014", wb2020: "Alta resolución · 22/9/2020", wb2025: "Alta resolución · 15/10/2025" };

/* ------------------------------------------------------------------ pestaña Calibración */
function hojaCalibracion() {
  const C = E.R.calibracion.corridas, K = E.R.calibracion.comprobacion, run = { comp_rev1_200: "v4_n035", comp_rev2_200: "v5_n035", comp_rev2_125: "q125_v5", comp_dic_200: "v5_n035", comp_dic_300: "q300_v5", comp_dic_600: "q600_v5" }[E.comp];
  const dic = E.comp.startsWith("comp_dic"), Cs = dic ? K["20261208"] : C;
  const pc = t => 100 * t.reduce((a, x) => a + x.sat_km2 * x.sat_dentro_mod_tol, 0) / t.reduce((a, x) => a + x.sat_km2, 0);
  const satKm = f => Object.values(E.R.satelite.serie[f]).reduce((a, v) => a + v[0], 0);
  const tot = k => { const t = C[k]; const sat = t.reduce((a, x) => a + x.sat_km2, 0), amb = t.reduce((a, x) => a + x.sat_km2 * x.sat_dentro_mod_tol, 0); return 100 * amb / sat; };
  let h = `<p class="nota">Agua observada el 13/11 dentro del modelo: revisión 1 ${fmt(tot("v4_n035"), 0)} % → revisión 2 ${fmt(tot("v5_n035"), 0)} % (200 m³/s) · ${fmt(tot("q125_v5"), 0)} % con 125 m³/s. Explicación en Método.</p>
    <h2>Comprobación con el pico de diciembre</h2>
    <table><tr><th>Agua observada dentro del modelo</th><th class="n">13/11</th><th class="n">8/12</th><th class="n">15/12</th></tr>
      ${[["q125_v5", "125 m³/s"], ["v5_n035", "200 m³/s"], ["q250_v5", "250 m³/s"], ["q300_v5", "300 m³/s"], ["q600_v5", "600 m³/s (pico)"]].filter(([k]) => K["20261113"][k]).map(([k, t]) => `<tr><td>${t}</td>${["20261113", "20261208", "20261215"].map(f => `<td class="n">${fmt(pc(K[f][k]), 0)} %</td>`).join("")}</tr>`).join("")}
      <tr><td>Agua vista por el satélite</td>${["20261113", "20261208", "20261215"].map(f => `<td class="n">${fmt(satKm(f), 1)} km²</td>`).join("")}</tr></table>
    <h3>Mapa de comparación</h3><div class="botones">${[["comp_dic_600", "8/12 · modelo 600"], ["comp_dic_300", "8/12 · modelo 300"], ["comp_dic_200", "8/12 · modelo 200"], ["comp_rev1_200", "13/11 · revisión 1 · 200"], ["comp_rev2_200", "13/11 · revisión 2 · 200"], ["comp_rev2_125", "13/11 · revisión 2 · 125"]].map(([k, t]) => `<button class="boton${E.comp === k ? " activa" : ""}" data-comp="${k}">${t}</button>`).join("")}</div>
    <h3>Agua observada que el modelo moja, por tramo</h3><p class="nota">Gris: revisión 1 · amarillo: revisión 2 (200 m³/s). Tolerancia de ${E.R.calibracion.tolerancia_m} m.</p>
    <div class="barras">${C.v5_n035.map((t, i) => { const a = C.v4_n035[i].sat_dentro_mod_tol, b = t.sat_dentro_mod_tol; return `<div class="bfila"><span>${t.tramo.replace(" (camino a El Pachón)", "")}</span><span class="bcaja"><span class="b" style="width:${100 * a}%;background:#6b7d99;bottom:50%"></span><span class="b b2" style="width:${100 * b}%;background:#f3c323"></span></span><span class="v">${fmt(100 * a, 0)}→${fmt(100 * b, 0)}%</span></div>`; }).join("")}</div>
    <h3>Detalle de la corrida seleccionada (${dic ? "8/12" : "13/11"})</h3><table><tr><th>Tramo</th><th class="n">satélite km²</th><th class="n">modelo km²</th><th class="n">CSI</th><th class="n">obs. en modelo</th></tr>${Cs[run].map(t => `<tr><td>${t.tramo.replace(" (camino a El Pachón)", "")}</td><td class="n">${fmt(t.sat_km2, 2)}</td><td class="n">${fmt(t.mod_km2, 2)}</td><td class="n">${fmt(t.csi, 2)}</td><td class="n">${fmt(100 * t.sat_dentro_mod_tol, 0)} %</td></tr>`).join("")}</table>
    ${calCalib()}
    <h3>Contraste con lo que informó la prensa</h3><table><tr><th>Lugar</th><th class="n">modelo ${E.q} m³/s</th><th class="n">cumple</th></tr>${E.R.escenarios[E.q].observaciones.map(o => `<tr><td>${OBS_NOMBRE[o.id] || o.nombre}</td><td class="n">agua a ${o.agua_a_m} m</td><td class="n ${o.cumple ? "ok" : "no"}">${o.cumple ? "sí" : "no"}</td></tr>`).join("")}</table>`;
  $("#tab-calibracion").innerHTML = h;
  $("#tab-calibracion").querySelectorAll("[data-comp]").forEach(b => b.onclick = () => { E.comp = b.dataset.comp; render(); });
}

function calCalib() {
  const RC = E.RC; if (!RC) return "";
  const F = ["20261113", "20261208", "20261215"].filter(f => RC.satelite[f] && RC.satelite[f].dentro), ks = Object.keys(RC.escenarios);
  return `<h2>Río Calingasta</h2>
    <table><tr><th>Agua observada dentro del modelo</th>${F.map(f => `<th class="n">${fCorta(f)}</th>`).join("")}</tr>${ks.map(k => `<tr><td>${k.startsWith("d") ? QC_NOM[k] : "La Plateada " + k}</td>${F.map(f => `<td class="n">${fmt(100 * RC.satelite[f].dentro[k], 0)} %</td>`).join("")}</tr>`).join("")}
    <tr><td>Agua vista por el satélite</td>${F.map(f => `<td class="n">${fmt(RC.satelite[f].km2, 2)} km²</td>`).join("")}</tr></table>`;
}

function textosCalibracion() {
  const C = E.R.calibracion.corridas, K = E.R.calibracion.comprobacion, RC = E.RC;
  const pc = t => 100 * t.reduce((a, x) => a + x.sat_km2 * x.sat_dentro_mod_tol, 0) / t.reduce((a, x) => a + x.sat_km2, 0);
  const tot = k => { const t = C[k]; const sat = t.reduce((a, x) => a + x.sat_km2, 0), amb = t.reduce((a, x) => a + x.sat_km2 * x.sat_dentro_mod_tol, 0); return 100 * amb / sat; };
  return `<h2>Calibración con el satélite</h2><p>El 13/11/2026 el satélite vio <b>24 km²</b> de agua entre Sombreros y La Junta. Con esa foto se recalibró el modelo: en la revisión 1, donde sólo hay topografía de 30 m, el río iba por un único cauce grabado sobre el eje; el satélite mostró que va <b>trenzado</b>, en varios brazos, y en Barreal por otro lado. En la revisión 2 el lecho se armó con los brazos que ve el satélite.</p>
    <p>Agua observada el 13/11 dentro del modelo: <b>${fmt(tot("v4_n035"), 0)} %</b> en la revisión 1 y <b>${fmt(tot("v5_n035"), 0)} %</b> en la revisión 2 con 200 m³/s (${fmt(tot("q125_v5"), 0)} % con 125 m³/s, el caudal más probable del 13/11).</p>
    <h3>Comprobación con el pico de diciembre</h3>
    <p>Con el modelo ya recalibrado, se lo comparó con dos fechas nuevas que no se usaron para calibrar: el <b>8/12</b>, día siguiente al pico (Hidráulica midió en La Plateada 600 m³/s el 7/12 y 580 m³/s el 8/12), y el <b>15/12</b>, con el río en baja.</p>
    <p>El 8/12 el modelo con 300 m³/s moja el <b>${fmt(pc(K["20261208"].q300_v5), 0)} %</b> del agua observada; el resto son brazos fuera de la mancha en La Isla, Hilario, Sorocayense y La Junta: <b>los escenarios de 125 a 300 m³/s no alcanzan para describir el pico de diciembre</b>. Con el escenario de <b>600 m³/s</b>, el caudal que midió Hidráulica, el modelo moja el <b>${fmt(pc(K["20261208"].q600_v5), 0)} %</b>. El 15/12, con el río más bajo, el modelo vuelve a contener el 89 al 91 % del agua.</p>
    <p class="nota">La superficie mojada crece poco con el caudal en un río trenzado (de 200 a 300 m³/s el modelo pasa de 40 a 44 km²): con el satélite se puede ver hasta dónde llega el agua, pero no deducir el caudal. El aforo del 7 y 8/12 se hizo con las reglas bajo el agua, según Hidráulica.</p>
    <p class="nota"><b>CSI</b> (índice de éxito crítico) = agua en los dos ÷ agua en alguno. Un CSI bajo con casi todo el agua observada dentro del modelo indica que el modelo pone agua de más: son bordes de pocos centímetros (mediana 15 cm) que Sentinel-2 no distingue sobre la grava. Con 125 m³/s y profundidad mayor a 30 cm el modelo moja 24,9 km², casi lo mismo que el satélite (24,2 km²).</p>
    ${RC ? `<h3>Río Calingasta</h3><p>El río Calingasta no tiene aforo y es angosto: Sentinel-2 sólo ve el agua donde el cauce se abre (sobre todo aguas abajo de La Alumbrera). Sirve para comprobar que el modelo pone el río donde está, no para calibrar el caudal.</p>
    <p>Tres correcciones salieron de este contraste. En la villa de Calingasta el terreno de 30 m llevaba el río por el medio del pueblo; sobre la imagen de alta resolución el cauce corre por el borde sur y entra a Los Patos al sudeste, así que desde el km 58 hasta la junta el eje del modelo es el cauce de OpenStreetMap, y en la villa se grabó el lecho de grava (unos 110 m de ancho) que el terreno de 30 m no muestra. Ese terreno además pone el pueblo a la altura del lecho, y el 8/12, con el pico de 600 m³/s, el satélite no vio agua en el pueblo: se calibró una barranca mínima de 1 m entre el lecho y lo construido o cultivado, que deja el pueblo seco con ese escenario, como se vio. Con caudales mayores el modelo sí puede sacar el agua del lecho, pero en la villa la altura real de la barranca no está medida y conviene un relevamiento. Y arriba del km 25 el índice de agua marca manchones en las laderas (nieve residual, vegas, sombras) que no son el río: sólo se cuenta el agua del fondo del valle, hasta 3 m sobre el lecho, y cerca de la junta tampoco se cuenta el agua del lecho de Los Patos. Manchones descartados en las laderas: ${["20261113", "20261208"].filter(f => RC.satelite[f] && RC.satelite[f].fuera_valle_km2 > 0.01).map(f => `${fmt(RC.satelite[f].fuera_valle_km2, 2)} km² el ${fCorta(f)}`).join(" y ")}.</p>` : ""}`;
}

/* ------------------------------------------------------------------ pestaña Método */
function hojaMetodo() {
  $("#tab-metodo").innerHTML = `<h2>Qué se modeló</h2>
    <p>El deshielo de noviembre de 2026 llevó al río Blanco y al río de los Patos a caudales que no se veían en años: el 10/11 el río Calingasta había duplicado su caudal en quince días y Hidráulica advirtió picos de hasta 200 m³/s. Se modelaron <b>caudales sostenidos</b> de 125, 200, 250 y 300 m³/s desde el campamento Sombreros (río Blanco) y el río de los Patos alto hasta La Junta con el Castaño, donde nace el San Juan. En diciembre se sumaron el escenario de <b>600 m³/s</b> (pico medido el 7/12 en La Plateada) y el <b>río Calingasta</b>, desde la quebrada de La Totora hasta la villa, con el camino de acceso a Los Azules.</p>
    <h3>Modelos</h3><p><b>Iber 3.4</b> (GPU), malla de 15 m, 40 m³/s de base, subida en 6 h y caudal constante hasta régimen (84 h). <b>HEC-RAS 7.0.1</b> como contraste, 30 m, 200 y 600 m³/s. Reparto 57 % Blanco – 43 % Los Patos. Peligrosidad según <i>Australian Rainfall and Runoff</i> 2019 (H1–H6), con la velocidad del régimen final.</p>
    <h3>Río Calingasta</h3><p><b>Iber</b>, malla de 10 m, 40 h; <b>HEC-RAS</b> de contraste con 600 m³/s, 20 m. Terreno: LiDAR del corredor del camino (llevado a la referencia de Copernicus) y Copernicus GLO-30 en el resto, con el cauce grabado según el perfil del lecho, los brazos que ve Sentinel-2 el 13/11 y el 8/12, y las depresiones rellenadas para que todo drene a la junta. Caudales: rendimiento de La Plateada por el área de cada aporte (la parte baja y árida sólo con su área por encima de 3.000 m), más los deshielos de 25 y 100 años del estudio hidrológico del camino. Por encima del km ${E.RC ? fmt(E.RC.cruces_altos.km_desde, 0) : "75"} el camino sólo cruza cauces chicos; ahí se calculó el caudal de cada cruce, sin modelo 2D (con 30 m de terreno no tiene sentido).</p>
    <h3>Terreno</h3><p>Vuelos DAMS 2020–2025, relevamientos topográficos de 2021 y Copernicus GLO-30 donde no hay alta resolución. En esos tramos el lecho se armó con los brazos de agua que ve Sentinel-2 el 13/11 (revisión 2).</p>
    <h3>Satélite</h3><p>Sentinel-2 L2A (Copernicus, vía Earth Search de AWS), 15 fechas entre noviembre de 2024 y el 15/12/2026 (13/11 para calibrar; 8/12 y 15/12 para comprobar). Agua: MNDWI &gt; 0,05, sin nubes (SCL) ni nieve, sólo lo conectado al lecho. Alta resolución histórica de Barreal: Esri World Imagery Wayback (2014, 2020 y 2025). Vías y construcciones: OpenStreetMap. Coberturas: ESA WorldCover 2021.</p>
    ${textosCalibracion()}
    <h3>Limitaciones</h3><p class="nota">El escenario de 600 m³/s usa el modelo calibrado con 125–200 m³/s; con ese caudal el río puede abrir brazos nuevos que el modelo de fondo fijo no prevé. El caudal del río Calingasta es una estimación por área (no tiene aforo). El caudal exacto del 13/11 no se conoce (se estima en unos 125 m³/s). El modelo es de fondo fijo: con caudal sostenido el río cambia de brazo. No incluye las defensas de enrocado: dice dónde llega el agua a su pie, no si la defensa aguanta. En los tramos con topografía de 30 m las profundidades son indicativas. Sentinel-2 no resuelve brazos de menos de unos 10 m ni agua de pocos centímetros sobre la grava.</p>
    <h3>Fuentes de la calibración</h3><p class="nota">Gobierno de San Juan (10/11/2026), Diario Huarpe y Tiempo de San Juan (12/11), 0264 Noticias (12/11), Canal 13 San Juan, Diario de Cuyo, Diario La Provincia. Diciembre: Diario El Zonda y Telesol (8/12), 0264 Noticias (10/12, caudales diarios de La Plateada), Diario La Provincia (15/12).</p>
    <h3>Autoría</h3><p class="nota">DAMS S.R.L. · San Juan, Argentina · info@dams.com.ar · informe DAMS-2026-INF-LPA01 Rev. 2 (14/11/2026). Datos satelitales: contiene datos modificados de Copernicus Sentinel 2024–2026. © colaboradores de OpenStreetMap (ODbL).</p>`;
}

/* ------------------------------------------------------------------ dibujo según pestaña */
async function render() {
  const t = E.tab, q = E.q;
  $("#selector-caudal").hidden = !["impacto", "escenarios", "calibracion"].includes(t);
  G.caminos.clearLayers(); G.edificios.clearLayers(); G.sat.clearLayers();
  if (t !== "satelite") ponerCortina(null);
  if (t === "impacto") {
    hojaImpacto(); ponerRaster(["prof_" + q, qCal(q) && "cal_prof_" + q], .8); caminos(q); aguaSat(E.fImp, { fillOpacity: 0, weight: 1.4, opacity: .9, color: "#00ffd5" });
    leyenda([L_PROF, L_CAM, `<h4>Agua del ${F_IMP[E.fImp]} (Sentinel-2)</h4><div class="it"><span class="sw" style="border:1.5px solid #00ffd5"></span>contorno del agua observada</div>`]);
  } else if (t === "escenarios") {
    hojaEscenarios();
    const qx = E.calExtra || qCal(q), hrq = q === "600" ? "600" : "200";
    ponerRaster(E.capa === "hecras" ? ["prof_hecras_" + hrq, hrq === "600" && E.RC?.hecras_600 && "cal_prof_hecras_600"] : [`${E.capa}_${q}`, qx && `cal_${E.capa}_${qx}`], E.opac);
    leyenda([E.capa === "peli" ? L_PELI : L_PROF, E.capa === "hecras" ? `<p class="nota">HEC-RAS se corrió con 200 y 600 m³/s: se muestra el de ${hrq}.</p>` : ""]);
  } else if (t === "satelite") {
    hojaSatelite(); ponerRaster(null);
    if (E.cort) { const [a, b] = E.cort.split("|"); ponerCortina(capaCortina(a, "izq"), capaCortina(b, "der"), T_CORT[a], T_CORT[b]); } else ponerCortina(null);
    aguaSat(E.fecha);
    if (E.focos) {
      const [cam, foc] = await Promise.all([traer(`datos/sat_caminos_${fExpo()}.geojson`), traer(`datos/sat_focos_${fExpo()}.geojson`)]);
      L.geoJSON(foc, { pane: "puntos", pointToLayer: (f, ll) => L.circleMarker(ll, { radius: 5, color: "#6fdc8c", weight: 2, fillOpacity: 0 }) }).addTo(G.sat);
      L.geoJSON(cam, { pane: "vector", style: { color: "#ff2d55", weight: 4 }, onEachFeature: (f, l) => l.bindPopup(`<b>${f.properties.via}</b><br>${fmt(f.properties.con_agua_m, 0)} m con agua el ${fCorta(fExpo())}`) }).addTo(G.sat);
    }
    leyenda([L_SAT(E.fecha), E.focos ? `<div class="it"><span class="sw linea" style="background:#ff2d55"></span>vía con agua o a menos de 30 m (${fCorta(fExpo())})</div><div class="it"><span class="sw" style="border:2px solid #6fdc8c;border-radius:50%;width:11px"></span>vegetación de ribera ocupada</div>` : ""]);
  } else if (t === "calibracion") {
    hojaCalibracion(); ponerRaster(E.comp, .95); leyenda([L_COMP(E.comp.startsWith("comp_dic") ? "8/12, modelo " + E.comp.slice(-3) + " m³/s" : "13/11")]);
  } else { hojaMetodo(); ponerRaster(["prof_" + q, qCal(q) && "cal_prof_" + q], .8); leyenda([L_PROF]); }
}

/* ------------------------------------------------------------------ arranque */
document.querySelectorAll(".pestanas button").forEach(b => b.onclick = () => {
  document.querySelectorAll(".pestanas button").forEach(x => x.classList.toggle("activa", x === b));
  document.querySelectorAll(".hoja").forEach(x => x.classList.toggle("activa", x.id === "tab-" + b.dataset.tab));
  E.tab = b.dataset.tab; render();
});
if (matchMedia("(max-width: 860px)").matches) $("#leyenda").classList.add("mini");
$("#leyenda").onclick = () => $("#leyenda").classList.toggle("mini");
$("#boton-panel").onclick = () => { $("#panel").classList.toggle("oculto"); setTimeout(() => mapa.invalidateSize(), 50); };

Promise.all([traer("datos/resumen.json"), traer("datos/cal_resumen.json").catch(() => null)]).then(([R, RC]) => {
  E.R = R; E.RC = RC;
  const bb = [R.zonas.barreal.bbox, R.zonas.calingasta.bbox, R.camino.bbox].concat(RC ? [RC.bbox_rio] : []);
  mapa.fitBounds([[Math.min(...bb.map(b => b[0])), Math.min(...bb.map(b => b[1]))], [Math.max(...bb.map(b => b[2])), Math.max(...bb.map(b => b[3]))]], { padding: [10, 10] });
  chips(); referencias(); render();
}).catch(err => { $("#tab-impacto").innerHTML = `<p>No se pudieron cargar los datos (${err.message}). Si abriste el archivo directamente, serví la carpeta con un servidor web.</p>`; });
