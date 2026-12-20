import {test,expect} from "@playwright/test";

test("collection lock opens a masked login dialog and locks again after authentication", async ({page}) => {
  let authenticated = false;
  await page.route("**/api/collection/session", async route => {
    const method = route.request().method();
    if (method === "POST") {
      authenticated = route.request().postDataJSON().password === "fixture-password";
      if (!authenticated) return route.fulfill({ status: 401, json: {} });
    } else if (method === "DELETE") {
      authenticated = false;
    }
    await route.fulfill({ json: { authenticated } });
  });
  await page.goto("/");
  const login = page.getByRole("button",{name:"管理員登入",exact:true});
  await login.click();
  const form = page.getByRole("dialog",{name:"管理員登入"});
  const password = form.getByLabel("管理員密碼");
  await expect(password).toHaveAttribute("type","password");
  await form.getByRole("button",{name:"取消"}).click();
  await expect(form).toBeHidden();
  await login.click();
  await password.fill("wrong");
  await form.getByRole("button",{name:"登入",exact:true}).click();
  await expect(form.getByRole("alert")).toContainText("管理密碼不正確");
  await expect(page.getByRole("link",{name:"團務後台"})).toHaveCount(0);
  await password.fill("fixture-password");
  await form.getByRole("button",{name:"登入",exact:true}).click();
  await expect(form).toBeHidden();
  const lock = page.getByRole("button",{name:"鎖定",exact:true});
  await expect(lock).toBeVisible();
  await page.route("**/api/games", async route => {
    const { bggId } = route.request().postDataJSON();
    if (bggId === "42") return route.fulfill({ status: 409, json: { error: "這個 BGG ID 已在遊戲庫中。" } });
    if (bggId === "invalid") return route.fulfill({ status: 400, json: { error: "請輸入有效的 BGG ID（正整數）。" } });
    return route.fulfill({ status: 200, json: { success: true, pageId: "fixture-game" } });
  });
  const bggId = page.getByRole("textbox", { name: "BGG ID" });
  const add = page.getByRole("button", { name: /新增桌遊/ });
  const addError = bggId.locator("..").getByRole("alert");
  await bggId.fill("invalid");
  await add.click();
  await expect(addError).toHaveText("請輸入有效的 BGG ID（正整數）。");
  await bggId.fill("42");
  await add.click();
  await expect(addError).toHaveText("這個 BGG ID 已在遊戲庫中。");
  await expect(bggId).toHaveValue("42");
  await bggId.fill(" 43 ");
  const reloadAfterAdd = page.waitForRequest(request => request.isNavigationRequest() && request.url().endsWith("/"));
  const added = page.waitForRequest(request => request.url().endsWith("/api/games") && request.method() === "POST");
  await add.click();
  expect((await added).postDataJSON().bggId).toBe("43");
  await reloadAfterAdd;
  await expect(bggId).toHaveValue("");
  await page.reload();
  await expect(lock).toBeVisible();
  await lock.click();
  await expect(login).toBeVisible();
  await expect(page.getByRole("link",{name:"團務後台"})).toHaveCount(0);
  await page.reload();
  await expect(login).toBeVisible();
});

test("BOARD-36 footer lock remains reachable above mobile navigation and beside back-to-top", async ({ page }) => {
  let authenticated = true;
  await page.route("**/api/collection/session", route => {
    if (route.request().method() === "DELETE") authenticated = false;
    return route.fulfill({ json: { authenticated } });
  });
  await page.goto("/");
  const footer = page.locator("footer");
  const lock = footer.getByRole("button", { name: "鎖定", exact: true });
  await expect(lock).toBeVisible();
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 740 });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const back = page.getByRole("button", { name: "返回頂端" });
    await expect(back).toBeVisible();
    const target = (await lock.boundingBox())!;
    const floating = (await back.boundingBox())!;
    const navigation = (await page.getByRole("navigation", { name: "主要導覽" }).boundingBox())!;
    expect(target.y + target.height).toBeLessThanOrEqual(navigation.y);
    expect(target.x + target.width <= floating.x || target.y + target.height <= floating.y ||
      target.y >= floating.y + floating.height).toBe(true);
    await expect(page.getByRole("navigation", { name: "主要導覽" }).getByRole("link")).toHaveCount(7);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await lock.click();
  await expect(footer.getByRole("button", { name: "管理員登入", exact: true })).toBeVisible();
  expect(authenticated).toBe(false);
});
