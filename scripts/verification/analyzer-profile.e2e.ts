import { expect, test } from "@playwright/test";
import snapshot from "../../src/lib/analyzer-discovery-snapshot.json";
import collection from "../../src/lib/analyzer-public-catalogue.json";
import { RATING_KEY } from '../../src/lib/collection-analyzer';
import { PREFERENCE_STORAGE_KEY } from '../../src/lib/analyzer-profile';
import { FEEDBACK_KEY } from '../../src/lib/analyzer-report';

test("personal profile and unowned recommendations load, respond to preferences and constraints, and keep legacy tools", async ({page}) => {
  const writes:string[]=[];
  page.on("request", req=>{ if(["POST","PUT","PATCH","DELETE"].includes(req.method()) && req.url().includes("/api/")) writes.push(req.url()); });
  await page.goto("/analyzer");
  const profile=page.getByRole("region",{name:"我的收藏與喜好"});
  await expect(profile).toBeVisible();
  await expect(profile.getByText(/納入分析的收藏 151 款.*已評分 0 款/)).toBeVisible();
  await expect(profile.getByText("目前的評分還看不出明顯喜好",{exact:true})).toBeVisible();
  const discovery=page.locator("section[aria-labelledby='profile-discovery']");
  await expect(discovery.getByRole("heading",{name:"找新遊戲",exact:true})).toBeVisible();
  await expect(discovery.getByRole("heading",{name:"從現有收藏找相似的遊戲"})).toBeVisible();
  const cards=discovery.locator("article");
  await expect(cards).toHaveCount(6);
  await expect(discovery.getByText(/符合條件 280 款，其中 244 款有推薦理由/)).toBeVisible();
  await expect(cards.first().getByText("為什麼值得看看？")).toBeVisible();
  const fullInfo=cards.first().getByText("完整遊戲資訊",{exact:true});
  await fullInfo.click();
  await expect(cards.first().getByText(/設計師：/)).toBeVisible();
  await fullInfo.click();
  const more=cards.first().getByText(/另外 \d+ 個相似之處/);
  if(await more.count()){ await more.click(); await expect(cards.first().locator("details[open] li").first()).toBeVisible(); await more.click(); }
  await discovery.getByText("查看篩選與計算方式",{exact:true}).click();
  await expect(discovery.getByText(/來源資料共 428 筆/)).toBeVisible();
  const owned=new Set(collection.map(g=>g.bggId));
  const records=new Map(snapshot.games.map(g=>[g.id,g]));
  const ids=async()=>Promise.all((await cards.all()).map(async card=>{
    const link=await card.getByRole("link").first().getAttribute("href");
    return Number(link?.split("/").pop());
  }));
  for(const id of await ids()) {
    expect(owned.has(id)).toBe(false);
    expect(records.get(id)?.baseVerified).toBe(true);
  }
  const orig=await ids();
  const details=page.locator("#profile-preference-editor");
  await details.locator("summary").click();
  await expect(details.getByText(/目前設定 0 項/)).toBeVisible();
  await details.getByLabel("偏好類別").selectOption("mechanics");
  const label=details.getByLabel("收藏中的項目");
  await label.selectOption("Cooperative Game");
  await details.getByRole("button",{name:"喜歡",exact:true}).click();
  await expect(discovery.getByRole("heading",{name:"依你的喜好推薦"})).toBeVisible();
  await expect(discovery.getByText(/你喜歡的特色：合作遊戲/).first()).toBeVisible();
  await expect.poll(ids).not.toEqual(orig);
  await page.reload();
  await expect(discovery.getByRole("heading",{name:"依你的喜好推薦"})).toBeVisible();
  const player=discovery.getByLabel("遊玩人數（選填）");
  const time=discovery.getByLabel("可玩多久（分鐘，選填）");
  await player.fill("2"); await time.fill("120");
  await expect.poll(async()=> (await ids()).length).toBeGreaterThan(0);
  for(const id of await ids()){
    const g=records.get(id);
    expect(g?.minPlayers??Infinity).toBeLessThanOrEqual(2);
    expect(g?.maxPlayers??0).toBeGreaterThanOrEqual(2);
    expect(g?.playTime??Infinity).toBeLessThanOrEqual(120);
    expect(g?.tags.mechanics).toContain("Cooperative Game");
  }
  await time.fill("0");
  await expect(discovery.getByRole("alert")).toBeVisible();
  await expect(cards).toHaveCount(0);
  await time.fill("120");
  await page.locator("#profile-details summary").click();
  await expect(page.locator("#profile-styles")).toBeVisible();
  await expect(page.locator("#profile-details").getByText(/不是 BGG 社群評分/)).toBeVisible();
  await expect(page.locator("#profile-details").getByText("共享版圖經營",{exact:true})).toBeVisible();
  const legacy=page.locator("#custom-playstyles");
  await expect(legacy.getByRole("combobox",{name:"玩法",exact:true})).toBeVisible();
  await expect(page.getByText("買前比較",{exact:true}).last()).toBeVisible();
  await expect(page.getByRole("button",{name:"匯出備份",exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  expect(writes).toEqual([]);
});

test('BOARD-38 weight lists and all eight playstyles expose actual evidence', async ({ page }) => {
  await page.goto('/analyzer');
  await expect(page.getByRole('heading', { name: '我的桌遊分析', exact: true })).toBeVisible();
  const report = page.locator('#my-collection');
  const dialog = page.getByRole('dialog');
  for (const [name, count] of [['重度超過 3', 78], ['重度不超過 3', 67], ['沒有重度資料', 6]] as const) {
    const opener = report.getByRole('button', { name: new RegExp(`${name}\\s*${count} 款`) });
    await opener.click();
    await expect(dialog.getByRole('heading', { name: `${name}｜${count} 款` })).toBeVisible();
    await expect(dialog.getByRole('listitem')).toHaveCount(count);
    const first = await dialog.getByRole('listitem').first().locator('span').first().innerText();
    await dialog.getByLabel('搜尋收藏中的遊戲').fill(first.split(' · ')[0]);
    await expect(dialog.getByRole('listitem').first()).toContainText(first.split(' · ')[0]);
    await dialog.getByLabel('搜尋收藏中的遊戲').fill('BOARD38-NOT-A-REAL-GAME');
    await expect(dialog.getByText('找不到符合名稱的遊戲')).toBeVisible();
    await expect(dialog.getByLabel('搜尋收藏中的遊戲')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  }
  await report.getByRole('button', { name: /查看全部 8 種玩法|看看收藏中的玩法（8 種）/ }).click();
  const styles = [['空間配置', 97, 7], ['行動資源競爭', 124, 0], ['共享版圖經營', 51, 0], ['引擎構築', 102, 2], ['市場與競標', 48, 2], ['行動時機', 150, 0], ['推理與隱藏資訊', 100, 3], ['協作分工', 23, 0]] as const;
  for (const [name, yes, unknown] of styles) {
    await dialog.getByRole('button', { name: new RegExp(`^${name}`) }).click();
    await expect(dialog.getByRole('listitem')).toHaveCount(yes);
    await dialog.getByLabel('查核結果').selectOption('no');
    await expect(dialog.getByText(`顯示 ${151 - yes - unknown} / ${151 - yes - unknown} 款`, { exact: true })).toBeVisible();
    await dialog.getByLabel('查核結果').selectOption('unknown');
    await expect(dialog.getByText(`顯示 ${unknown} / ${unknown} 款`, { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: '回到全部玩法' }).click();
  }
  await dialog.getByRole('button', { name: '關閉' }).click();
});

test('BOARD-38 preserves independent feedback through reload and removes only the requested record', async ({ page }) => {
  await page.goto('/analyzer');
  const discovery = page.locator('#discover');
  const first = discovery.locator('article').first();
  const dialog = page.getByRole('dialog');
  const link = await first.getByRole('link').first().getAttribute('href');
  await first.getByRole('button', { name: '加入想買清單' }).click();
  await first.getByRole('button', { name: '玩過？給評價' }).click();
  await dialog.getByLabel('玩後感想（選填）').fill('想再和朋友玩一次');
  await dialog.getByRole('button', { name: '想再玩', exact: true }).click();
  await page.reload();
  await expect(first.getByRole('button', { name: '已在想買清單' })).toBeVisible();
  await expect(first.getByText(/想再和朋友玩一次/)).toBeVisible();
  await first.getByRole('button', { name: '先跳過' }).click();
  await dialog.getByRole('button', { name: '時間太長' }).click();
  await expect(first.getByRole('link').first()).not.toHaveAttribute('href', link!);
  await page.reload();
  await discovery.getByRole('button', { name: /想買 1 款 · 跳過 1 款/ }).click();
  await expect(dialog.getByText('跳過：時間太長')).toBeVisible();
  await expect(dialog.getByText(/想再和朋友玩一次/)).toBeVisible();
  await dialog.getByRole('button', { name: '撤回跳過' }).click();
  await dialog.getByRole('button', { name: '回到推薦' }).click();
  await expect(first.getByRole('link').first()).toHaveAttribute('href', link!);
  await expect(first.getByRole('button', { name: '已在想買清單' })).toBeVisible();
  await discovery.getByRole('button', { name: '復原', exact: true }).click();
  await expect(first.getByRole('link').first()).not.toHaveAttribute('href', link!);
});

test('BOARD-38 records the original three choices and leaves recommendation order unchanged', async ({ page }) => {
  await page.goto('/analyzer');
  const discovery = page.locator('#discover');
  const links = () => discovery.locator('article h3 a').evaluateAll(items => items.map(item => item.getAttribute('href')));
  await expect(discovery.locator('article')).toHaveCount(6);
  const before = await links();
  await page.getByRole('button', { name: '選出喜歡的遊戲' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '都喜歡', exact: true }).click();
  await dialog.getByRole('button', { name: '稍後再答' }).click();
  await page.reload();
  await expect(page.getByText(/已回答 1\/3 題/)).toBeVisible();
  await page.getByRole('button', { name: '選出喜歡的遊戲' }).click();
  await dialog.getByRole('button', { name: '都不想玩', exact: true }).click();
  await dialog.getByRole('button', { name: '沒玩過／不了解', exact: true }).click();
  await expect(dialog.getByRole('listitem')).toHaveCount(3);
  await expect(dialog.getByRole('listitem').nth(0)).toContainText('都喜歡');
  await expect(dialog.getByRole('listitem').nth(1)).toContainText('都不想玩');
  await expect(dialog.getByRole('listitem').nth(2)).toContainText('沒玩過／不了解');
  await dialog.getByRole('button', { name: '回到分析' }).click();
  await page.reload();
  await expect(page.getByText(/已回答 3\/3 題/)).toBeVisible();
  await expect.poll(links).toEqual(before);
});

test('BOARD-38 supports solo filtering, empty recovery and evidence-based comparison', async ({ page }) => {
  await page.goto('/analyzer');
  const discovery = page.locator('#discover');
  const records = new Map(snapshot.games.map(game => [game.id, game]));
  await discovery.getByLabel('遊玩人數（選填）').fill('1');
  await discovery.getByLabel('可玩多久（分鐘，選填）').fill('120');
  await expect(discovery.locator('article').first()).toBeVisible();
  for (const card of await discovery.locator('article').all()) {
    const href = await card.getByRole('link').first().getAttribute('href');
    const game = records.get(Number(href?.split('/').pop()));
    expect(game?.minPlayers).toBe(1);
    expect(game?.maxPlayers ?? 0).toBeGreaterThanOrEqual(1);
    expect(game?.playTime ?? Infinity).toBeLessThanOrEqual(120);
  }
  await discovery.getByLabel('搜尋遊戲名稱').fill('BOARD-38-NO-MATCH');
  await expect(discovery.locator('article')).toHaveCount(0);
  await discovery.getByRole('button', { name: '清除搜尋與條件' }).click();
  await expect(discovery.locator('article')).toHaveCount(6);
  await discovery.locator('article').first().getByRole('button', { name: '看推薦理由' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: '和你已有的遊戲相比' })).toBeVisible();
  await expect(dialog.getByText(/最佳人數尚未確認/)).toBeVisible();
  await expect(dialog.getByText(/共同特色：/).first()).toBeVisible();
  await expect(dialog.getByText(/候選遊戲多出的特色：/).first()).toBeVisible();
  await expect(dialog.getByText(/共同特色：/).nth(1)).toBeVisible();
});

test('BOARD-38 legacy imports preserve feedback and full backups restore all local sections', async ({ page }) => {
  await page.goto('/analyzer');
  const first = page.locator('#discover article').first();
  await first.getByRole('button', { name: '加入想買清單' }).click();
  const id = collection.find(game => game.bggId !== 280885)!.bggId;
  const upload = page.getByLabel('匯入評分備份');
  await upload.setInputFiles({ name: 'legacy.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version: 1, ratings: { [id]: 8 } })) });
  await expect(page.getByText('已匯入評分，分析已更新。', { exact: true })).toBeVisible();
  await expect(first.getByRole('button', { name: '已在想買清單' })).toBeVisible();
  const editor = page.locator('#profile-preference-editor');
  await editor.locator('summary').click();
  await editor.getByLabel('偏好類別').selectOption('mechanics');
  await editor.getByLabel('收藏中的項目').selectOption('Cooperative Game');
  await editor.getByRole('button', { name: '喜歡', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: '匯出備份', exact: true }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '只清除本功能紀錄' }).click();
  await expect(page.getByRole('button', { name: /想買 0 款 · 跳過 0 款/ })).toBeVisible();
  await expect(editor.getByText('目前設定 1 項')).toBeVisible();
  await expect(page.getByText(/納入分析的收藏 151 款.*已評分 1 款/)).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await upload.setInputFiles(path!);
  await expect(page.getByText('已匯入評分、指定喜好和本機回饋，分析已更新。')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /想買 1 款 · 跳過 0 款/ })).toBeVisible();
  await expect(page.getByText(/納入分析的收藏 151 款.*已評分 1 款/)).toBeVisible();
  await expect(page.getByRole('heading', { name: '依你的喜好推薦' })).toBeVisible();
  await upload.setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{"version":2,"ratings":{}}') });
  await expect(page.getByText('備份無法讀取，原有評分未變更。')).toBeVisible();
  await expect(page.getByRole('button', { name: /想買 1 款 · 跳過 0 款/ })).toBeVisible();
});

for (const change of ['wish', 'rating', 'preference'] as const) {
  test(`BOARD-38 cancels v2 import when another tab changes ${change} during confirmation`, async ({ page, context }) => {
    const writes: string[] = [];
    context.on('request', request => {
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method())) writes.push(request.url());
    });
    const other = await context.newPage();
    await Promise.all([page.goto('/analyzer'), other.goto('/analyzer')]);
    const upload = page.getByLabel('匯入評分備份');
    await expect(upload).toBeEnabled();
    await expect(other.getByLabel('匯入評分備份')).toBeEnabled();
    const keys = [RATING_KEY, PREFERENCE_STORAGE_KEY, FEEDBACK_KEY];
    const readRaw = () => other.evaluate(names => names.map(name => localStorage.getItem(name)), keys);
    const initial = await readRaw();
    expect(initial).toEqual([null, null, null]);
    const id = collection.find(game => game.bggId !== 280885)!.bggId;
    const backup = { version: 2, ratings: { [id]: 3 }, preferences: { version: 1, preferences: [] }, feedback: { version: 1, games: {}, quiz: [] } };
    const card = other.locator('#discover article').filter({ has: other.locator('a[href$="/434367"]') });
    const editor = other.locator('#profile-preference-editor');
    const rating = other.locator('#rating-tools');
    if (change === 'wish') {
      await expect(card.getByRole('button', { name: '加入想買清單' })).toBeVisible();
    } else if (change === 'rating') {
      await rating.getByLabel('選擇遊戲').selectOption(String(id));
      await rating.getByRole('spinbutton', { name: '評分', exact: true }).fill('9');
    } else {
      await editor.locator('summary').click();
      await editor.getByLabel('偏好類別').selectOption('mechanics');
      await editor.getByLabel('收藏中的項目').selectOption('Cooperative Game');
    }
    const [afterEdit] = await Promise.all([
      page.waitForEvent('dialog').then(async dialog => {
        try {
          expect(dialog.type()).toBe('confirm');
          expect(dialog.message()).toBe('新版備份會合併評分，同款以檔案為準，並以檔案取代指定喜好與本機回饋。確定匯入？');
          if (change === 'wish') {
            await card.getByRole('button', { name: '加入想買清單' }).click();
            await expect(card.getByRole('button', { name: '已在想買清單' })).toBeVisible();
          } else if (change === 'rating') {
            await rating.getByRole('button', { name: '儲存評分', exact: true }).click();
            await expect(rating.getByRole('status')).toHaveText('已儲存評分，分析已更新。');
          } else {
            await editor.getByRole('button', { name: '喜歡', exact: true }).click();
            await expect(editor.getByRole('status')).toHaveText('目前設定 1 項');
          }
          const raw = await readRaw();
          const changedIndex = change === 'rating' ? 0 : change === 'preference' ? 1 : 2;
          expect(raw.map((value, index) => value !== initial[index])).toEqual(keys.map((_, index) => index === changedIndex));
          if (change === 'wish') expect(JSON.parse(raw[2]!).games['434367']).toEqual({ wish: true });
          if (change === 'rating') expect(JSON.parse(raw[0]!).ratings[id]).toBe(9);
          if (change === 'preference') expect(JSON.parse(raw[1]!).preferences).toEqual([{ group: 'mechanics', label: 'Cooperative Game', value: 'like' }]);
          return raw;
        } finally {
          await dialog.accept();
        }
      }),
      upload.setInputFiles({ name: 'race-v2.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) }),
    ]);
    await expect(page.locator('#rating-tools').getByRole('status')).toHaveText('確認匯入期間，其他分頁已更新本機資料。已取消匯入，請重新整理後再試。');
    await expect(page.getByText('已匯入評分、指定喜好和本機回饋，分析已更新。', { exact: true })).toHaveCount(0);
    expect(await page.evaluate(names => names.map(name => localStorage.getItem(name)), keys)).toEqual(afterEdit);
    expect(await readRaw()).toEqual(afterEdit);
    await other.reload();
    await expect(other.getByLabel('匯入評分備份')).toBeEnabled();
    if (change === 'wish') {
      await expect(card.getByRole('button', { name: '已在想買清單' })).toBeVisible();
    } else if (change === 'rating') {
      await rating.getByLabel('選擇遊戲').selectOption(String(id));
      await expect(rating.getByRole('spinbutton', { name: '評分', exact: true })).toHaveValue('9');
    } else {
      await editor.locator('summary').click();
      await expect(editor.getByRole('status')).toHaveText('目前設定 1 項');
      await expect(editor.getByRole('button', { name: /移除BGG 機制 · 合作遊戲/ })).toBeVisible();
    }
    expect(await readRaw()).toEqual(afterEdit);
    expect(writes).toEqual([]);
  });
}

for (const width of [1440, 390, 320]) {
  test(`BOARD-38 report and discovery fit ${width}px with keyboard navigation`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/analyzer');
    const report = page.locator('#my-collection');
    const discovery = page.locator('#discover');
    await expect(report.getByRole('heading', { name: '我的桌遊分析' })).toBeVisible();
    await expect(discovery.locator('article')).toHaveCount(6);
    const left = await report.boundingBox();
    const right = await discovery.boundingBox();
    expect(left).toBeTruthy(); expect(right).toBeTruthy();
    if (width > 760) expect(right!.x).toBeGreaterThan(left!.x + left!.width);
    else expect(right!.y).toBeGreaterThan(left!.y + left!.height);
    await report.getByRole('button', { name: '找新遊戲', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(discovery).toBeFocused();
    if (width <= 760) {
      await discovery.getByRole('button', { name: '回到我的分析' }).click();
      await expect(report).toBeFocused();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await discovery.locator('article').first().getByRole('button', { name: '看推薦理由' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });
}
