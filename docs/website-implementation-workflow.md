# 桌遊網站實作方法

適用：D:/Boardgame 的 Next.js App Router、React、TypeScript、Tailwind CSS 網站。這份文件規範後續實作方法，不表示下列範例功能已完成，也不取代知識交付品質門檻。

## 1. 先寫清楚這次要完成的使用者任務

每次只挑一條可走完的流程，例如「聚會前找一款 4 人、90 分鐘內的遊戲」，再列出正常、失敗與邊界情境。小任務記在當前對話；跨多輪任務沿用既有計畫與交接文件。

開工先看 AGENTS.md、package.json、相關頁面與測試、目前 git diff。README 與早期規格可能落後於實作；版本以 manifest 為準，行為以目前程式及已確認需求核對。保留其他未提交工作。

可觀察驗收條件範例：

| 使用者任務 | 正常結果 | 失敗與邊界 |
|---|---|---|
| 找今晚玩的遊戲 | 輸入人數與時間後，結果符合條件，能清除篩選 | 無結果可調整條件；缺少時間或人數資料不可冒充符合 |
| 查閱桌遊規則 | 找到遊戲及適用版本，閱讀內容，點引用能看原文上下文 | 來源不足、版本不同、尚未完成匯入各有明確狀態與下一步 |
| 記錄一場遊玩 | 填入遊戲、玩家與分數，儲存成功後可找到紀錄 | 無權限不能寫入；失敗保留輸入；防止重複提交 |

上述案例是後續任務的驗收模板，須依實際支援功能調整。

## 2. 規劃內容與畫面

用 `ui-ux-pro-max` 規劃資訊層級、操作順序與手機版；新增頁面或大幅改版時再用 `frontend-design` 定義視覺方向。小修正沿用既有設計。

實作前留下精簡設計說明：目標使用者、主要動作、必要內容、手機與桌面草圖，以及色彩／字型／間距的選擇。需求清楚即可接著實作；設計說明本身不增設每階段簽核。

- 延續已確認的 Euro-Classic 歐式古典風格；羊皮紙、黃銅與桌遊封面有用途時保留。若要全站換風格，先明確界定這次改版範圍。
- 展示頁以遊戲與封面為主；規則閱讀頁以正文、目錄與來源為主；戰績頁以真實紀錄與有意義的比較為主。各頁依任務安排，無須套同一種首頁版型。
- 中文長標題、英文副標、缺封面、長篇規則、零筆與大量資料都要納入版面考量。
- 評分、人數、時間、勝率與來源版本使用真實欄位；未知值清楚標示。原型資料須與實際資料區分，不捏造評價、統計或規則。
- 按鈕說明結果，例如「清除篩選」「查看原文」「儲存戰績」。一般畫面只呈現有助決策的限制，服務診斷與模型設定放在管理情境。

## 3. 沿用設計系統完成一條流程

用 `design-system` 整理既有 tokens 與元件狀態，再用 `ui-styling` 實作。優先重用 globals.css、tailwind.config.ts 與現有元件；新增 token 應有重用需求，避免每頁各自發明配色與間距。

網站已有 Tailwind 與 Lucide。`ui-styling` 提到 shadcn/ui 不代表必須重新初始化專案或安裝它；先用既有元件，確有缺口才加入依賴。

每個受影響的互動都要處理預設、載入、成功、空白、失敗、停用與鍵盤焦點等適用狀態。資料寫入使用實際權限檢查；不能只靠隱藏按鈕。先把流程接通，再精修外觀。

實作時搭配 `vercel-react-best-practices`，按目前版本與瓶頸挑選規則：

- 伺服器取資料與權限檢查留在適當邊界；需要互動的部分才使用 Client Component。
- 獨立資料請求避免不必要的串行，傳往瀏覽器的資料保持必要範圍。
- 封面與來源圖片保留尺寸空間、處理載入失敗，避免版面跳動；長列表按實測需要處理。
- 先觀察再優化；新增 memo、快取或套件應有理由。快取須考慮來源更新與使用者權限。
- 不因通用最佳實務順便升級框架或重構無關模組。

## 4. 用 unslop 做有範圍的修整

本專案選用 [heydamir/unslop](https://github.com/heydamir/unslop/tree/main/skills/unslop)，作者 Damir Sokolovsky，授權 CC BY 4.0。本節依其流程整理，保留作者歸屬；安裝副本的授權與署名保持完整。

先觀察實際畫面，列出具體位置與問題，例如封面被過度裝飾壓住、每個欄位都套徽章、相同資訊重複呈現、字級過小、無意義的發光與動畫。保留有助辨識的品牌特色與桌遊資訊。

輕微問題僅修整現有方向；明顯需要重設計時，寫下產品用途、性格、參考依據、識別細節及要移除的問題。依該 skill 的明文要求，若使用者尚未授權直接執行，先呈現稽核與方向並等待答覆；已有「直接做」等授權時可略過等待。此要求只適用實際套用 unslop 的情境。

依序檢查間距、色彩、圖示、文案、字型、版面、細節、視覺、動態。判斷是否修正了問題，而非只把介面換成另一種模板。完成後保留功能、有效內容與原有區段順序，除非本次需求已授權調整。

遵循 skill 的單次視覺修整最多三次 render 預算；若仍未通過必要驗收，記錄缺口並界定下一輪修正，不能宣稱完成。功能與品質檢查仍須完成或清楚標示未驗證。僅在使用者要求時製作改版故事影片。

## 5. 檢查規範，再驗證真實流程

用 `web-design-guidelines` 審查本次受影響檔案；每次依 skill 取得最新規範，指出問題的檔案位置與使用者影響。重點包括語意、表單標籤、鍵盤操作、焦點、對比、錯誤提示及減少動態設定。無法取得規範時明確註記。

依 `personal-dev-verification` 對照第一步的驗收條件選擇證據：

| 檢查 | 適用時機與證據 |
|---|---|
| 受影響測試與完整相關測試 | 行為變更新增／更新正常、失敗與邊界案例；用既有 `npm test -- <檔案>` 跑焦點測試，再跑 `npm test` |
| 靜態檢查與建置 | 程式變更執行 `npm run lint`、`npm run build`，記錄失敗是否為既有問題 |
| 本機畫面與互動 | 用 `npm run dev` 或已知運行中的本機環境，實際走完受影響流程；至少觀察窄螢幕與桌面，例如 390 與 1440 CSS px，另檢查 320 px、縮放與鍵盤操作 |
| 知識整合 | 涉及 knowledge API、資料或跨前後端流程，依 docs/knowledge-integration.md 執行 `npm run test:knowledge-integration` |
| 知識品質 | 涉及規則、來源或答案品質，依既有交付文件執行 `npm run check:knowledge-quality` 並保留人工品質門檻 |

瀏覽器驗收檢查主要流程、錯誤回饋、手機選單／抽屜、橫向溢出、長文字與焦點返回；可見改動保留前後截圖。使用既有授權與測試資料，避免改動正式 Notion 資料。模擬資料、真實服務、瀏覽器觀察與使用者回報分開記錄；build 通過不能代表介面或答案品質通過。

涉及規則知識交付，繼續遵守 docs/knowledge-delivery-workflows.md、docs/knowledge-quality/delivery-work-package-controls.md，試跑結果寫入 docs/knowledge-quality/delivery-trial-v1.md。修改 D:/BoardGameRules 前另讀該庫規則。不得為看已存答案而啟動模型消費者、新增費用或部署；依 README 保持 Gemini 停用。

純文件或 skill 安裝只驗證檔案、參考連結及安裝完整性，除非變更影響工具執行，無須啟動網站或模型。這類檢查不能當成網站功能驗證。

## 6. 完成交付

重新對照需求與 diff，交付四件事：完成的使用者行為、實際檢查及結果、未驗證或失敗的項目、仍需使用者操作的最少步驟。驗收未通過就標為部分完成。部署、外部資料寫入與其他授權沿用當次明確範圍。

## 可直接使用的任務指令

> 依 docs/website-implementation-workflow.md 實作【頁面／功能】。使用者要完成【具體任務】，驗收條件為【可觀察結果】。沿用目前 Euro-Classic 風格與既有元件，先寫精簡流程和設計說明，再實作。按階段使用 ui-ux-pro-max、frontend-design、design-system、ui-styling、vercel-react-best-practices；完成後用 unslop 修整、web-design-guidelines 審查及 personal-dev-verification 驗收。這次範圍內直接完成包含 unslop 的必要修整，無須逐階段確認；涉及未知需求或必要授權才詢問。提供手機／桌面觀察與測試結果，列明未驗證事項。

## Skills 來源與安裝紀錄

2026-11-18 安裝於使用者全域 `C:/Users/User/.codex/skills/`，下一輪對話可用；它們不屬於專案 npm 依賴。既有 ui-ux-pro-max、ui-styling、design-system 由專案 skills 提供。

| 新增 skill | 上游來源與路徑 |
|---|---|
| frontend-design | [anthropics/skills](https://github.com/anthropics/skills/tree/main/skills/frontend-design) |
| vercel-react-best-practices | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices) |
| web-design-guidelines | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines) |
| unslop | [heydamir/unslop](https://github.com/heydamir/unslop/tree/main/skills/unslop) |

安裝使用 skill-installer；React 與 unslop 的 ZIP 下載遇到 Python 憑證驗證錯誤，改用工具支援的 Git 方法成功，未停用憑證驗證。此次文件與安裝工作不代表已對網站套用設計、完成瀏覽器驗收或取得效能改善數據。
