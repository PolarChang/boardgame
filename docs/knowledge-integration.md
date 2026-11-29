# Knowledge 隔離整合驗收

## 本機啟動

前端需已安裝 package.json 依賴；後端位於相鄰的 BoardGameRules，且 Python 虛擬環境已安裝其 requirements.txt。

```powershell
npm run dev:knowledge
```

預設前端 `http://127.0.0.1:3013`，後端 `http://127.0.0.1:8013`。進入 `/knowledge/knowledge-integration/reader?mode=published`。僅此隔離環境的管理密碼為 `integration-only`，不可用於任何部署。

啟動器會檢查埠號，遇到已占用時停止，不終止其他程序；Ctrl+C 停止本次啟動的前後端。每次後端建立新的系統暫存目錄、SQLite 與自製圖片，不使用現有規則資料庫、GCS 或模型。`/health` 可讀取實際暫存位置，停止後保留供檢查。測試用瀏覽器本機稿仍保留，因此重新啟動後請選擇正式版；舊隔離稿的圖片 ID 可能不屬於新資料庫。

可選變數：`KNOWLEDGE_BACKEND_DIR`、`KNOWLEDGE_PYTHON`、`KNOWLEDGE_INTEGRATION_FRONTEND_PORT`、`KNOWLEDGE_INTEGRATION_BACKEND_PORT`。Windows Python 預設為後端 `.venv-cloud/Scripts/python.exe`，其他系統為 `.venv/bin/python`。啟動器只修改子程序環境，不覆寫 `.env.local`。同一前端 checkout 同時只開一個 Next dev，避免 `.next/dev` 鎖衝突。

## 自動整合檢查

需要實際模型生成時，另有明確 opt-in 的 `npm run verify:qa-model`；會產生本機推論用量，與下方禁止模型的整合不同。來源範圍、4次派送上限及目前失敗結果見 [驗證說明](../scripts/verification/README.md)。此入口的少量開發題不能替代24／60題品質驗收。

另有瀏覽器真實整合入口 `npm run verify:integration`：用獨立前端副本與新建 SQLite，實際走管理登入、編修、保存、發布、新讀者重新載入及登出撤銷；前端 3027、後端 8027，保留真實代理。詳細範圍及證據見 [瀏覽器驗證說明](../scripts/verification/README.md)。這與下方 HTTP smoke 分開紀錄，不呼叫模型。

```powershell
npm run test:knowledge-integration
```

自動啟動前後端、建立隔離遊戲，實際經過 Next.js 代理 → FastAPI → SQLite／本機圖片儲存，完成後停止服務：

- 正式文件讀取；沒有管理密碼的保存遭拒。
- 未確認草稿可保存，但發布回 422。
- FAQ 回答與引用；同 request_id 重送結果相同，改問句回 409。
- 已發布圖片可讀、跨遊戲讀取回 404。
- v2 ZIP 下載；流程與圖片隨文件一起保存。
- 已確認測試文件發布與過期 expected_version 衝突。
- 私人確認情境保存／讀回、相同重送、過期revision衝突、設定版本隔離與未授權拒絕（不執行問答模型）。

這是實際本機 HTTP 整合，沒有以 mock 取代後端，但也不代表 Google、Turnstile、GCS 或 PostgreSQL 已驗收。

## 瀏覽器檢查清單與本輪結果（2026-09-11）

- 頁碼：選基本規則 S1 第 2 頁，R1 與引用其內容的 F1 同時出現；第 3 頁顯示封底、不適用與原因；切 S2 只列 R2。
- 重新整理保留來源、頁次與選中條目；Enter 開條目、返回清單、閱讀→校對→返回頁次均已操作。
- 無本機稿時可由正式版建立校對稿，先預覽再套用；既有稿先保存匯入前備份。
- 流程：選步驟、開引用規則、辨識條件／循環、重新整理保留節點；管理頁建立待校對流程並保留原規則。流程目前以步驟卡片及文字連線呈現，完整圖形總覽仍待後續工作。
- 頁碼與流程均以 375px 實測，document clientWidth 與 scrollWidth 都為 367px；沒有橫向溢出。桌面及手機截圖已檢視，臨時 viewport 已還原。

## 外部環境查核

2026-09-11 只讀核對：Cloud Run `boardgame-rules-api` 最新 ready revision 為 `boardgame-rules-api-00007-wrb`；服務列出的環境名稱只有 DB_HOST、DB_NAME、DB_USER、RULEBOOK_STORAGE_BUCKET、DB_PASSWORD、RULES_API_KEY，未見 KNOWLEDGE_ADMIN_KEY 與新版社群／模型設定。未讀出密鑰內容，也未修改服務。

Vercel CLI 沒有有效登入憑證，preview 環境尚未查得。沒有部署、建立雲端資料庫、開啟社群、啟用付費模型或發布個人稿件。

外部下一步：取得 Vercel 存取、確認獨立測試資料庫／儲存位置與測試網站 origin，配置測試專用 knowledge 管理密碼、Google／Turnstile 設定，完成 GCS CORS／簽名上下載、PostgreSQL 併發及備份還原，最後再安排試行部署。
## 原書圖文閱讀

私人匯入閱讀頁登入後，可展開「按頁查看原書圖文」或在條目旁查看對應頁。原圖檢視提供已保存的裁切與來源整頁，支援100%～300%縮放、關閉返回及載入失敗重試；沒有既有裁切定位時只顯示整頁，不猜測位置。已發布且確認公開的圖例沿用原有圖片版本權限，沒有把私人來源自動公開。

後端需包含 `GET /api/knowledge/games/{gameId}/editorial/imports/{jobId}/pages/{page}/image?digest={原件SHA256}`，沿用管理登入、文件範圍及 `private, no-store`，核對原件hash並限制渲染尺寸。介面使用 `/locations` 回傳的原件digest；閱讀快照與原件digest分開顯示。舊答案保留原快照，而匯入原件不可靜默更換。PDF實際頁次與印刷頁碼不一定相同。

此功能只讀取來源，不呼叫模型。`npm run test:knowledge-integration` 已包含未登入拒絕、原頁PNG、原件版本衝突、跨遊戲隔離、共用登入與登出撤銷，使用既有隔離資料庫／儲存；啟動時將私有橋接及一般上游明確設為隔離loopback位址，避免空值被其他設定補回日常服務。真實手機操作仍須另行驗證，不能用整合HTTP通過替代。

規則庫首頁 `/knowledge` 提供原有管理密碼的共用登入；沿用既有session發行與撤銷，登入成功才讀私人目錄。此入口適用已初始化至少一款遊戲的知識服務；全新空目錄仍須原管理初始化流程，不自動建立資料。公開內容仍按原權限。正式站圖文閱讀的部署與真實HTTP證據見 `docs/knowledge-quality/delivery-trial-v1.md` 的 RULES-VISUAL-INTEGRATION-20261104。
