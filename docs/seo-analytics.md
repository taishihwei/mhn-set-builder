# SEO 與流量量測

MHNice 是單頁應用（SPA）。本文件記錄搜尋引擎入口、流量來源與產品事件的量測方式，避免之後只看總瀏覽量、無法判斷推廣是否有效。

## 穩定網址

每個頁籤都有可分享、可索引、可分別量測的網址；社群配裝是首頁，維持乾淨根網址。

| 頁籤 | 繁中網址 |
| --- | --- |
| 社群配裝 | `https://mhnice.pages.dev/` |
| 配裝模擬 | `https://mhnice.pages.dev/?view=builder` |
| 魔物圖鑑 | `https://mhnice.pages.dev/?view=monsters` |
| 武器操作 | `https://mhnice.pages.dev/?view=weapon-guide` |
| 技能一覽 | `https://mhnice.pages.dev/?view=skills` |
| 漂流石 | `https://mhnice.pages.dev/?view=driftstones` |
| 資料來源 | `https://mhnice.pages.dev/?view=about` |

英文版加 `lang=en`，日文版加 `lang=ja`；例如 `?view=monsters&lang=ja`。前端會同步更新 title、description、canonical、Open Graph、Twitter Card 與 hreflang。canonical 一律指向 `mhnice.pages.dev`，GitHub Pages 鏡像不會和主站競爭索引。

`public/robots.txt` 允許搜尋引擎抓取公開頁面、排除 `/api/`，並宣告 sitemap。新增頁籤或改網址時，必須同步更新 `src/lib/seo.ts` 與 `src/lib/seo.test.ts`。

## 實體落地頁（prerender）

`pnpm build` 在 `vite build` 後執行 `scripts/prerender.mjs`，用 `public/data/` 的同一份資料在 `dist/` 產生預渲染靜態頁（繁中在根路徑、英文 `/en/`、日文 `/ja/`）：

| 實體 | 網址規則 | 數量 |
| --- | --- | --- |
| 魔物 | `/monsters/<id>/` | 73 × 3 語 |
| 武器操作 | `/weapons/<type-slug>/<base\|style1\|style2>/`（type 小寫、底線轉連字號） | 14 × 3 段 × 3 語 |
| 技能 | `/skills/<id-lowercase>/` | 156 × 3 語 |
| 漂流石 | `/driftstones/<id>/` | 63 × 3 語 |

每頁有獨立 title／description／canonical／hreflang（三語＋x-default）／OG，內容含弱點・部位・素材、動作摘要、各等級效果、鑲嵌機率（未公開者明示），CTA 深連結進 SPA（魔物 `?view=monsters&monster=<id>` 會直接開詳情；武器帶 `weapon`／`style` 參數）。英文 overlay 缺的 2 個技能（彩蛋爆發、破壞王．境地）fallback 繁中，不編造翻譯。

`dist/sitemap.xml` 由 prerender 同步產生：21 個頁籤 URL＋全部落地頁（共 1023 個），`lastmod` 為 build 日期；`public/sitemap.xml` 不再是正式來源（保留作參考）。新增實體只要資料進 `public/data/`，下次 build 自動產生頁面與 sitemap。

## Cloudflare Web Analytics

2027-01-01 檢查正式站 HTML 時，Cloudflare Pages Analytics beacon 已由 Cloudflare 自動注入，因此訪客、瀏覽量、來源、裝置、國家與效能可在 Cloudflare Dashboard 的 **Web Analytics** 查看，不需要在 repo 放入 site token。

頁籤改用 `?view=` 網址後，Web Analytics 可依 path/query 分辨社群配裝、配裝模擬、魔物圖鑑等入口。推廣連結應加 UTM 參數，至少包含 `utm_source` 與 `utm_medium`，例如：

```text
https://mhnice.pages.dev/?utm_source=facebook&utm_medium=group&utm_campaign=weekly-builds
https://mhnice.pages.dev/?view=monsters&utm_source=bahamut&utm_medium=forum&utm_campaign=monster-guide
https://mhnice.pages.dev/?utm_source=threads&utm_medium=social&utm_campaign=weekly-builds
```

不要在 UTM 放入個人資料或每位使用者的識別碼。

## Google Search Console 與 Bing

部署本批後，以站長帳號完成一次設定：

1. Google Search Console 新增 **URL-prefix** 資源：`https://mhnice.pages.dev/`。
2. 選 HTML tag 驗證，把 Google 提供的 `google-site-verification` meta 加入 `index.html` 後再部署一次；不要把未驗證的假 token 先寫進 repo。
3. 驗證後提交 sitemap：`https://mhnice.pages.dev/sitemap.xml`（含全部實體落地頁）。
4. 用 URL Inspection 檢查首頁與 `?view=builder`，確認 canonical 指向 mhnice 主站。
5. Bing Webmaster Tools 可匯入 Search Console 資源，或以相同 URL-prefix 與 sitemap 設定。

之後每週看曝光、點擊、CTR、平均排名與查詢字詞；重點是非品牌查詢（例如配裝、魔物弱點、漂流石）是否開始帶來點擊，而不只是搜尋 `MHNice`。

## 產品事件（D1 每日彙總）

Cloudflare Web Analytics 看不到站內關鍵動作，因此前端另送少量彙總事件到 `POST /api/events`，存入既有 D1 的 `analytics_daily` 表。

| 事件 | 意義 |
| --- | --- |
| `tab_view` | 進入某個頁籤 |
| `apply_community_build` | 從社群配裝一鍵套用 |
| `publish_build` | 成功發布社群配裝 |
| `like_build` | 成功按讚社群配裝 |

每筆只累加台灣日期、事件、頁籤、語言與粗略來源分類（direct／facebook／bahamut／threads／youtube／google／bing／github／other）。不存 IP、User-Agent、cookie、帳號、完整 referrer 或自由文字；本機與開發環境不送出，並尊重瀏覽器 Do Not Track。

管理員可用既有 admin token 讀取最近 1–90 天彙總（token 不要寫進文件或 repo）：

```bash
curl -H "X-Admin-Token: $MHNICE_ADMIN_TOKEN" \
  "https://mhnice.pages.dev/api/events?days=30"
```

公開事件端點只接受 allowlist 內的事件與維度，來源也會收斂成固定分類，避免任意字串灌爆資料表。數字適合看趨勢與轉換率，不應視為精確的獨立訪客數；總流量仍以 Cloudflare Web Analytics 為準。

## 每週檢視指標

- 搜尋：非品牌曝光／點擊、CTR、主要查詢字詞、已索引頁面。
- 流量：訪客、瀏覽量、來源、語言、入口頁籤、回訪比例。
- 轉換：社群配裝瀏覽 → 套用率、發布數、按讚數。
- 內容：哪個武器／魔物／活動主題帶來最多入口與套用，下一週優先補該主題。

若曝光增加但 CTR 低，先改 title／description；若點擊增加但套用率低，先改善落地頁內容與第一屏；若社群來源流量高但回訪低，優先做每週新增／熱門與活動專區。
