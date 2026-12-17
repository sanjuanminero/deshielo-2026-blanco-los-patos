/* Visor del deshielo 2026 · río San Juan aguas abajo de Ullum (Ignacio de la Roza → Encón) · DAMS S.R.L. */
"use strict";

const HC = ["#f4de29", "#fa9e0f", "#ed540a", "#d1190a", "#8c0519", "#40001f"];
const HT = ["H1 · seguro para personas, vehículos y edificios", "H2 · inseguro para vehículos chicos", "H3 · inseguro para vehículos, niños y mayores",
            "H4 · inseguro para todas las personas y vehículos", "H5 · inseguro para todos; edificios con diseño especial", "H6 · cualquier edificio puede fallar"];
const CLS = [[0.3, "#f4de29", "menos de 30 cm"], [1, "#fa9e0f", "30 cm a 1 m"], [99, "#d1190a", "más de 1 m"]];
const E = { q: null, tab: "impacto", zona: null, capa: "prof", fecha: "20261215", cort: null, R: null, opac: .85 };
const $ = (s, r = document) => r.querySelector(s);
const fmt = (v, d = 1) => v == null ? "–" : Number(v).toLocaleString("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d });
const fFecha = f => `${f.slice(6)}/${f.slice(4, 6)}/${f.slice(0, 4)}`;
const fCorta = f => `${+f.slice(6)}/${+f.slice(4, 6)}`;
const cache = {};
const traer = u => cache[u] || (cache[u] = fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); }));
const claseH = h => CLS.findIndex(c => h <= c[0]);

/* ------------------------------------------------------------------ mapa */
const mapa = L.map("mapa", { zoomControl: true, preferCanvas: true, minZoom: 8, maxZoom: 18 });
const esri = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  { maxZoom: 19, attribution: "Imagen: Esri, Maxar, Earthstar Geographics" }).addTo(mapa);
const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" });
const nombres = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
  { maxZoom: 19, pane: "overlayPane", opacity: .85 }).addTo(mapa);
L.control.layers({ "Imagen satelital (Esri)": esri, "Mapa (OpenStreetMap)": osm }, { "Nombres de lugares": nombres }, { position: "topright" }).addTo(mapa);
mapa.attributionControl.addAttribution("Modelación © DAMS S.R.L. · Sentinel-2: Copernicus (ESA) · vías y edificios © OpenStreetMap");
L.control.scale({ imperial: false }).addTo(mapa);
["raster", "izq", "der", "vector", "puntos"].forEach((p, k) => { mapa.createPane(p); mapa.getPane(p).style.zIndex = 380 + k * 10; });
const teselas = (capa, o = {}) => L.tileLayer(`teselas/${capa}/{z}/{x}/{y}.png`, Object.assign({ minNativeZoom: 9, maxNativeZoom: 14, maxZoom: 18, pane: "raster", opacity: .85,
  errorTileUrl: "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" }, o));
const G = { raster: null, vias: L.layerGroup().addTo(mapa), edif: L.layerGroup().addTo(mapa), sat: L.layerGroup().addTo(mapa), ref: L.layerGroup().addTo(mapa), izq: null, der: null };
function ponerRaster(capas, opac) {
  if (G.raster) mapa.removeLayer(G.raster);
  const c = (Array.isArray(capas) ? capas : [capas]).filter(Boolean);
  G.raster = c.length ? L.layerGroup(c.map(x => teselas(x, { opacity: opac ?? .85 }))).addTo(mapa) : null;
}

/* ------------------------------------------------------------------ cortina */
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

/* ------------------------------------------------------------------ capas vectoriales */
async function vias(q) {
  G.vias.clearLayers();
  const gj = await traer(`datos/sj_vias_${q}.geojson`).catch(() => null); if (!gj) return;
  L.geoJSON(gj, { pane: "vector", style: f => ({ color: CLS[claseH(f.properties.h)][1], weight: 4.5, opacity: 1, lineCap: "round" }),
    onEachFeature: (f, l) => { const p = f.properties;
      l.bindPopup(`<b>${p.via}</b>${p.lugar ? " · " + p.lugar : ""}<br>${fmt(p.m_agua, 0)} m con agua · hasta ${fmt(p.h_max, 2)} m de profundidad${p.peligro ? " · H" + p.peligro : ""}<br><span class="nota">${q} m³/s sostenidos (Iber, malla de 20 m) · progresiva km ${fmt(p.pk, 1)}</span>`); } }).addTo(G.vias);
}
async function edificios(q) {
  G.edif.clearLayers();
  const gj = await traer(`datos/sj_edificios_${q}.geojson`).catch(() => null); if (!gj) return;
  L.geoJSON(gj, { pane: "puntos", filter: f => f.properties.con_agua, pointToLayer: (f, ll) => L.circleMarker(ll, { radius: 5.5, color: "#fff", weight: 1.3, fillColor: "#ff00c8", fillOpacity: .95 }),
    onEachFeature: (f, l) => l.bindPopup(`<b>Construcción</b>${f.properties.lugar ? " · " + f.properties.lugar : ""}<br>con agua alrededor (${fmt(f.properties.h, 2)} m)<br><span class="nota">${q} m³/s · edificios de OpenStreetMap</span>`) }).addTo(G.edif);
}
async function aguaSat(fecha, estilo) {
  G.sat.clearLayers(); if (!fecha) return;
  const gj = await traer(`datos/sj_agua_${fecha}.geojson`);
  L.geoJSON(gj, { pane: "vector", interactive: false, style: Object.assign({ color: "#00e5ff", weight: 1.2, fillColor: "#00c8ff", fillOpacity: .35 }, estilo || {}) }).addTo(G.sat);
}
async function referencias() {
  const R = E.R;
  const eje = await traer("datos/sj_eje.geojson");
  L.geoJSON(eje, { pane: "vector", interactive: false, style: { color: "#ffffff", weight: 1, opacity: .45, dashArray: "2 4" } }).addTo(G.ref);
  const pk = await traer("datos/sj_km.geojson");
  L.geoJSON(pk, { pane: "puntos", pointToLayer: (f, ll) => L.circleMarker(ll, { radius: 2.2, color: "#fff", weight: 1, fillColor: "#10203a", fillOpacity: 1, interactive: false })
    .bindTooltip("km " + f.properties.km, { permanent: true, className: "km-mapa", direction: "right", offset: [4, 0] }) }).addTo(G.ref);
  const hi = await traer("datos/sj_hitos.geojson");
  L.geoJSON(hi, { pane: "puntos", pointToLayer: (f, ll) => L.circleMarker(ll, { radius: 5, color: "#10203a", weight: 1.5, fillColor: "#f3c323", fillOpacity: 1 })
    .bindTooltip(f.properties.nombre, { className: "rotulo-mapa", direction: "right", offset: [6, 0] }),
    onEachFeature: (f, l) => l.on("click", () => l.bindPopup(popupHito(f.properties.nombre)).openPopup()) }).addTo(G.ref);
  const verKm = () => { const z = mapa.getZoom(); G.ref.eachLayer(g => g.eachLayer && g.eachLayer(m => { if (m.getTooltip && m.getTooltip()?.options.permanent) z >= 12 ? m.openTooltip() : m.closeTooltip(); })); };
  mapa.on("zoomend", verKm); verKm();
}
function popupHito(nom) {
  const R = E.R, h = R.hitos.find(x => x.nombre === nom);
  const filas = R.Q.map(q => { const c = (R.escenarios[q].hitos || {})[nom]; return `<tr${q === E.q ? ' class="sel"' : ""}><td>${q}</td><td class="n">${c && c.h > 0.05 ? fmt(c.h, 2) + " m" : "seco"}</td><td class="n">${c && c.h > 0.05 ? fmt(c.v, 1) : "–"}</td><td class="n">${c && c.peligro ? "H" + c.peligro : "–"}</td><td class="n">${c && c.llegada_h != null ? fmt(c.llegada_h / 24, 1) + " d" : "–"}</td></tr>`; }).join("");
  return `<b>${nom}</b><br><span class="nota">progresiva km ${fmt(h.pk, 1)} · ${h.tipo}</span><table><tr><th>m³/s</th><th class="n">prof.</th><th class="n">m/s</th><th class="n">peligro</th><th class="n">llega</th></tr>${filas}</table><p class="nota">Profundidad en el cauce junto al punto (P90 a ±200 m del eje). «Llega»: días desde que empieza a correr ese caudal.</p>`;
}

/* ------------------------------------------------------------------ leyenda */
function leyenda(b) { $("#leyenda").innerHTML = b.filter(Boolean).map(x => `<div class="bloque">${x}</div>`).join(""); }
const L_PROF = `<h4>Profundidad del agua</h4><div class="grad" style="background:linear-gradient(90deg,#cfeeff,#7ccaf5 12%,#2b8fd6 24%,#0b4fa8 48%,#061f5c)"></div><div class="escala"><span>5 cm</span><span>0,6</span><span>1,2</span><span>2,5 m</span></div>`;
const L_PELI = `<h4>Peligrosidad (ARR 2019)</h4>` + HC.map((c, k) => `<div class="it"><span class="sw" style="background:${c}"></span>${HT[k]}</div>`).join("");
const L_VIAS = `<h4>Vías con agua encima</h4>` + CLS.map(([, c, t]) => `<div class="it"><span class="sw linea" style="background:${c}"></span>${t}</div>`).join("") +
  `<div class="it"><span class="sw" style="background:#ff00c8;border-radius:50%;width:11px"></span>construcción con agua alrededor</div>`;
const L_SAT = f => `<h4>Agua vista por Sentinel-2</h4><div class="it"><span class="sw" style="background:rgba(0,200,255,.45);border:1px solid #00e5ff"></span>${fFecha(f)}</div>`;

/* ------------------------------------------------------------------ selector de caudal */
function chips() {
  const R = E.R;
  $("#chips-caudal").innerHTML = R.Q.map(q => `<button class="chip${q === E.q ? " activa" : ""}" data-q="${q}">${q}<small>m³/s · ${R.q_nota[q]}</small></button>`).join("");
  $("#chips-caudal").querySelectorAll(".chip").forEach(b => b.onclick = () => { E.q = b.dataset.q; chips(); render(); });
}

/* ------------------------------------------------------------------ Impacto */
const cifras = a => `<div class="cifras">${a.map(([v, t, al]) => `<div class="cifra${al ? " alerta" : ""}"><b>${v}</b><span>${t}</span></div>`).join("")}</div>`;
function barrasQ(fn, u, d = 1) {
  const R = E.R, mx = Math.max(...R.Q.map(fn)) || 1;
  return `<div class="barras">${R.Q.map(qq => { const v = fn(qq); return `<div class="bfila"><span>${qq} m³/s</span><span class="bcaja"><span class="b" style="width:${100 * v / mx}%;background:${qq === E.q ? "#f3c323" : "#4f6a96"}"></span></span><span class="v">${fmt(v, d)} ${u}</span></div>`; }).join("")}</div>`;
}
function hojaImpacto() {
  const R = E.R, q = E.q, e = R.escenarios[q];
  const tarjeta = (z, cuerpo, detalle) => `<div class="tarjeta${E.zona === z ? " abierta" : ""}" data-zona="${z}">${cuerpo}<div class="detalle">${detalle}</div></div>`;
  let h = `<p>Qué toca el río San Juan aguas abajo de Ullum si al cauce se le larga <b>cada caudal en forma sostenida</b> (lo que pasa los partidores; lo que toman los canales de riego no entra). Tocá un tramo para verlo en el mapa: el agua en azul por profundidad, las calles y caminos con agua encima en amarillo, naranja y rojo, y el contorno del agua que vio el satélite el ${fCorta(R.sat_impacto)}.</p>
    <div class="aviso"><b>Lo que pasó.</b> ${R.relato}</div>
    ${cifras([[e.frente_km != null ? "km " + fmt(e.frente_km, 0) : "–", `hasta donde llega el agua (${e.frente_lugar || "–"})`, true], [fmt(e.vias_km_agua, 1) + " km", "de calles y caminos con agua", e.vias_km_agua > 0], [e.edificios_con_agua, "construcciones con agua alrededor", e.edificios_con_agua > 0]])}`;
  for (const z of R.zonas) {
    const d = e.zonas[z.id];
    if (!d) continue;
    const seco = !d.alcanza;
    const crs = (d.cruces || []).map(c => `<tr><td>${c.nombre}</td><td class="n">${c.h > 0.05 ? fmt(c.h, 2) + " m" : "seco"}</td><td class="n">${c.h > 0.05 && c.peligro ? "H" + c.peligro : "–"}</td><td class="n">${c.llegada_h != null ? fmt(c.llegada_h / 24, 1) + " d" : "–"}</td></tr>`).join("");
    const vs = d.vias.length ? `<table><tr><th>Calle o camino</th><th class="n">m con agua</th><th class="n">prof. máx.</th></tr>${d.vias.map(v => `<tr><td>${v[0]}</td><td class="n">${fmt(v[1], 0)}</td><td class="n">${fmt(v[2], 2)} m</td></tr>`).join("")}</table>` : '<p class="nota">Ninguna vía de OpenStreetMap con agua encima.</p>';
    h += tarjeta(z.id, `<div class="cab"><b>${z.nombre}</b><span>${z.sub} · km ${z.pk[0]}–${z.pk[1]}</span></div>` + (seco ? `<p class="nota">Con ${q} m³/s el agua no llega a este tramo.</p>` :
      cifras([[fmt(d.area_km2, 2) + " km²", "con agua", false], [fmt(d.vias_km, 2) + " km", "de vías con agua", d.vias_km > 0], [d.edificios_con_agua, "construcciones con agua alrededor", d.edificios_con_agua > 0]])),
      `${z.texto ? `<p>${z.texto}</p>` : ""}
       ${crs ? `<h3>Cruces y puntos del tramo (${q} m³/s)</h3><table><tr><th>Lugar</th><th class="n">prof.</th><th class="n">peligro</th><th class="n">llega</th></tr>${crs}</table>` : ""}
       ${seco ? "" : `<h3>Con ${q} m³/s sostenidos</h3><table>
        <tr><td>Superficie con agua</td><td class="n">${fmt(d.area_km2, 2)} km² (${fmt(d.area_30_km2, 2)} con más de 30 cm)</td></tr>
        <tr><td>Profundidad máxima en el cauce</td><td class="n">${fmt(d.h_max, 2)} m</td></tr>
        <tr><td>Construcciones con agua alrededor</td><td class="n">${d.edificios_con_agua}</td></tr>
        <tr><td>Cultivos con agua</td><td class="n">${fmt(d.cultivos_ha, 1)} ha</td></tr></table>
       <h3>Calles y caminos con agua</h3>${vs}`}
       <h3>Superficie con agua según el caudal</h3>${barrasQ(qq => (R.escenarios[qq].zonas[z.id] || {}).area_km2 || 0, "km²", 2)}`);
  }
  h += `<h2>Todo el tramo</h2><table><tr><th></th>${R.Q.map(qq => `<th class="n">${qq}</th>`).join("")}</tr>
     <tr><td>Frente del agua (km)</td>${R.Q.map(qq => `<td class="n">${fmt(R.escenarios[qq].frente_km, 0)}</td>`).join("")}</tr>
     <tr><td>Superficie con agua (km²)</td>${R.Q.map(qq => `<td class="n">${fmt(R.escenarios[qq].area_km2, 1)}</td>`).join("")}</tr>
     <tr><td>Vías con agua (km)</td>${R.Q.map(qq => `<td class="n">${fmt(R.escenarios[qq].vias_km_agua, 1)}</td>`).join("")}</tr>
     <tr><td>Construcciones con agua alrededor</td>${R.Q.map(qq => `<td class="n">${R.escenarios[qq].edificios_con_agua}</td>`).join("")}</tr>
     <tr><td>Cultivos con agua (ha)</td>${R.Q.map(qq => `<td class="n">${fmt(R.escenarios[qq].cultivos_ha, 0)}</td>`).join("")}</tr>
     <tr><td>Peligro H4 a H6 (km²)</td>${R.Q.map(qq => { const p = R.escenarios[qq].peligro_km2; return `<td class="n">${fmt(p.H4 + p.H5 + p.H6, 1)}</td>`; }).join("")}</tr></table>
     <p class="nota">Vías y construcciones de OpenStreetMap; en el valle de Tulum el mapeo de construcciones es incompleto y puede haber más con agua que las contadas. «Con agua alrededor» es agua en el terreno junto a la construcción: el modelo no tiene paredes ni cercos. El modelo usa el terreno de 30 m (Copernicus) con el cauce grabado, salvo en Cochagual – 25 de Mayo, donde hay hojas del IGN de 5 m: no tiene las defensas ni los terraplenes de las calles, así que dice hasta dónde llega el agua, no si una defensa resiste.</p>`;
  $("#tab-impacto").innerHTML = h;
  $("#tab-impacto").querySelectorAll(".tarjeta").forEach(t => t.onclick = () => { if (E.zona === t.dataset.zona) return; E.zona = t.dataset.zona; hojaImpacto(); irZona(); });
}
function irZona() {
  const z = E.R.zonas.find(x => x.id === E.zona); if (!z) return;
  mapa.flyToBounds([[z.bbox[0], z.bbox[1]], [z.bbox[2], z.bbox[3]]], { duration: 1.2, padding: [20, 20] });
}

/* ------------------------------------------------------------------ Escenarios */
function hojaEscenarios() {
  const R = E.R, q = E.q, e = R.escenarios[q], hr = R.hecras;
  let h = `<h3>Capa</h3><div class="botones">${[["prof", "Profundidad · Iber"], ["peli", "Peligrosidad"]].concat(hr ? [["hecras", `Profundidad · HEC-RAS (${hr.q})`]] : []).map(([k, t]) => `<button class="boton${E.capa === k ? " activa" : ""}" data-capa="${k}">${t}</button>`).join("")}</div>
    <h3>Los escenarios</h3><table><tr><th>m³/s</th><th>Qué representa</th></tr>${R.Q.map(qq => `<tr${qq === q ? ' class="sel"' : ""}><td>${qq}</td><td>${R.q_desc[qq]}</td></tr>`).join("")}</table>
    <h3>Con ${q} m³/s</h3><table>
      <tr><td>Hasta dónde llega el agua</td><td class="n">km ${fmt(e.frente_km, 1)} · ${e.frente_lugar || "–"}</td></tr>
      <tr><td>Tiempo simulado</td><td class="n">${fmt(e.horas / 24, 0)} días</td></tr>
      <tr><td>Superficie con agua</td><td class="n">${fmt(e.area_km2, 1)} km² (${fmt(e.area_30_km2, 1)} con más de 30 cm)</td></tr></table>
    <h3>Peligrosidad (km²)</h3><div class="barras">${["H1", "H2", "H3", "H4", "H5", "H6"].map((k, i) => { const v = e.peligro_km2[k], mx = Math.max(...Object.values(e.peligro_km2)) || 1; return `<div class="bfila"><span>${k}</span><span class="bcaja"><span class="b" style="width:${100 * v / mx}%;background:${HC[i]}"></span></span><span class="v">${fmt(v, 2)}</span></div>`; }).join("")}</div>
    <h3>Cuándo llega el agua (días)</h3><table><tr><th>Lugar</th>${R.Q.map(qq => `<th class="n">${qq}</th>`).join("")}</tr>${R.hitos.filter(x => x.llegada).map(x => `<tr><td>${x.nombre}</td>${R.Q.map(qq => { const c = (R.escenarios[qq].hitos || {})[x.nombre]; return `<td class="n">${c && c.llegada_h != null ? fmt(c.llegada_h / 24, 1) : "–"}</td>`; }).join("")}</tr>`).join("")}</table>
    <p class="nota">Días desde que empieza a correr el caudal al río con el lecho seco. «–»: el agua no llega en el tiempo simulado; con lecho ya mojado el frente avanza más rápido.</p>`;
  if (hr) h += `<h3>Iber contra HEC-RAS (${hr.q} m³/s, ${hr.tramo})</h3><table><tr><td>Superficie con agua</td><td class="n">Iber ${fmt(hr.iber_km2, 1)} · HEC-RAS ${fmt(hr.area_km2, 1)} km²</td></tr>
      <tr><td>Coincidencia de las manchas</td><td class="n">${fmt(100 * hr.jaccard, 0)} %</td></tr><tr><td>Diferencia de profundidad (mediana)</td><td class="n">${fmt(hr.dh_mediana_m, 2)} m</td></tr></table><p class="nota">${hr.nota}</p>`;
  h += `<div class="control"><label>Transparencia</label><input type="range" min="20" max="100" value="${E.opac * 100}" id="opac"></div>`;
  $("#tab-escenarios").innerHTML = h;
  $("#tab-escenarios").querySelectorAll("[data-capa]").forEach(b => b.onclick = () => { E.capa = b.dataset.capa; render(); });
  $("#opac").oninput = ev => { E.opac = ev.target.value / 100; G.raster && G.raster.eachLayer(l => l.setOpacity(E.opac)); };
}

/* ------------------------------------------------------------------ Satélite */
const T_CORT = f => `Sentinel-2 · ${fFecha(f)}`;
function hojaSatelite() {
  const R = E.R, S = R.satelite;
  let h = `<p>Sentinel-2 (10 m) en falso color: el agua se ve azul oscura o negra, la vegetación verde y la grava rosada. En celeste, el agua detectada (MNDWI). Elegí una fecha o una comparación con cortina.</p>
    <div class="botones">${S.fechas.map(f => `<button class="boton${E.fecha === f.fecha && !E.cort ? " activa" : ""}" data-f="${f.fecha}">${fCorta(f.fecha)}<small>${f.q_rio}</small></button>`).join("")}</div>
    <h3>Antes y después</h3><div class="botones">${S.cortinas.map(([a, b]) => `<button class="boton${E.cort === a + "|" + b ? " activa" : ""}" data-c="${a}|${b}">${fCorta(a)} → ${fCorta(b)}</button>`).join("")}</div>
    <h3>Hasta dónde llegó el agua</h3><table><tr><th>Fecha</th><th>Al río</th><th class="n">Frente</th><th class="n">Agua vista</th></tr>${S.fechas.map(f => `<tr${E.fecha === f.fecha ? ' class="sel"' : ""}><td>${fFecha(f.fecha)}</td><td>${f.q_rio}</td><td class="n">${f.frente_km ? "km " + fmt(f.frente_km, 1) : "–"}</td><td class="n">${fmt(f.agua_km2, 2)} km²</td></tr>`).join("")}</table>
    <p>${S.texto}</p>
    <h3>Cronología de las erogaciones</h3><table>${R.erogaciones.map(x => `<tr><td>${x[0]}</td><td>${x[1]}</td></tr>`).join("")}</table>
    <p class="nota">${R.fuentes}</p>`;
  $("#tab-satelite").innerHTML = h;
  $("#tab-satelite").querySelectorAll("[data-f]").forEach(b => b.onclick = () => { E.fecha = b.dataset.f; E.cort = null; render(); irFrente(); });
  $("#tab-satelite").querySelectorAll("[data-c]").forEach(b => b.onclick = () => { E.cort = b.dataset.c; E.fecha = b.dataset.c.split("|")[1]; render(); irFrente(); });
}
function irFrente() { const b = E.R.bbox_frente; mapa.flyToBounds([[b[0], b[1]], [b[2], b[3]]], { duration: 1, padding: [10, 10] }); }

/* ------------------------------------------------------------------ Calibración */
function hojaCalibracion() {
  const R = E.R, C = R.calibracion;
  const fila = c => `<tr${c.elegida ? ' class="sel"' : ""}><td>${c.nombre}</td>${C.fechas.map(f => `<td class="n">${fmt((c.frente[f] || {}).km, 1)}</td>`).join("")}<td class="n">${fmt(c.frente_1712, 1)}</td></tr>`;
  $("#tab-calibracion").innerHTML = `<p>${C.texto}</p>
    <h3>Frente del agua: modelo contra observado (km)</h3><table><tr><th>Infiltración del lecho</th>${C.fechas.map(f => `<th class="n">${fCorta(f)}</th>`).join("")}<th class="n">17/12</th></tr>
      <tr class="obs"><td><b>Observado</b></td>${C.fechas.map(f => `<td class="n"><b>${fmt(C.obs[f], 1)}</b></td>`).join("")}<td class="n"><b>18,5</b></td></tr>${C.corridas.map(fila).join("")}</table>
    <p class="nota">Observado: Sentinel-2 (agua continua desde el ingreso, huecos de hasta 500 m) y, el 17/12, la llegada al puente de Albardón (RN 40) informada por la prensa. ${C.nota_5dic}</p>
    <h3>Superficie mojada el 15/12</h3><table><tr><td>Agua del satélite que el modelo moja</td><td class="n">${fmt(100 * C.elegida.sat_mojada, 0)} %</td></tr><tr><td>Agua del modelo que el satélite ve</td><td class="n">${fmt(100 * C.elegida.mod_vista, 0)} %</td></tr></table>
    <p>${C.conclusion}</p>`;
}

/* ------------------------------------------------------------------ Método */
function hojaMetodo() { $("#tab-metodo").innerHTML = E.R.metodo; }

/* ------------------------------------------------------------------ dibujo */
async function render() {
  const t = E.tab, q = E.q;
  $("#selector-caudal").hidden = !["impacto", "escenarios"].includes(t);
  G.vias.clearLayers(); G.edif.clearLayers(); G.sat.clearLayers();
  if (t !== "satelite") ponerCortina(null);
  if (t === "impacto") {
    hojaImpacto(); ponerRaster("sj_prof_" + q, .8); vias(q); edificios(q); aguaSat(E.R.sat_impacto, { fillOpacity: 0, weight: 1.4, opacity: .9, color: "#00ffd5" });
    leyenda([L_PROF, L_VIAS, `<h4>Agua del ${fCorta(E.R.sat_impacto)} (Sentinel-2)</h4><div class="it"><span class="sw" style="border:1.5px solid #00ffd5"></span>contorno del agua observada</div>`]);
  } else if (t === "escenarios") {
    hojaEscenarios(); ponerRaster(E.capa === "hecras" ? "sj_prof_hecras" : `sj_${E.capa}_${q}`, E.opac); leyenda([E.capa === "peli" ? L_PELI : L_PROF]);
  } else if (t === "satelite") {
    hojaSatelite();
    if (E.cort) { const [a, b] = E.cort.split("|"); ponerRaster(null); ponerCortina(teselas("sj_s2_" + a, { pane: "izq", opacity: 1 }), teselas("sj_s2_" + b, { pane: "der", opacity: 1 }), T_CORT(a), T_CORT(b)); }
    else { ponerCortina(null); ponerRaster("sj_s2_" + E.fecha, 1); }
    aguaSat(E.fecha, E.cort ? { fillOpacity: 0, color: "#00e5ff", weight: 1.3 } : null); leyenda([L_SAT(E.fecha)]);
  } else if (t === "calibracion") {
    hojaCalibracion(); ponerRaster(E.R.calibracion.capa, .95); aguaSat("20261215", { fillOpacity: 0, color: "#ff2d55", weight: 1.5 });
    leyenda([L_PROF, `<h4>Modelo calibrado al 15/12</h4><div class="it"><span class="sw" style="border:1.5px solid #ff2d55"></span>agua vista por Sentinel-2 el 15/12</div>`]);
  } else { hojaMetodo(); ponerRaster("sj_prof_" + q, .8); leyenda([L_PROF]); }
}

/* ------------------------------------------------------------------ arranque */
document.querySelectorAll(".pestanas button").forEach(b => b.onclick = () => {
  document.querySelectorAll(".pestanas button").forEach(x => x.classList.toggle("activa", x === b));
  document.querySelectorAll(".hoja").forEach(x => x.classList.toggle("activa", x.id === "tab-" + b.dataset.tab));
  E.tab = b.dataset.tab; render();
  if (E.tab === "calibracion" || E.tab === "satelite") irFrente();
});
if (matchMedia("(max-width: 860px)").matches) $("#leyenda").classList.add("mini");
$("#leyenda").onclick = () => $("#leyenda").classList.toggle("mini");
$("#boton-panel").onclick = () => { $("#panel").classList.toggle("oculto"); setTimeout(() => mapa.invalidateSize(), 50); };

traer("datos/sj_resumen.json").then(R => {
  E.R = R; E.q = R.q_inicial;
  const b = R.bbox; mapa.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: [10, 10] });
  chips(); referencias(); render();
}).catch(err => { $("#tab-impacto").innerHTML = `<p>No se pudieron cargar los datos (${err.message}).</p>`; });
