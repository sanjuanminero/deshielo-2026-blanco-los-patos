@echo off
rem Visor web - paso 3: teselas XYZ (PNG) de cada raster coloreado de WEB_BUILD -> WEB\teselas\<capa>\{z}\{x}\{y}.png
rem Modelo (15 m): zoom 9 a 15. Rio Calingasta (10 m, cauce angosto): zoom 9 a 16. Sentinel-2 (10 m): zoom 9 a 14. Comparacion (10 m): zoom 9 a 15.
call "C:\Program Files\QGIS 3.44.14\bin\o4w_env.bat"
set B=E:\DAMS\RIO_LOS_PATOS
for %%C in (prof_125 prof_200 prof_250 prof_300 prof_600 prof_hecras_200 prof_hecras_600 peli_125 peli_200 peli_250 peli_300 peli_600 comp_rev1_200 comp_rev2_200 comp_rev2_125 comp_dic_200 comp_dic_300 comp_dic_600) do (
  if not exist "%B%\WEB\teselas\%%C" python -m osgeo_utils.gdal2tiles --xyz -z 9-15 -r near --exclude --webviewer=none --processes=8 -q "%B%\WEB_BUILD\%%C.tif" "%B%\WEB\teselas\%%C"
  echo %%C listo
)
for %%C in (cal_prof_125 cal_prof_200 cal_prof_250 cal_prof_300 cal_prof_600 cal_prof_d025 cal_prof_d100 cal_peli_125 cal_peli_200 cal_peli_250 cal_peli_300 cal_peli_600 cal_peli_d025 cal_peli_d100 cal_prof_hecras_600) do (
  if not exist "%B%\WEB\teselas\%%C" python -m osgeo_utils.gdal2tiles --xyz -z 9-16 -r near --exclude --webviewer=none --processes=8 -q "%B%\WEB_BUILD\%%C.tif" "%B%\WEB\teselas\%%C"
  echo %%C listo
)
for %%C in (s2_20260502 s2_20261108 s2_20261113 s2_20261208 s2_20261215) do (
  if not exist "%B%\WEB\teselas\%%C" python -m osgeo_utils.gdal2tiles --xyz -z 9-14 -r average --exclude --webviewer=none --processes=8 -q "%B%\WEB_BUILD\%%C.tif" "%B%\WEB\teselas\%%C"
  echo %%C listo
)
