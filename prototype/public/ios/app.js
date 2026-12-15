"use strict";

const records = [
  { id: "odyssey", category: "movie", title: "奥德赛", label: "THE ODYSSEY", date: "2026-08-15", place: "CGV上海白玉兰广场", city: "上海", format: "IMAX", palette: "ocean", note: "在 IMAX 的大银幕上，展开奥德赛的归途。" },
  { id: "project-hail-mary", category: "movie", title: "挽救计划", label: "PROJECT HAIL MARY", date: "2026-03-31", place: "深圳万象城", city: "深圳", format: "杜比影院", palette: "umber", note: "一张写着「杜比视界」的票根，装下那晚的宇宙。" },
  { id: "perfect-blue", category: "movie", title: "蓝色恐怖", label: "PERFECT BLUE", date: "2026-03-01", place: "K11 Art House", city: "香港", edition: "4K 修复", palette: "violet", note: "这张留下的是 4K 修复版，不是一项影厅制式。" },
  { id: "aespa", category: "show", title: "aespa · SYNK aeXIS LINE", label: "SYNK : aeXIS LINE", date: "2026-02-07", place: "亚洲国际博览馆", city: "香港", tags: ["演唱会", "K-pop"], palette: "moss", note: "在香港留下的一张现场票根。" },
];
const names = { stubs: "票夹", wall: "存根墙", review: "回顾" };
const iconPaths = {
  ticket:'<path d="M3 9V6h18v3a3 3 0 0 0 0 6v3H3v-3a3 3 0 0 0 0-6Z"/><path d="M15 7v2m0 2v2m0 2v2"/>',
  wall:'<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  review:'<path d="M3.8 12a8.2 8.2 0 1 1 2.5 5.9M3.8 6.1v6.1h5.8m2.3-4.9v4.8l2.9 1.8"/>',
  filter:'<path d="M4 7h16M7 12h10m-7 5h4"/>',
  sun:'<circle cx="12" cy="12" r="3.4"/><path d="M12 2.8v2.1m0 14.2v2.1M2.8 12h2.1m14.2 0h2.1M5.4 5.4l1.5 1.5m10.2 10.2 1.5 1.5m0-13.2-1.5 1.5M6.9 17.1l-1.5 1.5"/>',
  moon:'<path d="M20.4 15.4A8.6 8.6 0 0 1 8.6 3.6a8.8 8.8 0 1 0 11.8 11.8Z"/>',
  next:'<path d="m9 5 7 7-7 7"/>',
  back:'<path d="m15 5-7 7 7 7"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  heart:'<path d="M20.5 5.7a4.8 4.8 0 0 0-6.8 0L12 7.4l-1.7-1.7A4.8 4.8 0 0 0 3.5 12.5L12 21l8.5-8.5a4.8 4.8 0 0 0 0-6.8Z"/>',
  scan:'<path d="M8 3H4v4m12-4h4v4M4 17v4h4m12-4v4h-4M7 12h10"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
};
const icon = (name) => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + iconPaths[name] + "</svg>";
const byID = (id) => document.getElementById(id);
const reader = byID("reader"), head = byID("app-head"), tabs = byID("tabs"), overlay = byID("overlay");
const filters = { cat: "", tech: "", edition: "", live: "", marked: false };
let workingFilters;
let section = "stubs";
let current = null, activeScan = null;
let previousFocus;
let lastStub = "";
let dark = read("stub.cinema.theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") === "dark";
let marks = new Set(read("stub.cinema.collection", "").split(",").filter(id => records.some(record => record.id === id)));
let listScroll = {};
function read(key, fallback) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } }
function save(key, value) { try { localStorage.setItem(key, value); } catch { /* demo still works with storage disabled */ } }
function date(r) { return r.date.replaceAll("-", "/"); }
function category(r) { return r.category === "movie" ? "电影" : "现场演出"; }
function tags(r) { return [r.format, r.edition, ...(r.tags || [])].filter(Boolean); }
function getRecord(id) { return records.find(r => r.id === id); }
function tagChip(label, cls="") { return '<span class="tag '+cls+'">'+label+"</span>"; }
function artifacts(r, extra="") {
  return '<img class="ticket-scan '+extra+'" src="/ios/assets/'+r.id+'.jpg" width="800" height="480" alt="'+r.title+'票根（隐私资料已遮挡）" draggable="false" decoding="async">';
}
function press(iconId, label, action, attrs = "") {
  return '<button class="round-btn" type="button" aria-label="'+label+'" '+action+' '+attrs+'>'+icon(iconId)+'</button>';
}
function theme() {
  document.documentElement.dataset.appearance = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]').content = dark ? "#191612" : "#f6f1e7";
}
function matches(r) {
  return (!filters.cat || r.category === filters.cat) &&
    (!filters.tech || r.format === filters.tech) &&
    (!filters.edition || r.edition === filters.edition) &&
    (!filters.live || (r.tags || []).includes(filters.live)) &&
    (!filters.marked || marks.has(r.id));
}
function clean() { Object.assign(filters,{ cat:"", tech:"", edition:"", live:"", marked:false }); }
function labelFor(key, value) {
  if (key === "cat") return value === "movie" ? "电影" : "现场演出";
  if (key === "marked") return "已收藏";
  return value;
}
function route() {
  const [name,id] = location.hash.slice(1).split("/");
  const next = Object.hasOwn(names, name) ? name : "stubs";
  const dest = getRecord(id) || null;
  if (!current && (section !== next || dest)) listScroll[section] = reader.scrollTop;
  const wasDetail = current;
  const changedView = current !== dest || section !== next;
  current = dest;
  section = next;
  render();
  if (changedView) {
    reader.scrollTop = current ? 0 : (listScroll[section] || 0);
    if (wasDetail && !current && lastStub) {
      const card = [...reader.querySelectorAll("[data-record]")].find(b => b.dataset.record === lastStub);
      card?.focus({preventScroll:true});
      if (!card) reader.querySelector("h2")?.focus({preventScroll:true});
    } else reader.querySelector("h2")?.focus({preventScroll:true});
  }
}
function renderHeader() {
  head.innerHTML = current
    ? '<div class="inner-head">'+press("back","返回 "+names[section],'data-back')+'<span>存根详情</span>'+press("heart",marks.has(current.id)?"取消收藏":"收藏", 'data-mark="'+current.id+'"', 'aria-pressed="'+marks.has(current.id)+'"')+'</div>'
    : '<div class="inner-head"><div class="wordmark"><span class="logomark" aria-hidden="true"></span> Stub <small>生活存根</small></div><div class="head-buttons">'+press(dark?"sun":"moon",dark?"切换浅色":"切换深色","data-theme")+ (section==="review" ? "" : press("filter", "筛选存根", 'data-filter', 'aria-haspopup="dialog" data-active="'+Boolean(Object.values(filters).filter(Boolean).length)+'"'))+'</div></div>';
}
function renderNav() {
  tabs.hidden = Boolean(current);
  tabs.innerHTML = Object.keys(names).map(id=> '<button type="button" data-go="'+id+'" '+(id===section?'aria-current="page"':'')+'>'+icon(id==="stubs"?"ticket":id)+'<span>'+ (id==="wall"?"墙":names[id])+'</span></button>').join("");
}
function compactCard(r, wall = false) {
  const caption = '<span class="card-summary"><span class="card-type">'+category(r)+(r.format ? ' <i></i> '+r.format : "")+'</span><strong>'+r.title+'</strong><span class="card-meta">'+date(r)+' · '+r.city+'</span></span>';
  return '<button class="'+(wall?"wall-card":"ticket-card")+' '+r.palette+'" type="button" data-record="'+r.id+'" aria-label="'+r.title+'，'+category(r)+'，'+date(r)+'">'+
    '<span class="card-visual">'+artifacts(r)+'</span>'+caption+(wall ? "" : '<span class="card-arrow">'+icon("next")+'</span>')+'</button>';
}
function renderList() {
  const list = records.filter(matches);
  const active = Object.entries(filters).filter(([,v])=>v);
  const first = list[0], spotlight = first && section==="stubs" && !active.length;
  const controls = active.length ? '<div class="filter-tags">'+active.map(([k,v])=>'<button type="button" class="tag removable" aria-label="移除筛选：'+labelFor(k,v)+'" data-clear-one="'+k+'">'+labelFor(k,v)+' '+icon("close")+'</button>').join("")+'<button type="button" class="link" data-clear>清除全部</button></div>' : "";
  const pill = (section==="wall") ? '' : '<div class="quick" role="group" aria-label="存根类型"><button type="button" data-category="" aria-pressed="'+!filters.cat+'">全部</button><button type="button" data-category="movie" aria-pressed="'+(filters.cat==="movie")+'">电影</button><button type="button" data-category="show" aria-pressed="'+(filters.cat==="show")+'">演出</button></div>';
  return '<section class="welcome"><p class="kicker">'+(section==="wall"?"THE STUB WALL":"SCREENING · 2026")+'</p><h2 tabindex="-1">'+(section==="wall"?"存根墙":"银幕与现场")+'</h2><p>'+(section==="wall"?"四张纸片，收藏不同的时刻。":"散场以后，故事还在。")+'</p></section>'+pill+controls+
    (spotlight ? '<button class="spotlight '+first.palette+'" type="button" data-record="'+first.id+'" aria-label="打开 '+first.title+'"><span class="spotlight-copy"><small><i></i> 最新收录</small><strong>'+first.title+'</strong><span>'+first.label+'</span><span class="spotlight-meta">'+first.format+' · '+first.city+'</span></span><span class="spotlight-art">'+artifacts(first)+'</span><span class="spotlight-arrow">'+icon("next")+'</span></button>' : "")+
    '<section class="ticket-list"><header><h3>'+(section==="wall"?"票面一览":"全部存根")+'</h3><span role="status">'+list.length+' 张</span></header>'+
    (list.length ? '<div class="'+(section==="wall"?"masonry":"ticket-rows")+'">'+list.map(r=>compactCard(r,section==="wall")).join("")+'</div>' :
    '<div class="empty">'+icon("ticket")+'<strong>没有匹配的存根</strong><p>试试换一项筛选。</p><button class="link" data-clear>清除全部</button></div>')+'</section>';
}
function renderDetail(r) {
  return '<section class="detail-intro"><p class="kicker">'+category(r)+' / '+r.label+'</p><h2 tabindex="-1">'+r.title+'</h2><p>'+date(r)+' <span>·</span> '+r.city+'</p></section>'+
    '<button class="scan-mat '+r.palette+'" type="button" data-zoom="'+r.id+'" aria-haspopup="dialog" aria-label="放大 '+r.title+' 票面">'+artifacts(r)+'<span class="expand">'+icon("scan")+'票面节选</span></button>'+
    '<dl class="ticket-fields"><div><dt>'+ (r.category==="movie"?"影院":"场馆") +'</dt><dd>'+r.place+'</dd></div>'+
    (r.format ? '<div><dt>影院制式</dt><dd>'+tagChip(r.format,"format")+'</dd></div>' : "")+
    (r.id === "project-hail-mary" ? '<div><dt>票面标记</dt><dd>杜比视界</dd></div>' : "")+
    (r.edition ? '<div><dt>放映版本</dt><dd>'+tagChip(r.edition,"edition")+'</dd></div>' : "")+
    (r.tags ? '<div><dt>演出标签</dt><dd>'+r.tags.map(tag=>tagChip(tag,"live")).join(" ")+'</dd></div>' : "")+
    '</dl><section class="record-note"><p class="kicker">票根笔记</p><p>'+r.note+'</p></section><p class="privacy">预览票图已遮挡个人资料与入场码。</p>';
}
function renderReview() {
  const favorites = records.filter(r=>marks.has(r.id));
  let metrics = [["04", "留存"], ["03", "城市"], ["0"+marks.size, "已收藏"]];
  return '<section class="welcome"><p class="kicker">THE YEAR IN TICKETS</p><h2 tabindex="-1">2026 回顾</h2><p>从香港的现场，到上海的大银幕。</p></section><div class="stats">'+metrics.map(([n,l])=>'<div><strong>'+n+'</strong><span>'+l+'</span></div>').join("")+'</div><section class="review-content"><header><h3>影院制式</h3><span>仅统计标注制式的电影票</span></header>'+
    [["IMAX",1],["杜比影院",1]].map(([label,n])=>'<div class="review-bar"><span>'+label+'</span><span aria-hidden="true"><i></i></span><span>'+n+' 张</span></div>').join("")+
    '<header class="collection-heading"><h3>我收藏的票根</h3><span>'+favorites.length+' 张</span></header>'+(favorites.length?'<div class="ticket-rows">'+favorites.map(r=>compactCard(r)).join("")+'</div>':'<div class="empty">'+icon("heart")+'<strong>还没有收藏</strong><p>打开任何存根，轻点右上角的心。</p><button type="button" class="link" data-go="stubs">回到票夹</button></div>')+'</section><footer class="preview-note"><p>iOS 风格网页交互稿 · 非真机运行</p><a href="/">返回 Stub 正式版 ↗</a></footer>';
}
function render() {
  theme();
  renderHeader();
  renderNav();
  reader.classList.toggle("detail-reader",!!current);
  reader.innerHTML = current ? renderDetail(current) : section==="review" ? renderReview() : renderList();
}
function openFilters() {
  previousFocus = document.activeElement;
  workingFilters = {...filters};
  updateFilters();
  overlay.showModal();
}
function filterGroup(key, title, values) {
  return '<fieldset><legend>'+title+'</legend><div class="sheet-chips">'+values.map(([v,l])=>'<button type="button" aria-pressed="'+(workingFilters[key]===v)+'" data-filter-key="'+key+'" data-value="'+v+'">'+l+'</button>').join("")+'</div></fieldset>';
}
function updateFilters() {
  overlay.className = "sheet";
  overlay.innerHTML = '<div class="sheet-handle" aria-hidden="true"></div><header><h2 id="sheet-title">筛选存根</h2>'+press("close","关闭筛选","data-dismiss")+'</header><p class="sheet-help">分类、影院制式与标签可组合。</p>'+
    filterGroup("cat","类型",[["","不限"],["movie","电影"],["show","现场演出"]])+
    filterGroup("tech","影院制式",[["","不限"],["IMAX","IMAX"],["杜比影院","杜比影院"]])+
    filterGroup("edition","放映版本",[["","不限"],["4K 修复","4K 修复"]])+
    filterGroup("live","演出标签",[["","不限"],["演唱会","演唱会"],["K-pop","K-pop"]])+
    '<label class="switch"><input type="checkbox" id="marked" '+(workingFilters.marked?"checked":"")+'> 只看已收藏</label><div class="sheet-actions"><button class="link" type="button" data-form-reset>重置</button><button class="primary" type="button" data-apply autofocus>查看结果</button></div>';
}
function openZoom(r) {
  activeScan = r;
  previousFocus = document.activeElement;
  overlay.className = "sheet zoom";
  overlay.innerHTML = '<header><h2 id="sheet-title">'+r.title+' · 票面</h2>'+press("close","关闭大图","data-dismiss")+'</header><div class="zoom-image">'+artifacts(r)+'</div>';
  overlay.showModal();
}
overlay.addEventListener("close",()=>{
  activeScan = null;
  if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
  else head.querySelector("[data-filter]")?.focus({preventScroll:true});
});
overlay.addEventListener("click",e=>{if(e.target===overlay){const b=overlay.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)overlay.close();}});
overlay.addEventListener("change",e=>{if(e.target.id==="marked")workingFilters.marked=e.target.checked;});

document.addEventListener("click", e => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const d = btn.dataset;
  if (d.record) { lastStub = d.record; location.hash = section+"/"+d.record; }
  else if (d.go) { location.hash = d.go; }
  else if ("back" in d) { location.hash = section; }
  else if ("theme" in d) { dark = !dark; save("stub.cinema.theme",dark?"dark":"light"); renderHeader(); theme(); head.querySelector("[data-theme]").focus({preventScroll:true}); }
  else if ("filter" in d) openFilters();
  else if (d.zoom) openZoom(getRecord(d.zoom));
  else if (d.mark) { marks.has(d.mark)?marks.delete(d.mark):marks.add(d.mark); save("stub.cinema.collection",[...marks].join(",")); renderHeader(); head.querySelector("[data-mark]").focus({preventScroll:true}); }
  else if ("category" in d) { filters.cat = d.category; render(); [...reader.querySelectorAll("[data-category]")].find(b=>b.dataset.category===d.category)?.focus({preventScroll:true}); }
  else if (d.clearOne) { filters[d.clearOne] = d.clearOne==="marked"?false:""; render(); head.querySelector("[data-filter]")?.focus({preventScroll:true}); }
  else if ("clear" in d) { clean(); render(); head.querySelector("[data-filter]")?.focus({preventScroll:true}); }
  else if ("dismiss" in d) overlay.close();
  else if (d.filterKey) {
    workingFilters[d.filterKey]=d.value;
    overlay.querySelectorAll("[data-filter-key]").forEach(b=>b.setAttribute("aria-pressed",String(workingFilters[b.dataset.filterKey]===b.dataset.value)));
  } else if ("formReset" in d) {
    Object.assign(workingFilters,{ cat:"", tech:"", edition:"", live:"", marked:false });
    overlay.querySelectorAll("[data-filter-key]").forEach(b=>b.setAttribute("aria-pressed",String(!b.dataset.value)));
    byID("marked").checked = false;
  } else if ("apply" in d) {
    Object.assign(filters,workingFilters); overlay.close(); render(); reader.scrollTop=0;
  }
});
window.addEventListener("hashchange",route);
route();
