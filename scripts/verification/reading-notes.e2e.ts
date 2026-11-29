import {expect,test} from "@playwright/test";

test("reading notes retain drafts, recover from save failure and are searchable after reload",async({page})=>{
  await page.goto("/knowledge/harbor/reader");
  await page.getByText("寫閱讀筆記",{exact:true}).click();
  const note=page.getByLabel("我的筆記");
  await note.fill("我的港灣心得");
  await page.reload();
  await page.getByText("寫閱讀筆記",{exact:true}).click();
  await expect(note).toHaveValue("我的港灣心得");
  await page.evaluate(()=>{
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key.startsWith("reading-note.v1.")){Storage.prototype.setItem=original;throw Error("storage unavailable");}
      original.call(this,key,value);
    };
  });
  await page.getByRole("button",{name:"保存筆記"}).click();
  await expect(page.locator("details").filter({has:note}).getByRole("alert")).toContainText("保存失敗");
  await expect(note).toHaveValue("我的港灣心得");
  await page.getByRole("button",{name:"保存筆記"}).click();
  await page.getByRole("link",{name:"已保存 · 查看筆記"}).click();
  await expect(page).toHaveURL(/knowledge\/records#note-/);
  await page.reload();
  const notes=page.getByRole("region",{name:"閱讀筆記"});
  await expect(notes).toContainText("verification-v1");
  await page.getByLabel("搜尋本機紀錄").fill("找不到的詞");
  await expect(notes).toContainText("沒有符合搜尋的筆記");
  await page.getByLabel("搜尋本機紀錄").fill("港灣心得");
  await expect(notes.getByText("我的港灣心得",{exact:true})).toBeVisible();
  await notes.getByRole("link",{name:"查看目前發布的規則"}).click();
  await expect(page).toHaveURL(/knowledge\/harbor\/reader$/);
});
