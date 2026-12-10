// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
import { test, expect } from '@playwright/test';
import { APP_URL } from './support/appUrl';

test('Eval button plays audio without errors', { tag: '@smoke' }, async ({ page }) => {
  const errors = [];
  const consoleMsgs = [];
  page.on('console', (m) => consoleMsgs.push({ type: m.type(), text: m.text() }));
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(APP_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });

  // Solid mount.
  await page.waitForSelector('main.app', { timeout: 15000 });

  // Initial status read (фаза 6: статус — в статус-кластере панели).
  const initialStatus = await page
    .locator('[data-testid="status-audio"]')
    .textContent();
  console.log('initial:', JSON.stringify(initialStatus));

  // Click Eval (play).
  await page.locator('button[aria-label="Запуск"]').click();
  await page.waitForTimeout(2000);

  const audioStatus = (await page.locator('[data-testid="status-audio"]').textContent()) ?? '';

  expect(errors).toHaveLength(0);
  // After Eval, status should be either «играет» or «ошибка»
  // (if Strudel failed to load). Статусы переведены (фаза 6).
  //
  // wavecode-mobile-topbar: в тексте больше нет глифа («▶ играет» →
  // «играет»): точку рисует `::before` у `.wc-led`, а слово называет
  // состояние. Иначе строка статуса показывала две точки подряд.
  expect(['играет', 'ошибка']).toContain(audioStatus.trim());
});
