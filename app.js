"use strict";
// 白銀の城 啓示まとめ（キャラ／啓示／装備の3モード。artifactCheck13 風）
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
  drawNew(false);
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

// 啓示の並び: 属性の順（ELEMS → 同じ属性でそろえる → どの属性でも）
const FIT_ORDER = [...ELEMS, "同じ属性でそろえる", "どの属性でも"];
function mismatch(b, c) {
  if (ELEMS.includes(b.effElem) && b.effElem !== c.e) return `効果は${b.effElem}専用で、このキャラには出ない`;
  if (subElem(b) && subElem(b) !== c.e) return `サブの${b.sub[0]}は活きない`;
  return "";
}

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

// ---- 画面 ----
const NS = "sp-keiji-new";
const nv = { mode: "chara", e: "", h: "", c: "", b: "", s: "" };
try { Object.assign(nv, JSON.parse(localStorage.getItem(NS)) || {}); } catch (e) { /* 壊れていたら初期値 */ }
const nsave = () => localStorage.setItem(NS, JSON.stringify(nv));
// 入手方法のタブ: ホテル3つ + その他（ホテルでは出ない啓示）
const HOTEL3 = ["輝ける時代", "モダンエイジ", "秘密とささやき", "その他"];
const byChar = Object.fromEntries(CHARS.map(c => [c.n, c]));
const bySet = Object.fromEntries(SETS.map(s => [s.n, s]));
SETS.forEach(s => { s.users = CHARS.filter(c => c.sets.includes(s.n)).sort((a, b) => a.sets.indexOf(s.n) - b.sets.indexOf(s.n)); });
// モードごと: 選んでいるものを覚えるキー・画像フォルダ
const MODE = { chara: ["c", "キャラ"], book: ["b", "啓示"], set: ["s", "装備"] };
const getText = s => s.get ? `試練「${s.get}」（★5は難易度IVから）` : "試練（どの試練かは調べても分からなかった）";
const CH_SORTED = [...CHARS].sort((a, b) => ELEMS.indexOf(a.e) - ELEMS.indexOf(b.e) || b.r - a.r);
const BK_SORTED = [...BOOKS].sort((a, b) => FIT_ORDER.indexOf(a.fit) - FIT_ORDER.indexOf(b.fit));
const charsOf = e => CH_SORTED.filter(c => !e || c.e === e);
const booksOf = (e, h = nv.h) => BK_SORTED.filter(b => (!e || (e === "共通" ? !ELEMS.includes(b.fit) : b.fit === e)) && (!h || (h === "その他" ? !b.get : b.get === h)));
const ecol = e => ELEMS.includes(e) ? `var(--${e})` : "#666";
// 属性名を押すと、その属性のタブにしぼる
const elLink = e => ELEMS.includes(e) ? `<button class="lk inl" data-goe="${e}" style="color:var(--${e})">${e}</button>` : esc(e);
const stats = b => `<span class="st"><span><i>メイン</i>${b.main[0]} ${b.main[1]}%</span><span><i>サブ</i>${b.sub[0]} ${b.sub[1]}%</span></span>`;

// ---- 横スクロール（artifactCheck13 と同じ: 3周分並べて端で中央の周へ戻す・ドラッグ・ホイール・位置表示）----
const COPIES = 3;
const strip = $("#strip"), outer = $("#strip-outer");
let single = 0, nItems = 0, raf = false;
function buildStrip(list) {
  const [key, dir] = MODE[nv.mode], isC = nv.mode === "chara";
  const btn = x => `<button data-pick="${esc(x.n)}" class="${x.n === nv[key] ? "on" : ""}" title="${esc(x.n)}">${pic(dir, x.n, isC ? "face" : "")}<span class="t">${esc(x.n)}</span></button>`;
  let one = list.map(btn).join("");
  // 装備は同じ試練の2つずつを枠で囲み、枠の上に試練の名前を出す
  if (nv.mode === "set") {
    const g = [];
    list.forEach(x => { const last = g[g.length - 1]; if (last && last[0] === x.get) last[1].push(x); else g.push([x.get, [x]]); });
    one = g.map(([q, xs]) => `<div class="grp"><span class="gt">${esc(q || "試練")}</span>${xs.map(btn).join("")}</div>`).join("");
  }
  nItems = list.length; single = 0;
  outer.querySelector(".scroll-indicator")?.remove();
  strip.classList.remove("loop");
  strip.innerHTML = one;
  if (strip.scrollWidth <= strip.clientWidth + 2) return; // 1周で収まるなら中央に並べるだけ
  strip.classList.add("loop");
  strip.innerHTML = Array(COPIES).fill(`<div class="scroll-divider"></div>${one}`).join("");
  const ind = document.createElement("div");
  ind.className = "scroll-indicator"; outer.append(ind);
  single = strip.scrollWidth / COPIES;
  const t = strip.querySelectorAll("[data-pick]")[nItems + Math.max(0, list.findIndex(x => x.n === nv[key]))];
  strip.scrollLeft = t ? t.offsetLeft - strip.offsetLeft - (strip.clientWidth - t.offsetWidth) / 2 : single;
  if (strip.scrollLeft < single * .3) strip.scrollLeft += single;
  updInd();
}
function updInd() {
  const ind = outer.querySelector(".scroll-indicator"); if (!ind) return;
  const cx = strip.getBoundingClientRect().left + strip.clientWidth / 2, bs = strip.querySelectorAll("[data-pick]");
  let best = 0, min = Infinity;
  bs.forEach((b, i) => { const r = b.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - cx); if (d < min) { min = d; best = i % nItems; } });
  ind.textContent = `${best + 1} / ${nItems}`;
}
strip.addEventListener("scroll", () => {
  if (!single) return;
  if (strip.scrollLeft < single * .3) strip.scrollLeft += single;
  else if (strip.scrollLeft > single * 1.7) strip.scrollLeft -= single;
  if (!raf) { raf = true; requestAnimationFrame(() => { raf = false; updInd(); }); }
}, { passive: true });
strip.addEventListener("wheel", e => {
  if (!single) return;
  e.preventDefault();
  let d = e.deltaY !== 0 ? e.deltaY : e.deltaX;
  if (e.deltaMode === 1) d *= 40; else if (e.deltaMode === 2) d *= strip.clientWidth;
  strip.scrollLeft += d;
}, { passive: false });
let drag = null, moved = false;
strip.addEventListener("mousedown", e => { if (!single || e.button) return; e.preventDefault(); drag = { x: e.clientX, l: strip.scrollLeft }; moved = false; });
document.addEventListener("mousemove", e => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 5) moved = true; strip.scrollLeft = drag.l - dx; });
document.addEventListener("mouseup", () => { drag = null; });
// ドラッグした後の「クリック」は選択にしない
strip.addEventListener("click", e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);

function drawNew(rebuild = true) {
  if (!MODE[nv.mode]) nv.mode = "chara";
  const isC = nv.mode === "chara", isS = nv.mode === "set", key = MODE[nv.mode][0];
  const tabs = ["", ...ELEMS, ...(isC ? [] : ["共通"])];
  if (!tabs.includes(nv.e)) nv.e = "";
  if (!isC && !booksOf(nv.e).length) nv.e = "";
  const list = isC ? charsOf(nv.e) : isS ? SETS : booksOf(nv.e);
  if (!list.some(x => x.n === nv[key])) nv[key] = list[0]?.n || "";
  nsave();
  document.querySelectorAll("#modes button").forEach(b => { const on = b.dataset.m === nv.mode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  $("#etabs").innerHTML = tabs.map(e => {
    const n = (isC ? charsOf(e) : booksOf(e)).length, on = e === nv.e;
    return `<button data-e="${e}" class="${on ? "on" : ""}" style="--c:${ecol(e)}" aria-pressed="${on}" ${n ? "" : "disabled"}>${e || "ALL"}</button>`;
  }).join("");
  $("#etabs").hidden = isS;
  $("#htabs").hidden = nv.mode !== "book";
  $("#htabs").innerHTML = HOTEL3.map((h, i) => `<button data-h="${h}" style="--hc:var(--h${i})" class="${h === nv.h ? "on" : ""}" aria-pressed="${h === nv.h}">${h}</button>`).join("");
  outer.style.setProperty("--c", ecol(nv.e));
  if (rebuild) buildStrip(list);
  else strip.querySelectorAll("[data-pick]").forEach(b => b.classList.toggle("on", b.dataset.pick === nv[key]));
  $("#p-new").innerHTML = isC ? newChar(byChar[nv.c]) : isS ? newSet(bySet[nv.s]) : newBook(byName[nv.b]);
}

function newChar(c) {
  if (!c) return `<p class="note">キャラがいません。</p>`;
  return `<div class="nhead">${pic("キャラ", c.n, "face")}<div class="who2"><h3>${esc(c.n)}</h3><small>★${c.r}</small><small>${elLink(c.e)}</small><small>${esc(c.s)}</small>${ROLES[c.s] ? `<p class="role">${ROLES[c.s]}</p>` : ""}</div>
    <div class="tsbox"><b>狙う追記</b><button class="tsbtn" id="tsopen">追記表</button>
    <ol class="nts">${c.tsuiki.map(t => `<li>${t}</li>`).join("")}</ol></div></div>
    <h2>おすすめ啓示</h2>
    <div class="bar top">${modeRadio("mode-n")}</div>
    <div class="ncards">${c.books.map((n, i) => { const b = byName[n], w = mismatch(b, c);
      return `<button class="card" data-gob="${esc(n)}">${pic("啓示", n)}
      <span><span class="nm"><i class="rk">${i + 1}</i>${esc(n)}</span>${stats(b)}
      <span class="sh${full ? " full" : ""}">${effText(b)}</span></span>
      <span class="tags">${fitText(b)}${w ? `<br><span class="warn">${w}</span>` : ""}</span></button>`; }).join("")}</div>
    <h2>おすすめ装備（4部位セット）</h2>
    <div class="ncards">${c.sets.map((n, i) => { const s = bySet[n];
      return `<button class="card" data-gos="${esc(n)}">${pic("装備", n)}
      <span><span class="nm"><i class="rk">${i + 1}</i>${esc(n)}</span>${s.tag ? `<small class="tagl">${s.tag}</small>` : ""}<span class="st">${s.st.slice(1).join("　")}</span>
      <span class="sh${full ? " full" : ""}">${esc(full ? s.eff : s.short)}</span></span></button>`; }).join("")}</div>
`;
}

function newBook(b) {
  if (!b) return `<p class="note">啓示がありません。</p>`;
  const users = [...b.users].sort((x, y) => x.books.indexOf(b.n) - y.books.indexOf(b.n));
  return `<div class="dh">${pic("啓示", b.n)}<div><h3>${esc(b.n)}</h3>
    <div class="big">メイン ${b.main[0]} ${b.main[1]}%<br>サブ ${b.sub[0]} ${b.sub[1]}%</div>
    <p class="sh">${esc(b.short)}</p></div></div>
    <dl><dt>効果</dt><dd>${esc(b.eff)}</dd><dt>属性</dt><dd>${ELEMS.includes(b.fit) ? fitText(b).replace(el(b.fit), elLink(b.fit)) : fitText(b)}</dd><dt>強くなる人</dt><dd>${b.to}</dd>
    <dt>きっかけ</dt><dd>${b.cond.join("、")}${b.need ? `（${b.need}が必要）` : ""}</dd>
    <dt>入手方法</dt><dd>${b.get ? `<button class="lk inl" data-goh="${b.get}">ヒルベルトホテル「${b.get}」</button>（★5は難易度${b.get === "輝ける時代" ? "IV" : "III"}から）` : `<button class="lk inl" data-goh="その他">その他</button>：${b.how || "不明（ゲーム内にも攻略サイトにも書かれていない）"}`}</dd></dl>
    <h2>この啓示がおすすめのキャラ（${users.length}人）</h2>
    <div class="ccards">${users.map(c => { const w = mismatch(b, c);
      return `<button data-goc="${esc(c.n)}">${pic("キャラ", c.n, "s face")}<span><b>${esc(c.n)}</b><small>★${c.r} ${el(c.e)}・${esc(c.s)}</small>${w ? `<small class="warn">${w}</small>` : ""}</span></button>`; }).join("")
      || `<p class="note">ゲーム内でこの啓示をおすすめにしているキャラはいません。</p>`}</div>`;
}

function newSet(s) {
  if (!s) return `<p class="note">装備がありません。</p>`;
  return `<div class="dh">${pic("装備", s.n)}<div><h3>${esc(s.n)}</h3>
    ${s.tag ? `<small class="tagl">${s.tag}</small>` : ""}<div class="big">${s.st.join("<br>")}</div>
    <p class="sh">${esc(s.short)}</p></div></div>
    <dl><dt>4部位の効果</dt><dd>${esc(s.eff)}</dd><dt>入手方法</dt><dd>${getText(s)}</dd></dl>
    <p class="note">能力は4部位それぞれの★5の値です。同じ装備を4つそろえると効果が出ます。</p>
    <h2>この装備がおすすめのキャラ（${s.users.length}人）</h2>
    <div class="ccards">${s.users.map(c => `<button data-goc="${esc(c.n)}">${pic("キャラ", c.n, "s face")}<span><b>${esc(c.n)}</b><small>★${c.r} ${el(c.e)}・${esc(c.s)}</small></span></button>`).join("")
      || `<p class="note">ゲーム内でこの装備をおすすめにしているキャラはいません。</p>`}</div>`;
}

function go(mode, n) {
  nv.mode = mode; nv[MODE[mode][0]] = n;
  if (mode === "book" && !booksOf(nv.e).some(b => b.n === n)) { nv.h = ""; if (!booksOf(nv.e).some(b => b.n === n)) nv.e = ""; }
  if (mode === "chara" && !charsOf(nv.e).some(c => c.n === n)) nv.e = "";
  drawNew(); scrollTo(0, 0);
}


$("#modes").addEventListener("click", e => { const b = e.target.closest("[data-m]"); if (b) { nv.mode = b.dataset.m; drawNew(); scrollTo(0, 0); } });
$("#etabs").addEventListener("click", e => { const b = e.target.closest("[data-e]"); if (b) { nv.e = b.dataset.e; drawNew(); } });
$("#htabs").addEventListener("click", e => { const b = e.target.closest("[data-h]"); if (b) { nv.h = nv.h === b.dataset.h ? "" : b.dataset.h; drawNew(); } });
strip.addEventListener("click", e => {
  const b = e.target.closest("[data-pick]"); if (!b) return;
  nv[MODE[nv.mode][0]] = b.dataset.pick; drawNew(false); scrollTo(0, 0);
});
$("#p-new").addEventListener("click", e => {
  const b = e.target.closest("[data-gob]"), c = e.target.closest("[data-goc]"), st = e.target.closest("[data-gos]"), h = e.target.closest("[data-goh]");
  // 入手方法のホテル名 → そのホテルのタブへ（属性はALLに戻す）
  const ge = e.target.closest("[data-goe]");
  if (ge) { nv.e = ge.dataset.goe; if (nv.mode === "book") nv.h = ""; drawNew(); scrollTo(0, 0); return; }
  if (e.target.id === "tsopen") {
    const d = $("#dlg");
    d.innerHTML = tsuikiHTML() + `<button class="close">閉じる</button>`;
    $(".close", d).onclick = () => d.close();
    d.showModal(); d.scrollTop = 0; // 閉じるボタンにフォーカスが行って下までスクロールされるのを戻す
    return;
  }
  if (h) { nv.h = h.dataset.goh; nv.e = ""; drawNew(); scrollTo(0, 0); return; }
  if (st) return go("set", st.dataset.gos);
  if (b) go("book", b.dataset.gob); else if (c) go("chara", c.dataset.goc);
});
// 画面の幅が変わったら並べ直す（1周で収まるかが変わるため）
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(drawNew, 200); });

drawNew();
