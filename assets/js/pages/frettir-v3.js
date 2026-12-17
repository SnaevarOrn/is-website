// /assets/js/pages/frettir.js
(() => {
  "use strict";

  const SOURCES = [
    { id: "ruv",       label: "RÚV",             domain: "ruv.is" },
    { id: "mbl",       label: "Morgunblaðið",    domain: "mbl.is" },
    { id: "visir",     label: "Vísir",           domain: "visir.is" },
    { id: "dv",        label: "DV",              domain: "dv.is" },

    { id: "24",            label: "24 Stundir",      domain: "24stundir.is" },
    { id: "akis",          label: "Akureyri.is",     domain: "akureyri.is" },
    { id: "aknet",         label: "Akureyri.net",    domain: "akureyri.net" },
    { id: "bb",            label: "Bæjarins Besta",  domain: "bb.is" },
    { id: "bbl",           label: "Bændablaðið",     domain: "bbl.is" },
    { id: "byggingar",     label: "Byggingar",       domain: "byggingar.is" },
    { id: "eyjafrettir",   label: "Eyjafréttir",     domain: "eyjafrettir.is" },
    { id: "feykir",        label: "Feykir",          domain: "feykir.is" },
    { id: "fiskifrettir",  label: "Fiskifréttir",    domain: "fiskifrettir.is" },
    { id: "fjardarfrettir", label: "Fjarðarfréttir", domain: "fjardarfrettir.is" },
    { id: "frettin",       label: "Fréttin",         domain: "frettin.is" },
    { id: "frjalsverslun", label: "Frjáls verslun",  domain: "frjalsverslun.is" },
    { id: "grapevine",     label: "Grapevine",       domain: "grapevine.is" },
    { id: "heimildin",     label: "Heimildin",       domain: "heimildin.is" },
    { id: "hi",            label: "Háskóli Íslands", domain: "hi.is" },
    { id: "kaffid",        label: "Kaffið",          domain: "kaffid.is" },
    { id: "mannlif",       label: "Mannlíf",         domain: "mannlif.is" },
    { id: "midjan",        label: "Miðjan",          domain: "midjan.is" },
    { id: "nutiminn",      label: "Nútíminn",        domain: "nutiminn.is" },
    { id: "skagafjordur",  label: "Skagafjörður",    domain: "skagafjordur.is" },
    { id: "sunnlenska",    label: "Sunnlenska",      domain: "sunnlenska.is" },
    { id: "tigull",        label: "Tígull",          domain: "tigull.is" },
    { id: "trolli",        label: "Trölli",          domain: "trolli.is" },
    { id: "vb",            label: "Viðskiptablaðið", domain: "vb.is" },
    { id: "vestfirdir",    label: "Vestfirðir",      domain: "vestfirdir.is" },
    { id: "vikubladid",    label: "Vikublaðið",      domain: "vikubladid.is" },
    { id: "viljinn",       label: "Viljinn",         domain: "viljinn.is" },
    { id: "visbending",    label: "Vísbending",      domain: "visbending.is" },
  ];

  const CATEGORIES = [
    { id: "innlent",   label: "Innlent" },
    { id: "erlent",    label: "Erlent" },
    { id: "ithrottir", label: "Íþróttir" },
    { id: "vidskipti", label: "Viðskipti" },
    { id: "menning",   label: "Menning" },
    { id: "skodun",    label: "Skoðun" },
    { id: "taekni", label: "Tækni" },
    { id: "heilsa", label: "Heilsa" },
    { id: "umhverfi", label: "Umhverfi" },
    { id: "visindi", label: "Vísindi" },
    { id: "oflokkad",  label: "Óflokkað" },
  ];

  const STORAGE_KEY = "is_news_prefs_v1";

  // Progressive loading config
  const CORE_SOURCES = ["ruv", "mbl", "visir", "dv"];

  const PAGE_SIZE = 25, START_LIMIT = 50, MAX_LIMIT = 250, REST_BATCH_SIZE = 2;

  // Read/visited tracking
  const READ_KEY = "is_news_read_v1";
  function loadReadSet() {
    try { return new Set(JSON.parse(localStorage.getItem(READ_KEY) || "[]")); }
    catch { return new Set(); }
  }
  function saveReadSet(set) {
    localStorage.setItem(READ_KEY, JSON.stringify([...set].slice(-2000)));
  }
  const readSet = loadReadSet();
  function markRead(url) {
    if (!url) return;
    readSet.add(url);
    saveReadSet(readSet);
  }

  const $ = (sel) => document.querySelector(sel);

  const els = {
    btnBack: $("#btnBack"),
    btnMenu: $("#btnMenu"),
    btnThemeToggle: $("#btnThemeToggle"),
    btnRefresh: $("#btnRefresh"),
    btnLoadMore: $("#btnLoadMore"),

    settingsDialog: $("#settingsDialog"),
    sourcesList: $("#sourcesList"),
    catsList: $("#catsList"),
    btnSourcesAll: $("#btnSourcesAll"),
    btnSourcesNone: $("#btnSourcesNone"),
    btnCatsAll: $("#btnCatsAll"),
    btnCatsNone: $("#btnCatsNone"),
    btnSaveSettings: $("#btnSaveSettings"),
    btnResetSettings: $("#btnResetSettings"),
    btnCloseSettings: $("#btnCloseSettings"),

    newsList: $("#newsList"),
    statusText: $("#statusText"),
    statusSpinner: $("#statusSpinner"),
    lastUpdated: $("#lastUpdated"),

    emptyState: $("#emptyState"),
    btnEmptyOpenSettings: $("#btnEmptyOpenSettings"),

    errorState: $("#errorState"),
    errorMsg: $("#errorMsg"),
    btnRetry: $("#btnRetry"),

    // Loading bar
    loadProgress: $("#loadProgress"),
    loadProgressBar: $("#loadProgressBar"),
    loadProgressText: $("#loadProgressText"),

      // Reading view modal
  readingDialog: $("#readingDialog"),
  btnCloseReading: $("#btnCloseReading"),
  readingSite: $("#readingSite"),
  readingTitle: $("#readingTitle"),
  readingTitleLink: $("#readingTitleLink"),
  readingBody: $("#readingBody"),
  readingMeta: $("#readingMeta"),
  };

  const defaultPrefs = () => ({
  sources: Object.fromEntries(SOURCES.map(s => [
    s.id,
    ["ruv", "mbl", "bb", "bbl", "vb", "fiskifrettir", "visir", "dv"].includes(s.id)
  ])),
  categories: Object.fromEntries(CATEGORIES.map(c => [
    c.id,
    !["ithrottir", "taekni", "heilsa", "umhverfi", "visindi", "oflokkad"].includes(c.id)
  ])),
});

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultPrefs();
      const parsed = JSON.parse(raw);
      const d = defaultPrefs();
      return {
        sources: { ...d.sources, ...(parsed.sources || {}) },
        categories: { ...d.categories, ...(parsed.categories || {}) },
      };
    } catch {
      return defaultPrefs();
    }
  }

  function savePrefs(p) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  }

  function getTheme() {
    if (window.prefs && typeof prefs.getTheme === "function") return prefs.getTheme();
    return (localStorage.getItem("theme") || "light");
  }

  function setTheme(next) {
    if (window.prefs && typeof prefs.setTheme === "function") prefs.setTheme(next);
    else localStorage.setItem("theme", next);

    document.documentElement.setAttribute("data-theme", next === "dark" ? "dark" : "light");
    const meta = document.getElementById("metaThemeColor");
    if (meta) meta.setAttribute("content", next === "dark" ? "#0b0f14" : "#ffffff");
  }

  function toggleTheme() {
    const t = getTheme();
    setTheme(t === "dark" ? "light" : "dark");
  }

  function setStatus(msg) {
    if (els.statusText) els.statusText.textContent = msg;
  }

  function setLoading(on) {
    if (!els.statusSpinner) return;
    els.statusSpinner.hidden = !on;
  }

  function setProgress(pct, msg) {
    const v = Math.max(0, Math.min(100, Math.round(pct)));
    if (els.loadProgress) els.loadProgress.hidden = false;
    if (els.loadProgressText) els.loadProgressText.hidden = false;
    if (els.loadProgressBar) els.loadProgressBar.style.width = v + "%";
    if (els.loadProgressText) els.loadProgressText.textContent = v + "%";
    if (msg) setStatus(msg);
  }

  function hideProgress() {
    if (els.loadProgress) els.loadProgress.hidden = true;
    if (els.loadProgressText) els.loadProgressText.hidden = true;
    if (els.loadProgressBar) els.loadProgressBar.style.width = "0%";
  }

  function setLastUpdated(checkedAt) {
    const ms=Date.parse(checkedAt);
    if (els.lastUpdated && Number.isFinite(ms) && ms>=previousCheck) {
      previousCheck=ms;
      els.lastUpdated.textContent="Athugað "+new Date(ms).toLocaleTimeString("is-IS",{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Atlantic/Reykjavik"});
      els.lastUpdated.title="Síðasta athugun fréttaþjónsins (íslenskur tími), ekki birtingartími frétta";
    }
  }

  function openSettings() {
    if (!els.settingsDialog) return;
    if (typeof els.settingsDialog.showModal === "function") els.settingsDialog.showModal();
    else els.settingsDialog.setAttribute("open", "");
  }

  function closeSettings() {
    if (!els.settingsDialog) return;
    if (typeof els.settingsDialog.close === "function") els.settingsDialog.close();
    else els.settingsDialog.removeAttribute("open");
  }

  function setHeaderTabsActive() {
    const path = (location.pathname || "/").toLowerCase();
    const isWorld = path.startsWith("/erlent");
    const current = isWorld ? "world" : "iceland";

    document.querySelectorAll(".ph-tab[data-tab]").forEach(a => {
      const on = a.getAttribute("data-tab") === current;
      a.classList.toggle("is-active", on);
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  }

  function escapeHtml(s) {
    return String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function decodeHtmlEntities(s) {
    const ta = document.createElement("textarea");
    ta.innerHTML = String(s ?? "");
    return ta.value;
  }

  function cleanText(s) {
    let out = decodeHtmlEntities(s);
    out = out.replace(/<[^>]*>/g, "");
    out = out.replace(/[\u2012-\u2015]/g, "-");
    out = out.replace(/\s+/g, " ").trim();
    return out;
  }

  function humanAgeFromISO(iso) {
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return "—";
    const diffMs = Date.now() - t;
    const sec = Math.max(0, Math.floor(diffMs / 1000));
    const min = Math.floor(sec / 60);
    const hr = Math.floor(min / 60);
    const day = Math.floor(hr / 24);
    if (sec < 60) return `${sec}s`;
    if (min < 60) return `${min} mín`;
    if (hr < 24) return `${hr} klst`;
    return `${day} d`;
  }

  function renderSettings(prefs) {
    if (els.sourcesList) {
      els.sourcesList.innerHTML = SOURCES.map(s => {
        const checked = prefs.sources[s.id] ? "checked" : "";
        return `
          <label class="check">
            <input type="checkbox" data-kind="source" data-id="${s.id}" ${checked} />
            <span><strong>${escapeHtml(s.label)}</strong> <span class="muted">${escapeHtml(s.domain)}</span></span>
          </label>
        `;
      }).join("");
    }

    if (els.catsList) {
      els.catsList.innerHTML = CATEGORIES.map(c => {
        const checked = prefs.categories[c.id] ? "checked" : "";
        return `
          <label class="check">
            <input type="checkbox" data-kind="cat" data-id="${c.id}" ${checked} />
            <span><strong>${escapeHtml(c.label)}</strong></span>
          </label>
        `;
      }).join("");
    }
  }

  function readSettingsIntoPrefs(prefs) {
    const next = JSON.parse(JSON.stringify(prefs));

    els.settingsDialog?.querySelectorAll('input[type="checkbox"][data-kind="source"]').forEach(cb => {
      next.sources[cb.getAttribute("data-id")] = cb.checked;
    });
    els.settingsDialog?.querySelectorAll('input[type="checkbox"][data-kind="cat"]').forEach(cb => {
      next.categories[cb.getAttribute("data-id")] = cb.checked;
    });

    return next;
  }

  function setAll(kind, value) {
    const selector = kind === "source"
      ? 'input[type="checkbox"][data-kind="source"]'
      : 'input[type="checkbox"][data-kind="cat"]';
    els.settingsDialog?.querySelectorAll(selector).forEach(cb => { cb.checked = value; });
  }

  function applySettingsAndClose() {
    const current = loadPrefs();
    const next = readSettingsIntoPrefs(current);
    savePrefs(next);
    closeSettings();
    quick = "all"; drawCategories();
    if (JSON.stringify(current.sources) !== JSON.stringify(next.sources)) refresh({ reset: true });
    else { activePrefs = next; visibleLimit=PAGE_SIZE; draw(); }
  }

  function showEmpty(show) {
    if (els.emptyState) els.emptyState.hidden = !show;
  }

  function showError(show, msg) {
    if (!els.errorState) return;
    els.errorState.hidden = !show;
    if (msg && els.errorMsg) els.errorMsg.textContent = msg;
  }

  /* -----------------------
     Icon proxy: stable per source (host-based) + micro-cache
     ----------------------- */
  const _iconMemo = new Map();

  function normalizeHost(h) {
    return String(h || "")
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/\/.*$/, "");
  }

  function domainForItem(it) {
    let domain = it?.domain || it?.host || "";

    if (!domain) {
      const sid = it?.sourceId || it?.source || "";
      const s = SOURCES.find(x => x.id === sid);
      if (s?.domain) domain = s.domain;
    }

    if (!domain && it?.url) {
      try { domain = new URL(it.url).hostname; } catch { /* ignore */ }
    }

    domain = normalizeHost(domain);
    return domain || "";
  }

  function iconUrlForItem(it) {
    if (it?.iconUrl && String(it.iconUrl).startsWith("/api/icon?host=")) {
      return it.iconUrl;
    }

    const domain = domainForItem(it);
    if (!domain) return "";

    if (_iconMemo.has(domain)) return _iconMemo.get(domain);

    const out = `/api/icon?host=${encodeURIComponent(domain)}`;
    _iconMemo.set(domain, out);
    return out;
  }

  function escSelector(s) {
    const val = String(s || "");
    if (window.CSS && typeof CSS.escape === "function") return CSS.escape(val);
    return val.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  }

  function renderNews(items, append = false) {
    if (!els.newsList) return;

    const html = items.map(it => {
      const iconUrl = iconUrlForItem(it);
      const icon = iconUrl
        ? `<img class="src-ico"
              src="${escapeHtml(iconUrl)}"
              alt=""
              loading="lazy"
              decoding="async"
              referrerpolicy="no-referrer"
              onerror="this.style.display='none'">`
        : "";

      const sourceLabel = it.sourceLabel ? cleanText(it.sourceLabel) : "";
      const sourceBadge = sourceLabel
        ? `<span class="badge">${escapeHtml(sourceLabel)}</span>`
        : "";

      const cats = Array.isArray(it.categoryLabels) && it.categoryLabels.length
        ? it.categoryLabels
        : (it.category ? [it.category] : []);

      const catBadges = cats
        .slice(0, 2)
        .map(c => `<span class="badge">${escapeHtml(cleanText(c))}</span>`)
        .join("");

      const age = it.publishedAt ? humanAgeFromISO(it.publishedAt) : "";
      const ageLine = age ? `${age} síðan` : "";

      const title = cleanText(it.title);
      const isRead = readSet.has(it.url);

      return `
        <article class="item ${isRead ? "is-read" : ""}" data-url="${escapeHtml(it.url)}">
          <h3 class="item-title">
            <a href="${escapeHtml(it.url)}"
               target="_blank"
               rel="noopener noreferrer"
               referrerpolicy="no-referrer">
              ${escapeHtml(title)}
            </a>
          </h3>

          <div class="item-meta">
            <span class="src-chip">
              ${icon}
              ${sourceBadge}
            </span>
            ${catBadges}
            ${ageLine ? `<span class="item-age tiny">${escapeHtml(ageLine)}</span>` : ""}

            <button class="read-btn"
                    type="button"
                    title="Leshamur"
                    aria-label="Leshamur"
                    data-readview="1"
                    data-url="${escapeHtml(it.url)}">📖</button>
          </div>
        </article>
      `;
    }).join("");
    if (append) els.newsList.insertAdjacentHTML("beforeend", html);
    else els.newsList.innerHTML = html;
  }

  function selectedIds(mapObj) {
    return Object.entries(mapObj).filter(([, v]) => !!v).map(([k]) => k);
  }

  function chunkArray(arr, size) {
    const out = [];
    for (let i = 0; i < (arr || []).length; i += size) {
      out.push(arr.slice(i, i + size));
    }
    return out;
  }

  function mergeItemsUnique(base, extra) {
    const out = [];
    const seen = new Set();

    for (const it of (base || [])) {
      if (!it?.url) continue;
      if (seen.has(it.url)) continue;
      seen.add(it.url);
      out.push(it);
    }

    for (const it of (extra || [])) {
      if (!it?.url) continue;
      if (seen.has(it.url)) continue;
      seen.add(it.url);
      out.push(it);
    }

    out.sort((a,b) => itemTime(b)-itemTime(a));
    return out;
  }

  const itemTime = it => Date.parse(it?.publishedAt || "") || 0;
  let activePrefs=loadPrefs(), committed=[], pending=[], quick="all", visibleLimit=PAGE_SIZE, previousCheck=0;
  let isRefreshing=false, olderLoading=false, generation=0, operation, groups=[], ready=false;
  const quickBar=$("#quickCats"), newButton=$("#btnNewItems"), feedNotice=$("#feedNotice");
  const selectedInView=it=>quick==="all"?Boolean(activePrefs.categories[it.categoryId||"oflokkad"]):it.categoryId===quick;
  const visibleItems=()=>committed.filter(selectedInView);
  function drawCategories() {
    quickBar?.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.category===quick)));
  }
  function drawControls() {
    const n=pending.filter(selectedInView).length;
    newButton.textContent=n===1?"1 ný frétt í listanum":n+" nýjar fréttir í listanum";
    newButton.hidden=!n;
    els.btnLoadMore.hidden=!olderLoading && visibleItems().length<=visibleLimit && !(ready && groups.some(g=>g.more));
    els.btnLoadMore.disabled=isRefreshing||olderLoading;
  }
  function draw() {
    const items=visibleItems().slice(0,visibleLimit);
    renderNews(items);
    showEmpty(ready && !items.length && !pending.some(selectedInView) && els.errorState.hidden);
    drawControls();
  }
  function queue(items) {
    const known=new Set(committed.map(it=>it.url));
    pending=mergeItemsUnique(pending,items.filter(it=>!known.has(it.url)));
  }
  function newOperation() {
    operation?.abort();operation=new AbortController();return [++generation,operation.signal];
  }
  function groupsFor(sources) {
    const core=CORE_SOURCES.filter(id=>sources.includes(id));
    return [...(core.length?[core]:[]),...chunkArray(sources.filter(id=>!CORE_SOURCES.includes(id)),REST_BATCH_SIZE)]
      .map(ids=>({ids,more:false,limit:START_LIMIT}));
  }
  async function fetchGroup(group, limit, signal) {
    const qs=new URLSearchParams({sources:group.ids.join(","),limit:String(limit),status:"1"});
    const own=new AbortController(), abort=()=>own.abort(), timer=setTimeout(abort,30000);
    signal.addEventListener("abort",abort,{once:true});
    if(signal.aborted)abort();
    try {
      const res=await fetch("/api/news?"+qs,{signal:own.signal,headers:{Accept:"application/json"}});
      if(!res.ok)throw new Error("HTTP "+res.status);
      const data=await res.json();
      if(!Array.isArray(data.items))throw new Error("Invalid news response");
      const items=data.items.filter(it=>it?.title && (it.url?.startsWith("https://") || it.url?.startsWith("http://")));
      const info=data.feedStatus, states=Array.isArray(info?.sources)?info.sources:null;
      const failed=states?group.ids.filter(id=>{
        const s=states.find(x=>x.id===id);return !s||s.ok<s.total;
      }):[];
      return {items,checkedAt:info?.checkedAt,failed,allFailed:states?.length>0&&states.every(s=>s.ok===0),
        more:typeof info?.hasMore==="boolean"?info.hasMore:items.length>=limit};
    } catch {
      return {items:[],failed:group.ids,allFailed:true,more:group.more};
    } finally {clearTimeout(timer);signal.removeEventListener("abort",abort);}
  }
  function noticeFor(failed,allFailed) {
    const names=[...failed].map(id=>SOURCES.find(s=>s.id===id)?.label||id);
    feedNotice.hidden=!names.length;
    feedNotice.textContent=allFailed&&committed.length
      ?"Ekki náðist að sækja fréttir. Sýni síðustu fréttir sem náðust."
      :names.length?"Sumir straumar náðust ekki: "+names.join(", ")+".":"";
  }
  async function refresh(options={}) {
    if(isRefreshing&&!options.reset)return;
    const [run,signal]=newOperation();
    isRefreshing=true; olderLoading=false;
    els.btnLoadMore.textContent="Sjá eldri fréttir";
    activePrefs=loadPrefs();
    if(options.reset){
      committed=[];pending=[];ready=false;visibleLimit=PAGE_SIZE;previousCheck=0;
      els.lastUpdated.textContent="";noticeFor(new Set(),false);
    }
    groups=groupsFor(selectedIds(activePrefs.sources));
    showError(false);showEmpty(false);setLoading(true);setStatus("Sæki fréttir…");drawControls();
    if(!groups.length) {
      committed=[];pending=[];ready=true;isRefreshing=false;
      setLoading(false);setStatus("Veldu einn eða fleiri miðla.");noticeFor(new Set(),false);draw();ptrDone();return;
    }
    if(options.reset)draw();
    const failed=new Set();let successes=0;
    const consume=(g,data)=>{
      if(run!==generation)return;
      g.more=data.more;
      data.failed.forEach(id=>failed.add(id));
      if(!data.allFailed){ successes++; if(data.checkedAt)setLastUpdated(data.checkedAt); }
      if(!committed.some(selectedInView)&&data.items.some(selectedInView)) {
        committed=mergeItemsUnique(committed,data.items);
        const known=new Set(committed.map(it=>it.url));pending=pending.filter(it=>!known.has(it.url));draw();
      } else if(data.items.length) {queue(data.items);drawControls();}
    };
    consume(groups[0],await fetchGroup(groups[0],START_LIMIT,signal));
    if(run!==generation)return;
    const rest=groups.slice(1);
    for(let i=0;i<rest.length;i+=2) {
      await Promise.all(rest.slice(i,i+2).map(async g=>consume(g,await fetchGroup(g,START_LIMIT,signal))));
      if(run!==generation)return;
    }
    isRefreshing=false;ready=true;setLoading(false);ptrDone();
    if(!committed.length&&pending.length){committed=pending;pending=[];draw();}
    noticeFor(failed,!successes);
    if(!successes&&!committed.length) {
      showError(true,"Enginn valinn fréttastraumur náðist. Prófaðu aftur eftir smástund.");
      setStatus("Fréttir náðust ekki.");showEmpty(false);
    } else {
      setStatus(successes?"Fréttayfirlit":"Síðustu fréttir");
      showEmpty(!visibleItems().length&&!pending.some(selectedInView));
    }
    drawControls();
  }
  async function loadMore() {
    if(isRefreshing||olderLoading)return;
    const category=quick, previousLimit=visibleLimit;
    const before=visibleItems().slice(0,visibleLimit), end=itemTime(before[before.length-1]);
    if(visibleItems().length<=visibleLimit&&groups.some(g=>g.more)) {
      olderLoading=true;
      const [run,signal]=newOperation();
      els.btnLoadMore.textContent="Sæki eldri fréttir…";drawControls();
      const failed=new Set(), candidates=groups.filter(g=>g.more);
      for(let i=0;i<candidates.length;i+=2) {
        await Promise.all(candidates.slice(i,i+2).map(async g=>{
          const limit=Math.min(MAX_LIMIT,g.limit+50), data=await fetchGroup(g,limit,signal);
          if(run!==generation)return;
          data.failed.forEach(id=>failed.add(id));if(data.allFailed)return;
          g.limit=limit;g.more=data.more&&limit<MAX_LIMIT;
          const known=new Set(committed.map(it=>it.url)), extra=data.items.filter(it=>!known.has(it.url));
          queue(extra.filter(x=>before.length&&itemTime(x)>end));
          const older=extra.filter(x=>!before.length||itemTime(x)<=end), keys=new Set(older.map(x=>x.url));
          pending=pending.filter(x=>!keys.has(x.url));committed=mergeItemsUnique(committed,older);
        }));
        if(run!==generation)return;
      }
      olderLoading=false;els.btnLoadMore.textContent="Sjá eldri fréttir";
      if(failed.size)noticeFor(failed,false);
    }
    if(category!==quick || previousLimit!==visibleLimit) {draw();return;}
    const after=visibleItems().slice(0,visibleLimit+PAGE_SIZE);
    visibleLimit+=PAGE_SIZE;
    if(before.every((it,i)=>after[i]?.url===it.url)) renderNews(after.slice(before.length),true);
    else renderNews(after);
    showEmpty(!after.length&&!pending.some(selectedInView));drawControls();
    if(els.btnLoadMore.hidden&&document.activeElement===els.btnLoadMore)els.newsList?.focus({preventScroll:true});
  }

  /* -----------------------
     Reading view modal
     ----------------------- */

  let readingCurrentUrl = "";

    function openReading() {
    // Ekki lengur menu-panel til að loka.
    // Ef settings eru opin, lokum þeim (valfrjálst, en þægilegt).
    if (els.settingsDialog?.open) closeSettings();

    if (!els.readingDialog) return;

    document.body.classList.add("reading-open");

    if (typeof els.readingDialog.showModal === "function") els.readingDialog.showModal();
    else els.readingDialog.setAttribute("open", "");
  }


  function closeReading() {
    if (!els.readingDialog) return;

    if (typeof els.readingDialog.close === "function") els.readingDialog.close();
    else els.readingDialog.removeAttribute("open");

    document.body.classList.remove("reading-open");
  }

    function setReadingLoading(url) {
    readingCurrentUrl = url || "";
    if (els.readingSite) els.readingSite.textContent = "Leshamur";
    if (els.readingTitle) els.readingTitle.textContent = "Sæki texta…";
    if (els.readingBody) els.readingBody.innerHTML = `<p class="muted">Sæki texta…</p>`;
    if (els.readingMeta) els.readingMeta.textContent = "";
    if (els.readingTitleLink) els.readingTitleLink.href = readingCurrentUrl || "#";
  }

  function paragraphsFromText(text) {
    const t = String(text || "").trim();
    if (!t) return [];
    return t.split(/\n{2,}/g).map(s => s.trim()).filter(Boolean);
  }

  async function fetchReadingView(url) {
    const qs = new URLSearchParams();
    qs.set("url", url);

    const res = await fetch(`/api/readingview?${qs.toString()}`, {
      headers: { "Accept": "application/json" }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function showReadingView(url) {
    if (!url) return;
        readingCurrentUrl = url;

    // Auto-mark as read when opening reading view (same behavior as "Opna upprunalega")
    markRead(url);
    const art0 = els.newsList?.querySelector(`.item[data-url="${escSelector(url)}"]`);
    if (art0) art0.classList.add("is-read");

    setReadingLoading(url);
    openReading();

    try {
      const data = await fetchReadingView(url);
      if (!data?.ok) throw new Error("Not ok");

      const site = cleanText(data.site || "");
      const title = cleanText(data.title || "");
      const text = String(data.text || "");

      if (els.readingSite) els.readingSite.textContent = site || "Frétt";
      if (els.readingTitle) els.readingTitle.textContent = title || "Frétt";

      const ps = paragraphsFromText(text);
      if (els.readingBody) {
        if (!ps.length) {
          els.readingBody.innerHTML = `<p class="muted">Enginn texti fannst.</p>`;
        } else {
          els.readingBody.innerHTML = ps.map(p => `<p>${escapeHtml(p)}</p>`).join("");
        }
      }

      const wc = Number(data.wordCount || 0);
      const cc = Number(data.charCount || 0);
      if (els.readingMeta) {
        els.readingMeta.textContent =
          `${wc ? wc + " orð" : ""}${wc && cc ? " • " : ""}${cc ? cc + " stafir" : ""}`;
      }

            if (els.readingTitleLink) els.readingTitleLink.href = url;
    } catch (err) {
      console.error("[frettir] readingview error", err);
      if (els.readingTitle) els.readingTitle.textContent = "Gat ekki sótt texta";
      if (els.readingBody) {
        els.readingBody.innerHTML = `
          <p class="muted">
            Þessi miðill annaðhvort blokkar sækni, eða síðan er skrítin í uppsetningu.
            Prófaðu að opna upprunalegu fréttina.
          </p>
        `;
      }
      if (els.readingMeta) els.readingMeta.textContent = "";
            if (els.readingTitleLink) els.readingTitleLink.href = url;
    }
  }

  /* -----------------------
     Pull-to-refresh (native-ish)
     ----------------------- */
  let ptrEl = null;
  let ptrStartY = 0;
  let ptrPull = 0;
  let ptrArmed = false;
  const PTR_MAX = 90;
  const PTR_ARM = 62;

  function ensurePtr() {
    if (ptrEl) return;
    ptrEl = document.createElement("div");
    ptrEl.id = "ptr";
    ptrEl.style.position = "fixed";
    ptrEl.style.left = "50%";
    ptrEl.style.top = "10px";
    ptrEl.style.transform = "translate(-50%, -120px)";
    ptrEl.style.transition = "transform 180ms ease";
    ptrEl.style.zIndex = "99999";
    ptrEl.style.pointerEvents = "none";
    ptrEl.innerHTML = `
      <div style="
        padding:8px 12px;
        border-radius:999px;
        border:1px solid rgba(15,23,42,.16);
        background: rgba(255,255,255,.92);
        color:#0b1220;
        font-size:12px;
        box-shadow: 0 10px 30px rgba(2,6,23,.12);
        backdrop-filter: blur(8px);
      ">
        <span id="ptrTxt">Dragðu niður til að endurhlaða</span>
      </div>
    `;
    const setPtrTheme = () => {
      const dark = document.documentElement.getAttribute("data-theme") === "dark";
      const box = ptrEl.firstElementChild;
      if (!box) return;
      box.style.borderColor = dark ? "rgba(255,255,255,.16)" : "rgba(15,23,42,.16)";
      box.style.background = dark ? "rgba(15,23,32,.86)" : "rgba(255,255,255,.92)";
      box.style.color = dark ? "#eaf4ff" : "#0b1220";
      box.style.boxShadow = dark ? "0 10px 30px rgba(0,0,0,.45)" : "0 10px 30px rgba(2,6,23,.12)";
    };
    setPtrTheme();
    const obs = new MutationObserver(setPtrTheme);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    document.body.appendChild(ptrEl);
  }

  function ptrSetText(s) {
    const t = document.getElementById("ptrTxt");
    if (t) t.textContent = s;
  }

  function ptrShow(y) {
    ensurePtr();
    const t = Math.min(PTR_MAX, Math.max(0, y));
    ptrEl.style.transform = `translate(-50%, ${-120 + t}px)`;
  }

  function ptrHide() {
    if (!ptrEl) return;
    ptrEl.style.transform = "translate(-50%, -120px)";
  }

  function ptrDone() {
    ptrArmed = false;
    ptrPull = 0;
    ptrHide();
  }

  function onPtrStart(e) {
    if (isRefreshing) return;
    if (els.settingsDialog?.open) return;
    if (els.readingDialog?.open) return;
    if (window.scrollY > 0) return;

    const p = e.touches ? e.touches[0] : e;
    ptrStartY = p.clientY;
    ptrPull = 0;
    ptrArmed = false;

    if (ptrStartY < 120) {
      ensurePtr();
      ptrSetText("Dragðu niður til að endurhlaða");
    }
  }

  function onPtrMove(e) {
    if (isRefreshing) return;
    if (els.settingsDialog?.open) return;
    if (els.readingDialog?.open) return;
    if (window.scrollY > 0) return;

    const p = e.touches ? e.touches[0] : e;
    const dy = p.clientY - ptrStartY;
    if (dy <= 0) return;

    if (dy > 6) {
      ptrPull = dy;
      ptrShow(dy);

      if (dy >= PTR_ARM && !ptrArmed) {
        ptrArmed = true;
        ptrSetText("Slepptu til að endurhlaða");
        if (navigator.vibrate) navigator.vibrate(10);
      } else if (dy < PTR_ARM && ptrArmed) {
        ptrArmed = false;
        ptrSetText("Dragðu niður til að endurhlaða");
      }

      if (e.cancelable) e.preventDefault();
    }
  }

  function onPtrEnd() {
    if (!ptrEl) return;
    if (ptrArmed) {
      ptrSetText("Endurhleð…");
      refresh();
    } else {
      ptrDone();
    }
  }

  function wirePullToRefresh() {
    window.addEventListener("touchstart", onPtrStart, { passive: true });
    window.addEventListener("touchmove", onPtrMove, { passive: false });
    window.addEventListener("touchend", onPtrEnd, { passive: true });
    window.addEventListener("touchcancel", onPtrEnd, { passive: true });
  }

  function wire() {
    els.btnBack?.addEventListener("click", () => { window.location.href = "/"; });

    // ☰ = opna stillingar/síun
    els.btnMenu?.addEventListener("click", openSettings);

    // 🌓 = theme toggle
    els.btnThemeToggle?.addEventListener("click", toggleTheme);

    // 🔄 = refresh
    els.btnRefresh?.addEventListener("click", refresh);

    els.btnEmptyOpenSettings?.addEventListener("click", openSettings);
    els.btnRetry?.addEventListener("click", refresh);

    els.btnSourcesAll?.addEventListener("click", () => setAll("source", true));
    els.btnSourcesNone?.addEventListener("click", () => setAll("source", false));
    els.btnCatsAll?.addEventListener("click", () => setAll("cat", true));
    els.btnCatsNone?.addEventListener("click", () => setAll("cat", false));
    els.btnLoadMore?.addEventListener("click", loadMore);
    newButton.addEventListener("click",()=>{
      committed=mergeItemsUnique(committed,pending);pending=[];draw();
      els.newsList?.focus({preventScroll:true});
    });
    quickBar.addEventListener("click",event=>{
      const button=event.target.closest("button[data-category]");
      if(!button||button.dataset.category===quick)return;
      quick=button.dataset.category;visibleLimit=PAGE_SIZE;drawCategories();draw();
    });

    els.btnResetSettings?.addEventListener("click", () => {
      const d = defaultPrefs();
      renderSettings(d);
    });

    els.btnSaveSettings?.addEventListener("click", applySettingsAndClose);
    els.btnCloseSettings?.addEventListener("click", applySettingsAndClose);

    // Reading modal controls
    els.btnCloseReading?.addEventListener("click", closeReading);

        // Title in reading view opens original (same behavior as list title)
    els.readingTitleLink?.addEventListener("click", (e) => {
      if (!readingCurrentUrl) return;

      e.preventDefault();
      window.open(readingCurrentUrl, "_blank", "noopener,noreferrer");

      // Optional: close modal after opening (feels nice on desktop)
      closeReading();
    });

    // Ensure body scroll lock is cleared if dialog closes via ESC, etc.
    els.readingDialog?.addEventListener("close", () => {
      document.body.classList.remove("reading-open");
    });

    // Close reading on backdrop click (if user taps outside card)
    els.readingDialog?.addEventListener("click", (e) => {
      if (e.target === els.readingDialog) closeReading();
    });

    // News list click handling:
    // - 📖 opens reading view modal (auto-marks read inside showReadingView)
    // - normal link opens in new tab and marks read
    els.newsList?.addEventListener("click", (e) => {
      const readBtn = e.target.closest("button[data-readview='1']");
      if (readBtn) {
        e.preventDefault();
        e.stopPropagation();
        const url = readBtn.getAttribute("data-url") || readBtn.closest(".item")?.getAttribute("data-url");
        if (url) showReadingView(url);
        return;
      }

      const a = e.target.closest("a");
      if (!a) return;

      const art = e.target.closest(".item");
      const url = a.getAttribute("href") || art?.getAttribute("data-url");
      if (!url) return;

      markRead(url);
      if (art) art.classList.add("is-read");

      e.preventDefault();
      window.open(url, "_blank", "noopener,noreferrer");
    }, true);

    window.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;

      if (els.readingDialog?.open) {
        closeReading();
        return;
      }
      if (els.settingsDialog?.open) {
        closeSettings();
        return;
      }
    });
  }

  function init() {
    setTheme(getTheme());
    setHeaderTabsActive();

    const prefs = loadPrefs();
    for(const c of [{id:"all",label:"Allt"},...CATEGORIES]) {
      const button=document.createElement("button");
      button.type="button";button.dataset.category=c.id;button.textContent=c.label;
      if(c.id==="all")button.title="Allir flokkar sem þú hefur valið í stillingum";
      quickBar.append(button);
    }
    drawCategories();
    renderSettings(prefs);
    wire();
    wirePullToRefresh();
    refresh();
  }

  init();
})();
