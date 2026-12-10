// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
import { test, expect } from '@playwright/test';
import { APP_URL } from './support/appUrl';
import { selectPreset, ensurePlaying } from './support/toolsSheet';

test('Selecting the Creep preset loads its score and plays audio', async ({ page }) => {
  const consoleLogs = [];
  const errors = [];
  page.on('console', (m) => consoleLogs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));

  await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('main.app', { timeout: 15000 });
  await page.waitForTimeout(2000);

  console.log('=== selecting Creep preset ===');
  // Фаза 6: выбор композиции живёт в листе «Инструменты» и САМ
  // запускает воспроизведение — поэтому «Запуск» жмём только если
  // музыка не пошла.
  await selectPreset(page, 'creep');

  // CodeMirror renders the score inside .cm-content.
  // The Creep preset's score begins with the comment marker from BUILTIN_PRESETS.
  const editorText = await page.locator('.cm-content').textContent();
  console.log('=== editor text (first 200 chars) ===');
  console.log((editorText || '').slice(0, 200));
  expect(editorText || '').toContain('Creep (Radiohead)');

  console.log('=== waiting for audio ===');
  await ensurePlaying(page);
  await page.waitForTimeout(3000);

  const audioStatus =
    (await page.locator('[data-testid="status-audio"]').textContent()) ?? '';
  console.log('audio status:', audioStatus);

  console.log('=== console logs ===');
  consoleLogs.forEach((l) => console.log(l));
  console.log('=== errors ===');
  errors.forEach((e) => console.log(e));

  await page.screenshot({
    path: 'test-results/presets-creep.png',
    fullPage: true,
  });

  expect(errors).toHaveLength(0);
  expect(audioStatus).toContain('играет');
});