"use strict";
// ---- 新スタイル（artifactCheck13 風）----
// キャラ: 属性タブ → キャラを選ぶ → おすすめ啓示が並ぶ
// 啓示 : 啓示を選ぶ → その啓示をおすすめにしているキャラが並ぶ（逆引き）
// 旧スタイル（app.js の5タブ）とは一番上の「新・旧」で切り替える。いずれ新だけにする予定。
const NS = "sp-keiji-new";
const nv = { style: "new", mode: "chara", e: "", c: "", b: "" };
try { Object.assign(nv, JSON.parse(localStorage.getItem(NS)) || {}); } catch (e) { /* 壊れていたら初期値 */ }
const nsave = () => localStorage.setItem(NS, JSON.stringify(nv));
const OLD_TABS = ["list", "hotel", "table", "chars", "tsuiki"];
const byChar = Object.fromEntries(CHARS.map(c => [c.n, c]));
const CH_SORTED = [...CHARS].sort((a, b) => ELEMS.indexOf(a.e) - ELEMS.indexOf(b.e) || b.r - a.r);
const BK_SORTED = [...BOOKS].sort((a, b) => sorters.elem(a) - sorters.elem(b));
const charsOf = e => CH_SORTED.filter(c => !e || c.e === e);
const booksOf = e => BK_SORTED.filter(b => !e || (e === "共通" ? !ELEMS.includes(b.fit) : b.fit === e));
const ecol = e => ELEMS.includes(e) ? `var(--${e})` : "#666";
const ownTag = n => mine[n]?.own ? '<span class="own">所持</span>' : "";
const stats = b => `<span class="st"><span><i>メイン</i>${b.main[0]} ${b.main[1]}%</span><span><i>サブ</i>${b.sub[0]} ${b.sub[1]}%</span></span>`;

function drawNew() {
  if (nv.style !== "new") return;
  const isC = nv.mode === "chara", key = isC ? "c" : "b";
  const tabs = ["", ...ELEMS, ...(isC ? [] : ["共通"])];
  if (!tabs.includes(nv.e)) nv.e = "";
  const list = isC ? charsOf(nv.e) : booksOf(nv.e);
  if (!list.some(x => x.n === nv[key])) nv[key] = list[0]?.n || "";
  nsave();
  document.querySelectorAll("#modes button").forEach(b => { const on = b.dataset.m === nv.mode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  $("#etabs").innerHTML = tabs.map(e => {
    const n = (isC ? charsOf(e) : booksOf(e)).length, on = e === nv.e;
    return `<button data-e="${e}" class="${on ? "on" : ""}" style="--c:${ecol(e)}" aria-pressed="${on}" ${n ? "" : "disabled"}>${e || "ALL"}</button>`;
  }).join("");
  $("#strip").innerHTML = list.map(x => { const on = x.n === nv[key];
    return `<button data-pick="${esc(x.n)}" class="${on ? "on" : ""}" aria-pressed="${on}" title="${esc(x.n)}">${pic(isC ? "キャラ" : "啓示", x.n, isC ? "face" : "")}<span class="t">${esc(x.n)}</span></button>`; }).join("");
  $("#p-new").innerHTML = isC ? newChar(byChar[nv.c]) : newBook(byName[nv.b]);
  if (!isC && nv.b) bindBook(byName[nv.b]);
  $("#strip .on")?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function newChar(c) {
  if (!c) return `<p class="note">キャラがいません。</p>`;
  return `<div class="nhead">${pic("キャラ", c.n, "face")}<div><h3>${esc(c.n)}</h3><small>★${c.r}　${el(c.e)}　${esc(c.s)}</small></div></div>
    <h2>おすすめ啓示</h2>
    <div class="bar top"><span class="note">ゲーム内のおすすめ順です。押すと、その啓示を使うキャラが見られます。</span>${modeRadio("mode-n")}</div>
    <div class="ncards">${c.books.map((n, i) => { const b = byName[n], w = mismatch(b, c);
      return `<button class="card" data-gob="${esc(n)}">${pic("啓示", n)}
      <span><span class="nm"><i class="rk">${i + 1}</i>${esc(n)}${ownTag(n)}</span>${stats(b)}
      <span class="sh${full ? " full" : ""}">${effText(b)}</span></span>
      <span class="tags">${fitText(b)}${w ? `<br><span class="warn">${w}</span>` : ""}</span></button>`; }).join("")}</div>
    <h2>狙う追記</h2><p class="note">攻略サイトのおすすめ順です。発売前のテスト版で調べた内容を含みます。</p>
    <ol class="nts">${c.tsuiki.map(t => `<li>${t}</li>`).join("")}</ol>`;
}

function newBook(b) {
  if (!b) return `<p class="note">啓示がありません。</p>`;
  const m = mine[b.n] || {};
  const users = [...b.users].sort((x, y) => x.books.indexOf(b.n) - y.books.indexOf(b.n));
  return `<div class="dh">${pic("啓示", b.n)}<div><h3>${esc(b.n)}</h3>
    <div class="big" id="nvals"></div>
    <div class="ctl"><label>レア度 <select id="nra">${[5, 4, 3, 2, 1].map(r => `<option value="${r}" ${r == (m.r || 5) ? "selected" : ""}>★${r}</option>`).join("")}</select></label>
    <label>サブの研究 <select id="nre">${[0, 1, 2, 3, 4, 5].map(r => `<option value="${r}" ${r == (m.k || 0) ? "selected" : ""}>+${r}</option>`).join("")}</select></label>
    <label><input type="checkbox" id="now" ${m.own ? "checked" : ""}> 持ってる</label></div>
    <p class="sh">${esc(b.short)}</p></div></div>
    <dl><dt>効果</dt><dd>${esc(b.eff)}</dd><dt>属性</dt><dd>${fitText(b)}</dd><dt>強くなる人</dt><dd>${b.to}</dd>
    <dt>きっかけ</dt><dd>${b.cond.join("、")}${b.need ? `（${b.need}が必要）` : ""}</dd>
    <dt>★5の入手先</dt><dd>${b.get ? `ヒルベルトホテル「${b.get}」難易度${b.get === "輝ける時代" ? "IV" : "III"}から` : "ゲーム内に書かれていない"}</dd></dl>
    <h2>この啓示がおすすめのキャラ（${users.length}人）</h2>
    <div class="ccards">${users.map(c => { const w = mismatch(b, c);
      return `<button data-goc="${esc(c.n)}">${pic("キャラ", c.n, "s face")}<span><b>${esc(c.n)}</b><small>★${c.r} ${el(c.e)}・${esc(c.s)}</small><small>おすすめ ${c.books.indexOf(b.n) + 1}番目</small>${w ? `<small class="warn">${w}</small>` : ""}</span></button>`; }).join("")
      || `<p class="note">ゲーム内でこの啓示をおすすめにしているキャラはいません。</p>`}</div>
    <label class="memo">メモ（付いた追記など）<textarea id="nme">${esc(m.memo || "")}</textarea></label>`;
}

// レア度・研究・所持・メモ（旧の詳細画面と同じ保存先）
function bindBook(b) {
  const upd = () => {
    const r = $("#nra").value, k = +$("#nre").value;
    $("#nvals").innerHTML = `メイン ${b.main[0]} ${fmt(b.main[1] * RM[r][0])}%<br>サブ ${b.sub[0]} ${fmt(b.sub[1] * RM[r][1] * (1 + .6 * k))}%`;
    const o = { own: $("#now").checked, r: +r, k, memo: $("#nme").value };
    if (o.own || o.memo || o.r !== 5 || o.k) mine[b.n] = o; else delete mine[b.n];
    save();
  };
  ["nra", "nre", "nme"].forEach(i => $("#" + i).addEventListener("input", upd));
  $("#now").addEventListener("change", () => { upd(); drawList(); drawHotel(); drawChars(); });
  upd();
}

function go(mode, n) {
  nv.mode = mode; nv[mode === "chara" ? "c" : "b"] = n;
  const ok = mode === "chara" ? charsOf(nv.e).some(c => c.n === n) : booksOf(nv.e).some(b => b.n === n);
  if (!ok) nv.e = "";
  drawNew(); scrollTo(0, 0);
}

function setStyle(s) {
  nv.style = s; nsave();
  document.querySelectorAll("#styles button").forEach(b => { const on = b.dataset.s === s; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  $("#new-head").hidden = s !== "new";
  $("#tabs").hidden = s !== "old";
  if (s === "new") {
    document.querySelectorAll("main>section").forEach(x => { x.hidden = x.id !== "p-new"; });
    history.replaceState(null, "", location.pathname + location.search);
    drawNew(); scrollTo(0, 0);
  } else {
    const h = location.hash.slice(1);
    tab(OLD_TABS.includes(h) ? h : "list");
  }
}

$("#styles").addEventListener("click", e => { const b = e.target.closest("[data-s]"); if (b && b.dataset.s !== nv.style) setStyle(b.dataset.s); });
$("#modes").addEventListener("click", e => { const b = e.target.closest("[data-m]"); if (b) { nv.mode = b.dataset.m; drawNew(); scrollTo(0, 0); } });
$("#etabs").addEventListener("click", e => { const b = e.target.closest("[data-e]"); if (b) { nv.e = b.dataset.e; drawNew(); } });
$("#strip").addEventListener("click", e => {
  const b = e.target.closest("[data-pick]"); if (!b) return;
  nv[nv.mode === "chara" ? "c" : "b"] = b.dataset.pick; drawNew(); scrollTo(0, 0);
});
// マウスホイールでも横に流せるようにする
$("#strip").addEventListener("wheel", e => {
  const s = e.currentTarget;
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && s.scrollWidth > s.clientWidth) { s.scrollLeft += e.deltaY; e.preventDefault(); }
}, { passive: false });
$("#p-new").addEventListener("click", e => {
  const b = e.target.closest("[data-gob]"), c = e.target.closest("[data-goc]");
  if (b) go("book", b.dataset.gob); else if (c) go("chara", c.dataset.goc);
});

setStyle(OLD_TABS.includes(location.hash.slice(1)) ? "old" : nv.style);
