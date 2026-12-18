# 軌跡照片地圖

把 Google 地圖時間軸（或 GPX）和照片放在同一張地圖上，按日期看路線、停留地點和照片拍攝位置。沒有 GPS 的照片會依拍攝時間從軌跡推估位置。

- `index.html`：可直接開啟的單一檔案（Leaflet、MarkerCluster、exifr、JSZip 已內嵌），照片與軌跡只在瀏覽器內處理，不上傳。
- `src.html`：原始碼；`node build.mjs <npm 套件資料夾>` 重新產生 `index.html`。

支援的軌跡格式：手機匯出的 Timeline.json（Android / iOS）、舊版 Takeout 的 Records.json 與 Semantic Location History、GPX。
支援的照片：JPG / PNG / WebP / HEIC（HEIC 縮圖依瀏覽器而定），以及 Google 相簿 Takeout 的 `.json`（含 `.supplemental-metadata.json`）附檔。
匯出：GPX、KMZ（含照片縮圖，可用 Google Earth 開啟）、exiftool 可用的照片座標 CSV。
