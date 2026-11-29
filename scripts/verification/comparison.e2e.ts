import {expect,test} from "@playwright/test";
test("keeps cards clear and opens play records from game details", async ({page}) => {
  await page.goto("/");
  for (const mode of ["卡片", "網格", "清單"]) {
    await page.getByRole("button", {name: mode, exact: true}).click();
    const games = page.getByTestId("game-grid-section");
    await expect(games.getByRole("button", {name: "遊玩紀錄"})).toHaveCount(0);
    await expect(games.getByRole("button", {name: /加入比較/})).toHaveCount(0);
  }
  await page.getByRole("link", {name: "查看遊戲 · 驗證港灣"}).click();
  await expect(page.getByRole("heading", {name: "收藏筆記"})).toHaveCount(0);
  await page.getByRole("button", {name: "遊玩紀錄", exact: true}).click();
  await expect(page.getByText("暫無介紹")).toHaveCount(0);
  await expect(page.getByRole("alert").filter({hasText: "無法載入遊玩紀錄"})).toBeVisible();
  await page.route("**/api/plays?**", route => route.fulfill({json: []}));
  await page.getByRole("button", {name: "重新載入"}).click();
  await expect(page.getByText("目前還沒有這款遊戲的遊玩紀錄。")).toBeVisible();
  await page.getByRole("button", {name: "關閉", exact: true}).click();
  await page.getByRole("link", {name: "返回收藏"}).click();
  await expect(page.getByRole("heading", {name: /桌遊清單/})).toBeVisible();
});
test("compares candidates and reopens a local decision snapshot with its later outcome",async({page},info)=>{
  await page.goto("/");
  await expect(page.getByRole("button",{name:"加入比較驗證港灣"})).toHaveCount(0);
  await page.getByText("比較遊戲",{exact:true}).click();
  for(const name of ["驗證港灣","驗證草原","驗證對決"]) await page.getByRole("button",{name:"加入比較"+name}).click();
  const compare=page.getByRole("region",{name:"比較候選遊戲"});
  await expect(page.getByRole("button",{name:"加入比較驗證長局"})).toBeDisabled();
  await expect(compare.getByRole("cell",{name:"60 分鐘"})).toBeVisible();
  if(info.project.name==="mobile") {
    await compare.getByLabel(/與驗證港灣對照/).selectOption("duel");
    await expect(compare.getByRole("columnheader",{name:"驗證對決"})).toBeVisible();
    await expect(compare.getByRole("columnheader",{name:"驗證草原"})).toHaveCount(0);
  }
  await compare.getByLabel("只看差異").check();
  await expect(compare.getByRole("rowheader",{name:"難度"})).toHaveCount(0);
  await compare.getByLabel("我的選擇").selectOption("meadow");
  await compare.getByLabel("選擇理由").fill("四人能在一小時內完成");
  await compare.getByRole("button",{name:"保存決定"}).click();
  await compare.getByRole("link",{name:"已保存 · 查看決定"}).click();
  const records=page.getByRole("region",{name:"比較決定"});
  await expect(records.getByText("選擇理由 · 四人能在一小時內完成")).toBeVisible();
  await expect(records.getByText("未提供",{exact:true}).first()).toBeVisible();
  await records.getByLabel("補記結果").fill("實際用了五十分鐘");
  await records.getByRole("button",{name:"保存結果"}).click();
  await page.reload();
  await page.getByLabel("搜尋本機紀錄").fill("沒有這筆決定");
  await expect(records.getByText("沒有符合搜尋的決定。")).toBeVisible();
  await page.getByLabel("搜尋本機紀錄").fill("五十分鐘");
  await expect(records.getByText(/實際用了五十分鐘/)).toBeVisible();
  await expect(records.getByText("選擇理由 · 四人能在一小時內完成")).toBeVisible();
});
