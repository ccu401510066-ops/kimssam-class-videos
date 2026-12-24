# 金老師的韓國語 冷麵班 影片清單 PWA

把 `source/冷麵班(2月班)課本1-6影片網址.xlsx` 轉成的手機優先網頁 App：6 冊課本分頁、每支影片可打勾、搜尋、篩選未看／已看、進度備份匯出／匯入。

- 網址：https://ccu401510066-ops.github.io/kimssam-class-videos/
- 技術：Vite + React + vite-plugin-pwa，push `main` 自動部署 GitHub Pages
- 打勾進度存在瀏覽器 `localStorage`（沒有後端、不需要 Cloudflare）；換裝置請用「備份」匯出／匯入 JSON

## 更新影片清單

1. 換掉 `source/冷麵班(2月班)課本1-6影片網址.xlsx`
2. `python3 tools/gen_data.py`（需要 `openpyxl`，產生 `src/data.json`）
3. 改 `src/version.ts` 的版本與日期
4. `npm ci && npm run build` 確認可建置後 commit、push `main`

## 本機開發

```bash
npm install
npm run dev
```

圖示由 `python3 tools/make_icons.py` 產生（需要 Pillow）。
