# Deshielo 2026 · Río San Juan

Visor web de la modelación hidráulica del deshielo de noviembre y diciembre de 2026 en los ríos Blanco, de los Patos y Calingasta (departamento Calingasta,
San Juan, Argentina): el Blanco y Los Patos desde el campamento Sombreros hasta La Junta con el Castaño, donde nace el río San Juan, y el
río Calingasta desde la quebrada de La Totora hasta la villa de Calingasta, con el camino de acceso a Los Azules.

**Ver el visor:** https://sanjuanminero.github.io/deshielo-rio-san-juan/ (un solo link; el selector de arriba cambia entre los ríos de la cordillera y el río San Juan de Ullum a Encón).

## Qué muestra

| Pestaña | Contenido |
|---|---|
| **Impacto** | Qué toca el río con 125, 200, 250, 300 y 600 m³/s sostenidos en **Barreal**, **Calingasta**, Tamberías–Los Pioneros, el **camino a El Pachón** y el **camino a Los Azules** (río Calingasta): calles y rutas con agua encima (por profundidad), construcciones con agua alrededor, cultivos con agua, distancia del agua a la defensa del Matadero y al parador de calle San Martín. |
| **Escenarios** | Profundidad y peligrosidad (ARR 2019, H1–H6) de cada caudal; HEC-RAS contra Iber con 200 y 600 m³/s; río Calingasta con los mismos caudales y los deshielos de 25 y 100 años; sitios de control; tiempo de llegada del aumento. |
| **Satélite** | Agua detectada con Sentinel-2 en 15 fechas (nov-2024 a 15/12/2026); cortina antes/después (Sentinel-2 y alta resolución histórica de Barreal 2014, 2020 y 2025); cuánto se acercó el agua a Barreal día por día; qué tocaba el agua el 13/11. |
| **Calibración** | Modelo contra satélite del 13/11 (calibración) y del 8/12 y 15/12 (comprobación con el pico de diciembre): mapa de coincidencias, porcentaje del agua observada que moja el modelo y CSI por tramo, revisión 1 contra revisión 2 (lecho recalibrado con los brazos que ve el satélite); comprobación del río Calingasta. |
| **Método** | Modelos, terreno, satélite, limitaciones y fuentes. |

## Resultados principales

- El agua visible pasó de 19 km² el 8/11 a **37 km² el 13/11/2026** (casi tres veces más que el mismo día de 2024).
- En Barreal el brazo principal se corrió hacia el pueblo: del agua a la calle San Martín había **260 m el 5/11 y 50 m el 13/11**.
- La recalibración con el satélite llevó el modelo de mojar el 64 % del agua observada al **94 %**.
- Con 200 m³/s sostenidos: 40 km² con agua, 34 km de camino a El Pachón con agua encima, el agua al pie de la defensa del Matadero
  con 0,5 m de profundidad; los pueblos quedan fuera del agua y el campamento Sombreros queda seco.
- **Pico de diciembre:** Hidráulica midió 600 m³/s en La Plateada el 7/12, el doble del escenario mayor. El 8/12 el satélite vio
  47 km² de agua; el modelo con 300 m³/s contiene el 77 % (95 % el 13/11): entre Las Juntas y Villa Pituil, entre Sorocayense y Tamberías
  y entre La Isla y La Junta el río fue más ancho que los escenarios de 125 a 300 m³/s, y el agua llegó a 95 m de la costanera de Tamberías.
  El 15/12 el río había bajado a 30 km².
- **600 m³/s (pico del 7/12):** 55 km² con agua en Blanco y Los Patos; 39 km de camino a El Pachón con agua encima; el campamento
  Sombreros sigue seco. El modelo contiene el 85 % del agua que vio el satélite el 8/12.
- **Río Calingasta y camino a Los Azules:** con el pico de diciembre (82 m³/s en la junta con Los Patos) el camino tiene 28 km con agua
  encima entre la villa y el km 76, 21 km con más de 30 cm; la huella va por el fondo del valle y en muchos tramos dentro del lecho.
  En la villa el agua queda en el lecho de grava (calibrado con el satélite del 8/12, que no vio agua en el pueblo).

- **Caudales sumados:** La Plateada (río Blanco + Los Patos alto) y el río Calingasta corren en un solo modelo desde Calingasta hasta La Junta.
  El Castaño entra donde termina el modelo y no está incluido. Al apoyarse en un aforo se ven los caudales publicados de los últimos 20 días.

## Río San Juan, de Ullum a Encón (`sanjuan.html`)

Segunda página del visor (selector arriba a la derecha): el río San Juan aguas abajo del dique Ignacio de la Roza hasta Encón (235 km),
con las erogaciones de noviembre y diciembre de 2026 y escenarios de suba de 15, 40, 50, 100, 300 y 720 m³/s sostenidos.

- Desde el 16/11 se larga agua al río (10 m³/s, 15 desde el 23/11, 20 el 2/12 y 40 el 8/12, último dato publicado). El lecho de grava seca
  se traga buena parte: el agua llegó al puente de Albardón el 17/12, la primera vez en 10 a 15 años.
- La infiltración del lecho se calibró con Sentinel-2 (27/11, 5/12 y 15/12) y las erogaciones publicadas. Ningún valor único ajusta todo
  el mes: 40 mm/h acierta el 27/11 pero se pasa 6,5 km el 15/12; **70 mm/h** (el elegido) queda 3,5 km corto el 27/11 y se acerca el 15/12.
- Hasta dónde llega el agua (70 mm/h, y entre paréntesis con 40 mm/h): 15 m³/s, km 11 (15); 40 m³/s, km 18 (25); 50 m³/s, km 20 (29);
  100 m³/s, km 31 (50); 300 m³/s, km 126 (217) a los 10 días; 720 m³/s (crecida de 100 años por el vertedero), cerca de Encón.
- HEC-RAS 2D contra Iber con 300 m³/s sin infiltración (km 6,5 a 55): las manchas coinciden en un 82 % y la profundidad difiere 2 cm en la mediana.
- Con 720 m³/s el modelo mete agua en un barrio junto a la Costanera de Rivadavia por un bajo: el terreno de 30 m no tiene la defensa
  de la Costanera y hay que verificarlo en el terreno.

## Estructura

```
index.html                   página única con el selector de río; carga patos.html o sanjuan.html
patos.html, sanjuan.html     visor (Leaflet 1.9.4, sin compilación): Calingasta (cordillera) y Ullum → Encón (valle)
css/, js/
datos/                       GeoJSON (WGS84) y resumen.json con todas las cifras
teselas/<capa>/{z}/{x}/{y}   teselas PNG: profundidad, peligrosidad, Sentinel-2 y comparación modelo–satélite
scripts/                     cómo se generó todo a partir de los resultados de Iber, HEC-RAS y Sentinel-2
```

Para verlo en una computadora sin publicarlo: `python -m http.server` en esta carpeta y abrir <http://localhost:8000>.

## Fuentes y licencias

- Modelación, análisis y textos: © 2026 DAMS S.R.L. (San Juan, Argentina) · informe DAMS-2026-INF-LPA01 Rev. 2.
- Río San Juan: erogaciones según Diario Huarpe, Diario El Zonda, 0264 Noticias y Tiempo de San Juan; vertedero de Ullum según EPSE; crecida de 100 años según la tesis de Madcur; hojas del IGN de 5 m (MDE-Ar).
- Contiene datos modificados de Copernicus Sentinel 2024–2026 (ESA), obtenidos de Earth Search (Element 84, AWS).
- Vías y construcciones: © colaboradores de OpenStreetMap, licencia ODbL.
- Coberturas: ESA WorldCover 2021 (CC BY 4.0).
- Imagen de fondo y alta resolución histórica: Esri World Imagery y World Imagery Wayback (se cargan en vivo desde Esri).
- Terreno: vuelos DAMS 2020–2025, relevamientos topográficos de 2021 y Copernicus GLO-30.
