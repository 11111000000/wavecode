// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
/**
 * Build-time app version, injected from `package.json`.
 *
 * Vite's `define` replaces `__APP_VERSION__` at bundle time (see
 * `vite.config.ts`), so there is no runtime import of `package.json`
 * and no hardcoded string to drift out of sync on the next bump.
 *
 * Previously the landing footer printed a hand-written `v0.1` while
 * `package.json` moved on — a stale string in the one place that
 * advertises the build to users.
 */
declare const __APP_VERSION__: string;
declare const __APP_COMMIT__: string;

export const APP_VERSION: string =
  typeof __APP_VERSION__ === 'string' && __APP_VERSION__.length > 0
    ? __APP_VERSION__
    : '0.0.0-dev';

/**
 * Коммит, из которого собрана эта версия (см. `vite.config.ts`).
 *
 * Нужен для AGPL § 6: «О программе → Открытый код» показывает ссылку на
 * исходники ИМЕННО ЭТОЙ версии, а не на ветку `master`. Если коммит
 * неизвестен (сборка без git) — показываем это честно, а не выдумываем.
 */
export const APP_COMMIT: string =
  typeof __APP_COMMIT__ === 'string' && __APP_COMMIT__.length > 0
    ? __APP_COMMIT__
    : 'unknown';