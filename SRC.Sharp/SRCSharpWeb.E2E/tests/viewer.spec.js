// @ts-check
// データビューア（SRCDataViewer）。置いたサイトのアーカイブ（viewer-fixtures.mjs が作る）を読み、データ・画像・音と、
// データの BGM を鳴らす帯（画面を移っても鳴り続ける）を確かめる（#1361、docs/gui/dataviewer.md）。
// CI の test-viewer は、データビューアの発行物を配信のルートに置いて動かす。配信されていなければ飛ばす（VIEWER_REQUIRED なら落とす）
const { test, expect } = require('@playwright/test');

const archive = id => `archive?id=${encodeURIComponent(id)}`;

// 上のメニュー（Bulma の navbar）がたたまれない幅にする
test.use({ viewport: { width: 1280, height: 900 } });

test.beforeEach(async ({ page }) => {
  const res = await page.goto('viewer.json');
  const served = !!res && res.status() === 200 && (await res.text()).includes('archiveIndexes');
  if (process.env.VIEWER_REQUIRED) {
    expect(served, 'データビューアとアーカイブが配信されていない（viewer-fixtures.mjs）').toBe(true);
  }
  test.skip(!served, 'データビューアとアーカイブが配信されていない');
});

test('アーカイブの一覧をメニューから開き、置いたサイトのシナリオとパックが並ぶ', async ({ page }) => {
  await page.goto('./');
  await page.locator('a.navbar-item[href="archives"]').click();
  await expect(page.getByText('E2E のシナリオ').first()).toBeVisible({ timeout: 60 * 1000 });
  await expect(page.getByText('E2E の素材').first()).toBeVisible();
});

test('シナリオのデータを、重ねたパックの画像と一緒に見る', async ({ page }) => {
  await page.goto(archive('scenarios/test'));
  await expect(page.getByText('テスト機').first()).toBeVisible({ timeout: 60 * 1000 });
    await expect(page.locator('img[src*="Bitmap/Unit/"]').first()).toBeVisible();
  // パイロットの顔の絵はシナリオに無く、重ねたパック（packs/assets）の Bitmap/Pilot から読む
  await page.getByText('Pilot', { exact: true }).click();
  await expect(page.locator('img[src*="packs/assets/Bitmap/Pilot/"]').first()).toBeVisible();
});

test('データの BGM を鳴らし、画面を移っても鳴り続け、止められる', async ({ page }) => {
  test.skip(!process.env.SRC_SOUNDFONT_ARCHIVE, 'SoundFont のパックが無い（viewer-fixtures.mjs に .sf2 を渡す）');
  await page.goto(archive('scenarios/test'));
  // ユニットの特殊能力「ＢＧＭ」（unit_bgm.mid）のボタン。重ねたパックの Midi にあるので鳴らせる
  const bgm = page.getByRole('button', { name: 'unit_bgm.mid' });
  await expect(bgm.first()).toBeVisible({ timeout: 60 * 1000 });
  await bgm.first().click();
  const bar = page.locator('.src-bgm-bar');
  await expect(bar).toBeVisible({ timeout: 60 * 1000 });
  await expect(bar).toContainText('unit_bgm.mid');
  // 別の画面（アーカイブの一覧）へ移っても、帯は残る
  await page.locator('a.navbar-item[href="archives"]').click();
  await expect(page.getByText('E2E の素材').first()).toBeVisible();
  await expect(bar).toBeVisible();
  await bar.getByRole('button', { name: '止める' }).click();
  await expect(bar).toBeHidden();
});

test('画像のタブで、データで使っていない絵だけに絞れる', async ({ page }) => {
  await page.goto(archive('scenarios/test'));
  await page.locator('.tabs').getByText('画像').click();
  // 画像は 1 つずつ figure に並ぶ（title はアーカイブの中の道）
  const image = name => page.locator(`figure.src-archive-image[title$="${name}"]`);
  await expect(image('使っていない絵.bmp')).toHaveCount(1, { timeout: 60 * 1000 });
  await expect(image('テスト機.bmp')).toHaveCount(1);
  // データ（robot.txt の「テスト機.bmp」）で使っている絵にだけ印が付く
  await expect(image('テスト機.bmp')).toContainText('データで使用');
  await expect(image('使っていない絵.bmp')).not.toContainText('データで使用');
  await page.getByText('データで使っていないものだけ').click();
  await expect(image('使っていない絵.bmp')).toHaveCount(1);
  await expect(image('テスト機.bmp')).toHaveCount(0);
});

test('音のタブで、効果音と MIDI が並び、MIDI を合成して鳴らせる', async ({ page }) => {
  await page.goto(archive('packs/assets'));
  await page.locator('.tabs').getByText('音').click();
  await expect(page.getByText('se.wav')).toBeVisible({ timeout: 60 * 1000 });
  await expect(page.locator('audio').first()).toBeAttached();
  test.skip(!process.env.SRC_SOUNDFONT_ARCHIVE, 'SoundFont のパックが無い');
  await page.getByRole('button', { name: '合成して鳴らす' }).first().click();
  await expect(page.locator('.src-bgm-bar')).toBeVisible({ timeout: 60 * 1000 });
});

test('比べる: 組の評価を並べ替え、横並べにし、作品と自分のデータの位置を見る（#1628）', async ({ page }) => {
  await page.goto('./');
  await page.locator('a.navbar-item[href="compare"]').click();
  const ranking = page.locator('.src-compare-ranking');
  await expect(ranking).toBeVisible({ timeout: 60 * 1000 });
  // 既定は初動火力の実効性能の大きい順。いちばん上は主人公／主役機
  await expect(ranking.locator('tbody tr').first()).toContainText('主人公');
  await expect(ranking.locator('tbody tr')).toHaveCount(4);
  // 区分で絞る
  await page.locator('.src-compare-filters select').first().selectOption('Sharp');
  await expect(ranking.locator('tbody tr')).toHaveCount(1);
  await page.locator('.src-compare-filters select').first().selectOption('');
  // 2 組を横並べに足す
  await ranking.locator('tbody tr').nth(0).locator('button').click();
  await ranking.locator('tbody tr').nth(1).locator('button').click();
  await page.locator('a[data-tab="side"]').click();
  const side = page.locator('.src-compare-side');
  await expect(side).toBeVisible();
  await expect(side.locator('thead th')).toHaveCount(3);
  await expect(page.locator('svg.src-radar polygon[fill-opacity]')).toHaveCount(2);
  // URL に選んだ組が残る（読み直しても同じ並び）
  expect(page.url()).toContain('pairs=');
  await page.reload();
  await expect(page.locator('.src-compare-side thead th')).toHaveCount(3, { timeout: 60 * 1000 });
  // 作品: 役割表の無い作品だけに絞る
  await page.locator('a[data-tab="works"]').click();
  const works = page.locator('.src-compare-works');
  await expect(works.locator('tbody tr')).toHaveCount(3);
  await page.getByLabel(/役割表の無い作品だけ|Only titles without a role table/).check();
  await expect(works.locator('tbody tr')).toHaveCount(2);
  // 位置: 自分のデータ（Sharp）の組が、ほかの区分の中でどこにいるか
  await page.locator('a[data-tab="position"]').click();
  const position = page.locator('.src-compare-position');
  await expect(position.locator('tbody tr')).toHaveCount(1);
  await expect(position).toContainText('自作の主人公');
  await expect(position.locator('.src-compare-bar').first()).toBeVisible();
});

test('比べる: 推定の組を外し、ユニット・パイロットだけでも比べる（#1635・#1636）', async ({ page }) => {
  await page.goto('./compare');
  const ranking = page.locator('.src-compare-ranking');
  await expect(ranking).toBeVisible({ timeout: 60 * 1000 });
  // 既定は確かな組だけ。推定の組を含めると、いちばん強い推定の組が上に来て、印が付く
  await expect(ranking).not.toContainText('推定の隊長');
  await page.locator('.src-compare-sure input').uncheck();
  await expect(ranking.locator('tbody tr')).toHaveCount(5);
  await expect(ranking.locator('tbody tr').first()).toContainText('推定の隊長');
  await expect(ranking.locator('tbody tr').first().locator('.src-compare-guess')).toBeVisible();
  expect(page.url()).toContain('guess=1');
  // ユニットだけ: 組の無いユニットも並ぶ。HP の大きい順
  await page.locator('.src-compare-mode button[data-mode="unit"]').click();
  const single = page.locator('.src-compare-single');
  await expect(single.locator('tbody tr')).toHaveCount(6);
  await expect(single.locator('tbody tr').first()).toContainText('乗り手の無い機体');
  await single.locator('tbody tr').nth(0).locator('button').click();
  await single.locator('tbody tr').nth(1).locator('button').click();
  await page.locator('a[data-tab="side"]').click();
  await expect(page.locator('.src-compare-single-side thead th')).toHaveCount(3);
  await expect(page.locator('svg.src-radar polygon[fill-opacity]')).toHaveCount(2);
  expect(page.url()).toContain('mode=unit');
  expect(page.url()).toContain('units=');
  // パイロットだけ: 格闘の大きい順（帯は既定の最上位）
  await page.locator('.src-compare-mode button[data-mode="pilot"]').click();
  await page.locator('a[data-tab="ranking"]').click();
  await expect(single.locator('tbody tr')).toHaveCount(5);
  await expect(single.locator('tbody tr').first()).toContainText('推定の隊長');
});

test('比べる: スマートフォンの幅で横にはみ出さない（#1634）', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./compare');
  const ranking = page.locator('.src-compare-ranking');
  await expect(ranking).toBeVisible({ timeout: 60 * 1000 });
  // 絞り込みは畳まれていて、ボタンで開く
  await expect(page.locator('.src-compare-filters')).toBeHidden();
  await page.locator('.src-compare-filters-toggle').click();
  await expect(page.locator('.src-compare-filters')).toBeVisible();
  for (const mode of ['pair', 'unit', 'pilot']) {
    await page.locator(`.src-compare-mode button[data-mode="${mode}"]`).click();
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, mode).toBeLessThanOrEqual(390);
  }
  // 本文の左右に余白がある
  const box = await page.locator('.src-compare h1').boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(12);
});

test('データビューア: ユニットとパイロットをコピーし、VS Code へ送るリンクを持つ（7474/SRC#1656）', async ({ page }) => {
  await page.addInitScript(() => {
    window.__copied = [];
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.__copied.push(text); } },
      configurable: true,
    });
  });
  await page.goto(archive('scenarios/test'));
  await expect(page.getByText('テスト機').first()).toBeVisible({ timeout: 60 * 1000 });
  const unitCard = page.locator('#unit-テスト機');
  const unitCopy = unitCard.locator('.src-copy-data');
  const unitVsCode = unitCard.locator('.src-send-vscode');
  await expect(unitCopy).toBeVisible();
  const unitHref = await unitVsCode.getAttribute('href');
  expect(unitHref).toContain('vscode://koudenpa.src-vscode/addData?kind=unit');
  expect(decodeURIComponent(unitHref)).toContain('テスト機');
  await unitCopy.click();
  await expect(unitCopy).toContainText(/コピーしました|Copied/);
  expect(await page.evaluate(() => window.__copied.at(-1))).toContain('テスト機');

  await page.getByText('Pilot', { exact: true }).click();
  const pilotCard = page.locator('#pilot-テストパイロット');
  const pilotCopy = pilotCard.locator('.src-copy-data');
  const pilotVsCode = pilotCard.locator('.src-send-vscode');
  await expect(pilotCopy).toBeVisible({ timeout: 60 * 1000 });
  const pilotHref = await pilotVsCode.getAttribute('href');
  expect(pilotHref).toContain('vscode://koudenpa.src-vscode/addData?kind=pilot');
  await pilotCopy.click();
  await expect(pilotCopy).toContainText(/コピーしました|Copied/);
  expect((await page.evaluate(() => window.__copied.length))).toBeGreaterThanOrEqual(2);
});

test('比べる: 散布図で点をクリックして横並べに選び、SRC#Studio で 1 戦試すリンクを作る（7474/SRC#1715）', async ({ page }) => {
  await page.goto('./compare');
  await expect(page.locator('.src-compare-ranking')).toBeVisible({ timeout: 60 * 1000 });

  // 組モードの散布図タブ
  await page.locator('a[data-tab="scatter"]').click();
  const svg = page.locator('svg.src-scatter');
  await expect(svg).toBeVisible();
  await expect(svg.locator('.src-scatter-dot')).toHaveCount(4);

  // 散布図の点を 2 つクリックして横並べ候補に追加
  await svg.locator('circle.src-scatter-dot').first().click();
  await expect(svg.locator('.src-scatter-dot.is-selected')).toHaveCount(1);
  await svg.locator('circle.src-scatter-dot').first().click();
  await expect(svg.locator('.src-scatter-dot.is-selected')).toHaveCount(2);

  // 横並べタブに切り替えると 2 組が並び、「SRC#Studio で 1 戦試す」リンクに matchup JSON が入る
  await page.locator('a[data-tab="side"]').click();
  await expect(page.locator('.src-compare-side thead th')).toHaveCount(3);
  const studioLink = page.locator('a.src-compare-play-studio');
  await expect(studioLink).toBeVisible();
  const href = await studioLink.getAttribute('href');
  expect(href).toContain('https://7474.github.io/SRC/studio/?tab=quick&matchup=');
  const matchup = JSON.parse(new URL(href).searchParams.get('matchup'));
  expect(matchup.allies.length).toBe(1);
  expect(matchup.enemies.length).toBe(1);

  // ユニット・パイロットモードでも散布図が描画される
  for (const mode of ['unit', 'pilot']) {
    await page.locator(`.src-compare-mode button[data-mode="${mode}"]`).click();
    await page.locator('a[data-tab="scatter"]').click();
    await expect(page.locator('svg.src-scatter')).toBeVisible();
    expect(await page.locator('svg.src-scatter .src-scatter-dot').count()).toBeGreaterThanOrEqual(4);
  }
});

