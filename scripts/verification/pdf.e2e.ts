import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { front, back } from "./integration-ports.mjs";

test("F04 opens the actual original PDF in Chromium",async ({page,context},info) => {
  const bytes = await readFile("tmp/verification/integration/version.json");
  const metadata = JSON.parse(bytes.toString());
  await info.attach("tested-version",{body:bytes,contentType:"application/json"});
  await page.goto("/knowledge/knowledge-integration/manage");
  await page.getByLabel("管理登入密碼",{exact:true}).fill("integration-only");
  await page.getByRole("button",{name:"登入",exact:true}).click();
  await expect(page.getByText("管理員已登入",{exact:true})).toBeVisible();
  const source = `/api/rules/knowledge/games/knowledge-integration/editorial/imports/${metadata.fixture.import_id}/source?inline=1`;
  const response = await context.request.get(source);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("application/pdf");
  expect((await response.body()).subarray(0,5).toString()).toBe("%PDF-");
  await page.goto(`/knowledge/knowledge-integration/imports/${metadata.fixture.import_id}/source`);
  await page.getByRole("spinbutton",{name:/頁碼/}).fill("2");
  await page.getByRole("button",{name:"放大",exact:true}).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button",{name:"放大圖片",exact:true}).click();
  await expect(dialog.getByText("150%",{exact:true})).toBeVisible();
  const popup = context.waitForEvent("page");
  await dialog.getByRole("link",{name:"開啟來源 PDF ↗",exact:true}).click();
  let pdf = await popup;
  await expect(pdf).toHaveURL(/inline=1#page=2$/);
  await expect.poll(() => pdf.frames().some(frame => frame.url().startsWith("chrome-extension://"))).toBe(true);
  let viewer = pdf.frames().find(frame => frame.url().startsWith("chrome-extension://"))!;
  await expect(viewer.locator("pdf-viewer")).toBeVisible();
  // Chrome localizes its toolbar; these IDs were inspected in the native viewer trace.
  let selector = viewer.locator("#pageSelector");
  await expect(selector).toHaveValue("2");
  await info.attach("rendered-page-two",{body:await pdf.screenshot(),contentType:"image/png"});
  if (info.project.name === "desktop") {
    await selector.fill("3"); await selector.press("Enter");
    await expect(selector).toHaveValue("3");
    await expect(viewer.locator("viewer-thumbnail[is-active]")).toHaveAttribute("aria-label",/3/);
    const zoom = viewer.locator('input[value="100%"]');
    await zoom.fill("150%"); await zoom.press("Enter");
    await expect(zoom).toHaveValue("150%");
    // Chrome preserves viewport position on zoom; the most-visible-page indicator may change.
    // Re-anchor with the visible page control, then verify page 3 at the new zoom as well.
    await selector.fill("3"); await selector.press("Enter");
    await expect(viewer.locator("viewer-thumbnail[is-active]")).toHaveAttribute("aria-label",/3/);
    await expect(zoom).toHaveValue("150%");
  } else {
    // Chrome ignores hash-only navigation in an already loaded PDF. Use the site's next-page
    // control and its actual target=_blank source link, as a narrow-screen reader would.
    await pdf.close();
    await dialog.getByRole("button",{name:"關閉原圖，返回閱讀",exact:true}).click();
    await page.getByRole("button",{name:"下一頁",exact:true}).click();
    await expect(page.getByRole("spinbutton",{name:/頁碼/})).toHaveValue("3");
    await page.getByRole("button",{name:"放大",exact:true}).click();
    const nextPopup = context.waitForEvent("page");
    await dialog.getByRole("link",{name:"開啟來源 PDF ↗",exact:true}).click();
    const thirdPage = await nextPopup;
    await expect(thirdPage).toHaveURL(/inline=1#page=3$/);
    await expect.poll(() => thirdPage.frames().some(frame => frame.url().startsWith("chrome-extension://"))).toBe(true);
    viewer = thirdPage.frames().find(frame => frame.url().startsWith("chrome-extension://"))!;
    selector = viewer.locator("#pageSelector");
    await expect(selector).toHaveValue("3");
    await info.attach("rendered-page-three",{body:await thirdPage.screenshot(),contentType:"image/png"});
    pdf = thirdPage;
  }
  await expect(selector).toHaveValue("3");
  await info.attach("pdf-viewer-dom",{body:await viewer.locator("body").innerHTML(),contentType:"text/html"});
  if (!pdf.isClosed()) {
    await info.attach("rendered-original-pdf",{body:await pdf.screenshot(),contentType:"image/png"});
    await pdf.close();
  }
  await dialog.getByRole("button",{name:"關閉原圖，返回閱讀",exact:true}).click();
  await expect(page.getByRole("button",{name:"放大",exact:true})).toBeVisible();
});

test("an uploaded PDF retains its bytes and opens its extracted original page", async ({ page, context }, info) => {
  const version = await readFile("tmp/verification/integration/version.json");
  const meta = JSON.parse(version.toString());
  await info.attach("tested-version", { body: version, contentType: "application/json" });
  expect(meta.health.model_calls_enabled).toBe(false);
  const original = await context.request.get(back + "/fixture.pdf");
  expect(original.status()).toBe(200);
  // A distinctive PDF comment preserves the pre-established page oracle and avoids a seeded-job hit.
  const bytes = Buffer.concat([await original.body(), Buffer.from(`\n% browser-upload-${info.project.name}\n`)]);
  const filename = `browser-upload-${info.project.name}.pdf`;
  const digest = createHash("sha256").update(bytes).digest("hex");
  const game = "knowledge-integration";
  const imports = `/api/rules/knowledge/games/${game}/editorial/imports`;

  await page.goto(`/knowledge/${game}/manage`);
  const upload = page.getByLabel("選擇 PDF 規則書", { exact: true });
  await expect(upload).toBeDisabled();
  await expect(upload).toBeHidden();
  await page.goto("/");
  await page.getByRole("link",{name:"規則庫",exact:true}).click();
  await page.getByRole("link",{name:"加入規則資料",exact:true}).click();
  await expect(page).toHaveURL(/\/knowledge\/admin$/);
  await page.locator("summary").filter({hasText:"管理員登入"}).click();
  await page.getByLabel("管理登入密碼", { exact: true }).fill("integration-only");
  await page.getByRole("button", { name: "登入", exact: true }).click();
  await page.locator(`a[href="/knowledge/${game}/manage"]`).click();
  await expect(upload).toBeEnabled();
  await expect(upload).toBeVisible();
  const nextUpload = () => page.waitForResponse(response => new URL(response.url()).pathname === imports
    && response.request().method() === "POST");
  const invalid = nextUpload();
  await upload.setInputFiles({ name: "invalid-rules.pdf", mimeType: "application/pdf", buffer: Buffer.from("Not a PDF.") });
  expect((await invalid).status()).toBe(422);
  await expect(page.getByRole("region", { name: "PDF 自動整理" }).getByRole("alert")).toBeVisible();
  await expect(page.getByText("invalid-rules.pdf", { exact: true })).toHaveCount(0);
  await expect(upload).toBeEnabled();
  await page.route("**"+imports,async route=>{
    if(route.request().method()==="POST") await route.fulfill({status:503,json:{error:"隔離測試暫時無法上傳"}});
    else await route.continue();
  });
  await upload.setInputFiles({ name: filename, mimeType: "application/pdf", buffer: bytes });
  const retryUpload=page.getByRole("button",{name:`重新送出 ${filename}`,exact:true});
  await expect(retryUpload).toBeVisible();
  await page.unroute("**"+imports);
  const queued = nextUpload();
  await retryUpload.click();
  const uploadResponse = await queued;
  expect(uploadResponse.status()).toBe(200);
  const job = await uploadResponse.json();
  expect(job.id).not.toBe(meta.fixture.import_id);
  expect(job.filename).toBe(filename);
  expect(job.total).toBe(3);
  expect(job.digest).toBe(digest);

  await expect(upload).toBeEnabled();
  const repeated = nextUpload();
  await upload.setInputFiles({ name: filename, mimeType: "application/pdf", buffer: bytes });
  const replay = await repeated;
  expect(replay.status()).toBe(200);
  expect((await replay.json()).id).toBe(job.id);

  await page.reload();
  const row = page.getByRole("listitem").filter({ has: page.getByText(filename, { exact: true }) });
  await expect(row).toBeVisible();
  await expect(row).toHaveCount(1);
  const downloadPromise = page.waitForEvent("download");
  await row.getByRole("button", { name: "下載來源 PDF 核對", exact: true }).click();
  const download = await downloadPromise;
  expect(createHash("sha256").update(await readFile((await download.path())!)).digest("hex")).toBe(digest);

  const draftResponse = page.waitForResponse(response => new URL(response.url()).pathname === `${imports}/${job.id}/draft`);
  await row.getByRole("link", { name: "閱讀與查詢匯入內容", exact: true }).click();
  const draft = await draftResponse;
  expect(draft.status()).toBe(200);
  const snapshot = await draft.json();
  expect(snapshot.readable_pages).toBe(3);
  expect(snapshot.completed_pages).toBe(0);
  const pageTwo = snapshot.document.blocks.filter((block: { fields: Record<string, string> }) => block.fields.PDF頁碼 === "2");
  expect(pageTwo.some((block: { fields: Record<string, string> }) =>
    Object.values(block.fields).some(text => text.includes("Integration fixture - PDF page 2")))).toBe(true);

  await page.getByRole("link", { name: "看原書", exact: true }).click();
  await page.getByRole("spinbutton", { name: /頁碼/ }).fill("2");
  await page.getByRole("button", { name: "放大", exact: true }).click();
  const popup = context.waitForEvent("page");
  await page.getByRole("dialog").getByRole("link", { name: "開啟來源 PDF ↗", exact: true }).click();
  const pdf = await popup;
  await expect(pdf).toHaveURL(/inline=1#page=2$/);
  await expect.poll(() => pdf.frames().some(frame => frame.url().startsWith("chrome-extension://"))).toBe(true);
  const viewer = pdf.frames().find(frame => frame.url().startsWith("chrome-extension://"))!;
  await expect(viewer.locator("#pageSelector")).toHaveValue("2");
  await info.attach("uploaded-pdf-page-two", { body: await pdf.screenshot(), contentType: "image/png" });
  await pdf.close();

  const anonymous = await context.browser()!.newContext();
  try {
    expect((await anonymous.request.get(`${front}${imports}/${job.id}/source`)).status()).toBe(401);
  } finally {
    await anonymous.close();
  }
});
