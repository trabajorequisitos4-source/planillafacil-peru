#!/usr/bin/env bash
# Exclusivamente PostgreSQL desechable de CI. No ejecutar en Supabase hospedado.
set -euo pipefail
container="$1"
if [[ -z "$container" ]]; then echo "Falta el contenedor de prueba" >&2; exit 1; fi
dir="$(mktemp -d)"
trap 'rm -rf "$dir"' EXIT
actor='00000000-0000-4000-8000-000000000001'
empresa='00000000-0000-4000-8000-000000000011'
trabajador='00000000-0000-4000-8000-000000000021'
periodo='2026-10-01'

guardar() {
  local payload="$1"
  local salida="$2"
  local sql
  sql="BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','$actor',true);
SELECT set_config('fixture.mfa','true',true);
SELECT public.mype_registrar_entrada('$empresa','$periodo','$trabajador','{\"carga\":$payload}');
COMMIT;"
  printf '%s\n' "$sql" |
    docker exec -i "$container" psql -X -U postgres -v ON_ERROR_STOP=1 >"$salida" 2>&1
}
comprobar() {
  local esperado="$1"
  local total
  total="$(docker exec -i "$container" psql -X -U postgres -At -v ON_ERROR_STOP=1 -c \
    "SELECT count(*)::text || ':' || count(DISTINCT revision)::text || ':' || min(revision)::text || ':' || max(revision)::text
     FROM public.mype_entradas_piloto
     WHERE id_empresa='$empresa' AND periodo='$periodo' AND id_trabajador='$trabajador'")"
  if [[ "$total" != "$esperado:$esperado:1:$esperado" ]]; then
    echo "ERROR: esperado $esperado revisiones únicas consecutivas, observado $total" >&2
    exit 1
  fi
}
# Diez reintentos simultáneos de un formulario deben guardar solo una revisión.
for i in $(seq 1 10); do guardar 1 "$dir/igual.$i" & done
for pid in $(jobs -p); do wait "$pid"; done
comprobar 1

# Diez revisiones diferentes deben asignar los números 2..11 sin colisiones.
for i in $(seq 2 11); do guardar "$i" "$dir/distinta.$i" & done
for pid in $(jobs -p); do wait "$pid"; done
comprobar 11
echo "QA_PASS: envíos paralelos idempotentes y 11 revisiones consecutivas"
