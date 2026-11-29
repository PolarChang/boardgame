import {expect,test} from "@playwright/test";

test("home resumes the last published game and chapter",async({page})=>{
  await page.goto("/");
  await expect(page.getByRole("region",{name:"繼續上次閱讀"})).toHaveCount(0);
  await page.goto("/knowledge/harbor/reader");
  const chapter=page.locator("details").filter({has:page.locator("summary",{hasText:"回合怎麼玩"})});
  await chapter.locator("summary").click();
  await expect(page).toHaveURL(/chapter=/);
  await page.getByRole("link",{name:"找遊戲",exact:true}).click();
  const resume=page.getByRole("region",{name:"繼續上次閱讀"});
  await expect(resume).toContainText("verification-v1");
  await resume.getByRole("link",{name:/驗證港灣/}).click();
  await expect(chapter).toHaveAttribute("open","");
  await page.goto("/knowledge/unpublished/reader");
  await expect(page.getByRole("heading",{name:"尚無正式版"})).toBeVisible();
  await page.getByRole("link",{name:"找遊戲",exact:true}).click();
  await expect(resume).toContainText("驗證港灣");
});
