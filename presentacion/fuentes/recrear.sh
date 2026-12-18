#!/bin/bash
# Ejecutar en una copia de la producción. Se conservan los originales de cámara y voz.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p trabajo entrega
PY=${PYTHON:-python3}
export PYTHONDONTWRITEBYTECODE=1
if [ "$(uname -s)" != Darwin ]; then export ENCODER=${ENCODER:-libx264}; fi
"$PY" fuentes/tiempo.py
"$PY" fuentes/sonido.py
for k in "${@:-1}"; do
 case "$k" in 1|2) ;; *) echo 'Elige 1 para HD o 2 para 4K.'; exit 2;; esac
 "$PY" fuentes/render.py "$k"
 "$PY" fuentes/validar.py "$k" pre unir final
 if [ "$k" = 1 ]; then "$PY" fuentes/libro.py; fi
done
"$PY" fuentes/reproductor.py
