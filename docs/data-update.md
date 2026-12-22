# 資料更新流程

遊戲改版、新季度或官方攻略站資料異動時，依本流程更新網站資料。整個管線只用 Python 標準函式庫，不需安裝額外套件。

## 資料管線概覽

```
monsterhunternow.com/zh（官方繁中攻略站）
        │  scripts/scrape.py、scripts/scrape_sp.py
        ▼
scripts/raw/*.json（抓取快取，未納入版本控制）
        │  scripts/build_data.py
        ▼
public/data/game.json（網站實際載入的資料，納入版本控制）
        │  push 到 main
        ▼
GitHub Actions 自動 build 並部署到 GitHub Pages
```

官方頁面把完整資料內嵌在 HTML 的 `<root-island>` 元素中，因此抓取只需一般 HTTP 請求，不需瀏覽器自動化。

活動限定武器／防具與希望武器不在官方攻略站上，另由 GameWith 逐件頁補齊：清單維護在 `scripts/event_gear.json`（穩定 id、繁中 G10-5 名稱、GameWith URL、活動專屬技能定義；`pending` 為尚未收錄的後續期別、`manual` 為 GameWith 無逐件頁而手動填數值者），`scripts/scrape_gamewith.py` 抓數值表快取到 `scripts/raw/gamewith/`，`build_data.py` 組裝時合併。**每次更新官方資料後，要接著更新活動裝備**（步驟見下）。

| 抓取產物 | 內容 | 來源 |
| --- | --- | --- |
| `scripts/raw/monsters.json` | 魔物清單 | `scrape.py` |
| `scripts/raw/weapons.json` | 武器清單（含各武器 spec 欄位） | `scrape.py` |
| `scripts/raw/armor.json` | 防具清單 | `scrape.py` |
| `scripts/raw/skills.json` | 技能清單與漂流石 | `scrape.py` |
| `scripts/raw/monster_details.json` | 魔物詳情（說明、種族、可破壞部位、狩獵提示、素材名） | `scrape.py` 逐隻抓詳情頁 |
| `scripts/raw/sp_names.json` | 14 種武器類型的 SP 技能名稱 | `scrape_sp.py` |

## 更新步驟

在 repo 根目錄依序執行：

```bash
# 1. 抓取官方資料（清單頁 + 每隻魔物的詳情頁，約需一分鐘）
python3 scripts/scrape.py

# 2. 抓取各武器類型的 SP 技能名稱
python3 scripts/scrape_sp.py

# 3. 更新活動裝備（GameWith）：先查官方新聞與 GameWith 活動頁有無新活動
#    武器／防具，有則在 scripts/event_gear.json 新增條目（id 不可與既有重複、
#    發布後不改名），再重抓全部活動頁；手動條目若 GameWith 已收錄，
#    移除 manual/manualData 改填 gamewith URL 轉自動抓取
python3 scripts/scrape_gamewith.py
#    抓取失敗（GameWith 偶發 HTTP 500）時，稍等後只補缺漏：
#    python3 scripts/scrape_gamewith.py --only-missing

# 4. 轉換成網站資料 public/data/game.json（官方＋活動裝備合併）
python3 scripts/build_data.py
```

`build_data.py` 完成後會印出檔案大小與各類筆數，例如：

```
event gear merged: 37 weapons, 15 armor
wrote .../public/data/game.json (1882 KB)
{'skills': 155, 'armor': 390, 'weapons': 812, 'monsters': 73, 'driftstones': 39}
```

筆數含活動裝備（武器 +37、防具 +15、活動專屬技能 +9）；官方部分基準為武器 775、防具 375、技能 146。`build_data.py` 對活動裝備 id 衝突、技能參照缺失、日文技能未對應（`skillMap` 缺條目）會直接報錯中止，先補 `scripts/event_gear.json` 再重跑。

只想重抓魔物詳情（例如詳情頁改版、清單沒變）時，可用 `python3 scripts/scrape.py --details` 跳過清單頁。

## 更新後檢查清單

1. **看警告訊息**
   - `scrape.py` 抓單隻魔物詳情失敗時會印 `! <slug>: <錯誤>` 並繼續，該魔物詳情會缺漏。出現時重跑 `python3 scripts/scrape.py --details` 補抓，並確認 `monster_details.json` 的筆數與魔物總數一致。
   - `build_data.py` 若印出 `armor skills missing from skill list` 或 `weapon skills missing from skill list`，代表裝備引用了技能清單沒有的技能，先查明原因再提交。
2. **比對筆數變化**：和上一版 `meta.counts` 對照，確認增減符合本次改版內容（新魔物、新裝備、新技能）。可用：

   ```bash
   git diff --stat
   python3 -c "import json; print(json.load(open('public/data/game.json'))['meta'])"
   ```

3. **抽查新內容**：在 `game.json` 搜尋本次新增的魔物／武器／技能名稱，確認存在且數值合理。
4. **建置與目視檢查**：

   ```bash
   pnpm build
   pnpm preview   # 開啟後抽查：武器選擇（含操蟲棍篩選）、魔物圖鑑、技能一覽
   ```

5. **同步文件數字**：筆數有變時，一併更新 `README.md` 功能段落與 `index.html` 的 `og:description` 數字。
6. **提交**：commit message 沿用慣例，例如 `data: update MHN official game data`。push 到 `main` 後 GitHub Actions 會自動部署，部署完成後到線上站確認資料日期（關於頁顯示 `meta.generatedAt`）已更新。

## 注意事項

- **`generatedAt` 是執行當天的本地日期**。若重跑後 `game.json` 只有 `generatedAt` 不同，代表官方資料沒有變化，不要提交這次變更（`git checkout -- public/data/game.json` 還原）。
- **`scripts/raw/` 不進版控**（已在 `.gitignore`）。它是抓取快取，刪掉重抓即可；但提交資料更新前，raw 必須是同一次抓取的結果，不要混用不同日期的 raw 檔案。
- **新系統可能需要改程式**，不只是重跑腳本：
  - 新武器類型、新屬性、新技能分類：需更新 `build_data.py` 的 `WEAPON_TYPES`、`ELEMENT_COLORS`、`SKILL_CATEGORY_NAMES` 常數與前端型別。
  - 武器專屬 spec 欄位：`build_data.py` 的 `WEAPON_SPEC_FIELDS` 原樣保留官方的 8 個 spec 欄位（`customizationSpec`、`insectGlaiveSpec`、`bowgunSpec`、`bowSpec`、`switchAxeSpec`、`chargeBladeSpec`、`gunlanceSpec`、`huntingHornSpec`）。官方新增 spec 欄位時，要同步加進這個清單與 `src/types.ts`，否則會被丟棄。
  - 武器風格：官方資料只有 `customizationSpec.styleSelectable` 布林值（標示該武器可選風格），風格名稱與效果不在攻略站資料中，需另尋來源。
- **抓取禮儀**：`scrape.py` 對魔物詳情頁有 0.15 秒間隔，不要拿掉；官方站若改版導致解析失敗，先檢查 `<root-island>` 結構是否改變。`scrape_gamewith.py` 有 0.5 秒間隔與失敗自動重試一次，同樣不要拿掉。
- **活動裝備數值**：GameWith 只給每階 Lv1 與 G10 Lv5，階內 Lv2–5 以 G10 端點比例推估（manifest 標 `estimatedLevels`）；防具防禦以官方共通曲線還原。活動裝備圖片目前為武器種／部位佔位圖。
- **登場順序 `seriesOrder`**：武器／防具選擇器依系列登場先後排序（小到大）。官方裝備直接用攻略資料的 `seriesId`（隨系列加入遊戲遞增，如礦石 1、骨 2、冬日祭 2026 單手劍 111）；活動裝備不在官方清單中，由 `build_data.py` 的 `EVENT_SERIES_ORDER` 把 manifest 的系列對應到官方系列表中的 id（少數單件用 `EVENT_ITEM_ORDER_OVERRIDES`）。新增活動系列時必須補對應，否則 build 會報錯中止。
