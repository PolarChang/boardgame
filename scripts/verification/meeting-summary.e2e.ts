import { expect, test } from "@playwright/test";

test("meeting summary distinguishes invitation, failure, empty and open registration", async ({ page }) => {
  let status = 401;
  const events: {id:string; title:string; start:string; status:string}[] = [];
  await page.route("**/api/meet?summary=1", route => route.fulfill({status, json:{kind:"open", events}}));
  await page.goto("/");
  const summary = page.getByRole("region", {name:"近期聚會"});
  await expect(summary.getByRole("link", {name:"使用個人邀請查看場次"})).toBeVisible();
  status = 503;
  await page.reload();
  await expect(summary).toContainText("暫時無法讀取場次");
  status = 200;
  await summary.getByRole("button", {name:"重試"}).click();
  await expect(summary).toContainText("目前沒有開放報名的場次");
  events.push({id:"open",title:"週末桌遊",start:"2099-01-01T12:00",status:"開放報名"});
  await page.reload();
  await expect(summary.getByRole("link", {name:/週末桌遊.*開放報名/})).toHaveAttribute("href","/meet/index.html?event=open");
});
