import {test,expect} from "@playwright/test";
test("production collection rejects an incorrect password instead of showing a false login",async({page})=>{
  const messages:string[]=[];
  page.on("dialog",async dialog=>{
    if(dialog.type()==="prompt")await dialog.accept("invalid-meeting-acceptance-password-20261120");
    else {messages.push(dialog.message());await dialog.accept();}
  });
  await page.goto("/");
  await page.getByRole("button",{name:"管理員登入",exact:true}).click();
  await expect.poll(()=>messages).toContain("管理密碼不正確，請使用目前正式環境的管理密碼");
  await expect(page.getByRole("button",{name:"管理員登入",exact:true})).toBeEnabled();
  await expect(page.getByRole("button",{name:"管理員已登入",exact:true})).toHaveCount(0);
  await expect(page.getByRole("button",{name:"鎖定",exact:true})).toHaveCount(0);
  expect(await page.evaluate(()=>localStorage.getItem("boardgame_auth_token"))).toBeNull();
  await page.screenshot({path:"tmp/meeting-verification/production/rejected-login.png"});
});
