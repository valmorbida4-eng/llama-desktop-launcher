#!/bin/bash
# Roda os 3 grupos de casos (romaneio, nota, nota ampliada) para um modelo no llama.cpp
cd "$(dirname "$0")"
for g in romaneio nota ampliada; do
  case $g in romaneio) E="";; nota) E="DOC=nota";; ampliada) E="DOC=nota AMPLIADA=1";; esac
  echo "##### $(date +%H:%M:%S) $MODELO $g"
  env MOTOR=llama $E node teste-visao.js
done
echo "##### FIM $(date +%H:%M:%S)"
