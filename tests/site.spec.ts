import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Only behaviour that can actually break: generated pages and metadata, our own
// client scripts (theme, language detection, menu, carousel), accessibility and
// the files other sites link to. Tests tagged @mobile run on the phone viewport only.

const pages = [
  { path: '/', lang: 'en', contact: "Let's build something together?" },
  { path: '/pt/', lang: 'pt-BR', contact: 'Vamos construir algo juntos?' },
];

for (const p of pages) {
  test(`home ${p.path} renders with SEO metadata and structured data`, async ({ page }) => {
    await page.goto(p.path);
    await expect(page.locator('html')).toHaveAttribute('lang', p.lang);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Emanuel Umbelino');
    await expect(page.locator('#contact h2')).toHaveText(p.contact);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      new URL(p.path, 'https://emanuelumbelino.github.io').href,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(1);
    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description?.length ?? 0).toBeLessThanOrEqual(160);

    const jsonLd = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}',
    ) as { '@graph': { '@type': string; workExample?: unknown[] }[] };
    const person = jsonLd['@graph'].find((node) => node['@type'] === 'Person');
    expect(person?.workExample?.length).toBeGreaterThan(0);
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`no accessibility violations (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/pt/');
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze();
    expect(
      results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`),
    ).toEqual([]);
  });
}

test('theme toggle persists the choice', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  await page.locator('[data-theme-toggle]').click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test.describe('language detection', () => {
  test.use({ locale: 'pt-BR' });

  test('sends Portuguese browsers to /pt/ unless English was chosen', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/pt\/$/);
    await page.getByRole('link', { name: 'Switch to English' }).click();
    await expect(page).toHaveURL(/:\d+\/$/);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});

test('linked files and redirects are served', async ({ request, page }) => {
  const files: [string, string][] = [
    ['/llms.txt', 'text/plain'],
    ['/llms-full.txt', 'text/plain'],
    ['/pt/llms-full.txt', 'text/plain'],
    ['/robots.txt', 'text/plain'],
    ['/sitemap-index.xml', 'xml'],
    ['/cv/Emanuel_Umbelino_PT.pdf', 'pdf'],
    ['/cv/Emanuel_Umbelino_EN.pdf', 'pdf'],
    ['/og-en.png', 'png'],
    ['/og-pt.png', 'png'],
  ];
  for (const [path, type] of files) {
    const res = await request.get(path);
    expect(res.ok(), path).toBeTruthy();
    expect(res.headers()['content-type'], path).toContain(type);
  }
  expect(await (await request.get('/sitemap-index.xml')).text()).toContain(
    'hreflang="pt-BR" href="https://emanuelumbelino.github.io/pt/"',
  );

  await page.goto('/en/');
  await expect(page).toHaveURL(/:\d+\/$/);
});

test.describe('testimonials carousel', () => {
  test('arrows and dots move the highlight; no autoplay with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const carousel = page.locator('[data-carousel]');
    const slides = carousel.locator('[data-slide]');
    await carousel.scrollIntoViewIfNeeded();

    await expect(carousel).toHaveAttribute('data-autoplay', 'false');
    await expect(slides.nth(0)).toHaveAttribute('data-active', '');
    await carousel.locator('[data-next]').click();
    await expect(slides.nth(1)).toHaveAttribute('data-active', '');
    await carousel.locator('[data-dot]').nth(3).click();
    await expect(slides.nth(3)).toHaveAttribute('data-active', '');
    await carousel.locator('[data-prev]').click();
    await expect(slides.nth(2)).toHaveAttribute('data-active', '');
  });

  test('pause button stops autoplay', async ({ page }) => {
    await page.goto('/');
    const carousel = page.locator('[data-carousel]');
    await carousel.scrollIntoViewIfNeeded();
    const toggle = carousel.locator('[data-toggle]');
    await toggle.click();
    await expect(toggle).toHaveAttribute('data-state', 'paused');
    await expect(carousel).toHaveAttribute('data-paused', '');
  });
});

test('no horizontal overflow @mobile', async ({ page }) => {
  for (const p of pages) {
    await page.goto(p.path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, p.path).toBeLessThanOrEqual(0);
  }
});

test('mobile menu opens and closes @mobile', async ({ page }) => {
  await page.goto('/pt/');
  const toggle = page.locator('[data-menu-toggle]');
  await toggle.click();
  await expect(page.locator('#mobile-menu')).toBeVisible();
  await page.locator('#mobile-menu').getByRole('link', { name: 'Projetos' }).click();
  await expect(page.locator('#mobile-menu')).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});
