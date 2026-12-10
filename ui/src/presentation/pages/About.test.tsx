// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
/**
 * About page — the «Открытый код» block is a legal requirement, not a
 * nicety: AGPL § 6 requires the source of the EXACT version, and § 13
 * requires the offer to everyone interacting with it over the network.
 * These tests pin the links that close both requirements.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@solidjs/testing-library';
import { About, SOURCE_URL, SOURCE_ARCHIVE_URL } from './About';
import { APP_COMMIT, APP_VERSION } from '~/version';

const href = (el: Element | null): string => el?.getAttribute('href') ?? '';

describe('About', () => {
  afterEach(() => cleanup());

  it('shows the build version and the licence', () => {
    const { getByTestId } = render(() => <About />);
    expect(getByTestId('about-version').textContent).toBe(APP_VERSION);
    expect(href(getByTestId('about-open-code').querySelector('a[href="/license"]')))
      .toBe('/license');
  });

  it('links to the source of the exact version and to its archive', () => {
    const { getByTestId } = render(() => <About />);
    const links = Array.from(
      getByTestId('about-open-code').querySelectorAll('a'),
    );
    const hrefs = links.map(href);
    expect(hrefs).toContain(SOURCE_URL);
    expect(hrefs).toContain(SOURCE_ARCHIVE_URL);
    expect(SOURCE_URL).toContain('github.com/11111000000/wavecode');
  });

  it('never points at the moving branch when the commit is known', () => {
    if (APP_COMMIT === 'unknown') return; // сборка без git — ссылка на master
    expect(SOURCE_URL).toContain(APP_COMMIT);
    expect(SOURCE_ARCHIVE_URL).toContain(APP_COMMIT);
  });

  it('offers the permanent legal pages', () => {
    const { container } = render(() => <About />);
    const hrefs = Array.from(container.querySelectorAll('a')).map(href);
    expect(hrefs).toContain('/terms');
    expect(hrefs).toContain('/privacy');
    expect(hrefs).toContain('/license');
    expect(hrefs).toContain('/notice');
  });
});
