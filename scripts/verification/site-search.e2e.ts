import {expect,test} from "@playwright/test";

test("site search opens a matching rule and private note, and keeps working during a partial outage",async({page})=>{
  await page.goto("/knowledge/harbor/reader");
  await page.getByText("寫閱讀筆記",{exact:true}).click();
  await page.getByLabel("我的筆記").fill("私人航線心得");
  await page.getByRole("button",{name:"保存筆記"}).click();
  await expect(page.getByRole("link",{name:/查看筆記/})).toBeVisible();
  await page.getByRole("link",{name:"全站搜尋",exact:true}).click();
  const search=page.getByLabel("搜尋遊戲、規則內文與本機紀錄");
  await search.fill("移動兩格");
  await page.getByRole("link",{name:"港口移動",exact:true}).click();
  await expect(page.getByRole("heading",{name:"港口移動",exact:true})).toBeVisible();
  await page.goBack();
  await expect(search).toHaveValue("移動兩格");
  await page.route("**/api/games",route=>route.fulfill({status:503,json:{}}));
  await page.reload();
  await expect(page.getByText(/部分資料無法讀取：收藏/)).toBeVisible();
  await search.fill("私人航線");
  expect(page.url()).toMatch(/\/search$/);
  const note=page.getByRole("link",{name:"私人航線心得"});
  await expect(note).toBeVisible();
  await page.unroute("**/api/games");
  await page.getByRole("button",{name:"重新讀取"}).click();
  await search.fill("共築一片牧場");
  await expect(page.getByRole("link",{name:"驗證草原"})).toHaveAttribute("href","/games/meadow");
  await search.fill("私人航線");
  await note.click();
  await expect(page.getByRole("region",{name:"閱讀筆記"})).toContainText("私人航線心得");
});

for (const delayed of [false, true]) {
  test("手機帝國 opens the correct edition " + (delayed ? "after an index timeout and retry" : "normally"), async ({page}) => {
    await page.route("**/api/games", route => route.fulfill({json:[{pageId:"phone",name:"手機帝國"}]}));
    let releaseOld!: () => void;
    const old = new Promise<void>(resolve => { releaseOld = resolve; });
    await page.route("**/api/search/knowledge*", async route => {
      if (delayed && !route.request().url().includes("refresh=1")) {
        await old;
        return route.fulfill({json:{entries:[],errors:["過期索引"]}});
      }
      return route.fulfill({json:{errors:[],entries:[
        {title:"手機帝國 Update 1.1",topic:"手機帝國",kind:"規則",content:"擴充",href:"/knowledge/phone-update/reader"},
        {title:"手機帝國2-商戰",topic:"手機帝國",kind:"規則",content:"續作",href:"/knowledge/phone2/reader"},
      ]}});
    });
    await page.goto("/search");
    const search = page.getByLabel("搜尋遊戲、規則內文與本機紀錄");
    await search.fill("手機帝國");
    const game = page.getByRole("link",{name:"手機帝國",exact:true});
    await expect(game).toHaveAttribute("href","/games/phone");
    if (delayed) {
      await expect(page.getByText(/已顯示可用結果/)).toBeVisible();
      await expect(page.getByText(/公開規則庫讀取逾時/)).toBeVisible({timeout:12000});
      await expect(game).toBeVisible();
      await page.getByRole("button",{name:"重新讀取"}).press("Enter");
      await search.fill("手機帝國 Update");
      await expect(page.getByText(/讀取逾時/)).toHaveCount(0);
      await expect(game).toHaveCount(0);
      await expect(page.getByRole("link",{name:"手機帝國 Update 1.1",exact:true})).toBeVisible();
      releaseOld();
      await expect(page.getByText(/過期索引/)).toHaveCount(0);
    }
    await page.getByRole("link",{name:"手機帝國 Update 1.1",exact:true}).click();
    await expect(page).toHaveURL(/\/knowledge\/phone-update\/reader$/);
  });
}
