#!/usr/bin/env python3
"""scripts/add-spdx-headers.py — проставить SPDX-шапку в исходники.

Зачем: с 02.12.2026 wavecode распространяется под AGPL-3.0-or-later.
AGPL § 5 (b) требует сохранять уведомления об авторском праве и
указание на лицензию — то есть каждый файл нашего кода должен нести
`SPDX-License-Identifier` и строку Copyright. Скрипт делает это
одинаково и идемпотентно: повторный запуск ничего не меняет.

Запуск (из корня репозитория):

    python3 scripts/add-spdx-headers.py            # добавить недостающие
    python3 scripts/add-spdx-headers.py --check    # только проверить

Шапка ставится первой строкой файла, но ПОСЛЕ shebang (если он есть):
шебанг обязан быть первой строкой, иначе файл перестаёт быть исполняемым.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
SPDX = "SPDX-License-Identifier: AGPL-3.0-or-later"
COPYRIGHT = "Copyright (C) 2026 ООО «Сибирские ресурсы»"

# Каталоги и файлы первого лица: всё, что мы пишем сами.
TARGETS = [
    REPO_ROOT / "ui" / "src",
    REPO_ROOT / "ui" / "tests",
    REPO_ROOT / "ui" / "vite.config.ts",
    REPO_ROOT / "ui" / "playwright.config.ts",
    REPO_ROOT / "ui" / "playwright.debug.config.ts",
    REPO_ROOT / "ui" / "playwright.deployed.config.ts",
    REPO_ROOT / "scripts",
    REPO_ROOT / "bin",
]

COMMENT = {
    ".ts": "//",
    ".tsx": "//",
    ".mjs": "//",
    ".js": "//",
    ".py": "#",
    ".sh": "#",
}


def iter_files():
    for target in TARGETS:
        if target.is_file():
            yield target
            continue
        for path in sorted(target.rglob("*")):
            if path.is_file() and path.suffix in COMMENT:
                yield path


def header_for(path: Path) -> tuple[str, str]:
    prefix = COMMENT[path.suffix]
    return f"{prefix} {SPDX}\n{prefix} {COPYRIGHT}\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="только проверить, ничего не менять")
    args = parser.parse_args()

    changed = 0
    missing = []
    for path in iter_files():
        text = path.read_text(encoding="utf-8")
        if SPDX in text:
            continue
        header = header_for(path)
        lines = text.split("\n")
        if lines and lines[0].startswith("#!"):
            body = "\n".join(lines[1:]).lstrip("\n")
            new_text = lines[0] + "\n" + header + body
        else:
            new_text = header + text
        missing.append(str(path.relative_to(REPO_ROOT)))
        if not args.check:
            path.write_text(new_text, encoding="utf-8")
            changed += 1

    if args.check:
        if missing:
            print(f"MISSING: {len(missing)} файл(ов) без SPDX-шапки:", file=sys.stderr)
            for item in missing[:20]:
                print(f"  {item}", file=sys.stderr)
            return 1
        print(f"OK: SPDX-шапка есть во всех {len(list(iter_files()))} файлах")
        return 0

    print(f"Шапка добавлена в {changed} файл(ов)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
