#!/bin/sh
# Python do PolyStrata usado pelo launcher. Abrem com o servidor do poly.18: as configuracoes com "poly18" no
# nome (o 0.1.83 nao conhece o Mistral 5 Nano) e, desde 30/12/2026, as que usam o motor novo-poly17 ou o
# vocabulario tok-inkling (o 0.1.83 nao passa imagens a esses motores). As outras seguem no servidor de sempre.
# Desfazer: cp python.antes-visao python (e voltar os JSON de bateria-031/visao/bak-json-20261230151822)
P=~/.local/share/polystrata; c=; n=
for a in "$@"; do [ "$n" = 1 ] && c=$a; n=; [ "$a" = --config ] && n=1; done
novo=
case " $* " in *poly18*) novo=1; export STRATA_POLY_MIRROR=0 ;; esac
[ -z "$novo" ] && [ -n "$c" ] && [ -f "$c" ] && grep -qE 'polystrata/(novo-poly17/x|tok-inkling)/' "$c" && novo=1
if [ -n "$novo" ]; then
  export LD_LIBRARY_PATH=$P/base-0.1.83/engine${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}
  case "$c" in ''|/*) ;; *) echo "configuracao com caminho relativo: $c" >&2 ;; esac
  cd $P/novo-poly18/fonte/terminal || exit 1
fi
exec ~/.local/share/strata/components/control/0.1.83/python/bin/python "$@"
