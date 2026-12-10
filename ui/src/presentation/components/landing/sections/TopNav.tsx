// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
import type { JSX } from 'solid-js';
import { ArrowRight, GitHubIcon, WavecodeLogo } from '~/presentation/components/landing/icons';

/**
 * TopNav — sticky nav лендинга.
 * Лого + навигация по якорям + CTA «Открыть редактор».
 *
 * Маршрутизация: наш hash-router (см. App.tsx useHashRoute) —
 * `#/` (лендинг), `#/app` (редактор), `#/admin` (debug).
 * `@solidjs/router` был удалён из зависимостей; чтобы не
 * возвращать его, навигация между routes реализована через
 * обычные `<a href="#/app">`, на которые срабатывает
 * `window.addEventListener('hashchange', …)` в useHashRoute.
 * BrowserRouter (`/app` clean URL) был убран вместе с GH Pages
 * SPA-fallback в `0e048a7` rollback.
 */
export function TopNav(): JSX.Element {
  return (
    <nav class="l-topnav" aria-label="Главная навигация">
      <a class="l-topnav__brand" href="#/" aria-label="wavecode — на главную">
        <WavecodeLogo size={26} />
        <span>wavecode</span>
      </a>

      <div class="l-topnav__nav">
        <a href="#snippet">Снипплет</a>
        <a href="#features">Возможности</a>
        <a href="#architecture">Архитектура</a>
        <a href="#tools">Инструменты</a>
        <a href="#start">Старт</a>
      </div>

      <a
        class="l-topnav__github"
        href="https://github.com/11111000000/wavecode"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="GitHub"
        title="GitHub"
      >
        <GitHubIcon size={18} />
      </a>

      <a
        class="l-topnav__cta"
        href="#/app"
        aria-label="Открыть редактор"
      >
        <span>Открыть редактор</span>
        <ArrowRight size={14} />
      </a>
    </nav>
  );
}
