#!/usr/bin/env python3
"""scripts/build-legal-pages.py — собрать статические страницы лицензии и NOTICE.

Зачем: AGPL § 6 требует, чтобы получатель объектного кода получил ТЕКСТ
лицензии и уведомления об авторском праве. В приложении и на сайте они
лежат как обычные страницы `/license` и `/notice` (их отдаёт Caddy из
`ui/dist/` через `try_files {path}.html`).

Страницы генерируются из корневых `LICENSE` и `NOTICE`, чтобы текст
нельзя было расхождением между репозиторием и приложением: правка
`LICENSE`/`NOTICE` + этот скрипт = страницы всегда актуальны.

Запуск (из корня репозитория):

    python3 scripts/build-legal-pages.py
"""

from __future__ import annotations

import html
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
PUBLIC = REPO_ROOT / "ui" / "public"

STYLE = """  :root { color-scheme: light dark; --fg:#18181b; --bg:#fafafa; --muted:#5b5b66; --line:#d9d9e0; --accent:#3b5bdb; }
  @media (prefers-color-scheme: dark) { :root { --fg:#e8e8e6; --bg:#101013; --muted:#a0a0ad; --line:#2c2c33; --accent:#93a8ff; } }
  body { margin:0; padding:2.5rem 1.25rem 4rem; background:var(--bg); color:var(--fg);
         font:16px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
  main { max-width:46rem; margin:0 auto; }
  h1 { font-size:1.6rem; margin:0 0 .4rem; }
  .lead { color:var(--muted); margin:0 0 2rem; }
  a { color:var(--accent); }
  pre { white-space:pre-wrap; word-wrap:break-word; font:13px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
        border:1px solid var(--line); border-radius:.6rem; padding:1rem 1.15rem; background:rgba(127,127,127,.06); }
  footer { margin-top:3rem; padding-top:1rem; border-top:1px solid var(--line); color:var(--muted); font-size:.9rem; }
"""

FOOTER = """<footer>
<p><a href="/">← wavecode</a> · <a href="/terms">Условия использования</a> · <a href="/privacy">Политика конфиденциальности</a> · <a href="/notice">NOTICE</a> · <a href="https://github.com/11111000000/wavecode">Исходный код</a></p>
</footer>"""


def page(title: str, description: str, body: str) -> str:
    return f"""<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)} — wavecode</title>
<meta name="description" content="{html.escape(description)}">
<style>
{STYLE}</style>
</head>
<body>
<main>
<h1>{html.escape(title)}</h1>
<p class="lead">{html.escape(description)}</p>
{body}
{FOOTER}
</main>
</body>
</html>
"""


def main() -> int:
    license_text = (REPO_ROOT / "LICENSE").read_text(encoding="utf-8")
    notice_text = (REPO_ROOT / "NOTICE").read_text(encoding="utf-8")

    (PUBLIC / "license.html").write_text(
        page(
            "Лицензия AGPL-3.0-or-later",
            "Полный текст GNU Affero General Public License v3.0 — лицензия wavecode.",
            f"<pre>{html.escape(license_text)}</pre>",
        ),
        encoding="utf-8",
    )

    (PUBLIC / "notice.html").write_text(
        page(
            "NOTICE",
            "Уведомления об авторском праве и сторонние компоненты wavecode.",
            f"<pre>{html.escape(notice_text)}</pre>",
        ),
        encoding="utf-8",
    )

    print("Собрано: ui/public/license.html, ui/public/notice.html")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
