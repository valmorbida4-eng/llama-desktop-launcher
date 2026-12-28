#!/bin/sh
# Python do PolyStrata usado pelo launcher. Configuracao com "poly18" no nome abre com o servidor do
# poly.18 (o 0.1.83 nao conhece o Mistral 5 Nano); as outras seguem no servidor de sempre.
# Desfazer: rm -r .venv && mv .venv.antes-20261228 .venv
case " $* " in
  *poly18*) export STRATA_POLY_MIRROR=0 LD_LIBRARY_PATH=$HOME/.local/share/polystrata/base-0.1.83/engine${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}; cd $HOME/.local/share/polystrata/novo-poly18/fonte/terminal || exit 1 ;;
esac
exec $HOME/.local/share/strata/components/control/0.1.83/python/bin/python "$@"
