# -*- coding: utf-8 -*-
# Datos de la página sanjuan.html (se ejecuta desde 5_sanjuan_visor.py datos, con GR, a_ll, gj_ll, guardar, IB, M, SJ, DAT ya definidos)
import os, json, glob, numpy as np, rasterio
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point, Polygon
from pyproj import Transformer

Q = ["15", "40", "50", "100", "300", "720"]
CORR = {q: os.path.join(IB, q + "_f70", "post") for q in Q}                # lecho Fi 70 (recalibrado el 18/12); <q>_esc = Fi 40
F40 = {q: json.load(open(os.path.join(IB, q + "_esc", "post", "_resumen.json"), encoding="utf-8"))["frente_pk_km"] for q in Q if os.path.exists(os.path.join(IB, q + "_esc", "post", "_resumen.json"))}
F40.setdefault("40", json.load(open(os.path.join(IB, "cal_sat.json"), encoding="utf-8"))["corridas"]["calv2_fi40"]["frente_744h_km"])   # 40 m³/s con Fi 40: la corrida de calibración, estable desde el 15/12
Q = [q for q in Q if os.path.exists(os.path.join(CORR[q], "_resumen.json"))]
print("escenarios con post:", Q)
EJ = GR["eje"]; EE, NN, PP = np.array(EJ["E"]), np.array(EJ["N"]), np.array(EJ["pk"])
EJE = LineString(list(zip(EE, NN)))
def en_pk(pk_m): return float(np.interp(pk_m, PP, EE)), float(np.interp(pk_m, PP, NN))
def ll(x, y): lo, la = a_ll(x, y); return la, lo
PKC = np.load(os.path.join(M, "pk_celda.npy"), mmap_mode="r"); DE = np.load(os.path.join(M, "dist_eje.npy"), mmap_mode="r"); CB = np.load(os.path.join(M, "cobertura.npy"), mmap_mode="r")

# ------------------------------------------------------------------ hitos (puentes y diques sobre el cauce; PK reproyectados del estudio RSJ01 y de OpenStreetMap)
VIEJ = json.load(open(os.path.join(SJ, "MDE", "hitos.json"), encoding="utf-8"))
HITOS = [("Dique Ignacio de la Roza", "dique partidor (desde acá se larga el agua al río)", VIEJ["Dique partidor Ignacio de la Roza"]),
         ("Cruce de calle Salta (RP 17)", "cruce por el lecho (el puente de OSM mide 14 m) · Rivadavia – Chimbas", VIEJ["Puente calle Salta (RP 17)"]),
         ("Puente de Albardón (RN 40)", "puente · Chimbas – Albardón", VIEJ["Puente de Albardón (RN 40)"]),
         ("Puente calle Rodríguez", "puente · Albardón – Angaco", VIEJ["Puente calle Rodríguez (RP 99)"]),
         ("Puente Alto de Sierra (RP 1)", "puente · Santa Lucía – San Martín", VIEJ["Puente de Alto de Sierra (RP 1)"]),
         ("Puente RN 20 (Caucete)", "puente · Santa Lucía – Caucete", VIEJ["Puente RN 20 (Caucete)"]),
         ("Puente RP 241 (9 de Julio)", "puente", {"pk": 67000}), ("Puente RP 246 (25 de Mayo – Cochagual)", "puente", {"pk": 93200}),
         ("Tupelí", "localidad", {"pk": 95800}), ("Puente de Guanacache", "puente rural", {"pk": 142200}),
         ("Lagunas del Rosario", "humedal de Guanacache", {"pk": 161300}), ("Encón", "localidad · fin del modelo", {"pk": 234991})]
H = []
for nom, tipo, d in HITOS:
    x, y = (d["E"], d["N"]) if "E" in d and d.get("dist_eje_m", 999) < 120 else en_pk(d["pk"])
    H.append(dict(nombre=nom, tipo=tipo, pk=round(d["pk"] / 1000, 2), x=x, y=y, llegada=d["pk"] > 6500))
guardar("sj_hitos.geojson", [{"type": "Feature", "properties": {"nombre": h["nombre"], "pk": h["pk"]}, "geometry": {"type": "Point", "coordinates": list(a_ll(h["x"], h["y"]))}} for h in H])
k6 = np.searchsorted(PP, 3000)
guardar("sj_eje.geojson", [gj_ll(LineString(list(zip(EE[k6:], NN[k6:]))), {}, 10)])
guardar("sj_km.geojson", [{"type": "Feature", "properties": {"km": k}, "geometry": {"type": "Point", "coordinates": list(a_ll(*en_pk(k * 1000)))}} for k in range(10, int(PP[-1] / 1000), 10)])

# ------------------------------------------------------------------ localidades (para nombrar el frente)
tr = Transformer.from_crs(4326, 5344, always_xy=True)
EL = json.load(open(os.path.join(SJ, "OSM", "osm_expo_sj.json"), encoding="utf-8"))["elements"]
LUG = []
for x in EL:
    t = x.get("tags", {})
    if x["type"] == "node" and t.get("place") in ("city", "town", "village", "hamlet", "locality", "suburb") and t.get("name"):
        p = Point(tr.transform(x["lon"], x["lat"]))
        if EJE.distance(p) < 3500: LUG.append((EJE.project(p) / 1000, t["name"]))
LUG += [(h["pk"], h["nombre"]) for h in H]
def lugar_pk(pk):
    l = min(LUG, key=lambda l: abs(l[0] - pk)); d = l[0] - pk
    return l[1] if abs(d) <= 3 else ("%.0f km antes de %s" % (d, l[1]) if d > 0 else "%.0f km pasando %s" % (-d, l[1]))

# ------------------------------------------------------------------ tramos
ZON = [("chimbas", "Rivadavia · Chimbas · Albardón", "Gran San Juan, margen sur y norte", (6.5, 20)),
       ("angaco", "Angaco · Santa Lucía · Alto de Sierra", "chacras y puentes del este", (20, 40)),
       ("caucete", "Caucete · San Martín · 9 de Julio", "RN 20 y zona agrícola", (40, 70)),
       ("mayo", "25 de Mayo · Cochagual · Tupelí", "valle de Tulum sur", (70, 120)),
       ("encon", "Guanacache · Encón", "bañados y lagunas, poco poblado", (120, 236))]
def bbox_pk(a, b, pad=1500):
    k = (PP >= a * 1000) & (PP <= b * 1000); xs, ys = EE[k], NN[k]
    p = [ll(x_, y_) for x_, y_ in ((xs.min() - pad, ys.min() - pad), (xs.max() + pad, ys.max() + pad))]
    return [round(min(p[0][0], p[1][0]), 5), round(min(p[0][1], p[1][1]), 5), round(max(p[0][0], p[1][0]), 5), round(max(p[0][1], p[1][1]), 5)]

def leer(q):
    with rasterio.open(os.path.join(CORR[q], "hmax_20m.tif")) as s: h = s.read(1); T = s.transform
    with rasterio.open(os.path.join(CORR[q], "vmax_20m.tif")) as s: v = s.read(1)
    with rasterio.open(os.path.join(CORR[q], "peligro_20m.tif")) as s: c = s.read(1)
    ii, jj = np.nonzero(h > 0.05); x = T.c + (jj + 0.5) * T.a; y = T.f + (ii + 0.5) * T.e
    ri = np.clip(((GR["Y1"] - y) / GR["res"]).astype(int), 0, GR["ny"] - 1); rj = np.clip(((x - GR["X0"]) / GR["res"]).astype(int), 0, GR["nx"] - 1)
    return dict(h=h[ii, jj], v=np.maximum(v[ii, jj], 0), c=c[ii, jj], pk=np.asarray(PKC[ri, rj]) / 1000, de=np.asarray(DE[ri, rj]), cb=np.asarray(CB[ri, rj]), a=abs(T.a * T.e) / 1e6)

ESC = {}
for q in Q:
    Rr = json.load(open(os.path.join(CORR[q], "_resumen.json"), encoding="utf-8")); D = leer(q)
    gk = {int(k): v for k, v in Rr["llegada_h_por_pk"].items()}; gks = np.array(sorted(gk))
    def llegada(pk):
        if not len(gks): return None
        k = gks[np.argmin(abs(gks - pk))]; return gk[k]
    hit = {}
    for h in H:
        m = (abs(D["pk"] - h["pk"]) <= 0.15) & (D["de"] <= 200)
        hit[h["nombre"]] = dict(h=round(float(np.percentile(D["h"][m], 90)), 2), v=round(float(np.percentile(D["v"][m], 90)), 1), peligro=int(D["c"][m].max()),
                               llegada_h=llegada(h["pk"])) if m.sum() >= 3 else dict(h=0, v=0, peligro=0, llegada_h=None)
    vias = Rr.get("vias", []); edif = Rr.get("edificios", [])
    zon = {}
    for zid, _, _, (a, b) in ZON:
        m = (D["pk"] >= a) & (D["pk"] < b)
        vz = [v for v in vias if a <= v["pk"] < b]; ez = [e for e in edif if a <= e["pk"] < b]
        zon[zid] = dict(alcanza=bool(m.sum() > 10), area_km2=round(float(m.sum() * D["a"]), 3), area_30_km2=round(float((m & (D["h"] > 0.3)).sum() * D["a"]), 3),
                        h_max=round(float(np.percentile(D["h"][m], 99.5)), 2) if m.any() else 0, vias_km=round(sum(v["m_agua"] for v in vz) / 1000, 2),
                        edificios_con_agua=sum(e["con_agua"] for e in ez), cultivos_ha=round(float((m & (D["cb"] == 40)).sum() * D["a"] * 100), 1),
                        vias=[[v["via"] + (" (" + v["lugar"] + ")" if v.get("lugar") else ""), v["m_agua"], v["h_max"]] for v in vz[:8]],
                        cruces=[dict(nombre=h["nombre"], **hit[h["nombre"]]) for h in H if a <= h["pk"] < b])
    fr = Rr["frente_pk_km"]
    ESC[q] = dict(frente_km=round(fr, 1) if fr else None, frente_max_km=round(max(F40[q], fr), 1) if q in F40 and fr else None, frente_lugar=lugar_pk(fr) if fr else None, horas=Rr["hora"], area_km2=round(Rr["area_mojada_km2"], 2),
                  area_30_km2=round(Rr["area_30_km2"], 2), vias_km_agua=Rr.get("vias_km_agua", 0), edificios_con_agua=Rr.get("edificios_con_agua", 0), cultivos_ha=Rr["cultivos_ha"], peligro_km2={k: round(v, 3) for k, v in Rr["peligro_km2"].items()}, hitos=hit, zonas=zon)
    # vías: sólo los tramos con agua, en lat/lon
    fv = []
    gj = json.load(open(os.path.join(CORR[q], "vias.geojson"), encoding="utf-8")) if os.path.exists(os.path.join(CORR[q], "vias.geojson")) else {"features": []}
    for f in gj["features"]:
        p = f["properties"]; c = f["geometry"]["coordinates"]; hs = p["h_seg"]
        run = []
        for k in range(len(c) + 1):
            if k < len(c) and hs[k] > 0.05: run.append(k); continue
            if len(run) >= 1:
                ks = list(range(max(run[0] - 1, 0), min(run[-1] + 2, len(c))))
                if len(ks) >= 2:
                    fv.append({"type": "Feature", "properties": dict(via=p["via"], lugar=p.get("lugar"), m_agua=p["m_agua"], h_max=p["h_max"], peligro=p["peligro"], pk=p["pk"], h=round(max(hs[i] for i in run), 2)),
                               "geometry": {"type": "LineString", "coordinates": [[round(v_, 6) for v_ in a_ll(*c[i])] for i in ks]}})
            run = []
    guardar("sj_vias_%s.geojson" % q, fv)
    if False: guardar("sj_edificios_%s.geojson" % q, [{"type": "Feature", "properties": dict(lugar=e.get("lugar"), con_agua=e["con_agua"], h=e["h"], dist_m=e["dist_m"]),
                                              "geometry": {"type": "Point", "coordinates": [round(v_, 6) for v_ in a_ll(e["x"], e["y"])]}} for e in edif if e["con_agua"]])

# ------------------------------------------------------------------ satélite y calibración
CS = json.load(open(os.path.join(IB, "cal_sat.json"), encoding="utf-8"))
QR = {"20261105": "sin agua al río", "20261127": "15 m³/s", "20261205": "25 m³/s", "20261215": "40 m³/s (dato del 8/12)"}
def agua_km2(f):
    with rasterio.open(os.path.join(SJ, "SAT", "S2", "agua_%s.tif" % f)) as s: W = s.read(1) == 1; return W.sum() * 100 / 1e6
SAT = dict(fechas=[dict(fecha=f, q_rio=QR[f], frente_km=CS["fechas"].get(f, {}).get("frente_sat_km"), agua_km2=round(CS["fechas"][f]["agua_sat_km2"] if f in CS["fechas"] else 0, 2)) for f in FECHAS],
           cortinas=[["20261105", "20261127"], ["20261127", "20261215"], ["20261105", "20261215"]],
           texto="El 5/11 el cauce aguas abajo de Ignacio de la Roza estaba seco. El 27/11, con 15 m³/s, el satélite ve el agua hasta el km 15. "
                 "El 5/12, hasta el km 15,5: el brazo es angosto y con la detección anterior (umbral fijo) se cortaba en el km 10,5. "
                 "El 15/12 el agua llega hasta el km 18,5, a pocos metros del puente de Albardón, al que llegó el 17/12.")
corr = []
for nom, c in CS["corridas"].items():
    corr.append(dict(nombre="Fi %g mm/h" % c["fi"] + (" · pérdida inicial 1.500 mm" if "ia1500" in nom else ""), id=nom, elegida=nom == "calv2_fi70",
                     frente={f: {"km": v["frente_mod_km"]} for f, v in c["fechas"].items()}, frente_1712=c["frente_744h_km"], fi=c["fi"]))
corr.sort(key=lambda c: (-c["fi"], c["id"]))
el = CS["corridas"]["calv2_fi70"]["fechas"]["20261215"]
CAL = dict(texto="El cauce del San Juan aguas abajo de los partidores es grava seca: el agua que se larga se infiltra mientras avanza, y por eso tardó un mes en llegar a Albardón. "
                 "Calibramos la infiltración del lecho comparando el frente del modelo, con las erogaciones reales día por día, contra el que vio Sentinel-2 y contra la llegada al puente de Albardón.",
           fechas=list(CS["fechas"].keys()), obs={f: v["frente_sat_km"] for f, v in CS["fechas"].items()}, corridas=corr,
           nota_5dic="Con 70 mm/h el modelo queda corto al principio (3,5 km el 27/11) y acierta cuando el caudal sube a 40 m³/s.",
           elegida=dict(sat_mojada=el["sat_mojada"], mod_vista=el["mod_vista"]),
           conclusion="El 18/12 se repitió la calibración con las erogaciones publicadas, que llegan a 40 m³/s (antes se usaban 22). Ningún valor único ajusta todo el mes: con 40 mm/h el modelo acierta el 27/11 (km 15,5 contra 15,0) "
                      "pero el 15/12 se pasa 6,5 km; con 70 mm/h queda corto el 27/11 y se acerca el 15/12 (km 18,0 contra 18,5) y el 17/12 (a unos 600 m del puente de Albardón). Los escenarios usan 70 mm/h, que es lo que mejor representa diciembre. "
                      "La diferencia pesa mucho en los caudales altos. Si el lecho absorbe 40 mm/h, el agua llega bastante más lejos: " + "; ".join("con %s m³/s, al km %.0f en vez del %.0f" % (q, F40[q], ESC[q]["frente_km"] + 1e-6) for q in ("50", "100", "300") if q in F40) + ". Por eso la tabla de Impacto da los dos valores.",
           capa="sj_cal_prof")

# ------------------------------------------------------------------ HEC-RAS (si está)
fh = os.path.join(SJ, "HECRAS_EXT", "contraste.json")
HR = json.load(open(fh, encoding="utf-8")) if os.path.exists(fh) else None

TXT = {
 "chimbas": "Es el tramo donde está el agua. Con 40 m³/s corre por el lecho y se estabiliza a unos 600 m del puente de Albardón; desde 50 m³/s lo pasa. "
            "El cruce de calle Salta (RP 17) va casi a nivel del lecho (en OpenStreetMap el puente mide 14 m): el modelo pone agua sobre la calzada con 40 m³/s, y la prensa informó que el agua cruzó calle Salta. "
            "Con 720 m³/s el agua entra por un bajo al barrio junto a la Costanera de Rivadavia (Villa Obrera – Villa Pueyrredón): el terreno de 30 m no muestra la defensa de la Costanera, así que hay que verificarlo en el terreno antes de leerlo como un riesgo.",
 "angaco": "Con 50 m³/s el agua apenas entra al tramo; si el lecho absorbe menos, llega al puente de calle Rodríguez. Con 100 m³/s pasa ese puente y corta huellas de La Cañada. Con 300 m³/s cruza el puente de Alto de Sierra (RP 1) y corta caminos rurales con más de dos metros de agua.",
 "caucete": "Con 100 m³/s el agua no llega, salvo que el lecho absorba menos: en ese caso llega a la altura de Caucete en unos 20 días. Con 300 m³/s pasa bajo el puente de la RN 20 con unos 1,5 m de profundidad y ocupa 16 ha de cultivos; con 720 m³/s también hay agua sobre la RN 20 en Villa Independencia.",
 "mayo": "Sólo llegan los escenarios de 300 y 720 m³/s. Con 720 m³/s el río se abre sobre las chacras de 25 de Mayo, Tupelí y Cochagual (más de 500 ha de cultivos) y corta la RP 246, la RP 230 y calles rurales.",
 "encon": "Bañados y lagunas de Guanacache, casi sin población. A los 10 días, con 300 m³/s el frente está en el km 126 (o cerca del 217 si el lecho absorbe menos) y con 720 m³/s, a menos de 2 km de Encón."}
R = dict(Q=Q, q_inicial="40" if "40" in Q else Q[0],
         q_nota={"15": "noviembre", "40": "dato del 8/12", "50": "suba posible", "100": "Ullum lleno", "300": "extraordinario", "720": "100 años"},
         q_desc={"15": "Lo que se largó al río del 23/11 al 2/12.", "40": "El último valor publicado (Hidráulica, 8/12).",
                 "50": "Una suba posible si Hidráulica abre más los diques.", "100": "Ullum lleno dejando pasar el deshielo: el pronóstico de diciembre (186 m³/s) menos lo que toman los canales.",
                 "300": "Deshielo extraordinario con los diques llenos.", "720": "Crecida de 100 años por el vertedero de Ullum (Madcur), los tres diques llenos."},
         relato="Desde el 16/11 se larga agua al río aguas abajo del dique Ignacio de la Roza: 10 m³/s, 15 desde el 23/11, 20 el 2/12 y, sumando 5 por día el 6, 7 y 8/12, 40 m³/s. "
                "El lecho seco se traga buena parte: el agua avanzó despacio, cruzó la calle Salta y el 17/12 llegó al puente de Albardón, la primera vez en 10 a 15 años. "
                "Ullum no vierte: el deshielo se guarda en los diques, que se espera que se llenen en febrero o marzo.",
         compone="<b>40 m³/s es el último dato publicado</b> (Hidráulica, 8/12); no hay uno de hoy. Es sólo lo que se larga al río desde Ignacio de la Roza: "
                 "lo que traen Los Patos, el Calingasta y el Castaño queda antes en Caracoles, Punta Negra y Ullum. El 9/12 pasaban unos 300 m³/s entre Caracoles y Punta Negra y unos 90 entre Punta Negra y Ullum.",
         sat_impacto="20261215", bbox=bbox_pk(3, 236, 3000), bbox_frente=bbox_pk(5, 22, 800),
         zonas=[dict(id=z, nombre=n, sub=s_, pk=[a, b], bbox=bbox_pk(a, b), texto=TXT[z]) for z, n, s_, (a, b) in ZON],
         hitos=[dict(nombre=h["nombre"], tipo=h["tipo"], pk=h["pk"], llegada=h["llegada"]) for h in H],
         escenarios=ESC, satelite=SAT, calibracion=CAL, hecras=HR,
         erogaciones=[["16/11", "Ignacio de la Roza empieza a largar 10 m³/s al río."], ["23/11", "Sube a 15 m³/s."], ["2/12", "Sube de 15 a 20 m³/s; Hidráulica anuncia más aumentos."], ["4/12", "Punta Negra pasa de 45 a 60 m³/s hacia Ullum; se corta calle Las Moras (aguas arriba del modelo)."], ["6 al 8/12", "Sube 5 m³/s por día: de 25 a 40 m³/s en calle Salta (Ginestar). Es el último valor publicado."],
                      
                      ["~14/12", "El agua cruza el puente de calle Salta."], ["17/12", "El agua llega al puente de Albardón (RN 40)."]],
         fuentes="Fuentes: Diario Huarpe (23/11, 28/11 y 4/12), Diario El Zonda (diciembre), 0264 Noticias y Tiempo de San Juan (17/12), EPSE (capacidad del vertedero de Ullum: 2.560 m³/s). "
                 "Caudales de diseño por el vertedero: tesis de Madcur (Tr 100: 718 m³/s).",
         metodo="""<h3>Modelos</h3><p>Iber 3.4 (IberPlus, GPU), malla de 20 m, desde el antiguo partidor (km 6,5, aguas abajo de Ignacio de la Roza) hasta Encón (km 235).
 Rugosidad por cobertura (ESA WorldCover) y lecho de grava 0,035. Infiltración lineal en el lecho calibrada con Sentinel-2: 70 mm/h y 50 mm de pérdida inicial; fuera del lecho 10 mm/h.
 Caudales sostenidos de 15 a 720 m³/s, de 10 a 30 días según el caudal. Control con HEC-RAS 7.0 2D (malla de 30 m) con 300 m³/s sin infiltración.</p>
 <h3>Terreno</h3><p>Copernicus GLO-30 a 15 m, sin edificios ni arboledas (filtro de objetos elevados), con hojas del IGN de 5 m donde hay (Cochagual – 25 de Mayo). Cauce grabado 30 m a lo largo del eje de OpenStreetMap y lecho bajado donde el satélite ve agua.</p>
 <h3>Satélite</h3><p>Sentinel-2 L2A (Copernicus, vía Earth Search de AWS) del 5/11, 27/11, 5/12 y 15/12/2026. Agua: MNDWI &gt; 0 (píxel con más de la mitad de agua), más los brazos angostos conectados con NDWI &gt; 0 (10 m; aguas abajo de Ullum el agua es clara), sin nubes (SCL), a no más de 5 m sobre el lecho y sólo lo conectado al cauce. Frente: último tramo de 250 m con agua continua, con huecos de hasta 500 m.</p>
 <h3>Impacto</h3><p>Vías y construcciones de OpenStreetMap; cultivos de ESA WorldCover 2021. Peligrosidad ARR 2019 (H1 a H6). Los puentes se cuentan secos: no se verifica el gálibo.</p>
 <h3>Limitaciones</h3><p class="nota">Ni el terreno de 30 m ni el modelo tienen las defensas, terraplenes ni el canal del Norte: dicen hasta dónde llega el agua, no si una defensa resiste. Calle Las Moras y el tramo Ullum – Ignacio de la Roza quedan aguas arriba del modelo.
 La infiltración se calibró con 10 a 40 m³/s sobre lecho seco; con lecho mojado y caudales mayores el agua avanza más rápido. El dato de 40 m³/s se informó para calle Salta (km 14) y el modelo lo pone en el km 6,5; además, la misma fuente habló el 8/12 de 5 m³/s en calle Salta, así que el caudal real del río es incierto. Los caudales mayores a 40 m³/s son escenarios, no pronósticos: dependen de cómo operen los diques.
 En el valle de Tulum el mapeo de construcciones en OpenStreetMap es incompleto.</p>
 <h3>Autoría</h3><p class="nota">DAMS S.R.L. · San Juan, Argentina · info@dams.com.ar · diciembre de 2026. Contiene datos modificados de Copernicus Sentinel 2026. © colaboradores de OpenStreetMap (ODbL).</p>""")
json.dump(R, open(os.path.join(DAT, "sj_resumen.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("sj_resumen.json · %.0f kB" % (os.path.getsize(os.path.join(DAT, "sj_resumen.json")) / 1024))
