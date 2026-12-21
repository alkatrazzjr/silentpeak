import { test as base, expect, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// The shared visual-qa audit (overflow, clipped text, contrast, Russian typography, 1–3 px misalignment).
let vqa: Promise<any> | undefined;
const auditPath = process.env.VQA_AUDIT ?? join(homedir(), '.agents', 'skills', 'visual-qa', 'scripts', 'audit.mjs');
const loadAudit = () => (vqa ??= import(pathToFileURL(auditPath).href));

// Every scenario: frozen clock (fixture dates stay "today"), and no JS / console / HTTP errors.
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`js: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()} ${r.url()}`); });
    await page.clock.setFixedTime(new Date('2026-12-21T18:45:00+03:00'));
    await use(page);
    expect(errors, 'no JS, console or HTTP errors during the scenario').toEqual([]);
  },
});
export { expect };

// A checkpoint = what the user sees right now: pixel-exact against the approved screenshot,
// plus the audit. Findings are accepted only in vqa-allow.json, each with a reason.
export async function check(page: Page, name: string, opts: {fullPage?:boolean, clip?:object} = {}) {
  await page.evaluate(() => document.fonts.ready);
  // lazy images below the fold must be loaded before a full-page screenshot
  if (!page.url().includes('#') && !opts['clip']) await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => requestAnimationFrame(r)); }
    scrollTo({ top: 0, behavior: 'instant' });
    await Promise.all([...document.images].filter((i) => !i.complete && i.checkVisibility()).map((i) => new Promise((r) => { i.onload = i.onerror = r; })));
  });
  await expect.soft(page).toHaveScreenshot(`${name}.png`, { fullPage: true, ...opts });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (!existsSync(auditPath)) return;
  const { auditPage, markVisualQaRun } = await loadAudit();
  const allowFile = join(test.info().project.testDir, 'vqa-allow.json');
  const allow = existsSync(allowFile) ? JSON.parse(readFileSync(allowFile, 'utf8')) : [];
  const issues = (await auditPage(page, { allow })).filter((i: { severity: string }) => i.severity !== 'info');
  expect.soft(issues, `visual-qa audit at "${name}"`).toEqual([]);
  markVisualQaRun([page.url()]);
}
