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
#    新增有 GameWith 逐件頁的活動裝備時，同步抓單品圖示 URL
#    （寫回 event_gear.json 的 image，與官方裝備圖一樣外連）：
#    python3 scripts/fetch_event_icons.py
#    無 GameWith 逐件頁的單件活動裝備，改從官方新聞公告圖取單品圖 URL
#    手動寫入 image（雪鏟／花環雙劍／禮物包裝弓／熱帶加農砲／稻草人腳部
#    已如此補齊，來源為各活動官方公告的 512px 透明單品圖，lh3 外連）；
#    Carnival 2026（19 件）與守護者防具（5 件）官方只有全身圖，
#    尚無單品圖，維持通用圖示，不要用全身圖硬裁充數

# 4. 轉換成網站資料 public/data/game.json（官方＋活動裝備合併）
python3 scripts/build_data.py

# 5. 更新英文／日文名稱對照表（見下方「英文／日文對照表」）
python3 scripts/scrape.py --locale en
python3 scripts/scrape_sp.py --locale en
python3 scripts/build_locale.py --locale en
python3 scripts/scrape.py --locale ja
python3 scripts/scrape_sp.py --locale ja
python3 scripts/build_locale.py --locale ja
```

`build_data.py` 完成後會印出檔案大小與各類筆數，例如：

```
event gear merged: 37 weapons, 15 armor
wrote .../public/data/game.json (1882 KB)
{'skills': 155, 'armor': 390, 'weapons': 812, 'monsters': 73, 'driftstones': 39}
```

筆數含活動裝備（武器 +37、防具 +15、活動專屬技能 +9）；官方部分基準為武器 775、防具 375、技能 146。`build_data.py` 對活動裝備 id 衝突、技能參照缺失、日文技能未對應（`skillMap` 缺條目）會直接報錯中止，先補 `scripts/event_gear.json` 再重跑。

只想重抓魔物詳情（例如詳情頁改版、清單沒變）時，可用 `python3 scripts/scrape.py --details` 跳過清單頁。

## 英文／日文對照表（locale-en.json／locale-ja.json）

網站多語系採「介面字典＋名稱對照表」：數值只有一份（繁中 `game.json`），英文／日文模式另外載入 `public/data/locale-en.json`／`locale-ja.json`，依 id 把武器／防具／技能／魔物／漂流石／系列／屬性／類型等文字覆蓋上去；對照表缺的項目自動 fallback 繁中，搜尋同時比對該語言名稱與繁中名（`aliases`）。

- 英文官方攻略站是根路徑（`monsterhunternow.com/weapons` 等，無 `/zh` 前綴），內嵌資料結構與 id 與繁中相同（2026-12-23 驗證）。`scrape.py --locale en` 把快取隔離在 `scripts/raw/en/`，不與繁中 raw 混用；魔物詳情頁標題（Species／Monster Size／Breakable Parts／Useful Information）由 `DETAIL_LABELS` 對應。
- `build_locale.py --locale en` 重用 `build_data.py` 的 builder 在英文頁面上跑同一套名稱邏輯（grade 名、改名編號一致），輸出對照表。**每次更新官方繁中資料後，要接著重跑英文三步**，否則新裝備在英文模式會 fallback 繁中。
- 活動裝備不在官方清單，英文名維護在 `build_locale.py` 的 `EVENT_NAMES_EN`／`EVENT_SKILL_NAMES_EN`，只收錄有官方來源（官方新聞／官方社群貼文）查證者；查不到的（目前 Carnival 2026 武器 14＋防具 5、守護者防具 5、活動技能 2）刻意不填、fallback 繁中，不要自行翻譯捏造。新增活動裝備時同步查官方英文名補進去。系列名（`EVENT_SERIES_NAMES_EN`）為英文描述標籤，非官方名稱。
- 武器風格英文名來自官方 Helpshift 英文頁，維護在 `src/lib/styles.ts` 的 `nameEn`（與 `build_locale.py` 的 `STYLE_NAMES_EN` 保持一致，測試會比對）。
- 日文官方攻略站是 `/ja` 前綴（`monsterhunternow.com/ja/weapons` 等），內嵌資料結構與 id 與繁中相同（2026-12-23 驗證：武器 775／防具 375／技能 146／魔物 73／漂流石 39，id 全一致）。`scrape.py --locale ja` 快取隔離在 `scripts/raw/ja/`；魔物詳情頁標題（種族／モンスターサイズ／破壊可能な部位／役に立つ情報）由 `DETAIL_LABELS` 對應。SP 名格式與繁中相同（`【SP】… Lv1`），`scrape_sp.py --locale ja` 直接可用。**每次更新官方繁中資料後，要接著重跑日文三步**（同英文）。
- 活動裝備日文名維護在 `build_locale.py` 的 `EVENT_NAMES_JA`／`EVENT_SKILL_NAMES_JA`，目前 77 件＋9 技能全數查證、無 fallback：有 GameWith 逐件頁者用 `python3 scripts/scrape_gamewith.py --names-only` 從頁面標題擷取（48 件，含希望武器；注意 GameWith 標題偶有誤字，如福祥の竜篭手寫成福拝、スイミング浮き輪截斷成スイミング浮き，需與 wiki-db／altema 交叉確認）；ツインリース／ラッピングアロー／スノウツール與トロピカルキャノン取自官方日文新聞；Carnival 2026 武器 14 取自官方大阪海報標籤（カーニバル2026＋武器種後綴）；Carnival 2026 防具 5、守護者防具 5、スケアクロウレッグ取自 wiki-db 防具清單（mhnow.wiki-db.com/armors/）。新增活動裝備時同步查日文名補進去，查不到就留空 fallback 繁中，不要自行翻譯。系列名（`EVENT_SERIES_NAMES_JA`）為日文描述標籤（ガーディアンシリーズ為官方套裝名）。
- 武器風格日文名來自官方 Helpshift 日文武器區風格頁（風格①）與 etims 整理（風格②交叉確認），維護在 `src/lib/styles.ts` 的 `nameJa`（與 `build_locale.py` 的 `STYLE_NAMES_JA` 保持一致，測試會比對）。
- 之後加韓文：`scrape.py` 已預留 `--locale ko`（URL 前綴 `/ko` 為推測、未驗證，魔物詳情標題需補 `DETAIL_LABELS`），再比照英文／日文補字典、對照表與活動裝備名稱來源。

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

5. **英文／日文對照表**：重跑後 `locale-en.json`／`locale-ja.json` 覆蓋率測試（`src/lib/i18n.test.ts`）應通過；若官方新增裝備使 fallback 數量改變，先確認是活動裝備未查證名稱還是該語言站尚未同步，再調整測試預期。
6. **同步文件數字**：筆數有變時，一併更新 `README.md` 功能段落與 `index.html` 的 `og:description` 數字。
7. **提交**：commit message 沿用慣例，例如 `data: update MHN official game data`。push 到 `main` 後 GitHub Actions 會自動部署，部署完成後到線上站確認資料日期（關於頁顯示 `meta.generatedAt`）已更新。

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
