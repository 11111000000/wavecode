// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
import { For, Show, type JSX } from 'solid-js';
import { WavecodeLogo } from '~/presentation/components/landing/icons';
import { openTerms } from '~/presentation/state/consentGate';
import { APP_VERSION } from '~/version';

type Link = {
  readonly label: string;
  readonly href: string;
  readonly external?: boolean;
  readonly route?: boolean;     // true → #/app (SPA-навигация), false → #anchor или ext
  readonly onClick?: () => void; // no href — opens the terms gate read-only
};

const SECTIONS: ReadonlyArray<{ title: string; links: ReadonlyArray<Link> }> = [
  {
    title: 'Продукт',
    links: [
      { label: 'Открыть редактор',  href: '#/app',        route: true },
      { label: 'Пресеты',            href: '#snippet' },
      { label: 'Архитектура',        href: '#architecture' },
      { label: 'Быстрый старт',   href: '#start' },
      { label: 'Условия использования', href: '#terms', onClick: openTerms },
      { label: 'Политика конфиденциальности', href: '/privacy' },
      { label: 'О программе и исходный код', href: '#/about' },
    ],
  },
  {
    title: 'Стек',
    links: [
      { label: 'Solid.js',     href: 'https://solidjs.com',    external: true },
      { label: 'CodeMirror 6', href: 'https://codemirror.net', external: true },
      { label: 'Strudel',      href: 'https://strudel.cc',     external: true },
      { label: 'Effect-TS',    href: 'https://effect.website', external: true },
    ],
  },
  {
    title: 'Поддержка',
    links: [
      { label: 'README',       href: 'https://github.com/11111000000/wavecode/blob/master/README.md', external: true },
      { label: 'Issues',       href: 'https://github.com/11111000000/wavecode/issues',                 external: true },
      { label: 'AGENTS',       href: 'https://github.com/11111000000/wavecode/blob/master/AGENTS.md', external: true },
      { label: 'Discussions',  href: 'https://github.com/11111000000/wavecode/discussions',             external: true },
    ],
  },
];

export function Footer(): JSX.Element {
  return (
    <footer class="l-footer" role="contentinfo">
      <div class="l-footer__inner">
        <div class="l-footer__brand">
          <span class="l-footer__brand-name">
            <WavecodeLogo size={24} />
            <span>wavecode</span>
          </span>
          <span class="l-footer__brand-tag">
            Браузерный live-coding инструмент для музыки с
            ИИ-агентом. Чистый фронтенд, без бэкенда, без аккаунтов.
          </span>
        </div>

        <For each={SECTIONS}>
          {(col) => (
            <nav class="l-footer__col" aria-label={col.title}>
              <h4>{col.title}</h4>
              <ul>
                <For each={col.links}>
                  {(l) => (
                    <li>
                      <Show
                        when={!l.onClick}
                        fallback={
                          <button
                            type="button"
                            class="l-footer__link-btn"
                            data-testid="footer-terms"
                            onClick={() => l.onClick?.()}
                          >
                            {l.label}
                          </button>
                        }
                      >
                        <a
                          href={l.href}
                          {...(l.external
                            ? { target: '_blank', rel: 'noopener noreferrer' }
                            : {})}
                        >
                          {l.label}
                        </a>
                      </Show>
                    </li>
                  )}
                </For>
              </ul>
            </nav>
          )}
        </For>
      </div>

      <div class="l-footer__bottom">
        <span>
          © 2026 ООО «Сибирские ресурсы» · wavecode · pure-frontend SPA ·{' '}
          {`v${APP_VERSION}`} ·{' '}
          <a href="/license" class="l-footer__link">AGPL-3.0-or-later</a>
        </span>
        <span class="l-footer__bottom-links">
          <span>Geist Sans + Geist Mono</span>
          <span>Webkit · Chrome · Firefox · Safari 16+</span>
        </span>
      </div>
    </footer>
  );
}
