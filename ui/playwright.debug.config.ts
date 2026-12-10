// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
import { defineConfig } from '@playwright/test';
import { acceptedTermsStorageState } from './tests/e2e/support/consent';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: /strudel-debug\.spec\.mjs$/,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    storageState: acceptedTermsStorageState('http://127.0.0.1:4173'),
    viewport: { width: 1280, height: 800 },
  },
  projects: [{ name: 'chromium', use: { viewport: { width: 1280, height: 800 } } }],
  fullyParallel: false,
  workers: 1,
});
