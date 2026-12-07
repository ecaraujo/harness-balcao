#!/usr/bin/env bash
set -u

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd -P)
ROOT=$(cd "$SCRIPT_DIR/../../.." && pwd -P)
EXEMPLOS="$ROOT/scripts/gates/exemplos"
VARIACOES="$ROOT/scripts/gates/variacoes"
ORIGEM=$EXEMPLOS
FILTRO=""
if [ "$#" -gt 1 ]; then
  echo 'Uso: npm run gates:exemplos [-- --variacoes|G11|nome-da-pasta]' >&2
  exit 2
fi
if [ "$#" -eq 1 ]; then
  if [ "$1" = '--variacoes' ]; then ORIGEM=$VARIACOES; else FILTRO=$1; fi
fi

cd "$ROOT" || exit 2
if [ -n "$(git status --porcelain)" ]; then
  echo 'O repositorio precisa estar com git status limpo.' >&2
  exit 2
fi

CRIADOS=""
PASTAS=""
PACOTES=""
PATCH_ATUAL=""
LIMPEZA=0
limpar() {
  local p
  if [ -n "$PATCH_ATUAL" ]; then
    git apply --reverse "$PATCH_ATUAL" 2>/dev/null || true
    PATCH_ATUAL=""
  fi
  if [ -n "$PACOTES" ]; then
    while IFS= read -r p; do
      [ -n "$p" ] && git checkout -q -- "$p" 2>/dev/null || true
    done <<EOF
$PACOTES
EOF
    PACOTES=""
  fi
  if [ -n "$CRIADOS" ]; then
    while IFS= read -r p; do [ -n "$p" ] && rm -f -- "$p"; done <<EOF
$CRIADOS
EOF
    CRIADOS=""
  fi
  if [ -n "$PASTAS" ]; then
    while IFS= read -r p; do
      [ -n "$p" ] && [ -d "$p" ] && find "$p" -depth -type d -empty -delete 2>/dev/null
    done <<EOF
$PASTAS
EOF
    PASTAS=""
  fi
}
trap limpar EXIT

ler() { sed -n "s/^$1=//p" "$2" | head -n 1; }
RESULTADO=0
TOTAL=0
for PASTA in "$ORIGEM"/*; do
  [ -d "$PASTA" ] || continue
  MANIFESTO="$PASTA/manifesto"
  [ -f "$MANIFESTO" ] || continue
  ID=$(ler regra "$MANIFESTO")
  CITA=$(ler cita "$MANIFESTO")
  DEP=$(ler dependencia "$MANIFESTO")
  NOME=$(basename "$PASTA")
  if [ -n "$FILTRO" ] && [ "$FILTRO" != "$ID" ] && [ "$FILTRO" != "$NOME" ]; then continue; fi
  TOTAL=$((TOTAL + 1))
  ARQUIVOS="$PASTA/arquivos"
  PULADA=0
  if [ -d "$ARQUIVOS" ]; then
    while IFS= read -r MODELO; do
      DESTINO="$ROOT/${MODELO#"$ARQUIVOS/"}"
      DESTINO=${DESTINO%.modelo}
      if [ -e "$DESTINO" ]; then PULADA=1; fi
    done < <(find "$ARQUIVOS" -type f -name '*.modelo' | sort)
  fi
  if [ -n "$DEP" ]; then
    set -- $DEP
    PACOTE=$1
    NOME_DEP=$2
    DEST_PKG="$PACOTE/package.json"
    if grep -q "\"$NOME_DEP\"" "$DEST_PKG"; then PULADA=1; fi
  fi
  if [ "$PULADA" -eq 1 ]; then
    echo "$NOME ... PULADA (arquivo ou dependencia ja existe)"
    RESULTADO=1
    continue
  fi

  if [ -d "$ARQUIVOS" ]; then
    while IFS= read -r MODELO; do
      DESTINO="$ROOT/${MODELO#"$ARQUIVOS/"}"
      DESTINO=${DESTINO%.modelo}
      DIRETORIO=$(dirname "$DESTINO")
      TOPO_NOVO=""
      while [ "$DIRETORIO" != "$ROOT" ] && [ ! -d "$DIRETORIO" ]; do
        TOPO_NOVO="$DIRETORIO
$TOPO_NOVO"
        DIRETORIO=$(dirname "$DIRETORIO")
      done
      mkdir -p "$(dirname "$DESTINO")"
      PASTAS="$PASTAS$TOPO_NOVO"
      cp "$MODELO" "$DESTINO"
      CRIADOS="$CRIADOS$DESTINO
"
    done < <(find "$ARQUIVOS" -type f -name '*.modelo' | sort)
  fi
  PATCH="$PASTA/patch.diff"
  if [ -f "$PATCH" ]; then
    if ! git apply --check "$PATCH"; then
      echo "$NOME ... patch nao aplicavel"
      RESULTADO=1
      limpar
      continue
    fi
    git apply "$PATCH"
    PATCH_ATUAL=$PATCH
  fi
  if [ -n "$DEP" ]; then
    set -- $DEP
    CAMPO=${4:-dependencies}
    PACOTES="$PACOTES$DEST_PKG
"
    (cd "$PACOTE" && npm pkg set "$CAMPO.$NOME_DEP=$3" >/dev/null)
  fi

  LOG=$(mktemp "${TMPDIR:-/tmp}/gates-exemplo.XXXXXX")
  npm run gates >"$LOG" 2>&1
  RC=$?
  LINHA=$(grep -F "$CITA" "$LOG" | grep -E "(^|[^[:alnum:]_])$ID([^[:alnum:]_]|$)" | head -n 1 || true)
  if [ "$RC" -ne 0 ] && [ -n "$LINHA" ]; then
    echo "$NOME ... barrada: $LINHA"
  else
    echo "$NOME ... NÃO BARRADA (codigo $RC; cita=$CITA)"
    cat "$LOG"
    RESULTADO=1
  fi
  rm -f "$LOG"
  limpar
  if [ -n "$(git status --porcelain)" ]; then
    echo "$NOME ... repositorio nao voltou limpo"
    git status --short
    RESULTADO=1
  fi
done

if [ "$TOTAL" -eq 0 ]; then
  echo "Nenhum exemplo encontrado${FILTRO:+ para $FILTRO}." >&2
  exit 2
fi
if [ "$RESULTADO" -ne 0 ]; then exit 1; fi
echo "Todos os $TOTAL exemplos foram barrados; repositorio limpo."
