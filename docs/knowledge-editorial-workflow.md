# 規則整理稿工作流程

## 在 NotebookLM 整理

從正式站 `/api/games` 取收藏並篩選 `ownership=Owned`，同時取 `/api/rules/knowledge/games?public=1` 確認已公開版本。先比對英文及中文名稱，再核對 BGG 遊戲識別碼和出版社。擴充、對決版與同系列作品各自核對，避免因名稱相似歸到同一款。只需在收藏差集內找下一批來源。

新遊戲候選可先在出版社的規則索引一併找官方 PDF，例如 [Gamewright 規則書索引](https://gamewright.com/rules/)。擬稿前先確認連結可實際下載、版本吻合、關鍵頁能擷取文字。有下載或文字層問題的候選先記錄原因，再處理同批已取得可核對來源的遊戲。

排定首版範圍時，先看原書末尾是否有影響玩法的卡牌索引。正式稿的章節涵蓋檢查會攔下待整理章節。短索引可按原書頁次成組整理，每組沿用範本的條件、例外和引文字段，讓卡牌查詢能直接定位到原書。

官方索引的 PDF 若超過網頁預覽大小限制，先直接下載該官方連結，再逐頁擷取文字。遇到句中缺少金額或資源圖示時，只渲染相關頁並目視核對，再寫入條文。

同頁文字若把圖例、範例與規則正文混在一起，依原書的章節分組整理。像 Trash Pandas 的標記結算與手牌能力各有一份索引，可在同一次讀稿按用途整理，並分別留原書頁碼。

商品頁可用來核對人數和版次。若商品簡介與該版原書的計分條文不一致，按原書條文撰稿並在交付紀錄保留差異。

加入同一版本的原始 PDF 及官方勘誤，先建立術語表，再逐章整理。短篇核心版也從範本起手，至少保留一個 `## 術語 TERM-001` 段落，填入能和原書對照的中英文術語，避免稿件完成後才重跑格式檢查。一次整理一章，避免長篇輸出截斷。可使用以下提示詞，並附上網站下載的 rules-editorial-v1.md 範本：

> 請依附上的規則整理稿 v1 範本，以繁體中文整理來源。保留 ## 段落標題、英文編號及所有欄位名稱，輸出純文字 Markdown，不使用表格或程式碼圍欄。先統一術語，再依原書章節逐條整理。固定大項只能是：開始遊戲、進行遊戲、卡牌與配件、計分與結束、例外與 FAQ、其他規則。每條規則須包含適用角色、人數、擴充、條件、成本、結果、限制和例外；不得把「可以」改成「必須」，不得遺漏否定詞、數字或時間點。來源使用 SRC 編號與 PDF 實際頁次（第一張為第 1 頁），不要使用印刷頁碼。附上可核對的原文。無法從來源確定時寫「未確認」，所有規則與 FAQ 的狀態保持「待確認」。角色或人數不受限制時寫「全部」；不要將基本遊戲與擴充混用。用相關規則編號連結例外與前置條件。章節涵蓋表須交代每一頁，封面等使用「不適用」並說明原因。不要杜撰原文、頁碼、規則或 FAQ。每次修改保留既有編號，只為新規則新增編號。

## 人工校對與發布

同一批有多本原書時，可把「整理稿 PDF」成對交給 `scripts/verify-editorial-source.py` 一次檢查。使用已安裝 PyMuPDF 的 Python 環境。

```powershell
python scripts/verify-editorial-source.py draft-a.md rulebook-a.pdf draft-b.md rulebook-b.pdf
```

輸出包含各 PDF 的實體頁數與 SHA-256。無效頁次或引文在引用頁找不到時，命令回傳失敗。檢查涵蓋單一 PDF 的稿件，可和既有解析器的格式檢查一起使用。條文語意、圖表和跨頁例外仍須對照原書。

準備發布時，加上 `--publication`，同一指令會用專案的 TypeScript 解析器檢查每份稿件的發布格式。此選項使用專案已安裝的 Node.js 依賴。

發布後，可用 `python scripts/verify-public-rulebooks.py GAME:VERSION:RULES:FAQ` 驗證公開清單、發布版本、規則與 FAQ 數量，以及公開來源欄位。可傳入多組參數一起查驗，版本使用公開發布回應的完整值。腳本無須登入，瀏覽器的原書定位仍需抽查。

已有發布報告時，可傳入一組或多組 `--report GAME=FILE`，由腳本讀取成功報告的發布版本及條目數，並與匿名讀回的資料比較。可和原有的逐項參數併用。

1. 將各章結果合併到 Google Docs；保留字面的 `## 規則 RULE-001` 等標題。也可直接使用 .md / .txt。
2. 對照 PDF 檢查中文、原文、頁碼、條件、例外和數字。只有核對完成才將狀態改為「已確認」。涵蓋表改成「已整理」或「不適用」。
3. 在遊戲的「整理稿管理」貼上文字或選取檔案，按「檢查整理稿」。檢查不會呼叫 AI；它只能檢查格式、參照和頁面涵蓋，無法證明規則翻譯正確。
4. 管理員輸入管理密碼，將通過檢查的整理稿儲存成伺服器草稿。查看與目前正式版的新增、修改、刪除差異。
5. 確認人工核對完成後發布。草稿不會影響讀者；發布採版本比對，其他人已先發布時必須重新匯入。
6. 更新 Google Docs 後手動重新匯入；網站不會自動同步。可從歷史版本選擇還原。

## Google Docs 與成本

Google Docs 直接匯入須先將文件以檢視者分享給後端服務帳號，並啟用 Google Docs API。不需要公開文件。無法直接匯入時，可使用複製貼上或下載 .txt，兩者走相同檢查與版本流程。

瀏覽、關鍵字／術語搜尋和閱讀已確認 FAQ 不呼叫模型。原始 PDF 擷取為舊流程，並不代表已經人工校對。新版正式內容與舊資料分開保存。

讀者主頁為 /knowledge/{gameId}/reader，管理頁為 /knowledge/{gameId}/manage。新問題先比對完全相同的已確認 FAQ，再依遊戲、正式版本、問題、角色、人數、擴充與分類查快取。只將命中的規則及雙向相關例外交給 Gemini；缺少情境、來源不足或引用無效時不下裁定。AI 答案有明確標籤，並可展開核對引用。

EDITORIAL_DAILY_AI_LIMIT 預設為 0（關閉），擬議部署設定為全站每日最多 10 次，UTC 午夜重置。失敗的呼叫也計入上限，不自動重試。GEMINI_API_KEY 經 Secret Manager 掛載，GEMINI_MODEL 指定實際可用模型。呼叫次數上限不是金額上限；每次仍受輸入長度與輸出 token 上限約束。

## 部署設定

前端延用 BOARDGAME_RULES_API_URL 和 RULES_API_KEY。後端新增 KNOWLEDGE_ADMIN_KEY：透過 Secret Manager 配置長隨機密碼，管理員於管理頁輸入；瀏覽器只保留當次頁面的記憶體狀態，不寫入 localStorage。

後端需載入 src.editorial_api.router 並於啟動時執行 init_editorial_db。版本表使用現有 Cloud SQL，交易式比對正式版本，避免覆蓋他人發布。

ENABLE_LEGACY_PDF_EXTRACTION 預設 false，停用舊的 PDF 自動擷取 POST 入口；現有規則資料查閱保持可用。新版問答限額只涵蓋 editorial/ask，因此不可在未另設限額前重開舊擷取流程。

## 本版驗證與尚待事項（2026-09-06）

- 前端 44 個測試通過；後端規則測試 27 個通過。
- Next.js 正式建置及新增模組的 ESLint 通過。
- 本機隔離 SQLite 實際走完貼上、檢查、差異、儲存草稿、人工確認發布及讀取正式版。
- 已檢查桌面與 375px 手機閱讀畫面。
- Gemini FAQ／快取／呼叫上限使用模擬回應驗證；這版尚未進行正式 Gemini 連線驗證。
- 私人 Google Docs 真實文件尚待服務啟用、檢視權限分享後驗證。
- 自動核准審查拒絕生產部署指令；Vercel、Cloud Run 與新秘密設定尚未更新。需要使用者明確批准這次部署與設定變更。
- 未把測試稿或未經人工校對的領國者內容發布到正式網站。

### 正式站 Google Docs 讀取
搭配地端規則服務時，在 Vercel Production 與 Cloud Run 各設定同一個專用 GOOGLE_DOCS_READER_KEY。Vercel 先向地端服務驗證管理工作階段及遊戲，再將文件網址交給 Cloud Run 的唯讀端點。Cloud Run 服務帳戶須能檢視該文件，且專案須啟用 Google Docs API。草稿與發布繼續使用地端規則服務。

### 公開發布的原書頁圖

在「版本與發布」讀取公開狀態。勾選要公開的原文連結，為每個來源選取本次校對使用的 PDF，再同步到公開站。發布服務會依條文的實際 PDF 頁碼產生圖片，將同一來源的同一頁存一次，並將相關條文與 FAQ 接到本次公開版本。改版時使用新版原件。管理員負責辨識版次，檔案雜湊驗證傳輸完整性，頁數比對用於攔截不相符的原件。單檔上限 50 MB，現有同步服務接受最多 100 張圖片、合計 12 MB，超限會保留目前公開版本。局部特寫可沿用已核准裁圖。

程式化發布以 scripts/stage_release_pdf.py 的 stage_release_pdf 上傳核對原件，將回傳的完整 SHA-256 依來源 ID 放進 public-release 的 source_pdfs，並傳送對應的 source_links。私有 SQLite 管理端透過 KNOWLEDGE_STAGED_UPLOAD=1 啟用分段上傳。

## 標準規則書匯入與上架流程（2026-12-09 更新）

新規則書一律先檢查官方 PDF 的文字層，依結果分流，避免對已有乾淨文字層的 PDF 浪費 Colab GPU 與模型額度：

1. **A 類：有完整文字層的官方 PDF（`direct-text-editorial`）**
   - 直接以本機 `PyMuPDF` 抽取全文並整理成 `# 規則整理稿 v2`（存入 `docs/knowledge-drafts/<slug>-core-v1.md`），**略過 Colab 逐頁推論**。
   - 使用 `scripts/publish-editorial.py` 一次完成文字層判讀、`verify-editorial-source.py --publication` 引文與格式檢查、管理登入／存草稿／核章／發布、分段上傳原件 PDF、公開同步與 `verify-public-rulebooks.py` 匿名讀回：
     ```powershell
     python scripts/publish-editorial.py --game bgg-XXXXXX --manuscript docs/knowledge-drafts/<slug>-core-v1.md --pdf tmp/<file>.pdf --publisher "<出版社>" --min-players 1 --max-players 4
     ```
     （先加上 `--dry-run` 可只做前置檢查與正式站基線比對。）
2. **B 類：純掃描／無文字層 PDF（`colab-ocr-vl`）**
   - 先建立本遊戲固定術語表（`docs/knowledge-drafts/<slug>-glossary.md`），以 `scripts/colab-rulebook-bundle.py` 打包後端模組、PDF 與術語表。
   - 透過 Python 版 `scripts/colab-rulebook-cli.py` 操作 Colab T4；長批次使用 `run-bg` 背景啟動並輪詢檢查點（避免 5 分鐘 MCP 502），文字頁加 `--skip-images`，結束後停止 Ollama 並關閉 session。
   - 逐頁校對後由本機 `scripts/colab-rulebook-return.py` 走租約 API 回匯待審稿，再收斂成正式整理稿並走 `scripts/publish-editorial.py` 上架。
3. **上架後無頭瀏覽器驗收**
   - 使用 Playwright Chromium 匿名實測正式閱讀頁、展開 FAQ 與檢查 0 頁錯：
     ```powershell
     node scripts/verify-public-browser.cjs bgg-XXXXXX --faq-text "<FAQ關鍵字>" --expect-answer "<預期答案關鍵字>"
     ```


## Colab 教學草稿（BOARD-18）

先依同版本英文原書建立術語表。範例見 `docs/knowledge-drafts/smartphone-inc-teaching-glossary.md`。一個概念一個 TERM，表頭指定遊戲ID與 PDF 來源SHA256。用「分類、原文、中文、辨認、定義」描述配件與標記、行動、區域、流程或其他。「別名」供檢查，只有另列「統一替換」的無歧義中文別名才會在教學正文和標題改寫。僅列整個詞可安全置換者，工具按字串最長匹配，無法理解語境。每個遊戲分開核准，例如其他遊戲的 Round 和 Turn 應分開。

打包與執行 batch.py 都傳入 `--glossary`（解壓後為 glossary.md）。所有分批使用同一檔案。續跑遇到不同術語版本會中止，請保留原工作預算並使用獨立輸出路徑。取回全書後，在本機執行以下命令，或在解壓目錄執行同名工具。

```powershell
python scripts/colab_teaching.py <含逐頁JSON的目錄> <術語表.md> <新教學稿.md> --pages <原書總頁數>
python -m unittest discover -s scripts -p test_colab_teaching.py
```

沿用[肥龍《小故事》](https://www.youtube.com/watch?v=ikZ8e2WsAvg)公開章節 00:29 設置、01:08 流程的順序。中英表、行動與特例分章是本專案設計。第一輪依標題和類別分章，特殊情況可預填「分章：p.8 §2＝開局設置」。章內依原頁排序。先核對每個行動的時機、條件、費用、步驟、效果、限制，再依原書演練一回合並核算終局。缺範例時須人工補證。舊稿可離線整理，未綁定術語表者逐頁提示。掃描頁、圖說、別名、歧義及待辨識段落需對照原頁；本稿不直接匯入或發布。
如需按原頁校訂，另傳 `--corrections docs/knowledge-drafts/smartphone-inc-teaching-corrections.json`（僅此工作適用）。依頁碼與段號指定欄位、唯一原句及核對後文字，版本、工作或原句不符時停止。
