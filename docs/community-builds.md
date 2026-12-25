# 社群配裝資料庫

玩家分享配裝的功能：瀏覽／篩選／按讚／一鍵套用，免註冊發布。
後端是 Cloudflare Pages Functions + D1，只跑在 mhnice（GitHub Pages
鏡像以 CORS 跨域呼叫 mhnice 的 API，兩站都能用）。

## 架構

```
瀏覽器（mhnice 同源 / GitHub Pages 跨域）
        │  /api/builds…
        ▼
functions/（Pages Functions，與網站同一個 Pages 專案部署）
        │  binding DB
        ▼
D1 資料庫 mhnice-community（builds / build_likes / build_reports）
```

- 配裝內容存既有的配裝編碼（`src/lib/game.ts` 的 encode/decode，
  含武器風格），套用時直接還原，不另設計格式。
- 技能摘要與搜尋文字由前端計算後送出（前端有遊戲資料，Worker 沒有），
  後端驗證形狀與長度上限；關鍵字搜尋比對標題／暱稱／武器／技能名。
- 發布免註冊：暱稱可留空（匿名）。發布回傳一次性刪除權杖，
  後端只存其 SHA-256 hash，權杖存在發布者瀏覽器 localStorage，
  憑權杖可刪自己的配裝。換瀏覽器／清資料後就刪不掉，只能找管理員。

## API

| 方法 | 路徑 | 說明 |
| --- | --- | --- |
| GET | `/api/builds?weaponType=&weaponId=&q=&sort=newest\|likes&limit=&offset=` | 列表（只回 visible），含 total |
| POST | `/api/builds` | 發布 `{title, author, code, weaponId, weaponType, skills, searchText}`，回傳 `{build, deleteToken}` |
| GET | `/api/builds/:id` | 單筆 |
| POST | `/api/builds/:id/like` | 按讚（同 IP hash 只算一次） |
| POST | `/api/builds/:id/report` | 檢舉（同 IP hash 只算一次，達 3 次自動隱藏） |
| DELETE | `/api/builds/:id` | 刪除：`X-Delete-Token`（發布者）或 `X-Admin-Token`（管理員） |

`source_url`（API 回傳 `sourceUrl`）是站長種子配裝的原帖連結，
公開 POST 不接受此欄位；前端有值時作者位置顯示來源超連結。

防灌水：同 IP hash 10 分鐘內最多發布 3 篇（429）、標題 ≤60 字、
暱稱 ≤24 字、編碼格式與武器類型驗證、內容長度上限。IP 只存
SHA-256 hash，不存原始位址。

## D1 綁定與部署

- 資料庫：`mhnice-community`（database_id 見 `wrangler.toml`）。
- 綁定：`wrangler.toml` 宣告 `[[d1_databases]] binding = "DB"`；
  Pages 專案 production／preview 的 deployment config 也已設定
  同一綁定。push 到 main 後 Pages 自動部署 functions/ 與前端。
- Schema：`functions/schema.sql`；API 首次呼叫也會以
  `CREATE TABLE IF NOT EXISTS` 自行建表，換新資料庫不用手動 migration。
- 本機開發 functions 需要 `wrangler pages dev`（未納入專案相依）；
  純前端開發（`pnpm dev`）時社群分頁會呼叫線上的 mhnice API。

## 管理員刪除（ADMIN_TOKEN）

管理員密鑰存在 Pages 專案的環境變數 `ADMIN_TOKEN`（secret_text，
production 與 preview 皆已設定），**不在 repo 裡**。

網站介面：社群配裝分頁篩選列右側有「管理員」按鈕，輸入密鑰後
進入管理員模式，每張配裝卡會多一個「管理員刪除」按鈕（跳確認
對話顯示標題）。密鑰只存在該瀏覽器的 localStorage
（key `mhn-admin-token`），只送往本站 API；按「退出管理員模式」
即清除，密鑰錯誤（API 回 403）時也會自動清除並退出。密鑰在
輸入當下不驗證，第一次刪除時才由 API 判定。

也可以直接打 API 刪除任一配裝：

```bash
curl -X DELETE https://mhnice.pages.dev/api/builds/<id> \
  -H "X-Admin-Token: <ADMIN_TOKEN>"
```

被檢舉自動隱藏（status = hidden）的配裝不會出現在列表；
要查看或恢復，直接查 D1（Dashboard → D1 → mhnice-community，
或 API query）：

```sql
SELECT id, title, author, reports, created_at FROM builds WHERE status = 'hidden';
UPDATE builds SET status = 'visible', reports = 0 WHERE id = '<id>';
```

更換密鑰：Cloudflare Dashboard → Pages → mhnice → Settings →
Environment variables，改 `ADMIN_TOKEN` 後重新部署（或等下次 push）。

## 免費額度注意

Workers/Pages Functions 免費方案每日 10 萬次請求、D1 免費方案
5 GB 儲存與每日讀寫額度，對本站流量綽綽有餘。若未來流量成長，
先看 Cloudflare Dashboard 的 Functions 與 D1 用量再決定是否升級。
列表 API 每次查詢讀一頁（預設 20 筆），搜尋是 LIKE 全表掃描，
資料量大（數萬筆）時再考慮加索引或 FTS。
