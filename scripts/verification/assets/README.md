# 原文核對 fixture

`hegemony-page-16.png` 是使用者本機《Hegemony》英文規則 v1.2 的 PDF 第 16 頁渲染，供隔離瀏覽器驗證開啟原頁及對照文字；它不是正式網站資產，不會隨應用程式部署。固定在測試資產目錄，使 `npm run verify` 不依賴可清除的 tmp 渲染結果或後端安裝路徑。

原 PDF SHA-256：`0a7bb709a5d2bf8774e5a48446b8f79211e08bb98fa0a0ffd75ef870b895d8b9`。影像內容已人工視覺核對；案例與逐字引文見 `docs/knowledge-drafts/hegemony-source-qa-example.md`。目前 QA 回應為使用者已確認案例的固定回放，不能用來宣稱模型對新問題的生成品質。
