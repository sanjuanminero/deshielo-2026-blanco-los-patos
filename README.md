# Deshielo de noviembre y diciembre de 2026 · ríos Blanco y de los Patos (San Juan)

Visor web de la modelación hidráulica del deshielo de noviembre y diciembre de 2026 en los ríos Blanco y de los Patos (departamento Calingasta,
San Juan, Argentina), desde el campamento Sombreros hasta La Junta con el Castaño, donde nace el río San Juan.

**Ver el visor:** se publica con GitHub Pages desde esta misma rama (`index.html` en la raíz).

## Qué muestra

| Pestaña | Contenido |
|---|---|
| **Impacto** | Qué toca el río con 125, 200, 250 y 300 m³/s sostenidos en **Barreal**, **Calingasta**, Tamberías–Los Pioneros y el **camino a El Pachón**: calles y rutas con agua encima (por profundidad), construcciones a menos de 50 m del agua, cultivos con agua, distancia del agua a la defensa del Matadero y al parador de calle San Martín. |
| **Escenarios** | Profundidad y peligrosidad (ARR 2019, H1–H6) de cada caudal; HEC-RAS contra Iber con 200 m³/s; sitios de control; tiempo de llegada del aumento. |
| **Satélite** | Agua detectada con Sentinel-2 en 15 fechas (nov-2024 a 15/12/2026); cortina antes/después (Sentinel-2 y alta resolución histórica de Barreal 2014, 2020 y 2025); cuánto se acercó el agua a Barreal día por día; qué tocaba el agua el 13/11. |
| **Calibración** | Modelo contra satélite del 13/11 (calibración) y del 8/12 y 15/12 (comprobación con el pico de diciembre): mapa de coincidencias, porcentaje del agua observada que moja el modelo y CSI por tramo, revisión 1 contra revisión 2 (lecho recalibrado con los brazos que ve el satélite). |
| **Método** | Modelos, terreno, satélite, limitaciones y fuentes. |

## Resultados principales

- El agua visible pasó de 10 km² el 8/11 a **24 km² el 13/11/2026** (cuatro veces más que el mismo día de 2024).
- En Barreal el brazo principal se corrió hacia el pueblo: del agua a la calle San Martín había **580 m el 5/11 y 60 m el 13/11**.
- La recalibración con el satélite llevó el modelo de mojar el 71 % del agua observada al **97 %**.
- Con 200 m³/s sostenidos: 40 km² con agua, 34 km de camino a El Pachón con agua encima, el agua al pie de la defensa del Matadero
  con 0,5 m de profundidad; los pueblos quedan fuera del agua y el campamento Sombreros queda seco.
- **Pico de diciembre:** Hidráulica midió 600 m³/s en La Plateada el 7/12, el doble del escenario mayor. El 8/12 el satélite vio
  35 km² de agua; el modelo con 300 m³/s contiene el 81 % (97 % el 13/11): en La Isla, Hilario y Sorocayense el río fue más ancho
  que todos los escenarios, y el agua llegó a 98 m de la costanera de Tamberías. El 15/12 el río había bajado a 19 km².

## Estructura

```
index.html, css/, js/        visor (Leaflet 1.9.4, sin compilación)
datos/                       GeoJSON (WGS84) y resumen.json con todas las cifras
teselas/<capa>/{z}/{x}/{y}   teselas PNG: profundidad, peligrosidad, Sentinel-2 y comparación modelo–satélite
scripts/                     cómo se generó todo a partir de los resultados de Iber, HEC-RAS y Sentinel-2
```

Para verlo en una computadora sin publicarlo: `python -m http.server` en esta carpeta y abrir <http://localhost:8000>.

## Fuentes y licencias

- Modelación, análisis y textos: © 2026 DAMS S.R.L. (San Juan, Argentina) · informe DAMS-2026-INF-LPA01 Rev. 2.
- Contiene datos modificados de Copernicus Sentinel 2024–2026 (ESA), obtenidos de Earth Search (Element 84, AWS).
- Vías y construcciones: © colaboradores de OpenStreetMap, licencia ODbL.
- Coberturas: ESA WorldCover 2021 (CC BY 4.0).
- Imagen de fondo y alta resolución histórica: Esri World Imagery y World Imagery Wayback (se cargan en vivo desde Esri).
- Terreno: vuelos DAMS 2020–2025, relevamientos topográficos de 2021 y Copernicus GLO-30.
