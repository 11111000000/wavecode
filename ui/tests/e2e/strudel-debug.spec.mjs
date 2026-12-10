// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
import { test, expect } from '@playwright/test';
import { APP_URL } from './support/appUrl';

test('Strudel eval produces triggers', async ({ page }) => {
  const consoleLogs = [];
  const errors = [];
  page.on('console', (m) => consoleLogs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));

  await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('main.app', { timeout: 15000 });
  console.log('=== initial state ===');
  await page.waitForTimeout(2000);

  // Отладочный «🔊 440» ушёл из интерфейса вместе с отладочной
  // строкой (фаза 6 убрала её за раскрытие «⋯ Ещё», а сам beep-кнопки
  // в UI уже нет). Разблокировка AudioContext теперь происходит
  // нажатием «Запуск» — это и есть жест пользователя.
  console.log('=== Eval ===');
  await page.locator('button[aria-label="Запуск"]').click();
  await page.waitForTimeout(5000);

  const debugInfo = await page.evaluate(() => {
    const w = window;
    const dbg = w.__wavecodeDebug;
    const ctx = w.__wavecodeAudioCtx;
    return {
      debug: dbg || null,
      audioCtxExists: !!ctx,
      audioCtxState: ctx ? ctx.state : null,
      audioCtxSampleRate: ctx ? ctx.sampleRate : null,
      audioCtxCurrentTime: ctx ? ctx.currentTime : null,
    };
  });

  console.log('=== DEBUG ===');
  console.log(JSON.stringify(debugInfo, null, 2));

  console.log('=== console logs ===');
  consoleLogs.forEach((l) => console.log(l));

  console.log('=== errors ===');
  errors.forEach((e) => console.log(e));

  expect(errors).toHaveLength(0);
  expect(debugInfo.debug).not.toBeNull();
  expect(debugInfo.debug.triggers).toBeGreaterThan(0);
});
