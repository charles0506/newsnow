# 氣象署登山我的最愛 → 建立「私密（secret）gist」
# 用法（在這個資料夾按右鍵「在終端機開啟」後執行）：
#   powershell -ExecutionPolicy Bypass -File .\上傳到私密gist.ps1
# 注意：secret gist 只是搜尋不到，任何拿到網址的人都看得到。
param([string]$Src = $PSScriptRoot)
$ErrorActionPreference = 'Continue'   # 外部指令改用 $LASTEXITCODE 判斷（PS 5.1 的 Stop 會把 stderr 當錯誤）
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Need($cmd, $hint) {
  if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) { Write-Host "找不到 $cmd，請先安裝：$hint" -ForegroundColor Red; exit 1 }
}
Need gh  'https://cli.github.com/'
Need git 'https://git-scm.com/download/win'

cmd /c "gh auth status >nul 2>&1"
if ($LASTEXITCODE -ne 0) { Write-Host '尚未登入 GitHub，請先執行：gh auth login，然後再跑一次本腳本' -ForegroundColor Yellow; exit 1 }
gh auth setup-git | Out-Null   # 讓 git push 使用 gh 的登入

$text  = 'manifest.json','content.js','content.css','popup.html','popup.js'
$icons = 'icon16.png','icon32.png','icon48.png','icon128.png'
foreach ($f in $text)  { if (-not (Test-Path (Join-Path $Src $f))) { Write-Host "缺少檔案：$f" -ForegroundColor Red; exit 1 } }
foreach ($f in $icons) { if (-not (Test-Path (Join-Path $Src "icons\$f"))) { Write-Host "缺少圖示：icons\$f" -ForegroundColor Red; exit 1 } }

$tmp = Join-Path ([IO.Path]::GetTempPath()) ("cwa-fav-gist-" + [guid]::NewGuid().ToString('N').Substring(0,8))
New-Item -ItemType Directory $tmp | Out-Null
try {
  foreach ($f in $text) { Copy-Item (Join-Path $Src $f) $tmp -ErrorAction Stop }
  # gist 不支援子資料夾：manifest 的圖示路徑改指向根目錄
  $mf = Join-Path $tmp 'manifest.json'
  $json = [IO.File]::ReadAllText($mf, [Text.Encoding]::UTF8).Replace('"icons/', '"')
  $null = $json | ConvertFrom-Json -ErrorAction Stop   # 確認仍是合法 JSON
  [IO.File]::WriteAllText($mf, $json, $utf8NoBom)

  Push-Location $tmp
  # gh gist create 預設就是 secret（沒加 --public）；它不收 PNG，所以先放文字檔
  $url = "$(gh gist create @text -d '氣象署登山我的最愛 Chrome 插件（Manifest V3）' | Select-Object -Last 1)".Trim()
  $code = $LASTEXITCODE
  Pop-Location
  if ($code -ne 0 -or $url -notmatch '^https://gist\.github\.com/') { throw "建立 gist 失敗：$url" }
  Write-Host "已建立 secret gist：$url"

  $clone = Join-Path $tmp 'clone'
  git clone --quiet "$url.git" $clone
  if ($LASTEXITCODE -ne 0) { throw 'git clone gist 失敗' }
  foreach ($f in $icons) { Copy-Item (Join-Path $Src "icons\$f") $clone -ErrorAction Stop }
  Push-Location $clone
  $login = gh api user -q .login
  git add -- $icons
  git -c "user.name=$login" -c "user.email=$login@users.noreply.github.com" commit --quiet -m 'Add icons'
  if ($LASTEXITCODE -eq 0) { git push --quiet }
  $ok = $LASTEXITCODE -eq 0
  Pop-Location
  if (-not $ok) { throw "推送圖示失敗，gist 已建立但沒有圖示：$url" }

  Write-Host ''
  Write-Host "完成！gist 網址：$url" -ForegroundColor Green
  Write-Host '提醒：secret gist 有網址的人都能看，請勿公開張貼。' -ForegroundColor Yellow
  Set-Clipboard -Value $url -ErrorAction SilentlyContinue
  Write-Host '（網址已複製到剪貼簿）'
} finally {
  Set-Location $Src
  Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
