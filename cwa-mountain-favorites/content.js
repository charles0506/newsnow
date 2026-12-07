(() => {
  const KEY = "cwaMountainFavs";
  const GROUP_ID = "cwa-fav-optgroup";
  const pidOf = (url) => new URL(url, location.href).searchParams.get("PID");
  const currentPid = () => pidOf(location.href);

  const load = () => new Promise((r) => chrome.storage.sync.get({ [KEY]: [] }, (o) => r(o[KEY] || [])));
  // sync 每個 key 上限約 8KB（約 200 座山），寫入失敗要提示，不要默默沒存
  const save = (list) => new Promise((r) => chrome.storage.sync.set({ [KEY]: list }, () => {
    const err = chrome.runtime.lastError;
    if (err) alert("我的最愛儲存失敗（可能是同步空間已滿，請移除部分山岳）：\n" + err.message);
    r(!err);
  }));

  // 目前山名：優先用標題「登山 - XXX」，其次用下拉選單已選項目，最後用 PID
  function currentName() {
    for (const el of document.querySelectorAll("h1,h2,h3")) {
      const m = el.textContent.replace(/\s+/g, "").match(/^登山[-－–](.+)$/);
      if (m) return m[1];
    }
    const pid = currentPid();
    for (const sel of document.querySelectorAll("select")) {
      const opt = [...sel.options].find((o) => optPid(o.value) === pid && o.parentNode.id !== GROUP_ID);
      if (opt) return opt.textContent.trim();
    }
    return pid || "未知";
  }

  // 山岳下拉選單：#PID（依縣市，value=D147）與 #PID_ALL（全部，value=10004-D147）
  // 實測 2026-12：「全部」選單 value 是「縣市代碼-PID」，不是單純 PID
  const PID_RE = /^(?:\d+-)?([A-Z]\d{3})$/;
  const optPid = (v) => (PID_RE.exec(v || "") || [])[1] || null;
  function mountainSelects() {
    return [...document.querySelectorAll("select")].filter((s) =>
      s.id === "PID_ALL" || s.id === "PID" || [...s.options].some((o) => optPid(o.value))
    );
  }
  // 依該選單原本的格式產生 value（例如 #PID_ALL 要 "10004-D147"）
  function valueFor(sel, pid) {
    const o = [...sel.options].find((x) => x.parentNode.id !== GROUP_ID && optPid(x.value) === pid);
    return o ? o.value : pid;
  }

  function go(pid) {
    const u = new URL(location.href);
    u.searchParams.set("PID", pid);
    location.href = u.toString();
  }

  // ===== 頂部最愛列 =====
  let dragFrom = null;
  async function renderBar() {
    const list = await load();
    let bar = document.getElementById("cwa-fav-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "cwa-fav-bar";
      document.body.prepend(bar);
    }
    bar.innerHTML = "";
    const title = document.createElement("span");
    title.className = "cf-title";
    title.textContent = "★ 我的最愛";
    bar.append(title);

    if (!list.length) {
      const e = document.createElement("span");
      e.className = "cf-empty";
      e.textContent = "尚無最愛，按右邊「☆ 加入最愛」把目前這座山加進來";
      bar.append(e);
    }
    const cur = currentPid();
    list.forEach((f, i) => {
      const chip = document.createElement("span");
      chip.className = "cf-chip" + (f.pid === cur ? " cf-current" : "");
      chip.title = `${f.name}（${f.pid}）— 可拖曳排序`;
      chip.draggable = true;
      chip.append(f.name);
      const x = document.createElement("button");
      x.className = "cf-x";
      x.textContent = "×";
      x.title = "移除";
      x.onclick = async (ev) => {
        ev.stopPropagation();
        const l = await load(); // 用最新清單，避免多分頁互相覆蓋
        await save(l.filter((g) => g.pid !== f.pid));
      };
      chip.append(x);
      chip.onclick = () => f.pid !== cur && go(f.pid);
      chip.ondragstart = () => (dragFrom = f.pid);
      chip.ondragend = () => {
        dragFrom = null; // 拖到外面放開也要重設
        bar.querySelectorAll(".cf-dragover").forEach((c) => c.classList.remove("cf-dragover"));
      };
      chip.ondragover = (ev) => { ev.preventDefault(); chip.classList.add("cf-dragover"); };
      chip.ondragleave = () => chip.classList.remove("cf-dragover");
      chip.ondrop = async (ev) => {
        ev.preventDefault();
        chip.classList.remove("cf-dragover");
        const fromPid = dragFrom;
        dragFrom = null;
        if (fromPid === null || fromPid === f.pid) return;
        const arr = await load(); // 用最新清單，以 PID 找位置
        const from = arr.findIndex((g) => g.pid === fromPid);
        if (from < 0) return;
        const [m] = arr.splice(from, 1);
        const to = arr.findIndex((g) => g.pid === f.pid);
        arr.splice(to < 0 ? arr.length : to + (from <= to ? 1 : 0), 0, m);
        await save(arr);
      };
      bar.append(chip);
    });

    if (cur) {
      const isFav = list.some((f) => f.pid === cur);
      const t = document.createElement("button");
      t.className = "cf-toggle" + (isFav ? " cf-on" : "");
      t.textContent = isFav ? "★ 已加入（點擊移除）" : `☆ 加入最愛：${currentName()}`;
      t.onclick = async () => {
        const l = await load(); // 依最新清單判斷，避免另一分頁已改過
        const has = l.some((f) => f.pid === cur);
        await save(has ? l.filter((f) => f.pid !== cur) : [...l, { pid: cur, name: currentName() }]);
      };
      bar.append(t);
    }
  }

  // ===== 下拉選單置頂「我的最愛」群組 =====
  let syncing = false;
  async function renderSelect() {
    if (syncing) return;
    syncing = true;
    try {
      const list = await load();
      for (const sel of mountainSelects()) {
        sel.querySelector("#" + GROUP_ID)?.remove();
        if (!list.length) continue;
        const g = document.createElement("optgroup");
        g.id = GROUP_ID;
        g.label = "★ 我的最愛";
        for (const f of list) {
          const o = document.createElement("option");
          o.value = valueFor(sel, f.pid);
          o.dataset.pid = f.pid;
          o.textContent = f.name;
          g.append(o);
        }
        sel.insertBefore(g, sel.firstChild);
        // 保持原本選取的那座山（避免被最愛群組的同值選項搶走）
        const cur = currentPid();
        const orig = [...sel.options].find((o) => optPid(o.value) === cur && o.parentNode !== g);
        if (orig) orig.selected = true;
      }
    } finally {
      setTimeout(() => (syncing = false), 0);
    }
  }

  // 從最愛群組選了山：直接帶 PID 跳頁（不依賴網站原本的處理）
  document.addEventListener("change", (ev) => {
    const sel = ev.target;
    if (!(sel instanceof HTMLSelectElement)) return;
    const opt = sel.selectedOptions[0];
    if (!opt || opt.parentNode?.id !== GROUP_ID) return;
    ev.stopImmediatePropagation(); // 不讓網站原本的 change 處理同時跳頁（避免兩個導向互搶）
    const pid = opt.dataset.pid || optPid(opt.value);
    if (pid && pid !== currentPid()) go(pid);
  }, true);

  const renderAll = () => { renderBar(); renderSelect(); };
  chrome.storage.onChanged.addListener((c) => c[KEY] && renderAll());

  // 網站下拉選單可能是之後才用 JS 填入，監看變化再補上最愛群組
  let timer;
  new MutationObserver((muts) => {
    if (syncing) return;
    if (muts.some((m) => m.target.nodeName === "SELECT" || m.target.closest?.("select"))) {
      clearTimeout(timer);
      timer = setTimeout(renderSelect, 200);
    }
  }).observe(document.body, { childList: true, subtree: true });

  renderAll();
  setTimeout(renderSelect, 1500);
})();
