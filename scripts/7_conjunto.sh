#!/bin/bash
# Pasa el modelo conjunto al visor: fusión, rásters, datos y teselas. Cada etapa en paralelo.
cd /e/DAMS/RIO_LOS_PATOS/WEB/scripts; export PYTHONIOENCODING=utf-8 PYTHONWARNINGS=ignore; L=/e/DAMS/RIO_LOS_PATOS/CONJUNTO/log_visor; mkdir -p $L
for q in 125 200 250 300 600; do python ../../CONJUNTO/fusion.py $q > $L/fus_$q.txt 2>&1 & done; wait; cat $L/fus_*.txt
for q in 125 200 250 300 600; do python 1_rasters_color.py prof_$q peli_$q cal_prof_$q cal_peli_$q > $L/ras_$q.txt 2>&1 & done
python 2_datos_visor.py > $L/datos.txt 2>&1 & python 4_calingasta_visor.py > $L/cal.txt 2>&1 & wait
tail -qn 1 $L/ras_*.txt; tail -n 3 $L/datos.txt; grep "camino:" $L/cal.txt
