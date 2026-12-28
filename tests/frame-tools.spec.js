import { test, expect } from '@playwright/test';

async function imageFile(page, type, transparent = false) {
  const encoded = await page.evaluate(({ type, transparent }) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = type === 'image/jpeg' ? 'red' : 'blue';
    ctx.fillRect(0, 0, 256, 256);
    if (transparent) ctx.clearRect(64, 64, 128, 128);
    return canvas.toDataURL(type).split(',')[1];
  }, { type, transparent });
  return { name: 'test.' + type.split('/')[1], mimeType: type, buffer: Buffer.from(encoded, 'base64') };
}

test('opaque uploads require a window and re-editing uses the original frame', async ({ page }) => {
  test.setTimeout(60000);
  await page.route('http://localhost:54321/**', route => route.abort());
  await page.goto('/dashboard');
  await page.getByRole('button', { name: /Developer Bypass/ }).click();
  await page.getByRole('button', { name: 'Create Campaign', exact: true }).first().click();
  const input = page.locator('#frame-file-input');
  const modal = page.locator('dialog');
  await input.setInputFiles(await imageFile(page, 'image/png', true));
  const edit = page.getByRole('button', { name: 'Edit Photo Window' });
  await expect(edit).toBeVisible();
  await expect(modal).toHaveCount(0);
  await input.setInputFiles(await imageFile(page, 'image/jpeg'));
  await expect(modal).toBeVisible();
  await modal.getByText('Cancel').click();
  await input.setInputFiles(await imageFile(page, 'image/png'));
  const preview = modal.locator('canvas:visible');
  const alpha = x => preview.evaluate((canvas, x) => canvas.getContext('2d').getImageData(x, 540, 1, 1).data[3], x);
  await expect.poll(() => alpha(540)).toBe(0);
  expect(await alpha(10)).toBe(255);
  const bounds = await preview.boundingBox();
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(bounds.x + bounds.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.7, y);
  await page.mouse.up();
  await expect.poll(() => alpha(300)).toBe(255);
  await modal.getByText('Cancel').click();
  await input.setInputFiles(await imageFile(page, 'image/png'));
  await modal.getByText('box', { exact: true }).click();
  await modal.getByLabel('Lock aspect ratio').uncheck();
  await modal.getByLabel('Height').press('ArrowLeft');
  await modal.getByLabel('Corner radius').press('ArrowRight');
  await modal.getByLabel('Edge softness').press('End');
  await expect.poll(() => alpha(225)).toBeGreaterThan(0);
  expect(await alpha(225)).toBeLessThan(255);
  await modal.getByText('Apply Window').click();
  await expect(page.getByText('frame-cutout.png')).toBeVisible();
  const saved = page.locator('label[for="frame-file-input"] img');
  await expect(saved).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect.poll(() => saved.evaluate(img => img.naturalWidth)).toBe(1080);
  await edit.click();
  await modal.getByLabel('Width').press('Home');
  await modal.getByLabel('Edge softness').press('Home');
  await expect.poll(() => alpha(300)).toBe(255);
});

test('share sends a single composite JPEG and handles abort and fallback', async ({ page }) => {
  const events = () => page.evaluate(() =>
    JSON.parse(localStorage.getItem('mystory_campaign_events_sample') || '[]').map(e => e.event_type));
  const frame = await imageFile(page, 'image/png', true);
  await page.addInitScript(frame_url => {
    localStorage.setItem('mystory_campaigns', JSON.stringify([{
      slug: 'share-test', id: 'sample', title: 'Example', frame_url, is_active: true,
      start_date: '2020-01-01', end_date: '2099-01-01',
    }]));
    Object.defineProperties(navigator, {
      canShare: { value: () => !window.unsupported },
      share: { value: async payload => {
        if (window.failure) throw new DOMException('Share failed', window.failure);
        const [file] = payload.files;
        const img = new Image();
        img.src = URL.createObjectURL(file);
        await img.decode();
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.drawImage(img, 0, 0, 100, 100);
        window.shared = [Object.keys(payload), payload.files.length, file.type, img.width, img.height,
          ctx.getImageData(50, 50, 1, 1).data[0], ctx.getImageData(5, 5, 1, 1).data[2]];
      }},
    });
  }, 'data:image/png;base64,' + frame.buffer.toString('base64'));
  await page.goto('/c/share-test');
  await page.locator('#participant-photo-upload').setInputFiles(await imageFile(page, 'image/jpeg'));
  const share = page.getByRole('button', { name: 'Share', exact: true });
  await share.click();
  await expect.poll(() => page.evaluate(() => window.shared)).toEqual([['files'], 1, 'image/jpeg', 1080, 1080, expect.any(Number), expect.any(Number)]);
  const pixels = await page.evaluate(() => window.shared.slice(-2));
  expect(Math.min(...pixels)).toBeGreaterThan(240);
  await expect.poll(events).toEqual(['view', 'download']);
  await page.evaluate(() => { window.failure = 'AbortError'; });
  await share.click();
  await expect(page.locator('dialog')).toBeHidden();
  await page.evaluate(() => { window.failure = 'NotAllowedError'; });
  await share.click();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.evaluate(() => { window.unsupported = true; });
  await share.click();
  expect(await events()).toEqual(['view', 'download']);
  const download = page.waitForEvent('download');
  await page.getByText('Save Image', { exact: true }).click();
  expect((await download).suggestedFilename()).toBe('example_mystory.jpg');
  await expect.poll(events).toEqual(['view', 'download', 'download']);
});

test('local dashboard and analytics agree across tabs and reloads', async ({ page, context }) => {
  const network = [];
  context.on('request', request => {
    if (/localhost:54321|api\/log-event/.test(request.url())) network.push(request.url());
  });
  await page.goto('/dashboard');
  const frame = await imageFile(page, 'image/png', true);
  await page.evaluate(frame_url => {
    const campaign = {
      id: 'local-report', title: 'Report', slug: 'report', frame_url,
      creator_id: '00000000-0000-0000-0000-000000000000',
      is_active: true, is_public: true, start_date: '2020-01-01', end_date: '2099-01-01',
      stats: { views: 9, downloads: 3 },
    };
    localStorage.setItem('mystory_campaigns', JSON.stringify([campaign]));
  }, 'data:image/png;base64,' + frame.buffer.toString('base64'));
  await page.getByRole('button', { name: /Developer Bypass/ }).click();
  const metric = label => page.getByText(label, { exact: true }).locator('../..').locator('.tabular-nums');
  await expect(metric('Total Views')).toHaveText('9');
  const visitor = await context.newPage();
  await visitor.goto('/c/report');
  await expect(metric('Total Views')).toHaveText('10');
  await page.goto('/dashboard/campaign/local-report');
  await expect(metric('Total Views')).toHaveText('10');
  await visitor.locator('#participant-photo-upload').setInputFiles(await imageFile(visitor, 'image/jpeg'));
  await visitor.getByRole('button', { name: /Download Branded Image/ }).click();
  await expect(metric('Total Downloads')).toHaveText('4');
  await expect(metric('Conversion Ratio')).toHaveText('40%');
  await page.reload();
  await expect(metric('Total Downloads')).toHaveText('4');
  await page.goto('/dashboard');
  await expect(metric('Total Downloads')).toHaveText('4');
  await expect(metric('Conversion Rate')).toHaveText('40%');
  expect(network).toEqual([]);
});
