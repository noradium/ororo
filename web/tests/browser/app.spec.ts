import { test, expect } from '../helpers/session';
import { dayKey, monthRange, shiftMonth } from '../../src/model';

test('shows four recording options and restores the selected cat’s background', async ({
  page,
}) => {
  await page.goto('/');
  const diary = page.locator('.diary');
  const background = () => diary.evaluate((el) => getComputedStyle(el).backgroundColor);
  await expect(page.locator('.cat-card.monet')).toHaveAccessibleName('モネ');
  await expect(page.locator('.cat-card.renoir')).toHaveAccessibleName('ルノワール');
  await expect(page.locator('.record-grid strong')).toHaveText([
    'うんち',
    'ご飯廃棄',
    '嘔吐',
    'おめめ痛々',
  ]);
  await expect(diary).not.toContainText('おしっこ');
  const monet = await background();
  await page.locator('.cat-card.renoir').click();
  const renoir = await background();
  expect(renoir).not.toBe(monet);
  await expect(diary).not.toContainText('おしっこ');
  await page.reload();
  await expect(diary).toHaveCSS('background-color', renoir);
  await page.locator('.cat-card.monet').click();
  await expect(diary).toHaveCSS('background-color', monet);
});

test('records eye pain per cat, persists it and updates the daily total and calendar', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'モネのおめめ痛々を記録', exact: true }).click();
  await expect(page.locator('.history-list')).toContainText('おめめ痛々');
  await expect(page.locator('.summary')).toContainText('おめめ痛々 1回');
  await expect(
    page.getByRole('button', { name: `${dayKey(Date.now())}、記録1件`, exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator('.history-list')).toContainText('おめめ痛々');
  await page.locator('.cat-card.renoir').click();
  await expect(page.getByText('この日の記録はまだありません。')).toBeVisible();
  await expect(page.locator('.summary')).toContainText('おめめ痛々 0回');
  await page.getByRole('button', { name: 'ルノワールのおめめ痛々を記録', exact: true }).click();
  await expect(page.locator('.summary')).toContainText('おめめ痛々 1回');
});

test('opens an invitation received while the app is already running', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    location.hash = `invite=${'a'.repeat(43)}`;
  });
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: '家族に参加する' }),
  ).toBeVisible();
});

test('records each cat separately, validates food, survives reload and confirms deletion', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'ORORO', exact: true })).toBeVisible();
  await expect(page.locator('body')).not.toHaveText(/undefined/);
  await page.getByRole('button', { name: 'モネのうんちを記録', exact: true }).click();
  await expect(page.locator('.history-list')).toContainText('うんち');
  await page.locator('.cat-card.renoir').click();
  await expect(page.getByText('この日の記録はまだありません。')).toBeVisible();
  await page.getByRole('button', { name: 'ルノワールのご飯廃棄を記録', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('残っているご飯の量').fill('-1');
  await dialog.getByRole('button', { name: '記録する', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('0〜10000');
  await dialog.getByLabel('残っているご飯の量').fill('12.5');
  await dialog.getByRole('button', { name: '記録する', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('.history-list')).toContainText('12.5 g');
  await page.reload();
  await expect(page.locator('.cat-card.renoir')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.history-list')).toContainText('12.5 g');
  await page.getByRole('button', { name: /ご飯廃棄を削除/ }).click();
  await dialog.getByRole('button', { name: 'キャンセル' }).click();
  await expect(page.locator('.history-list')).toContainText('12.5 g');
  await page.getByRole('button', { name: /ご飯廃棄を削除/ }).click();
  await dialog.getByRole('button', { name: '削除する' }).click();
  await expect(page.getByText('この日の記録はまだありません。')).toBeVisible();
  await page.locator('.cat-card.monet').click();
  await expect(page.locator('.history-list')).toContainText('うんち');
  await expect(page.locator('.history-list')).not.toContainText('ご飯廃棄');
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 390);
  await page.screenshot({ path: 'test-results/ororo-mobile.png', fullPage: true });
});

test('migrates legacy JSON, reassigns a cat and deduplicates repeat imports', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '保存・取り込み' }).click();
  const body = JSON.stringify({
    version: 1,
    records: [{ id: 'android-old', timestamp: Date.now(), type: 'PEE', grams: null }],
  });
  page.once('dialog', (d) => d.accept());
  await page.locator('input[type=file]').setInputFiles({
    name: 'android.json',
    mimeType: 'application/json',
    buffer: Buffer.from(body),
  });
  await expect(page.getByRole('status').filter({ hasText: '1件を取り込みました' })).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await page.locator('input[type=file]').setInputFiles({
    name: 'android.json',
    mimeType: 'application/json',
    buffer: Buffer.from(body),
  });
  await expect(page.getByRole('status').filter({ hasText: '0件を取り込みました' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: '閉じる', exact: true }).click();
  await page.getByRole('button', { name: /未分類の記録を振り分ける/ }).click();
  await expect(page.getByRole('button', { name: '未分類のうんちを記録' })).toBeDisabled();
  await page.getByRole('button', { name: '猫を選ぶ', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'ルノワール', exact: true }).click();
  await expect(page.locator('.history-list')).toContainText('おしっこ');
  await expect(page.locator('.summary')).toContainText('おしっこ 1回');
  await expect(page.locator('.calendar-key')).toContainText('おしっこ');
  await expect(page.locator('.day.selected .record-dot.pee')).toHaveCount(1);
  await expect(page.getByRole('option', { name: 'おしっこ' })).toHaveCount(0);
  await page.getByRole('button', { name: '保存・取り込み' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '全記録をJSONに書き出す' }).click();
  const file = await download;
  const stream = await file.createReadStream();
  const chunks = [];
  for await (const chunk of stream!) chunks.push(chunk);
  const exported = JSON.parse(Buffer.concat(chunks).toString());
  expect(exported.version).toBe(3);
  expect(exported.records).toHaveLength(1);
  expect(exported.records[0]).toMatchObject({ id: 'android-old', catId: 'RENOIR', type: 'PEE' });
});

test('opens historical months and shows per-cat calendar counts', async ({ page }) => {
  const month = shiftMonth(dayKey(Date.now()).slice(0, 7), -1);
  const timestamp = monthRange(month)[0] + 12 * 3600000;
  await page.goto('/');
  await page.getByRole('button', { name: '保存・取り込み' }).click();
  page.once('dialog', (d) => d.accept());
  await page.locator('input[type=file]').setInputFiles({
    name: 'history.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 2,
        records: [{ id: 'historical', cat: 'MONET', timestamp, type: 'VOMIT', grams: null }],
      }),
    ),
  });
  await expect(page.getByRole('status').filter({ hasText: '1件を取り込みました' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: '閉じる', exact: true }).click();
  await page.getByRole('button', { name: '前の月' }).click();
  await page.getByRole('button', { name: `${month}-01、記録1件`, exact: true }).click();
  await expect(page.locator('.history-list')).toContainText('嘔吐');
  await page.locator('.cat-card.renoir').click();
  await expect(
    page.getByRole('button', { name: `${month}-01、記録0件`, exact: true }),
  ).toBeVisible();
  await expect(page.getByText('この日の記録はまだありません。')).toBeVisible();
});

test('shows only the selected record type in the calendar, graph and daily history', async ({
  page,
}) => {
  const month = shiftMonth(dayKey(Date.now()).slice(0, 7), -1);
  const start = monthRange(month)[0];
  const firstDay = start + 3600000;
  const secondDay = start + 25 * 3600000;
  await page.goto('/');
  await page.getByRole('button', { name: '保存・取り込み' }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('input[type=file]').setInputFiles({
    name: 'counts.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 3,
        records: [
          ['a', 'MONET', 'VOMIT', firstDay, null],
          ['b', 'MONET', 'VOMIT', firstDay, null],
          ['c', 'MONET', 'POOP', firstDay, null],
          ['d', 'MONET', 'POOP', secondDay, null],
          ['e', 'RENOIR', 'VOMIT', firstDay, null],
          ['f', 'MONET', 'VOMIT', start - 1, null],
          ['g', 'MONET', 'VOMIT', firstDay, secondDay],
        ].map(([id, catId, type, occurredAt, deletedAt]) => ({
          id,
          catId,
          type,
          occurredAt,
          deletedAt,
          grams: null,
          createdBy: 'import',
        })),
      }),
    ),
  });
  await expect(page.getByRole('status').filter({ hasText: '7件を取り込みました' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: '閉じる', exact: true }).click();
  await page.getByRole('button', { name: '前の月' }).click();
  const first = page.getByRole('button', { name: `${month}-01、記録3件` });
  const poop = first.locator('.record-dot.poop');
  const vomit = first.locator('.record-dot.vomit');
  await expect(poop).toHaveCount(1);
  await expect(vomit).toHaveCount(2);
  const poopColor = await poop.evaluate((dot) => getComputedStyle(dot).backgroundColor);
  expect(await vomit.first().evaluate((dot) => getComputedStyle(dot).backgroundColor)).not.toBe(
    poopColor,
  );
  await expect(first).toHaveAttribute('title', 'うんち1回、嘔吐2回');
  const colorKey = page.getByRole('list', { name: '記録の色' });
  await expect(colorKey.getByRole('listitem')).toHaveCount(4);

  const type = page.getByLabel('記録の種類');
  await type.selectOption('VOMIT');
  const vomitDay = page.getByRole('button', { name: `${month}-01、嘔吐2回` });
  await expect(vomitDay.locator('.record-dot')).toHaveCount(2);
  await expect(vomitDay.locator('.record-dot.poop')).toHaveCount(0);
  await expect(colorKey).toHaveText('嘔吐');
  await vomitDay.click();
  const history = page.locator('.history-list li');
  await expect(history).toHaveCount(2);
  await expect(page.locator('.history-list')).not.toContainText('うんち');
  await page.getByRole('button', { name: '日別グラフ', exact: true }).click();
  await expect(page.getByRole('img', { name: '嘔吐の日別回数グラフ' })).toBeVisible();
  await expect(page.locator('.record-chart figcaption')).toContainText('月合計 2回');
  await expect(page.getByLabel('日付別の回数')).toHaveCount(0);
  await expect(page.locator('.chart-day.selected')).toHaveAttribute('title', '1日 2回');
  await expect
    .poll(async () => (await page.locator('.chart-day.selected span').boundingBox())?.height)
    .toBeGreaterThan(0);

  await type.selectOption('POOP');
  await expect(page.locator('.record-chart figcaption')).toContainText('月合計 2回');
  await expect(page.locator('.chart-day').nth(1)).toHaveAttribute('title', '2日 1回');
  await page.getByRole('button', { name: 'カレンダー', exact: true }).click();
  await page.getByRole('button', { name: `${month}-02、うんち1回` }).click();
  await expect(history).toHaveCount(1);
  await expect(history).toContainText('うんち');
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 390);

  await type.selectOption('VOMIT');
  await page.locator('.cat-card.renoir').click();
  await page.getByRole('button', { name: '日別グラフ', exact: true }).click();
  await expect(page.locator('.record-chart figcaption')).toContainText('月合計 1回');
  await page.getByRole('button', { name: 'カレンダー', exact: true }).click();
  await expect(page.getByRole('button', { name: `${month}-01、嘔吐1回` })).toBeVisible();
});

test('adds a missed record and corrects its date across months', async ({ page }) => {
  const current = dayKey(Date.now());
  const month = shiftMonth(current.slice(0, 7), -1);
  const original = `${month}-01`;
  await page.goto('/');
  await page.getByRole('button', { name: '前の月' }).click();
  await page.getByRole('button', { name: `${original}、記録0件`, exact: true }).click();
  await page.getByRole('button', { name: '過去の記録を追加' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('option', { name: 'おしっこ' })).toHaveCount(0);
  const dateTime = dialog.getByLabel('記録日時（日本時間）');
  await expect(dateTime).toHaveValue(new RegExp(`^${original}T`));
  await dateTime.fill(`${original}T08:15`);
  await dialog.getByLabel('記録の種類').selectOption('FOOD');
  await dialog.getByLabel('残っているご飯の量').fill('0');
  await dialog.getByRole('button', { name: '記録する', exact: true }).click();
  await expect(page.locator('.history-list')).toContainText('08:15');
  await expect(page.locator('.history-list')).toContainText('0 g');
  await expect(
    page.getByRole('button', { name: `${original}、記録1件`, exact: true }),
  ).toBeVisible();

  await page.getByRole('button', { name: '日時を変更', exact: true }).click();
  await expect(dateTime).toHaveValue(`${original}T08:15`);
  await dateTime.fill(`${current}T00:00`);
  await dialog.getByRole('button', { name: '変更を保存', exact: true }).click();
  await expect(
    page.getByRole('button', { name: `${current}、記録1件`, exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.history-list')).toContainText('00:00');
  await page.reload();
  await expect(page.locator('.history-list')).toContainText('0 g');
  await page.getByRole('button', { name: '前の月' }).click();
  await expect(
    page.getByRole('button', { name: `${original}、記録0件`, exact: true }),
  ).toBeVisible();
});

test('installed service worker opens offline and persists a new record across offline reloads', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'モネの嘔吐を記録', exact: true }).click();
  await expect(page.locator('.history-list')).toContainText('嘔吐');
  await page.reload();
  await expect(page.locator('.history-list')).toContainText('嘔吐');
  await context.setOffline(false);
});

test('keeps the signed-in diary responsive on desktop', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'ORORO', exact: true })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: 'test-results/ororo-desktop.png', fullPage: true });
});
