const KEY = "cwaMountainFavs";
const BASE = "https://www.cwa.gov.tw/V8/C/L/Mountain/Mountain.html?PID=";
const ta = document.getElementById("ta");
const PID_RE = /^[A-Z]\d{3}$/;
const load = () => new Promise((r) => chrome.storage.sync.get({ [KEY]: [] }, (o) => r(o[KEY] || [])));
const save = (l) => new Promise((r) => chrome.storage.sync.set({ [KEY]: l }, () => {
  const err = chrome.runtime.lastError;
  if (err) alert("儲存失敗（可能是同步空間已滿，約 200 座山）：\n" + err.message);
  r(!err);
}));

async function render() {
  const list = await load();
  const ul = document.getElementById("list");
  ul.innerHTML = list.length ? "" : "<li>尚無最愛，到登山頁面按「☆ 加入最愛」</li>";
  list.forEach((f, i) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = BASE + encodeURIComponent(f.pid);
    a.textContent = f.name;
    a.onclick = (e) => { e.preventDefault(); chrome.tabs.create({ url: a.href }); };
    const s = document.createElement("small"); s.textContent = f.pid;
    const up = document.createElement("button"); up.textContent = "↑"; up.disabled = i === 0;
    up.onclick = async () => { // 用最新清單，以 PID 找位置
      const l = await load(); const j = l.findIndex((g) => g.pid === f.pid);
      if (j > 0) { [l[j - 1], l[j]] = [l[j], l[j - 1]]; await save(l); }
      render();
    };
    const del = document.createElement("button"); del.textContent = "×";
    del.onclick = async () => { const l = await load(); await save(l.filter((g) => g.pid !== f.pid)); render(); };
    li.append(a, s, up, del);
    ul.append(li);
  });
}
document.getElementById("exp").onclick = async () => {
  ta.style.display = "block";
  ta.value = JSON.stringify(await load(), null, 1);
  ta.select();
  navigator.clipboard?.writeText(ta.value);
};
document.getElementById("imp").onclick = async () => {
  if (ta.style.display !== "block" || !ta.value.trim()) { ta.style.display = "block"; ta.value = ""; ta.focus(); return; }
  try {
    const arr = JSON.parse(ta.value);
    if (!Array.isArray(arr)) throw 0;
    const clean = arr.map((f) => ({ pid: String(f?.pid ?? "").trim().toUpperCase(), name: String(f?.name ?? "").trim() }));
    if (!clean.length || !clean.every((f) => PID_RE.test(f.pid) && f.name)) throw 0;
    const cur = await load();
    const merged = [...cur];
    for (const f of clean) if (!merged.some((c) => c.pid === f.pid)) merged.push(f); // 匯入檔內重複也排除
    if (!(await save(merged))) return;
    ta.value = ""; ta.style.display = "none"; render();
  } catch { alert("格式錯誤，請貼上匯出的 JSON"); }
};
document.getElementById("clear").onclick = async () => {
  if (confirm("確定清除全部最愛？")) { await save([]); render(); }
};
render();
