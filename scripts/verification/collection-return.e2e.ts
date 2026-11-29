import { expect, test } from "@playwright/test";

test("collection conditions survive a shared URL, refresh and the detail return link", async ({page}, info) => {
  await page.goto("/?players=4&minutes=60&q=港灣");
  const search = page.getByPlaceholder("搜尋桌遊名稱（中文/英文）...");
  await expect(search).toHaveValue("港灣");
  await expect(page.getByTestId("game-grid-section").getByRole("heading")).toHaveText(["驗證港灣"]);
  await page.getByRole("link",{name:"查看遊戲 · 驗證港灣"}).click();
  await page.getByRole("link",{name:"返回收藏",exact:true}).click();
  await expect(search).toHaveValue("港灣");
  const mobile = info.project.name === "mobile";
  if (mobile) await page.getByRole("button",{name:"篩選條件",exact:true}).click();
  await page.getByRole("button",{name:"3人",exact:true}).click();
  if (mobile) {
    expect(new URL(page.url()).searchParams.get("players")).toBe("4");
    await page.getByRole("button",{name:"顯示結果"}).click();
  }
  await expect(page).toHaveURL(/players=3/);
  await page.reload();
  await expect(search).toHaveValue("港灣");
  await expect(page.getByTestId("game-grid-section").getByRole("heading")).toHaveText(["驗證港灣"]);
});
