import { test, expect } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";

const game = "hegemony-model-e2e";
const front = "http://127.0.0.1:3028", back = "http://127.0.0.1:8028";
const question = "《Hegemony》基本遊戲英文 v1.2：某家公司已有罷工標記；生產階段開始時工資第3級。它還會因這枚罷工標記跳過生產嗎？請只判斷此標記，不保證公司一定生產。";

test.beforeEach(async ({context}, info) => {
  if (info.project.name === "mobile") {
    const outcome = JSON.parse(await readFile("tmp/verification/model/desktop-public-outcome.json","utf8"));
    test.skip(outcome.status !== 200 || outcome.kind !== "ai", "Desktop generation did not succeed; do not dispatch another model call from mobile.");
  }
  await info.attach("tested-version",{body:await readFile("tmp/verification/model/version.json"),contentType:"application/json"});
  await context.route("**/*",route => [front,back].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort("blockedbyclient"));
});

test("F06 real public model answer opens the original and survives reviewed save/reload", async ({page,context},info) => {
  const meta = JSON.parse(await readFile("tmp/verification/model/version.json","utf8"));
  await page.goto(`/knowledge/${game}/reader/questions`);
  await page.getByLabel("問題或追問",{exact:true}).fill(question);
  const pending = page.waitForResponse(r => r.url().includes("/editorial/ask") && r.request().method()==="POST",{timeout:120000});
  await page.getByRole("button",{name:"詢問",exact:true}).click();
  const response = await pending;
  const result = await response.json();
  if (info.project.name === "desktop") await writeFile("tmp/verification/model/desktop-public-outcome.json",JSON.stringify({status:response.status(),kind:result.kind || "error"}));
  await info.attach("real-public-response",{body:JSON.stringify(result,null,2),contentType:"application/json"});
  expect(response.status()).toBe(200);
  expect(result.kind).toBe(info.project.name === "desktop" ? "ai" : "cache");
  expect(result.citations).toContain("R1");
  expect(result.answer).toMatch(/棄|移除/);
  const answer = page.getByRole("article",{name:"問答 1"});
  await expect(answer.getByRole("blockquote")).toHaveText(meta.fixture.quote);
  await answer.getByRole("link",{name:"查看原頁 · PDF 第 16 頁",exact:true}).click();
  await expect(page.getByRole("link",{name:"開啟 PDF 第 16 頁 ↗",exact:true})).toHaveAttribute("href",/Hegemony-English-Rulebook-v1.2.pdf#page=16$/);
  // Inspect the exact local original used by inference; no remote PDF substitution.
  const original = await context.newPage();
  await original.goto(back+"/original-page-16");
  await expect(original.locator("img")).toBeVisible();
  await info.attach("original-page-16",{body:await original.screenshot(),contentType:"image/png"});
  await original.close();
  await page.getByRole("link",{name:"問細節",exact:true}).click();
  await expect(page).toHaveURL(new RegExp(`/knowledge/${game}/reader/questions$`));
  await expect(answer.getByText(result.answer,{exact:true})).toBeVisible();
  await answer.getByRole("button",{name:"保存答案",exact:true}).click();
  await answer.getByLabel("整理後的完整問題",{exact:true}).fill(question);
  await answer.getByLabel("問題已說清楚適用情境，且我已核對以上原文支持回答",{exact:true}).check();
  await answer.getByRole("button",{name:"確認保存參考問答",exact:true}).click();
  await answer.getByRole("link",{name:"查看這筆紀錄",exact:true}).click();
  await expect(page).toHaveURL(/\/knowledge\/records\?id=/);
  await page.reload();
  await expect(page.getByRole("heading",{name:question,exact:true})).toBeVisible();
  await expect(page.getByText("本機參考問答：問題與原文支持已由保存者核對",{exact:true})).toBeVisible();
  await expect(page.getByText(result.answer,{exact:true})).toBeVisible();
  await expect(page.getByRole("blockquote")).toHaveText(meta.fixture.quote);
  await info.attach("persisted-real-answer",{body:await page.screenshot({fullPage:true}),contentType:"image/png"});
});

test("F06 real private retrieval/inventory/generation/audit returns exact evidence and clarifies live state", async ({page,context},info) => {
  test.skip(info.project.name !== "desktop","Generate once within the four-call budget; public save/reload covers mobile.");
  const meta = JSON.parse(await readFile("tmp/verification/model/version.json","utf8"));
  const imported = `/api/rules/knowledge/games/${game}/editorial/imports/${meta.fixture.import_id}`;
  await page.goto(`/knowledge/${game}/imports/${meta.fixture.import_id}/questions?version=${meta.fixture.private_version}`);
  await page.getByLabel("管理登入密碼",{exact:true}).fill("integration-only");
  await page.getByRole("button",{name:"登入",exact:true}).click();
  const region = page.getByRole("region",{name:"待校對稿試問"});
  await region.getByLabel("想詢問的規則").fill(question);
  const pending = page.waitForResponse(r=>r.url().includes(imported+"/ask") && r.request().method()==="POST",{timeout:210000});
  await region.getByRole("button",{name:"試問此版本",exact:true}).click();
  const response = await pending;
  const result = await response.json();
  await info.attach("real-private-response",{body:JSON.stringify(result,null,2),contentType:"application/json"});
  expect(response.status()).toBe(200);
  expect(result.pipeline).toBe("local-claims-v1");
  expect(result.failure_stage).toBeUndefined();
  expect(result.claims?.length).toBeGreaterThan(0);
  expect(result.answer,"The company/strike ruling must not assert that the entire Production Phase is not skipped.").not.toContain("不會跳過生產階段");
  expect(result.answer_engine).toBe("claim-contract-v10");
  const source = await (await context.request.get(imported+`/draft?version=${meta.fixture.private_version}`)).json();
  for (const claim of result.claims) for (const evidence of claim.evidence) {
    const block = source.document.blocks.find((b:{id:string})=>b.id===evidence.id);
    expect(block).toBeTruthy();
    expect(block.fields.原文).toContain(evidence.quote);
  }
  await expect(region.getByText(result.answer,{exact:true})).toBeVisible();
  await info.attach("private-answer",{body:await page.screenshot({fullPage:true}),contentType:"image/png"});
  await region.getByLabel("想詢問的規則").fill("我現在手上有幾張牌？");
  const clarify = page.waitForResponse(r=>r.url().includes(imported+"/ask") && r.request().method()==="POST");
  await region.getByRole("button",{name:"試問此版本",exact:true}).click();
  const clarification = await (await clarify).json();
  expect(clarification.kind).toBe("clarification");
  expect(clarification.budget.generation_attempts).toBe(0);
  expect(clarification.citations).toEqual([]);
  await info.attach("real-clarification",{body:JSON.stringify(clarification,null,2),contentType:"application/json"});
});

test.afterAll(async ({request},info) => {
  const ledger = await (await request.get(back+"/model-evidence")).json();
  expect(ledger.dispatches.length).toBeLessThanOrEqual(4);
  await info.attach("actual-dispatch-ledger",{body:JSON.stringify(ledger,null,2),contentType:"application/json"});
});
