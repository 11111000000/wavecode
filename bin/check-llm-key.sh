#!/usr/bin/env bash
# bin/check-llm-key.sh — проверить, что в бандл НЕ попадает master-ключ LiteLLM.
#
# Зачем: до 02.12.2026 в бандл клался LITELLM_MASTER_KEY — самый мощный
# ключ прокси. Любой, кто распаковал бандл из RuStore, получал доступ к
# LLM от имени ООО без ограничений и без возможности отозвать доступ.
# Публикация в магазине — это распространение, поэтому ключ наружу уходит
# необратимо. С 02.12.2026 в сборку кладётся ТОЛЬКО per-app ключ.
#
# Что проверяем:
#   1. ui/.env.local существует, VITE_LLM_PROXY_KEY непустой и не REPLACE-ME.
#   2. Ключ из .env.local НЕ равен LITELLM_MASTER_KEY сервера
#      (/etc/secrets/llm-proxy/master.key).
#   3. Ключ не совпадает ни с одним из секретов в /etc/secrets/llm-proxy/.
#
# Поведение:
#   • .env.local отсутствует / ключ пустой / REPLACE-ME → exit 1
#   • ключ == master-ключ → exit 1 (блокер: master-ключ в сборку нельзя)
#   • /etc/secrets/llm-proxy/master.key недоступен (CI, песочница) → WARN, exit 0
#   • всё в порядке → exit 0
#
# Аварийный обход (временный, только по решению владельца):
#   WAVECODE_ALLOW_MASTER_KEY=1 bash bin/check-llm-key.sh
#   Обход печатает громкое предупреждение и НЕ должен использоваться для
#   сборки, которая уходит в RuStore.

set -euo pipefail

UI_DIR="$(cd "$(dirname "$0")/../ui" && pwd)"
ENV_LOCAL="$UI_DIR/.env.local"
SECRETS_DIR="/etc/secrets/llm-proxy"
MASTER_KEY_FILE="$SECRETS_DIR/master.key"

err() { echo "ERROR: $*" >&2; }
warn() { echo "WARNING: $*" >&2; }
ok() { echo "✓ $*"; }

if [ ! -f "$ENV_LOCAL" ]; then
  err "$ENV_LOCAL not found."
  err "  cp $UI_DIR/.env.example $ENV_LOCAL && \$EDITOR $ENV_LOCAL"
  exit 1
fi

BUNDLE_KEY=$(grep -E '^VITE_LLM_PROXY_KEY=' "$ENV_LOCAL" | head -1 | cut -d= -f2- | tr -d '"'"'"' ')
if [ -z "$BUNDLE_KEY" ]; then
  err "VITE_LLM_PROXY_KEY is empty in $ENV_LOCAL."
  exit 1
fi
if [ "$BUNDLE_KEY" = "REPLACE-ME" ] || [[ "$BUNDLE_KEY" == *REPLACE-ME* ]]; then
  err "VITE_LLM_PROXY_KEY still has placeholder 'REPLACE-ME'."
  err "  Нужен per-app ключ (см. ui/.env.example), master-ключ сюда не подходит."
  exit 1
fi

if [ ! -r "$MASTER_KEY_FILE" ]; then
  warn "Cannot read $MASTER_KEY_FILE (running outside angara-1 or no sudo?)."
  warn "  Сравнить ключ с master-ключом нечем — проверка best-effort."
  warn "  Bundle will be built with the key from $ENV_LOCAL."
  exit 0
fi

SERVER_KEY=$(grep -E '^LITELLM_MASTER_KEY=' "$MASTER_KEY_FILE" | head -1 | cut -d= -f2- | tr -d '"'"'"' ')
if [ -z "$SERVER_KEY" ]; then
  warn "$MASTER_KEY_FILE has no LITELLM_MASTER_KEY line — сравнение пропущено."
  exit 0
fi

if [ "$BUNDLE_KEY" = "$SERVER_KEY" ]; then
  if [ "${WAVECODE_ALLOW_MASTER_KEY:-0}" = "1" ]; then
    warn "ВНИМАНИЕ: WAVECODE_ALLOW_MASTER_KEY=1 — сборка идёт с MASTER-ключом."
    warn "Такую сборку НЕЛЬЗЯ публиковать в RuStore: ключ уедет наружу навсегда."
    exit 0
  fi
  err "VITE_LLM_PROXY_KEY в .env.local совпадает с LITELLM_MASTER_KEY на angara-1."
  err "  master-ключ в бандле = открытый доступ к LLM от имени ООО."
  err "  Сборка остановлена. Нужен per-app ключ (см. ui/.env.example)."
  err ""
  err "  Выпустить per-app ключ:"
  err "    1) в llm-proxy включить виртуальные ключи (LiteLLM /key/generate) —"
  err "       сейчас endpoint возвращает 500, потому что не настроена БД;"
  err "    2) выпустить ключ с минимальными scopes [smart, fast] и коротким сроком;"
  err "    3) положить значение (с префиксом sk-) в $ENV_LOCAL;"
  err "    4) master-ключ из .env.local убрать."
  err ""
  err "  Временно (только для локальной отладки, не для публикации):"
  err "    WAVECODE_ALLOW_MASTER_KEY=1 bash bin/check-llm-key.sh"
  exit 1
fi

# Другие секреты того же каталога: ключ не должен совпадать и с ними.
for secret_file in "$SECRETS_DIR"/*; do
  [ -f "$secret_file" ] || continue
  [ "$secret_file" = "$MASTER_KEY_FILE" ] && continue
  secret_value=$(grep -E '^[A-Za-z_][A-Za-z0-9_]*=' "$secret_file" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '"'"'"' ')
  if [ -n "$secret_value" ] && [ "$BUNDLE_KEY" = "$secret_value" ]; then
    err "VITE_LLM_PROXY_KEY совпадает со значением из $secret_file — это не per-app ключ."
    exit 1
  fi
done

ok "VITE_LLM_PROXY_KEY — per-app ключ, master-ключ в сборку не попадает."
