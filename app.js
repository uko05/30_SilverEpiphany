"use strict";
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
// 効果の表示: 簡易（ひとこと）/ 詳細（効果の全文）。選んだほうを覚えておく
let full = localStorage.getItem("sp-keiji-full") === "1";
const effText = b => esc(full ? b.eff : b.short);
const modeRadio = nm => `<span class="mode" role="radiogroup" aria-label="効果の表示">効果の表示 <label><input type="radio" name="${nm}" value="short" ${full ? "" : "checked"}>簡易</label><label><input type="radio" name="${nm}" value="full" ${full ? "checked" : ""}>詳細</label></span>`;
document.addEventListener("change", e => {
  if (!e.target.name?.startsWith("mode-")) return;
  full = e.target.value === "full";
  localStorage.setItem("sp-keiji-full", full ? "1" : "0");
  drawList(); drawHotel(); drawNew();
  document.querySelector(`[name="${e.target.name}"][value="${e.target.value}"]`)?.focus({ preventScroll: true });
});

const byName = Object.fromEntries(BOOKS.map(b => [b.n, b]));
const subElem = b => ELEMS.find(e => b.sub[0] === e + "ダメージ") || "";
// 何属性向きか: 効果が属性専用ならその属性。専用でなくてもサブが属性ダメージならその属性が一番得。
const fit = b => ELEMS.includes(b.effElem) ? b.effElem : subElem(b) || (b.effElem === "同属性" ? "同じ属性でそろえる" : "どの属性でも");
BOOKS.forEach(b => { b.fit = fit(b); b.users = CHARS.filter(c => c.books.includes(b.n)); });
const el = e => ELEMS.includes(e) ? `<span class="el" style="color:var(--${e})">${e}</span>` : esc(e);
const fitText = b => ELEMS.includes(b.fit) ? el(b.fit) + (b.effElem ? "専用" : "向き（他の属性でも効果は出る）") : b.fit;

// 画像: images/啓示/名前.png（webp・jpg も可）。なければ頭文字を出す
function pic(dir, n, cls = "") {
  return `<span class="pic ${cls}"><img src="images/${dir}/${encodeURIComponent(n)}.png" alt="" data-n="${esc(n)}" data-dir="${dir}" data-i="0"></span>`;
}
document.addEventListener("error", e => {
  const g = e.target;
  if (g.tagName !== "IMG" || !g.dataset.n) return;
  const ext = ["png", "webp", "jpg"][++g.dataset.i];
  if (ext) g.src = `images/${g.dataset.dir}/${encodeURIComponent(g.dataset.n)}.${ext}`;
  else g.replaceWith(g.dataset.n[0]);
}, true);

// ---- 一覧 ----
const uniq = a => [...new Set(a)];
const GROUPS = [
  ["fit", "何属性向き", [...ELEMS, "同じ属性でそろえる", "どの属性でも"], b => [b.fit]],
  ["main", "メイン能力", uniq(BOOKS.map(b => b.main[0])), b => [b.main[0]]],
  ["sub", "サブ能力", uniq(BOOKS.map(b => b.sub[0])), b => [b.sub[0]]],
  ["up", "効果で上がる", uniq(BOOKS.flatMap(b => b.up)), b => b.up],
  ["to", "強くなる人", ["自分", "味方"], b => [b.to === "自分" ? "自分" : "味方"]],
  ["cond", "きっかけ", uniq(BOOKS.flatMap(b => b.cond)), b => b.cond],
  ["get", "入手先", ["輝ける時代", "モダンエイジ", "秘密とささやき", "その他"], b => [b.get || "その他"]]
];
const sel = Object.fromEntries(GROUPS.map(g => [g[0], new Set()]));
let q = "";
const hit = (b, skip) => GROUPS.every(([k, , , f]) => k === skip || !sel[k].size || f(b).some(v => sel[k].has(v)))
  && (!q || [b.n, b.eff, b.short, b.main[0], b.sub[0], ...b.users.map(c => c.n)].join(" ").includes(q));

$("#filters").innerHTML = GROUPS.map(([k, label, vals]) =>
  `<div class="f"><b>${label}</b><div>${vals.map(v => `<button class="chip" data-k="${k}" data-v="${esc(v)}" aria-pressed="false">${esc(v)}</button>`).join("")}</div></div>`).join("")
  + `<div class="f"><b>検索</b><div><input id="q" type="search" placeholder="名前・効果・キャラ名" aria-label="検索"></div></div>`;

const sorters = {
  elem: b => [...ELEMS, "同じ属性でそろえる", "どの属性でも"].indexOf(b.fit),
  main: b => GROUPS[1][2].indexOf(b.main[0]) * 100 - b.main[1],
  sub: b => GROUPS[2][2].indexOf(b.sub[0]) * 100 - b.sub[1],
  chars: b => -b.users.length
};
function drawList() {
  const list = BOOKS.filter(b => hit(b)).sort((a, b) => sorters[$("#sort").value](a) - sorters[$("#sort").value](b));
  $("#mode-l").innerHTML = modeRadio("mode-l");
  $("#count").textContent = `${list.length}冊 / 全${BOOKS.length}冊`;
  $("#cards").innerHTML = list.map(b => `<button class="card" data-b="${esc(b.n)}">${pic("啓示", b.n)}
    <span><span class="nm">${esc(b.n)}</span>
    <span class="st"><span><i>メイン</i>${b.main[0]} ${b.main[1]}%</span><span><i>サブ</i>${b.sub[0]} ${b.sub[1]}%</span></span>
    <span class="sh${full ? " full" : ""}">${effText(b)}</span></span>
    <span class="tags">${fitText(b)}<br>おすすめ: ${b.users.map(c => esc(c.n)).join("、") || "なし"}</span></button>`).join("")
    || `<p class="note">条件に合う啓示がありません。絞り込みを減らしてください。</p>`;
  document.querySelectorAll("#filters .chip").forEach(c => {
    const { k, v } = c.dataset, on = sel[k].has(v), f = GROUPS.find(g => g[0] === k)[3];
    c.classList.toggle("on", on); c.setAttribute("aria-pressed", on);
    c.disabled = !on && !BOOKS.some(b => hit(b, k) && f(b).includes(v));
  });
}
$("#filters").addEventListener("click", e => {
  const c = e.target.closest(".chip"); if (!c) return;
  const s = sel[c.dataset.k]; s.has(c.dataset.v) ? s.delete(c.dataset.v) : s.add(c.dataset.v); drawList();
});
$("#q").addEventListener("input", e => { q = e.target.value.trim(); drawList(); });
$("#sort").addEventListener("change", drawList);
$("#clear").addEventListener("click", () => { Object.values(sel).forEach(s => s.clear()); q = $("#q").value = ""; drawList(); });

// ---- ホテル別 ----
const HOTELS = [["輝ける時代", "★5は難易度IVから"], ["モダンエイジ", "★5は難易度IIIから"], ["秘密とささやき", "★5は難易度IIIから"], ["", ""]];
function drawHotel() {
  const col = ([h, note]) => {
    const list = BOOKS.filter(b => b.get === h).sort((a, b) => sorters.elem(a) - sorters.elem(b));
    return `<div class="hotel${h ? "" : " other"}"><h2>${h || "ホテルでは出ない啓示"}<span>${list.length}冊</span></h2>
      ${note ? `<p class="note">${note}。7冊のうち2冊を選べる</p>` : ""}
      <div class="hl">${list.map(b => `<div class="hb"><button data-b="${esc(b.n)}">${pic("啓示", b.n, "s")}<span><b>${esc(b.n)}</b>
        <small>${ELEMS.includes(b.fit) ? el(b.fit) + "・" : ""}${b.to === "自分" ? "自分用" : "味方用"}・${b.main[0]} / ${b.sub[0]}</small>
        <small class="sh${full ? " full" : ""}">${effText(b)}</small><small>${b.users.map(c => esc(c.n)).join("、")}</small></span></button></div>`).join("")}</div></div>`;
  };
  $("#p-hotel").innerHTML = `<div class="bar top">${modeRadio("mode-h")}</div><div class="hotels">${HOTELS.map(col).join("")}</div>`;
}

// ---- 早見表 ----
const lk = b => `<button class="lk" data-b="${esc(b.n)}">${esc(b.n)}</button>`;
function cross(rows, cols, rf, cf, corner) {
  return `<div class="scroll"><table><tr><th>${corner}</th>${cols.map(c => `<th>${el(c)}</th>`).join("")}</tr>${rows.map(r =>
    `<tr><th>${el(r)}</th>${cols.map(c => `<td>${BOOKS.filter(b => rf(b).includes(r) && cf(b).includes(c)).map(lk).join("")}</td>`).join("")}</tr>`).join("")}</table></div>`;
}
function drawTable() {
  const mains = GROUPS[1][2], subs = GROUPS[2][2], ups = GROUPS[3][2], fits = GROUPS[0][2];
  $("#p-table").innerHTML = `<h2>メイン能力 × サブ能力</h2><p class="note">縦がサブ、横がメインです。名前を押すと詳細が出ます。</p>`
    + cross(subs, mains, b => [b.sub[0]], b => [b.main[0]], "サブ ＼ メイン")
    + `<h2>何属性向き × 強くなる人</h2>` + cross(fits, ["自分", "味方"], b => [b.fit], b => [b.to === "自分" ? "自分" : "味方"], "属性")
    + `<h2>効果で上がる能力 × 強くなる人</h2><p class="note">2つ以上の能力が上がる啓示は、それぞれの行に出ます。</p>`
    + cross(ups, ["自分", "味方"], b => b.up, b => [b.to === "自分" ? "自分" : "味方"], "上がる能力");
}

// ---- キャラ ----
let ce = "";
function mismatch(b, c) {
  if (ELEMS.includes(b.effElem) && b.effElem !== c.e) return `効果は${b.effElem}専用で、このキャラには出ない`;
  if (subElem(b) && subElem(b) !== c.e) return `サブの${b.sub[0]}は活きない`;
  return "";
}
function drawChars() {
  $("#p-chars").innerHTML = `<div class="f"><b>属性</b><div>${["", ...ELEMS].map(e => `<button class="chip ${e === ce ? "on" : ""}" data-ce="${e}" aria-pressed="${e === ce}">${e || "全部"}</button>`).join("")}</div></div>
    <p class="note">啓示はゲーム内のおすすめ順です。追記は攻略サイトのおすすめ順で、発売前のテスト版で調べた内容を含みます。</p>`
    + CHARS.filter(c => !ce || c.e === ce).map(c => `<div class="ch"><div class="who">${pic("キャラ", c.n, "s face")}<div><b>${esc(c.n)}</b><small>★${c.r} ${el(c.e)}・${c.s}</small></div></div>
      <div class="mini">${c.books.map((n, i) => { const b = byName[n], w = mismatch(b, c); return `<button data-b="${esc(n)}">${pic("啓示", n, "s")}<span>${i + 1}. ${esc(n)}<small>${b.main[0]} / ${b.sub[0]}</small>${w ? `<small class="warn">${w}</small>` : ""}</span></button>`; }).join("")}</div>
      <div><small>狙う追記</small><ol>${c.tsuiki.map(t => `<li>${t}</li>`).join("")}</ol></div></div>`).join("");
}
$("#p-chars").addEventListener("click", e => { const c = e.target.closest("[data-ce]"); if (c) { ce = c.dataset.ce; drawChars(); } });

// ---- 追記 ----
const fmt = v => String(+v.toFixed(2));
// 追記の表（旧の追記タブと、新のキャラ画面の「追記表」ダイアログで共通）
function tsuikiHTML() {
  const users = t => CHARS.filter(c => c.tsuiki !== SUP && c.tsuiki.includes(t)).map(c => c.n);
  return `<h2>追記で付く能力（22種類）</h2>
    <p class="note">1冊に4つまで、ランダムで付きます。同じ能力が出ると段階が上がります。付け替えると、それまでの段階は消えます。1回につき残材10個と10,000オンスを使います。</p>
    <div class="scroll"><table><tr><th>能力</th>${[1, 2, 3, 4, 5].map(i => `<th class="num">${i}段階</th>`).join("")}<th>狙うキャラ</th></tr>${TSUIKI.map(([n, v, u, m]) =>
      `<tr><th>${n}</th>${[1, 2, 3, 4, 5].map(i => `<td class="num">${i > m ? "" : "+" + fmt(v * i) + u}</td>`).join("")}<td>${[...users(n), ...(SUP.includes(n) ? ["支援・回復キャラ"] : [])].join("、")}</td></tr>`).join("")}</table></div>`;
}
function drawTsuiki() { $("#p-tsuiki").innerHTML = tsuikiHTML(); }

// ---- 詳細 ----
function open(n) {
  const b = byName[n], d = $("#dlg");
  d.innerHTML = `<div class="dh">${pic("啓示", n)}<div><h3>${esc(n)}</h3>
    <div class="big">メイン ${b.main[0]} ${b.main[1]}%<br>サブ ${b.sub[0]} ${b.sub[1]}%</div></div></div>
    <dl><dt>効果</dt><dd>${esc(b.eff)}</dd><dt>属性</dt><dd>${fitText(b)}</dd><dt>強くなる人</dt><dd>${b.to}</dd><dt>きっかけ</dt><dd>${b.cond.join("、")}${b.need ? `（${b.need}が必要）` : ""}</dd>
    <dt>おすすめキャラ</dt><dd>${b.users.map(c => { const w = mismatch(b, c); return `${esc(c.n)}（${el(c.e)}・${c.books.indexOf(n) + 1}番目）${w ? ` <span class="warn">${w}</span>` : ""}`; }).join("<br>")}</dd>
    <dt>入手方法</dt><dd>${b.get ? `ヒルベルトホテル「${b.get}」（★5は難易度${b.get === "輝ける時代" ? "IV" : "III"}から）` : b.how || "不明（ゲーム内にも攻略サイトにも書かれていない）"}</dd></dl>
    <button class="close">閉じる</button>`;
  $(".close", d).onclick = () => d.close();
  d.showModal();
}
$("#dlg").addEventListener("click", e => { if (e.target.id === "dlg") e.target.close(); });
document.addEventListener("click", e => { const b = e.target.closest("[data-b]"); if (b) open(b.dataset.b); });

// ---- タブ ----
function tab(t) {
  if (!$("#p-" + t)) t = "list";
  document.querySelectorAll("main>section").forEach(s => { s.hidden = s.id !== "p-" + t; });
  document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.t === t));
  history.replaceState(null, "", "#" + t); scrollTo(0, 0);
}
$("#tabs").addEventListener("click", e => { if (e.target.dataset.t) tab(e.target.dataset.t); });
drawList(); drawHotel(); drawTable(); drawChars(); drawTsuiki();
// 最初に開くタブは new.js の setStyle が決める
