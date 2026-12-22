import { expect, test } from "@playwright/test";
import snapshot from "../../src/lib/analyzer-discovery-snapshot.json";
import collection from "../../src/lib/analyzer-public-catalogue.json";

test("personal profile and unowned recommendations load, respond to preferences and constraints, and keep legacy tools", async ({page}) => {
  const writes:string[]=[];
  page.on("request", req=>{ if(["POST","PUT","PATCH","DELETE"].includes(req.method()) && req.url().includes("/api/")) writes.push(req.url()); });
  await page.goto("/analyzer");
  const profile=page.getByRole("region",{name:"我的收藏與喜好"});
  await expect(profile).toBeVisible();
  await expect(profile.getByText(/納入分析的收藏 151 款.*已評分 0 款/)).toBeVisible();
  await expect(profile.getByText("目前的評分還看不出明顯喜好",{exact:true})).toBeVisible();
  const discovery=page.locator("section[aria-labelledby='profile-discovery']");
  await expect(discovery.getByRole("heading",{name:"還沒入手，值得看看"})).toBeVisible();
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
