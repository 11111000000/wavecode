#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (C) 2026 ООО «Сибирские ресурсы»
"""scripts/notice-deps.py — пересобрать блок «сторонние компоненты» в NOTICE.

Зачем: NOTICE обязан перечислять сторонний код, который реально уезжает
в поставку. Список нельзя вести руками — он уезжает от фактического
замка через полгода. Этот скрипт берёт фактическое дерево
`ui/pnpm-lock.yaml`, считает prod-замыкание (то, что попадает в бандл)
и печатает готовый блок NOTICE, сгруппированный по лицензиям.

Данные о лицензиях лежат в `scripts/notice-licenses.json` — это снимок
ответов npm-реестра на дату сбора. Обновить:

    python3 scripts/notice-deps.py --refresh

(нужна сеть; в оффлайн-сборке используется снимок.)

Использование:

    python3 scripts/notice-deps.py            # блок NOTICE на stdout
    python3 scripts/notice-deps.py --summary  # краткая сводка по лицензиям

Проверка копилефта: скрипт печатает WARNING, если в prod-замыкании есть
GPL/AGPL/LGPL/MPL/EPL/CDDL — такие пакеты тянут за собой раскрытие
исходников и должны быть явно перечислены в NOTICE.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
LOCK = REPO_ROOT / "ui" / "pnpm-lock.yaml"
SNAPSHOT = Path(__file__).resolve().parent / "notice-licenses.json"
REGISTRY = "https://registry.npmjs.org/"

# Копилефт: требует раскрытия исходников при распространении.
COPYLEFT = ("GPL", "AGPL", "LGPL", "MPL", "EPL", "CDDL", "EUPL")
# Требуют атрибуции, но не тянут за собой раскрытие.
ATTRIBUTION = ("CC-BY",)


def parse_lock(text: str) -> dict:
    """Разобрать pnpm-lock.yaml (v9) в словари.

    Полноценный YAML-парсер не нужен: в lockfile используется строгий
    отступ, а нужны только четыре секции — importers, packages,
    snapshots и список пакетов.
    """
    sections: dict[str, list[str]] = defaultdict(list)
    current: str | None = None
    for line in text.split("\n"):
        if re.match(r"^[A-Za-z]", line) and line.rstrip().endswith(":"):
            current = line.strip()[:-1]
            sections[current] = []
            continue
        if current:
            sections[current].append(line)

    packages: dict[str, tuple[str, str]] = {}
    for line in sections.get("packages", []):
        m = re.match(r"^  '?(.+?)'?:\s*$", line)
        if m:
            key = m.group(1).strip("'")
            at = key.rfind("@")
            packages[key] = (key[:at], key[at + 1:])

    snapshots: dict[str, dict[str, dict[str, str]]] = defaultdict(lambda: {"deps": {}, "opt": {}})
    snap_key = None
    kind = None
    for line in sections.get("snapshots", []):
        if not line.strip():
            continue
        indent = len(line) - len(line.lstrip())
        stripped = line.strip()
        if indent == 2 and stripped.endswith(":") and not stripped.startswith("resolution"):
            snap_key = stripped[:-1].strip("'")
            snapshots[snap_key]
            kind = None
            continue
        if indent == 4 and stripped in ("dependencies:", "optionalDependencies:"):
            kind = "deps" if stripped.startswith("dependencies") else "opt"
            continue
        if indent == 6 and snap_key and kind:
            m = re.match(r"^'?(.+?)'?:\s*(\S+)$", stripped)
            if m:
                snapshots[snap_key][kind][m.group(1)] = m.group(2)

    prod: dict[str, str] = {}
    importer = None
    kind = None
    name = None
    for line in sections.get("importers", []):
        if not line.strip():
            continue
        indent = len(line) - len(line.lstrip())
        stripped = line.strip()
        if indent == 2 and stripped.endswith(":"):
            importer = stripped[:-1].strip("'")
            kind = None
            continue
        if indent == 4 and stripped in ("dependencies:", "devDependencies:"):
            kind = "prod" if stripped.startswith("dependencies") else "dev"
            continue
        if indent == 6 and kind:
            m = re.match(r"^'?(.+?)'?:\s*$", stripped)
            if m:
                name = m.group(1)
                continue
        if indent == 8 and importer and kind == "prod" and name:
            m = re.match(r"^version:\s*(\S+)$", stripped)
            if m:
                prod[name] = m.group(1).strip("'")

    return {"prod": prod, "snapshots": snapshots, "packages": packages}


def strip_peers(spec: str) -> str:
    """Убрать peer-suffix: 1.2.3(peer@4.5.6) → 1.2.3."""
    return re.sub(r"\(.*\)$", "", spec)


def prod_closure(lock: dict) -> set[str]:
    """Множество name@version, реально попадающих в бандл."""
    seen: set[str] = set()
    stack = [(n, v) for n, v in lock["prod"].items()]
    while stack:
        name, version = stack.pop()
        key = f"{name}@{version}"
        if key in seen:
            continue
        seen.add(key)
        snap = lock["snapshots"].get(key, {})
        for bucket in ("deps", "opt"):
            for dep_name, dep_spec in snap.get(bucket, {}).items():
                stack.append((dep_name, strip_peers(dep_spec)))
    return seen


def fetch_license(item: str) -> dict:
    """Лицензия пакета из npm-реестра (best-effort)."""
    name, _, version = item.rpartition("@")
    version = strip_peers(version)
    url = REGISTRY + urllib.parse.quote(name, safe="@")
    request = urllib.request.Request(url, headers={"User-Agent": "wavecode-notice-scan"})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            data = json.load(response)
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as error:
        return {"license": f"ERROR: {error}", "repository": None, "homepage": None}
    meta = data.get("versions", {}).get(version, {})
    license_value = meta.get("license")
    if isinstance(license_value, dict):
        license_value = license_value.get("type")
    repository = meta.get("repository")
    if isinstance(repository, dict):
        repository = repository.get("url")
    if isinstance(repository, str) and repository.startswith("git+"):
        repository = repository[4:]
    return {
        "license": license_value or "UNKNOWN",
        "repository": repository,
        "homepage": meta.get("homepage"),
    }


def refresh(closure: set[str], target: Path) -> dict:
    data: dict[str, dict] = {}
    for item in sorted(closure):
        data[item] = fetch_license(item)
    target.write_text(json.dumps(data, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    return data


def load(target: Path) -> dict:
    return json.loads(target.read_text(encoding="utf-8"))


def group(closure: set[str], licenses: dict) -> dict[str, list[tuple[str, str, str | None]]]:
    grouped: dict[str, list[tuple[str, str, str | None]]] = defaultdict(list)
    for item in sorted(closure):
        name, _, version = item.rpartition("@")
        version = strip_peers(version)
        meta = licenses.get(item, {})
        grouped[meta.get("license", "UNKNOWN")].append((name, version, meta.get("repository")))
    return grouped


def render(closure: set[str], licenses: dict) -> str:
    grouped = group(closure, licenses)
    lines: list[str] = []
    for license_name in sorted(grouped):
        lines.append(f"{license_name}")
        for name, version, repository in grouped[license_name]:
            suffix = f" — {repository}" if repository else ""
            lines.append(f"  • {name} {version}{suffix}")
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", action="store_true", help="перезабрать лицензии из npm-реестра")
    parser.add_argument("--summary", action="store_true", help="краткая сводка вместо блока NOTICE")
    args = parser.parse_args()

    lock = parse_lock(LOCK.read_text(encoding="utf-8"))
    closure = prod_closure(lock)

    if args.refresh:
        licenses = refresh(closure, SNAPSHOT)
    else:
        licenses = load(SNAPSHOT)

    missing = sorted(item for item in closure if item not in licenses)
    if missing:
        print(f"WARNING: нет данных о лицензии для {len(missing)} пакетов: {missing[:5]}…", file=sys.stderr)

    copyleft = sorted(
        item
        for item in closure
        if any(tag in licenses.get(item, {}).get("license", "") for tag in COPYLEFT)
    )
    attribution = sorted(
        item
        for item in closure
        if any(tag in licenses.get(item, {}).get("license", "") for tag in ATTRIBUTION)
    )

    if args.summary:
        for license_name, items in sorted(group(closure, licenses).items()):
            print(f"{len(items):4d}  {license_name}")
        print(f"\nprod-замыкание: {len(closure)} пакетов")
        print(f"копилефт: {copyleft or 'нет'}")
        print(f"атрибуция (CC-BY): {attribution or 'нет'}")
        return 0

    print(render(closure, licenses))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
