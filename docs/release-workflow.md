# 正式發布工作流（建置中）

2026-11-30 使用者授權：未來正式發布必須先通過必要檢查。這項決定取代先前僅以觀察模式執行的安排；在保護實際啟用前，不可宣稱已強制執行。

草稿 `2e51353` 的 [發布試跑](https://github.com/PolarChang/boardgame/actions/runs/46285981739) 通過。原有 [候選檢查](https://github.com/PolarChang/boardgame/actions/runs/46285981632) 的建置失敗於 `src/app/layout.tsx`：Next.js 的 Google Fonts 載入器無法辨識下載 URL 的副檔名。同一提交的試跑建置通過，須保留兩份結果。[原有瀏覽器檢查](https://github.com/PolarChang/boardgame/actions/runs/46285981653) 的 F05 正常對照在桌面和手機共失敗四項，故障校準也因此拒絕通過。本機後端的 collection session router 和測試 fixture 尚未同步到後端 Git。先以最小範圍確認可公開的後端相依，再以已推送的後端 SHA 重跑正常對照與校準。

目標流程：從最新 `main` 建立分支並保留其他未提交工作；依變更執行測試、lint、build、固定資料瀏覽器驗證，以及適用的隔離前後端、PDF、性質、差異與校準檢查。檢查成功後透過 PR 合併至受保護的 `main`，再核對 Vercel 正式網域指向的部署 Git SHA 與遠端 `main` 相同。逐步選擇檢查不能代替既有驗收要求；fixture、真實隔離整合及模型答案品質須分別報告。

`production-gate.yml` 從 PR 基底提交讀取檢查規則，候選程式在唯讀、無憑證的工作中執行。要求候選提交包含目前基底；規則及驗證器等敏感變更需要儲存庫擁有者審查確切提交，並在 PR 留言 `/verification-reviewed <完整提交 SHA>`，之後重跑 gate。每次新提交都需要重新審查。`production-gate-rehearsal.yml` 僅供首次導入試跑，試跑使用候選規則，不能作為獨立保護的證據。

目前尚未啟用 main 分支保護，亦尚未驗證 Vercel 可限制直接正式部署。GitHub 分支保護只能保護 Git 路徑，不應宣稱它會攔截 Vercel CLI 等直接發布。上線前仍須以實際 GitHub Actions 成功和預期失敗案例驗證 gate，確認所需狀態檢查名稱，再設定含管理員的分支保護，並驗證 Vercel 正式發布與 Git 的一致性。不得為取得綠燈而忽略既有失敗。

隔離後端鎖定為 `61b38dc901fe1dff230e162676cfdb2665c589de`。以該版本的七個修正檔組成的本機隔離副本，桌面與手機 F05 正常對照四項通過，匿名來源及錯誤發布兩項故障均被指定斷言捕捉。GitHub Actions 的結果需獨立確認。此鎖僅用於測試，知識品質檢查仍依原有門檻執行。

正式 GitHub 工作流由基底分支上的 `production-gate-required.yml` 啟動。它將結果寫入實際受測提交的 `production/release-gate` 狀態。啟用分支保護時，須要求此狀態、最新基底及透過 PR 合併，並在啟用後確認故障提交不能合併。
