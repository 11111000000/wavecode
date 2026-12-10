#!/usr/bin/env bash
# bin/build-rustore.sh — собрать нативный пакет wavecode для RuStore.
#
# Что делает:
#   1. Собирает веб-приложение (ui/dist) — с per-app LLM-ключом,
#      без master-ключа (см. bin/check-llm-key.sh).
#   2. Проверяет, что есть всё нужное для Android-сборки: JDK, Android
#      SDK, bubblewrap (или Capacitor), keystore.
#   3. Собирает подписанный AAB/APK через bubblewrap (TWA).
#
# Чего скрипт НЕ делает и почему:
#   • не подписывает пакет сам: keystore и пароли даёт владелец, они не
#     хранятся в репозитории;
#   • не публикует в RuStore: для этого нужна УКЭП и аккаунт
#     разработчика на ООО (п. 3.5 Соглашения RuStore);
#   • не подставляет ключи LLM: ключ берётся из ui/.env.local.
#
# Требования (проверяются в preflight):
#   • JDK 17+
#   • Android SDK (ANDROID_HOME / ANDROID_SDK_ROOT) с build-tools и platform
#   • bubblewrap: npm i -g @bubblewrap/cli
#   • keystore: WAVECODE_KEYSTORE, WAVECODE_KEY_ALIAS, WAVECODE_KEY_PASSWORD
#   • домен приложения: WAVECODE_TWA_URL (по умолчанию https://wavecode.sibres.tech)
#
# Запуск:
#   WAVECODE_KEYSTORE=~/keys/wavecode.keystore \
#   WAVECODE_KEY_ALIAS=wavecode WAVECODE_KEY_PASSWORD=… \
#   bash bin/build-rustore.sh

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
UI_DIR="$REPO_ROOT/ui"
TWA_URL="${WAVECODE_TWA_URL:-https://wavecode.sibres.tech}"
TWA_HOST="${TWA_URL#https://}"
TWA_HOST="${TWA_HOST%%/*}"
APP_ID="${WAVECODE_APP_ID:-tech.sibres.wavecode}"
KEYSTORE="${WAVECODE_KEYSTORE:-}"
KEY_ALIAS="${WAVECODE_KEY_ALIAS:-wavecode}"
KEY_PASSWORD="${WAVECODE_KEY_PASSWORD:-}"

fail() { echo "ERROR: $*" >&2; exit 1; }
step() { echo "==> $*"; }

# ── 1. Веб-сборка ──────────────────────────────────────────────────────────
step "Сборка веб-приложения (ui/dist)"
cd "$UI_DIR"
if [ ! -f .env.local ]; then
  fail "$UI_DIR/.env.local not found. Нужен per-app LLM-ключ (см. ui/.env.example)."
fi
bash "$REPO_ROOT/bin/check-llm-key.sh"
if command -v pnpm >/dev/null 2>&1; then
  pnpm install --no-frozen-lockfile
  pnpm build
else
  npm install
  npm run build
fi

# ── 2. Preflight Android-окружения ─────────────────────────────────────────
step "Проверка окружения для Android-сборки"
command -v java >/dev/null 2>&1 || fail "java не найден: нужен JDK 17+ (Temurin/OpenJDK)."
JAVA_MAJOR=$(java -version 2>&1 | head -1 | sed -E 's/.*version "([0-9]+).*/\1/')
if [ "${JAVA_MAJOR:-0}" -lt 17 ]; then
  fail "JDK ${JAVA_MAJOR:-?} слишком старый: нужен 17+."
fi

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
[ -n "$SDK" ] || fail "Не задан ANDROID_HOME (или ANDROID_SDK_ROOT) — нужен Android SDK."
[ -d "$SDK" ] || fail "Каталог Android SDK не найден: $SDK"
[ -d "$SDK/platforms" ] || fail "В Android SDK нет platforms (нужен platform-tools/android-34+)."

command -v bubblewrap >/dev/null 2>&1 || \
  fail "bubblewrap не найден: npm i -g @bubblewrap/cli (или используй Capacitor — см. docs/rustore-build.md)."

[ -n "$KEYSTORE" ] || fail "Не задан WAVECODE_KEYSTORE (путь к keystore)."
[ -f "$KEYSTORE" ] || fail "Keystore не найден: $KEYSTORE"
[ -n "$KEY_PASSWORD" ] || fail "Не задан WAVECODE_KEY_PASSWORD."
command -v keytool >/dev/null 2>&1 || fail "keytool не найден (нужен JDK)."

# Отпечаток сертификата для Digital Asset Links (TWA-проверка домена).
FINGERPRINT=$(keytool -list -v -keystore "$KEYSTORE" -alias "$KEY_ALIAS" \
  -storepass "$KEY_PASSWORD" 2>/dev/null \
  | grep -E "SHA256:" | head -1 | sed -E 's/.*SHA256: ([0-9A-F:]+).*/\1/' | tr -d ':')
[ -n "$FINGERPRINT" ] || fail "Не удалось получить SHA-256 отпечаток ключа $KEY_ALIAS."

# ── 3. Сборка пакета ───────────────────────────────────────────────────────
step "Сборка AAB/APK (bubblewrap, TWA)"
export WAVECODE_KEYSTORE WAVECODE_KEY_ALIAS WAVECODE_KEY_PASSWORD
export WAVECODE_TWA_URL="$TWA_URL"

bubblewrap wrap \
  --manifest "$UI_DIR/public/manifest.webmanifest" \
  --appId "$APP_ID" \
  --appName "wavecode" \
  --appVersionCode "1" \
  --appVersionName "$(node -p "require('$UI_DIR/package.json').version")" \
  --host "$TWA_HOST" \
  --path "/assets" \
  --signingKey "$KEYSTORE" \
  --signingAlias "$KEY_ALIAS" \
  --generateAssetLinks \
  --output "build/rustore"

step "Готово: build/rustore"
echo
echo "Отпечаток ключа (для assetlinks.json на $TWA_HOST):"
echo "  sha256 $FINGERPRINT"
echo
echo "Что дальше (вне репозитория):"
echo "  1. Разместить assetlinks.json по https://$TWA_HOST/.well-known/assetlinks.json"
echo "     с отпечатком выше — без него TWA не пройдёт проверку домена."
echo "  2. Подписать пакет своим ключом (bubblewrap уже подписал release-сборку)."
echo "  3. Загрузить AAB в RuStore: аккаунт разработчика на ООО «Сибирские ресурсы»"
echo "     (ИНН 3801122084, ОГРН 1123801004887), подпись УКЭП, пакет подтверждения прав."
echo "  4. В карточке: ссылка на Политику ПДн https://$TWA_HOST/privacy"
echo "     и на Условия https://$TWA_HOST/terms, ссылка на исходники — из приложения"
echo "     («О программе → Открытый код»)."
