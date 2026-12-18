// 把 src.html 裡的函式庫佔位符換成實際程式碼，產生可離線開啟的單一 index.html
// 用法：node build.mjs <放 npm 套件的資料夾>
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const lib = process.argv[2]
const r = p => readFileSync(join(lib, p), 'utf8').replace(/<\/script/gi, '<\\/script')
const map = {
  '/*LEAFLET_CSS*/': r('leaflet-1.9.4/package/dist/leaflet.css'),
  '/*CLUSTER_CSS*/': r('mc/package/dist/MarkerCluster.css'),
  '/*LEAFLET_JS*/': r('leaflet-1.9.4/package/dist/leaflet.js').replace(/\/\/# sourceMappingURL=.*$/m, ''),
  '/*CLUSTER_JS*/': r('mc/package/dist/leaflet.markercluster.js').replace(/\/\/# sourceMappingURL=.*$/m, ''),
  '/*EXIFR_JS*/': r('exifr-7.1.3/package/dist/full.umd.js'),
  '/*JSZIP_JS*/': r('jszip-3.10.1/package/dist/jszip.min.js'),
}
let html = readFileSync(join(here, 'src.html'), 'utf8')
for (const [k, v] of Object.entries(map)) {
  if (!html.includes(k)) throw new Error('missing ' + k)
  html = html.split(k).join(v)
}
writeFileSync(join(here, 'index.html'), html)
console.log('index.html', (html.length / 1024).toFixed(0), 'KB')
