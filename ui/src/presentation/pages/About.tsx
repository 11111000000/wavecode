// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
/**
 * About — экран «О программе» с блоком «Открытый код».
 *
 * Зачем: с 02.12.2026 wavecode распространяется под AGPL-3.0-or-later.
 * AGPL § 6 требует, чтобы получатель объектного кода (приложение из
 * RuStore) получил ссылку на исходники ТОЧНОЙ версии и текст лицензии,
 * а § 13 — «заметное предложение» исходников тем, кто работает с версией
 * по сети (публичная раздача wavecode.sibres.tech). Один экран закрывает
 * оба требования: он есть и в приложении, и на сайте (тот же SPA).
 *
 * Что на экране:
 *   • версия и коммит сборки — по ним и строится ссылка на исходники;
 *   • лицензия (AGPL-3.0-or-later) и текст лицензии;
 *   • ссылка на дерево исходников и на архив этой версии;
 *   • NOTICE со сторонними компонентами;
 *   • условия и политика конфиденциальности;
 *   • оговорка про товарные знаки и про изменения (AGPL § 5 (d)).
 *
 * Роут: `#/about` (в приложении и на сайте).
 */
import { Show, type JSX } from 'solid-js';
import { APP_COMMIT, APP_VERSION } from '~/version';
import './about.css';

const REPO_URL = 'https://github.com/11111000000/wavecode';
const COMMIT = APP_COMMIT;
const HAS_EXACT_COMMIT = COMMIT !== 'unknown' && /^[0-9a-f]{7,40}$/.test(COMMIT);

/** Ссылка на исходники ровно этой версии (AGPL § 6). */
export const SOURCE_URL = HAS_EXACT_COMMIT
  ? `${REPO_URL}/tree/${COMMIT}`
  : `${REPO_URL}`;

/** Архив исходников этой версии — запасной путь, если репозиторий недоступен. */
export const SOURCE_ARCHIVE_URL = HAS_EXACT_COMMIT
  ? `${REPO_URL}/archive/${COMMIT}.tar.gz`
  : `${REPO_URL}/archive/refs/heads/master.tar.gz`;

export function About(): JSX.Element {
  return (
    <main class="about" data-testid="about-page">
      <header class="about__head">
        <h1 class="about__title">О программе</h1>
        <p class="about__lead">
          wavecode — браузерный live-coding-инструмент для музыки с
          ИИ-ассистентом. Чистый фронтенд: без аккаунтов, без бэкенда,
          данные композиций остаются в браузере.
        </p>
        <dl class="about__facts">
          <div class="about__fact">
            <dt>Версия</dt>
            <dd data-testid="about-version">{APP_VERSION}</dd>
          </div>
          <div class="about__fact">
            <dt>Сборка</dt>
            <dd data-testid="about-commit">
              <Show when={HAS_EXACT_COMMIT} fallback={<>неизвестна (сборка без git)</>}>
                <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">
                  {COMMIT.slice(0, 7)}
                </a>
              </Show>
            </dd>
          </div>
          <div class="about__fact">
            <dt>Лицензия</dt>
            <dd>
              <a href="/license">AGPL-3.0-or-later</a>
            </dd>
          </div>
          <div class="about__fact">
            <dt>Правообладатель</dt>
            <dd>ООО «Сибирские ресурсы»</dd>
          </div>
        </dl>
      </header>

      <section class="about__section" data-testid="about-open-code">
        <h2 class="about__section-title">Открытый код</h2>
        <p>
          wavecode — открытый код под лицензией GNU Affero General Public
          License v3.0 или новее (AGPL-3.0-or-later). Исходный код этой
          версии, текст лицензии и список сторонних компонентов доступны
          без регистрации.
        </p>
        <ul class="about__links">
          <li>
            <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">
              Исходный код этой версии
            </a>
            <span class="about__link-note">
              {' '}
              {HAS_EXACT_COMMIT
                ? `коммит ${COMMIT.slice(0, 7)}`
                : 'ветка master — коммит сборки неизвестен'}
            </span>
          </li>
          <li>
            <a href={SOURCE_ARCHIVE_URL} target="_blank" rel="noopener noreferrer">
              Архив исходников (tar.gz)
            </a>
          </li>
          <li>
            <a href="/license">Текст лицензии AGPL-3.0-or-later</a>
          </li>
          <li>
            <a href="/notice">Сторонние компоненты (NOTICE)</a>
          </li>
        </ul>
        <p class="about__note">
          Если вы распространяете или модифицируете wavecode, AGPL § 5 (d)
          требует явно указать внесённые изменения. Код сторонних
          AGPL-компонентов (семейство strudel) wavecode не изменял.
        </p>
      </section>

      <section class="about__section">
        <h2 class="about__section-title">Правовые документы</h2>
        <ul class="about__links">
          <li><a href="/terms">Условия использования</a></li>
          <li><a href="/privacy">Политика обработки персональных данных</a></li>
        </ul>
      </section>

      <section class="about__section">
        <h2 class="about__section-title">Правообладатель и контакты</h2>
        <p>
          ООО «Сибирские ресурсы», ИНН 3801122084, ОГРН 1123801004887,
          г. Ангарск. Лицензия не предоставляет прав на товарные знаки:
          наименование «wavecode» и оформление принадлежат правообладателю.
        </p>
        <p>
          Контакт для правовых претензий:{' '}
          <a href="mailto:wavecode-security@kosov.online">
            wavecode-security@kosov.online
          </a>
          . Контакт по вопросам безопасности — тот же адрес (см. SECURITY.md
          в репозитории).
        </p>
      </section>
    </main>
  );
}
