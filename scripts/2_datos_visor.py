# -*- coding: utf-8 -*-
"""Visor web · paso 2: datos vectoriales y resúmenes (GeoJSON en WGS84 y JSON) -> WEB\datos\
  - impacto por escenario (125/200/250/300 m³/s): calles y rutas con agua (OSM), camino a El Pachón, edificios a < 50 m del agua,
    cultivos con agua, por zona (Barreal, Tamberías–Los Pioneros, Calingasta);
  - agua detectada por Sentinel-2 en 13 fechas, exposición del 13/11 (caminos, edificios, márgenes con vegetación);
  - sitios, noticias, traza del camino, comparación modelo–satélite por tramo (Rev. 1 y Rev. 2)."""
import os, sys, io, json, numpy as np, rasterio, fiona
from rasterio.warp import reproject, Resampling
from scipy import ndimage as ndi
from pyproj import Transformer
from shapely.geometry import shape, mapping, LineString
from shapely.ops import transform as stransform
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
B = r"E:\DAMS\RIO_LOS_PATOS"; M = B + r"\MDE"; SAT = B + r"\SATELITE"; OUT = B + r"\WEB\datos"
os.makedirs(OUT, exist_ok=True)
RUNS = {"125": "q125_v5", "200": "v5_n035", "250": "q250_v5", "300": "q300_v5"}
a84 = Transformer.from_crs(5344, 4326, always_xy=True); de84 = Transformer.from_crs(4326, 5344, always_xy=True)
r5 = lambda v: round(float(v), 5)

def guardar(nombre, feats):
    json.dump({"type": "FeatureCollection", "features": feats}, open(os.path.join(OUT, nombre), "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))
    print("  %-34s %5d elementos · %6.0f kB" % (nombre, len(feats), os.path.getsize(os.path.join(OUT, nombre)) / 1024))

def geo84(g, tol=0.0):
    g = stransform(lambda x, y, z=None: a84.transform(x, y), g if not tol else g.simplify(tol, preserve_topology=True))
    def rnd(c):
        return [rnd(x) for x in c] if isinstance(c[0], (list, tuple)) else [r5(c[0]), r5(c[1])]
    m = mapping(g); return {"type": m["type"], "coordinates": rnd(m["coordinates"])}

# ---------------------------------------------------------------- grilla del modelo (15 m)
with rasterio.open(M + r"\cobertura_15m.tif") as s: COB = s.read(1); PROF = s.profile; T = s.transform
RAMA = np.load(M + r"\rama_celda.npy"); PK = np.load(M + r"\pk_celda.npy") / 1000
NY, NX = COB.shape
ZONAS = {"barreal": ("Barreal", 33.0, 50.0), "tamberias": ("Tamberías y Los Pioneros", 56.0, 68.0), "calingasta": ("Calingasta", 68.0, 90.0)}
def zona_de(i, j):
    if not (0 <= i < NY and 0 <= j < NX) or RAMA[i, j] != 2: return None
    for z, (_, a, b) in ZONAS.items():
        if a <= PK[i, j] < b: return z
    return None
ij = lambda E, N: (int((T.f - N) / 15), int((E - T.c) / 15))

def hmax(run):
    h = np.zeros(COB.shape, np.float32)
    with rasterio.open(os.path.join(B, "IBER", run, "post", "hmax_15m.tif")) as s:
        reproject(rasterio.band(s, 1), h, dst_transform=T, dst_crs=PROF["crs"], src_nodata=s.nodata, dst_nodata=0, resampling=Resampling.nearest)
    return np.nan_to_num(h)

# ---------------------------------------------------------------- vías y edificios (OpenStreetMap)
osm = json.load(open(SAT + r"\EXPO\osm_expo.json", encoding="utf-8"))["elements"]
VIAS, EDIF = [], []
NOMBRE_CLASE = {"primary": "ruta", "secondary": "ruta", "tertiary": "calle/camino", "unclassified": "calle/camino", "residential": "calle",
                "track": "huella", "service": "acceso", "living_street": "calle"}
for e in osm:
    t = e.get("tags", {})
    if "highway" in t and t["highway"] not in ("footway", "path", "cycleway", "steps"):
        xy = np.array([de84.transform(g["lon"], g["lat"]) for g in e["geometry"]])
        if len(xy) > 1: VIAS.append((t.get("name") or t.get("ref") or "", NOMBRE_CLASE.get(t["highway"], t["highway"]), xy))
    elif "building" in t:
        xy = np.array([de84.transform(g["lon"], g["lat"]) for g in e["geometry"]]); EDIF.append(xy.mean(0))
EDIF = np.array(EDIF)
CAMINO = [(f["properties"], np.array(f["geometry"]["coordinates"])[:, :2]) for f in json.load(open(B + r"\CAMINO\camino.geojson", encoding="utf-8"))["features"]]
print("vías OSM %d · edificios OSM %d · camino a El Pachón %d tramos" % (len(VIAS), len(EDIF), len(CAMINO)))

def muestreo(xy, paso=5.0):
    seg = np.hypot(*np.diff(xy, axis=0).T); L = np.r_[0, np.cumsum(seg)]; s = np.arange(0, L[-1] + 1e-6, paso)
    return np.column_stack([np.interp(s, L, xy[:, 0]), np.interp(s, L, xy[:, 1])]), s

def h_en(H, pts):
    ii = ((T.f - pts[:, 1]) / 15).astype(int); jj = ((pts[:, 0] - T.c) / 15).astype(int)
    v = (ii >= 0) & (jj >= 0) & (ii < NY) & (jj < NX); h = np.zeros(len(pts), np.float32); h[v] = H[ii[v], jj[v]]; return h, ii, jj

def corridas(m, hueco=4):
    """tramos mojados; se unen los huecos de hasta 20 m"""
    if not m.any(): return []
    m = m.copy(); idx = np.flatnonzero(m)
    for a, b in zip(idx[:-1], idx[1:]):
        if 1 < b - a <= hueco + 1: m[a:b] = True
    d = np.diff(np.r_[0, m.astype(int), 0]); return list(zip(np.flatnonzero(d == 1), np.flatnonzero(d == -1)))

clase_h = lambda h: 1 if h < 0.3 else (2 if h < 1.0 else 3)

# ---------------------------------------------------------------- impacto por escenario
RES = {"escenarios": {}, "zonas": {z: {"nombre": n, "pk": [a, b]} for z, (n, a, b) in ZONAS.items()}, "camino": {}}
INF = json.load(open(B + r"\INFORME\resultados_lpa.json", encoding="utf-8"))
COBJ = json.load(open(B + r"\INFORME\coberturas_mojadas.json", encoding="utf-8"))
INV = json.load(open(B + r"\CAMINO\invasiones.json", encoding="utf-8"))
for q, run in RUNS.items():
    print("== %s m³/s (%s)" % (q, run))
    H = hmax(run); W = H > 0.05
    ri = json.load(open(os.path.join(B, "IBER", run, "post", "_resumen.json"), encoding="utf-8"))
    RES["escenarios"][q] = dict(corrida=run, area_km2=round(float(W.sum()) * 225e-6, 2), area_30_km2=round(float((H > 0.3).sum()) * 225e-6, 2),
                               peligro_km2={k: round(v, 2) for k, v in ri["peligro_km2"].items()}, q_salida=round(ri["q_out_final"], 1),
                               cultivos_ha=COBJ[q]["cultivos"], construido_ha=COBJ[q]["construido"],
                               observaciones=[dict(id=o["id"], nombre=o["nombre"], agua_a_m=round(o["dist_min_agua_m"]), h_cerca_m=round(o["h_max_cerca_m"], 2),
                                                   cumple=o["cumple"]) for o in ri["observaciones"]],
                               hitos={k: dict(h=round(v["h_p90"], 2), v=round(v["v_p90"], 2), peligro=int(v["peligro_max"]), agua_a_m=round(v["dist_agua_m"]))
                                      for k, v in ri["hitos"].items()})
    # vías OSM por zona
    feats, porz = [], {z: dict(calles_m=0.0, calles_30_m=0.0, vias={}) for z in ZONAS}
    for nom, cl, xy in VIAS:
        pts, s = muestreo(xy); h, ii, jj = h_en(H, pts); m = h > 0.05
        for a, b in corridas(m):
            L = (b - a) * 5.0
            if L < 15: continue
            c = (a + b) // 2; z = zona_de(ii[c], jj[c]); hm = float(h[a:b].max()); mojado = float(m[a:b].sum() * 5)
            if z:
                porz[z]["calles_m"] += mojado; porz[z]["calles_30_m"] += float((h[a:b] > 0.3).sum() * 5)
                k = nom or "(sin nombre: %s)" % cl; porz[z]["vias"][k] = porz[z]["vias"].get(k, 0) + mojado
            feats.append({"type": "Feature", "geometry": geo84(LineString(pts[a:b + 1] if b + 1 <= len(pts) else pts[a:b])),
                          "properties": dict(via=nom or cl, clase=cl, zona=z or "", largo_m=round(L), h_max=round(hm, 2), cls=clase_h(hm))})
    # camino a El Pachón: mismo muestreo (traza IATASA)
    cam_m, cam30 = 0.0, 0.0
    for p, xy in CAMINO:
        pts, s = muestreo(xy); h, ii, jj = h_en(H, pts); m = h > 0.05
        for a, b in corridas(m, hueco=11):                               # igual que las láminas: huecos < 60 m unidos
            L = (b - a) * 5.0
            if L < 15: continue
            hm = float(h[a:b].max()); km = p["km_ini"] + (p["km_fin"] - p["km_ini"]) * s[(a + b) // 2] / max(s[-1], 1)
            cam_m += L; cam30 += float((h[a:b] > 0.3).sum() * 5)
            feats.append({"type": "Feature", "geometry": geo84(LineString(pts[a:min(b + 1, len(pts))])),
                          "properties": dict(via="Camino a El Pachón km %.1f" % km, clase="camino a El Pachón", zona="camino", largo_m=round(L), h_max=round(hm, 2), cls=clase_h(hm))})
    guardar("caminos_%s.geojson" % q, feats)
    inv = INV["invasiones"].get(q)
    RES["camino"][q] = dict(km_agua=round((sum(x["largo_m"] for x in inv) if inv else cam_m) / 1000, 1),
                            km_30=round((sum(x["largo_h_mayor_30cm_m"] for x in inv) if inv else cam30) / 1000, 1),
                            tramos=[dict(km_ini=x["km_ini"], km_fin=x["km_fin"], h_max=x["h_max"], peligro=x["clase_max"]) for x in inv if x["largo_m"] >= 100] if inv else [],
                            fuente="láminas LPA02 (CAMINO/invasiones.json)" if inv else "muestreo del visor cada 5 m")
    # edificios: distancia al agua
    D = ndi.distance_transform_edt(~W) * 15
    Hd = ndi.maximum_filter(H, size=7)                                    # agua más profunda a ±45 m
    ef = []
    for E, N in EDIF:
        i, j = ij(E, N)
        if not (0 <= i < NY and 0 <= j < NX) or D[i, j] > 50: continue
        z = zona_de(i, j)
        ef.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [r5(v) for v in a84.transform(E, N)]},
                   "properties": dict(zona=z or "", agua_a_m=round(float(D[i, j])), h_cerca=round(float(Hd[i, j]), 2))})
        if z:
            porz[z]["edificios_50m"] = porz[z].get("edificios_50m", 0) + 1
            if D[i, j] == 0: porz[z]["edificios_mojados"] = porz[z].get("edificios_mojados", 0) + 1
    guardar("edificios_%s.geojson" % q, ef)
    for z, (_, a, b) in ZONAS.items():
        mz = (RAMA == 2) & (PK >= a) & (PK < b)
        RES["zonas"][z][q] = dict(calles_km=round(porz[z]["calles_m"] / 1000, 2), calles_30_km=round(porz[z]["calles_30_m"] / 1000, 2),
                                  vias=sorted([[k, round(v)] for k, v in porz[z]["vias"].items() if v >= 30], key=lambda x: -x[1])[:12],
                                  edificios_50m=porz[z].get("edificios_50m", 0), edificios_mojados=porz[z].get("edificios_mojados", 0),
                                  cultivos_ha=round(float((W & mz & (COB == 40)).sum()) * 0.0225, 1),
                                  agua_km2=round(float((W & mz).sum()) * 225e-6, 2), agua_30_km2=round(float(((H > 0.3) & mz).sum()) * 225e-6, 2))
        print("  %-26s calles %.2f km (%.2f > 30 cm) · edificios < 50 m %d (mojados %d) · cultivos %.1f ha" % (
            ZONAS[z][0], *[RES["zonas"][z][q][k] for k in ("calles_km", "calles_30_km", "edificios_50m", "edificios_mojados", "cultivos_ha")]))
    print("  camino a El Pachón %.1f km con agua (%.1f > 30 cm)" % (RES["camino"][q]["km_agua"], RES["camino"][q]["km_30"]))
RES["llegada_200_h"] = {k: round(v) for k, v in INF["llegada_200_h"].items()}
hr = json.load(open(B + r"\HECRAS\post\_resumen.json", encoding="utf-8"))
RES["hecras_200"] = dict(area_km2=round(hr["area_mojada_km2"], 1), iber_km2=round(hr["iber_area_km2"], 1), jaccard=round(hr["coincidencia_jaccard"], 3),
                         solo_iber_km2=round(hr["solo_iber_km2"], 1), solo_hecras_km2=round(hr["solo_hecras_km2"], 1),
                         dh_mediana_m=round(hr["dif_prof_mediana_m"], 2), dh_p10_p90_m=[round(v, 2) for v in hr["dif_prof_p10_p90_m"]],
                         hitos={k: dict(h=round(v["h_p90"], 2), iber=round(v["iber_h_p90"], 2)) for k, v in hr["hitos"].items()})
# encuadre de cada zona (celdas mojadas con 300 m³/s + 600 m)
H3 = hmax(RUNS["300"]) > 0.05
for z, (_, a, b) in ZONAS.items():
    ii, jj = np.nonzero(H3 & (RAMA == 2) & (PK >= a) & (PK < b))
    x0, x1 = T.c + jj.min() * 15 - 600, T.c + jj.max() * 15 + 600; y0, y1 = T.f - ii.max() * 15 - 600, T.f - ii.min() * 15 + 600
    (lo0, la0), (lo1, la1) = a84.transform(x0, y0), a84.transform(x1, y1); RES["zonas"][z]["bbox"] = [r5(la0), r5(lo0), r5(la1), r5(lo1)]
xs = np.concatenate([xy[:, 0] for p, xy in CAMINO if p["km_fin"] > -1]); ys = np.concatenate([xy[:, 1] for p, xy in CAMINO if p["km_fin"] > -1])
(lo0, la0), (lo1, la1) = a84.transform(xs.min(), ys.min()), a84.transform(xs.max(), ys.max()); RES["camino"]["bbox"] = [r5(la0), r5(lo0), r5(la1), r5(lo1)]

# ---------------------------------------------------------------- camino a El Pachón: traza y mojones cada 5 km
f_tr, f_km = [], []
for p, xy in CAMINO:
    f_tr.append({"type": "Feature", "geometry": geo84(LineString(xy), 3), "properties": dict(tramo=p["tramo"], km_ini=p["km_ini"], km_fin=p["km_fin"])})
    pts, s = muestreo(xy, 10.0); km = p["km_ini"] + (p["km_fin"] - p["km_ini"]) * s / max(s[-1], 1)
    for k in np.arange(np.ceil(p["km_ini"] / 5) * 5, p["km_fin"], 5):
        i = int(np.argmin(abs(km - k))); f_km.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [r5(v) for v in a84.transform(*pts[i])]}, "properties": {"km": int(k)}})
guardar("camino_traza.geojson", f_tr); guardar("camino_km.geojson", f_km)

# ---------------------------------------------------------------- sitios y noticias
HI = json.load(open(M + r"\hitos.json", encoding="utf-8"))
guardar("sitios.geojson", [{"type": "Feature", "geometry": {"type": "Point", "coordinates": [r5(h["lon"]), r5(h["lat"])]},
                            "properties": dict(nombre=k, pk=round(h["pk"] / 1000, 1), rio=h["tramo"])} for k, h in HI.items()])
nf = []
for l in ("noticias_puntos", "noticias_lineas"):
    with fiona.open(B + r"\ENTREGA\QGIS\datos\LosPatos_vectores.gpkg", layer=l) as f:
        for x in f: nf.append({"type": "Feature", "geometry": geo84(shape(x["geometry"])), "properties": dict(x["properties"])})
guardar("noticias.geojson", nf)

# ---------------------------------------------------------------- satélite
SER = json.load(open(SAT + r"\serie.json", encoding="utf-8"))
with fiona.open(SAT + r"\QGIS_SAT\satelite_LosPatos.gpkg", layer="agua_sentinel2") as f:
    porf = {}
    for x in f: porf.setdefault(x["properties"]["fecha"], []).append(x)
for fe, xs in sorted(porf.items()):
    guardar("agua_sat_%s.geojson" % fe.replace("-", ""), [{"type": "Feature", "geometry": geo84(shape(x["geometry"]), 4), "properties": {"ha": round(x["properties"]["area_ha"], 2)}} for x in xs])
for l, nom in (("caminos_con_agua_20261113", "sat_caminos_20261113.geojson"), ("focos_margen_20261113", "sat_focos_20261113.geojson"), ("edificios_a_50m_20261113", "sat_edificios_20261113.geojson")):
    with fiona.open(SAT + r"\QGIS_SAT\satelite_LosPatos.gpkg", layer=l) as f:
        guardar(nom, [{"type": "Feature", "geometry": geo84(shape(x["geometry"]), 2), "properties": {k: (round(v, 2) if isinstance(v, float) else v) for k, v in x["properties"].items()}} for x in f])
EXP = json.load(open(SAT + r"\EXPO\expo_20260502_20261113.json", encoding="utf-8"))
OBS = json.load(open(SAT + r"\EXPO\observaciones_satelite.json", encoding="utf-8"))
RES["satelite"] = dict(serie={fe: {t["tramo"]: [round(t["km2"], 3), round(t["valido"], 3)] for t in v} for fe, v in SER.items()},
                       observaciones=OBS, pueblos=EXP["pueblos"], tramos_antes_despues=EXP["tramos"],
                       caminos_1311=[dict(via=c["via"], clase=c["clase"], con_agua_m=round(c["con_agua_m"]), largo_m=round(c["largo_m"]), nuevo=not c["ya_antes"], tramo=c["tramo"]) for c in EXP["caminos"]],
                       edificios_1311=len(EXP["edificios"]), focos_ha=round(sum(f["ha"] for f in EXP["focos"]), 1))
CMP = json.load(open(SAT + r"\comparacion_20261113.json", encoding="utf-8"))
RES["calibracion"] = dict(fecha=CMP["fecha"], tolerancia_m=CMP["tolerancia_m"],
                          corridas={k: CMP["corridas"][k] for k in ("v4_n035", "v5_n035", "q125_v5", "q250_v5", "q300_v5")})
json.dump(RES, open(os.path.join(OUT, "resumen.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print("resumen.json %.0f kB" % (os.path.getsize(os.path.join(OUT, "resumen.json")) / 1024))
