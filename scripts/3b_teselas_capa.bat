@echo off
rem Teselas de capas sueltas: 3b_teselas_capa.bat <zoom> <remuestreo> capa [capa ...]   (rehace la carpeta de cada capa)
call "C:\Program Files\QGIS 3.44.14\bin\o4w_env.bat"
set B=E:\DAMS\RIO_LOS_PATOS
set Z=%1
set R=%2
shift
shift
:otra
if "%1"=="" goto fin
if exist "%B%\WEB\teselas\%1" rmdir /s /q "%B%\WEB\teselas\%1"
python -m osgeo_utils.gdal2tiles --xyz -z %Z% -r %R% --exclude --webviewer=none --processes=8 -q "%B%\WEB_BUILD\%1.tif" "%B%\WEB\teselas\%1"
echo %1 listo
shift
goto otra
:fin
