const KEY = "cwaMountainFavs";
const BASE = "https://www.cwa.gov.tw/V8/C/L/Mountain/Mountain.html?PID=";
const ta = document.getElementById("ta");
const load = () => new Promise((r) => chrome.storage.sync.get({ [KEY]: [] }, (o) => r(o[KEY])));
const save = (l) => new Promise((r) => chrome.storage.sync.set({ [KEY]: l }, r));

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
    up.onclick = () => { const l = list.slice(); [l[i - 1], l[i]] = [l[i], l[i - 1]]; save(l).then(render); };
    const del = document.createElement("button"); del.textContent = "×";
    del.onclick = () => save(list.filter((_, j) => j !== i)).then(render);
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
    if (!Array.isArray(arr) || !arr.every((f) => f.pid && f.name)) throw 0;
    const cur = await load();
    const merged = [...cur, ...arr.filter((f) => !cur.some((c) => c.pid === f.pid))];
    await save(merged); ta.value = ""; ta.style.display = "none"; render();
  } catch { alert("格式錯誤，請貼上匯出的 JSON"); }
};
document.getElementById("clear").onclick = async () => {
  if (confirm("確定清除全部最愛？")) { await save([]); render(); }
};
render();
