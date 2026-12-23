#!/usr/bin/env bash
# Refaz só o hospital + Hanói (qwen4-teste.mjs) num modelo da nuvem. Uso: bash run-qualidade.sh <rotulo> <provedor/modelo> <porta>
cd "$(dirname "$0")/$1" || exit 1
OC_MODEL="$2" PORT=$3 node ../opencode-proxy.mjs >> proxy.log 2>&1 & pid=$!
sleep 2
BASE=http://127.0.0.1:$3 MODEL="$2" ROTULO="$1" TENTATIVAS=2 node ../qwen4-teste.mjs > qualidade.log 2>&1
kill $pid; echo "$1 terminou"
