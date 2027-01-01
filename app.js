"use strict";
// 白銀の城ビルドチェック（キャラ／啓示／装備の3モード。artifactCheck13 風）
const $ = (s, r = document) => r.querySelector(s);
// 言語: JP/EN ラジオ（ほかのサイトと共通の localStorage "lang"）。中のキーはずっと日本語で、表示だけ英語にする
let lang = localStorage.getItem("lang") === "en" ? "en" : "ja";
const isEN = () => lang === "en";
const U = (ja, en) => isEN() ? en : ja;
const T = s => (isEN() && EN.N[s]) || s;
// "攻撃力 +162" のような能力表記も訳す
const TS = s => { const m = String(s).match(/^(.+?) (\+.*)$/); return m ? T(m[1]) + " " + m[2] : T(s); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
// 効果の表示: 簡易（ひとこと）/ 詳細（効果の全文）。選んだほうを覚えておく
let full = localStorage.getItem("sp-keiji-full") === "1";
const effOf = x => U(x.eff, EN.EFF[x.n] || x.eff), shortOf = x => U(x.short, EN.SHORT[x.n] || x.short);
const effText = b => esc(full ? effOf(b) : shortOf(b));
const modeRadio = nm => `<span class="mode" role="radiogroup" aria-label="${U("効果の表示", "Effect text")}">${U("効果の表示", "Effect text")} <label><input type="radio" name="${nm}" value="short" ${full ? "" : "checked"}>${U("簡易", "Short")}</label><label><input type="radio" name="${nm}" value="full" ${full ? "checked" : ""}>${U("詳細", "Full")}</label></span>`;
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
const el = e => ELEMS.includes(e) ? `<span class="el" style="color:var(--${e})">${T(e)}</span>` : esc(T(e));
const fitText = b => ELEMS.includes(b.fit) ? el(b.fit) + (b.effElem ? U("専用", " only") : U("向き（他の属性でも効果は出る）", " recommended (works on other elements too)")) : T(b.fit);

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
  if (ELEMS.includes(b.effElem) && b.effElem !== c.e) return U(`効果は${b.effElem}専用で、このキャラには出ない`, `The effect is ${T(b.effElem)} only, so it does not work for this character`);
  if (subElem(b) && subElem(b) !== c.e) return U(`サブの${b.sub[0]}は活きない`, `The sub stat ${T(b.sub[0])} is wasted`);
  return "";
}

// ---- 追記 ----
const fmt = v => String(+v.toFixed(2));
// 追記の表（旧の追記タブと、新のキャラ画面の「追記表」ダイアログで共通）
function tsuikiHTML() {
  const users = t => CHARS.filter(c => c.tsuiki !== SUP && c.tsuiki.includes(t)).map(c => T(c.n));
  return `<h2>${U("追記で付く能力（22種類）", "Addenda (22 kinds)")}</h2>
    <p class="note">${U("1冊に4つまで、ランダムで付きます。同じ能力が出ると段階が上がります。付け替えると、それまでの段階は消えます。1回につき残材10個と10,000オンスを使います。",
      "Up to 4 per Epiphany, drawn at random. Drawing the same stat again raises its level. Rerolling clears the levels you had. Each try costs 10 Surplus Materials and 10,000 Ounces.")}</p>
    <div class="scroll"><table><tr><th>${U("能力", "Stat")}</th>${[1, 2, 3, 4, 5].map(i => `<th class="num">${U(i + "段階", "Lv " + i)}</th>`).join("")}<th>${U("狙うキャラ", "Characters")}</th></tr>${TSUIKI.map(([n, v, u, m]) =>
      `<tr><th>${T(n)}</th>${[1, 2, 3, 4, 5].map(i => `<td class="num">${i > m ? "" : "+" + fmt(v * i) + u}</td>`).join("")}<td>${[...users(n), ...(SUP.includes(n) ? [U("支援・回復キャラ", "Support and healer characters")] : [])].join(U("、", ", "))}</td></tr>`).join("")}</table></div>`;
}

// ---- 画面 ----
const NS = "sp-keiji-new";
const nv = { mode: "chara", e: "", h: "", i: "", c: "", b: "", s: "" };
try { Object.assign(nv, JSON.parse(localStorage.getItem(NS)) || {}); } catch (e) { /* 壊れていたら初期値 */ }
const nsave = () => localStorage.setItem(NS, JSON.stringify(nv));
// 入手方法のタブ: ホテル3つ + その他（ホテルでは出ない啓示）
const HOTEL3 = ["輝ける時代", "秘密とささやき", "モダンエイジ", "その他"];
const HCOL = { "輝ける時代": 0, "モダンエイジ": 1, "秘密とささやき": 2, "その他": 3 }; // タブの色はホテルごとに固定
const byChar = Object.fromEntries(CHARS.map(c => [c.n, c]));
const bySet = Object.fromEntries(SETS.map(s => [s.n, s]));
SETS.forEach(s => { s.users = CHARS.filter(c => c.sets.includes(s.n)).sort((a, b) => a.sets.indexOf(s.n) - b.sets.indexOf(s.n)); });
// モードごと: 選んでいるものを覚えるキー・画像フォルダ
const MODE = { chara: ["c", "キャラ"], book: ["b", "啓示"], set: ["s", "装備"] };
const getText = s => s.get ? U(`試練「${s.get}」（★5は難易度IVから）`, `Gauntlet "${T(s.get)}" (5★ from difficulty IV)`) : U("試練（どの試練かは調べても分からなかった）", "Gauntlet (unknown which one)");
const tagOf = s => s.tag.split("・").map(T).join(U("・", " · "));
const CH_SORTED = [...CHARS].sort((a, b) => ELEMS.indexOf(a.e) - ELEMS.indexOf(b.e) || b.r - a.r);
const BK_SORTED = [...BOOKS].sort((a, b) => FIT_ORDER.indexOf(a.fit) - FIT_ORDER.indexOf(b.fit));
// アイデンティティ（キャラタブの2段目）
const IDS = ["英雄", "守護者", "救世者", "証人", "無法者", "亡者"];
const charsOf = (e, i = nv.i) => CH_SORTED.filter(c => (!e || c.e === e) && (!i || c.id === i));
// ホテルのタブを選んだときの並び（ゲーム内の報酬一覧の順）。書いていないホテルはいつもの属性順
const HOTEL_ORDER = {
  "輝ける時代": ["モーグ街の殺人", "無人島での生存記", "追従と真心", "シンデレラ", "赤い靴", "銀に宿る剣", "最後の一葉"],
  "秘密とささやき": ["さらば、騎士の時代よ", "死者の帰路", "メドーの理髪師", "虫になった男", "若き男の悩み", "卑劣者の冠", "ダイヤの首飾り"],
  "モダンエイジ": ["朽ちゆく館の崩壊", "聖騎士の歌", "魔犬の呪い", "死が二人を分かつまで", "雷霆の一撃", "小役人の死", "愛する者を殺せ"],
};
const booksOf = (e, h = nv.h) => {
  const list = BK_SORTED.filter(b => (!e || (e === "共通" ? !ELEMS.includes(b.fit) : b.fit === e)) && (!h || (h === "その他" ? !b.get : b.get === h)));
  const order = !e && HOTEL_ORDER[h];
  if (order) list.sort((x, y) => (order.indexOf(x.n) + 1 || 99) - (order.indexOf(y.n) + 1 || 99));
  return list;
};
const ecol = e => ELEMS.includes(e) ? `var(--${e})` : "#666";
// 属性名を押すと、その属性のタブにしぼる
const elLink = e => ELEMS.includes(e) ? `<button class="lk inl" data-goe="${e}" style="color:var(--${e})">${T(e)}</button>` : esc(T(e));
const stats = b => `<span class="st"><span><i>${U("メイン", "Main")}</i>${T(b.main[0])} ${b.main[1]}%</span><span><i>${U("サブ", "Sub")}</i>${T(b.sub[0])} ${b.sub[1]}%</span></span>`;

// ---- 横スクロール（artifactCheck13 と同じ: 3周分並べて端で中央の周へ戻す・ドラッグ・ホイール・位置表示）----
const COPIES = 3;
const strip = $("#strip"), outer = $("#strip-outer");
let single = 0, nItems = 0, raf = false;
function buildStrip(list) {
  const [key, dir] = MODE[nv.mode], isC = nv.mode === "chara";
  const btn = x => `<button data-pick="${esc(x.n)}" class="${x.n === nv[key] ? "on" : ""}" title="${esc(T(x.n))}">${pic(dir, x.n, isC ? "face" : "")}<span class="t">${esc(T(x.n))}</span></button>`;
  let one = list.map(btn).join("");
  // 装備は同じ試練の2つずつを枠で囲み、枠の上に試練の名前を出す
  if (nv.mode === "set") {
    const g = [];
    list.forEach(x => { const last = g[g.length - 1]; if (last && last[0] === x.get) last[1].push(x); else g.push([x.get, [x]]); });
    one = g.map(([q, xs]) => `<div class="grp"><span class="gt">${esc(q ? T(q) : U("試練", "Gauntlet"))}</span>${xs.map(btn).join("")}</div>`).join("");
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
  // 1段目（属性）と2段目（アイデンティティ・入手方法）は組み合わせない（どちらか片方だけ）
  if (nv.e && nv.i) nv.i = "";
  if (nv.mode === "book" && nv.e && nv.h) nv.h = "";
  const list = isC ? charsOf(nv.e) : isS ? SETS : booksOf(nv.e);
  if (!list.some(x => x.n === nv[key])) nv[key] = list[0]?.n || "";
  nsave();
  document.querySelectorAll("#modes button").forEach(b => { const on = b.dataset.m === nv.mode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  $("#etabs").innerHTML = tabs.map(e => {
    const n = (isC ? charsOf(e, "") : booksOf(e, "")).length, on = e === nv.e;
    return `<button data-e="${e}" class="${on ? "on" : ""}" style="--c:${ecol(e)}" aria-pressed="${on}" ${n ? "" : "disabled"}>${e ? T(e) : "ALL"}</button>`;
  }).join("");
  $("#etabs").hidden = isS;
  $("#itabs").hidden = !isC;
  $("#itabs").innerHTML = IDS.map(i => { const on = i === nv.i, n = charsOf("", i).length; return `<button data-i="${i}" class="${on ? "on" : ""}" aria-pressed="${on}" ${n || on ? "" : "disabled"}>${T(i)}</button>`; }).join("");
  $("#htabs").hidden = nv.mode !== "book";
  $("#htabs").innerHTML = HOTEL3.map(h => `<button data-h="${h}" style="--hc:var(--h${HCOL[h]})" class="${h === nv.h ? "on" : ""}" aria-pressed="${h === nv.h}">${T(h)}</button>`).join("");
  outer.style.setProperty("--c", ecol(nv.e));
  if (rebuild) buildStrip(list);
  else strip.querySelectorAll("[data-pick]").forEach(b => b.classList.toggle("on", b.dataset.pick === nv[key]));
  $("#p-new").innerHTML = isC ? newChar(byChar[nv.c]) : isS ? newSet(bySet[nv.s]) : newBook(byName[nv.b]);
}

function newChar(c) {
  if (!c) return `<p class="note">${U("キャラがいません。", "No characters.")}</p>`;
  const role = U(ROLES[c.s], EN.ROLES[c.s] || ROLES[c.s]);
  return `<div class="nhead">${pic("キャラ", c.n, "face")}<div class="who2"><h3>${esc(T(c.n))}</h3><small>★${c.r}</small><small>${elLink(c.e)}</small>${c.id ? `<small>${esc(T(c.id))}</small>` : ""}<small>${esc(T(c.s))}</small>${role ? `<p class="role">${role}</p>` : ""}</div>
    <div class="tsbox"><b>${U("狙う追記", "Target addenda")}</b><button class="tsbtn" id="tsopen">${U("追記表", "Addenda table")}</button>
    <ol class="nts">${c.tsuiki.map(t => `<li>${T(t)}</li>`).join("")}</ol></div></div>
    <h2>${U("おすすめ啓示", "Recommended Epiphanies")}</h2>
    <div class="bar top">${modeRadio("mode-n")}</div>
    <div class="ncards">${c.books.map((n, i) => { const b = byName[n], w = mismatch(b, c);
      return `<button class="card" data-gob="${esc(n)}">${pic("啓示", n)}
      <span><span class="nm"><i class="rk">${i + 1}</i>${esc(T(n))}</span>${stats(b)}
      <span class="sh${full ? " full" : ""}">${effText(b)}</span></span>
      <span class="tags">${fitText(b)}${w ? `<br><span class="warn">${w}</span>` : ""}</span></button>`; }).join("")}</div>
    <h2>${U("おすすめ装備（4部位セット）", "Recommended Gear (4-piece sets)")}</h2>
    <div class="ncards">${c.sets.map((n, i) => { const s = bySet[n];
      return `<button class="card" data-gos="${esc(n)}">${pic("装備", n)}
      <span><span class="nm"><i class="rk">${i + 1}</i>${esc(T(n))}</span>${s.tag ? `<small class="tagl">${tagOf(s)}</small>` : ""}<span class="st">${s.st.slice(1).map(TS).join("　")}</span>
      <span class="sh${full ? " full" : ""}">${effText(s)}</span></span></button>`; }).join("")}</div>
`;
}

function newBook(b) {
  if (!b) return `<p class="note">${U("啓示がありません。", "No Epiphanies.")}</p>`;
  const users = [...b.users].sort((x, y) => x.books.indexOf(b.n) - y.books.indexOf(b.n));
  const dif = b.get === "輝ける時代" ? "IV" : "III";
  return `<div class="dh">${pic("啓示", b.n)}<div><h3>${esc(T(b.n))}</h3>
    <div class="big">${U("メイン", "Main")} ${T(b.main[0])} ${b.main[1]}%<br>${U("サブ", "Sub")} ${T(b.sub[0])} ${b.sub[1]}%</div>
    <p class="sh">${esc(shortOf(b))}</p></div></div>
    <dl><dt>${U("効果", "Effect")}</dt><dd>${esc(effOf(b))}</dd><dt>${U("属性", "Element")}</dt><dd>${ELEMS.includes(b.fit) ? fitText(b).replace(el(b.fit), elLink(b.fit)) : fitText(b)}</dd><dt>${U("強くなる人", "Who benefits")}</dt><dd>${T(b.to)}</dd>
    <dt>${U("きっかけ", "Trigger")}</dt><dd>${b.cond.map(T).join(U("、", ", "))}${b.need ? U(`（${b.need}が必要）`, ` (needs ${T(b.need)})`) : ""}</dd>
    <dt>${U("入手方法", "How to get")}</dt><dd>${b.get ? `<button class="lk inl" data-goh="${b.get}">${U(`ヒルベルトホテル「${b.get}」`, `Hilbert's Hotel: ${T(b.get)}`)}</button>${U(`（★5は難易度${dif}から）`, ` (5★ from difficulty ${dif})`)}` : `<button class="lk inl" data-goh="その他">${T("その他")}</button>${U("：", ": ")}${b.how ? U(b.how, EN.HOW[b.n] || b.how) : U("不明（ゲーム内にも攻略サイトにも書かれていない）", "Unknown (neither the game nor guide sites say)")}`}</dd></dl>
    <h2>${U(`この啓示がおすすめのキャラ（${users.length}人）`, `Characters it is recommended for (${users.length})`)}</h2>
    <div class="ccards">${users.map(c => { const w = mismatch(b, c);
      return `<button data-goc="${esc(c.n)}">${pic("キャラ", c.n, "s face")}<span><b>${esc(T(c.n))}</b><small>★${c.r} ${el(c.e)}${U("・", " · ")}${esc(T(c.s))}</small>${w ? `<small class="warn">${w}</small>` : ""}</span></button>`; }).join("")
      || `<p class="note">${U("ゲーム内でこの啓示をおすすめにしているキャラはいません。", "No character has this Epiphany in the game's recommendations.")}</p>`}</div>`;
}

// 装備の能力表：未強化の値と、最大強化（5凸）で2倍にした値
function statTable(s) {
  const dbl = v => { const m = String(v).match(/^\+([\d.]+)(%?)$/); return m ? "+" + (Math.round(parseFloat(m[1]) * 20) / 10) + m[2] : v; };
  const rows = s.st.map(x => { const m = String(x).match(/^(.+?) (\+.*)$/); return m ? [T(m[1]), m[2], dbl(m[2])] : [T(x), "", ""]; });
  return `<div class="scroll"><table class="sttab"><thead><tr><th>${U("能力", "Stat")}</th><th>${U("未強化", "Base")}</th><th>${U("最大強化（5凸）", "Max upgrade (+5)")}</th></tr></thead>
    <tbody>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("")}</tbody></table></div>`;
}

function newSet(s) {
  if (!s) return `<p class="note">${U("装備がありません。", "No gear.")}</p>`;
  return `<div class="dh">${pic("装備", s.n)}<div><h3>${esc(T(s.n))}</h3>
    ${s.tag ? `<small class="tagl">${tagOf(s)}</small>` : ""}
    <p class="sh">${esc(shortOf(s))}</p></div></div>
    ${statTable(s)}
    <dl><dt>${U("4部位の効果", "4-piece effect")}</dt><dd>${esc(effOf(s))}</dd><dt>${U("入手方法", "How to get")}</dt><dd>${getText(s)}</dd></dl>
    <p class="note">${U("能力は4部位それぞれの★5の値です。最大まで強化（5凸）すると2倍になります。同じ装備を4つそろえると効果が出ます。", "Stats are the 5★ values of each of the 4 pieces. Fully upgraded (+5), they double. Wear all 4 pieces of the same set to get the effect.")}</p>
    <h2>${U(`この装備がおすすめのキャラ（${s.users.length}人）`, `Characters it is recommended for (${s.users.length})`)}</h2>
    <div class="ccards">${s.users.map(c => `<button data-goc="${esc(c.n)}">${pic("キャラ", c.n, "s face")}<span><b>${esc(T(c.n))}</b><small>★${c.r} ${el(c.e)}${U("・", " · ")}${esc(T(c.s))}</small></span></button>`).join("")
      || `<p class="note">${U("ゲーム内でこの装備をおすすめにしているキャラはいません。", "No character has this gear in the game's recommendations.")}</p>`}</div>`;
}

function go(mode, n) {
  nv.mode = mode; nv[MODE[mode][0]] = n;
  // 啓示へ飛ぶときは、その啓示が出るホテルのタブを選んだ状態にする
  if (mode === "book") { const bk = BK_SORTED.find(b => b.n === n); if (bk) { nv.h = bk.get || "その他"; nv.e = ""; } }
  if (mode === "chara" && !charsOf(nv.e).some(c => c.n === n)) { nv.i = ""; if (!charsOf(nv.e).some(c => c.n === n)) nv.e = ""; }
  drawNew(); scrollTo(0, 0);
}


$("#modes").addEventListener("click", e => { const b = e.target.closest("[data-m]"); if (b) { nv.mode = b.dataset.m; drawNew(); scrollTo(0, 0); } });
$("#etabs").addEventListener("click", e => { const b = e.target.closest("[data-e]"); if (b) { nv.e = b.dataset.e; if (nv.mode === "book") nv.h = ""; else nv.i = ""; drawNew(); } });
$("#itabs").addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) { nv.i = nv.i === b.dataset.i ? "" : b.dataset.i; nv.e = ""; drawNew(); } });
$("#htabs").addEventListener("click", e => { const b = e.target.closest("[data-h]"); if (b) { nv.h = nv.h === b.dataset.h ? "" : b.dataset.h; nv.e = ""; drawNew(); } });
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
    d.innerHTML = tsuikiHTML() + `<button class="close">${U("閉じる", "Close")}</button>`;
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

// JP/EN ラジオ: 見出し・モードのボタンも切り替えて描き直す
function applyLang() {
  document.documentElement.lang = lang;
  const r = document.querySelector(`input[name="lang"][value="${lang}"]`); if (r) r.checked = true;
  $("#site-title").textContent = U("白銀の城ビルドチェック", "Silver Palace Build Check");
  document.querySelectorAll("#modes button").forEach(b => { b.textContent = U(MODE[b.dataset.m][1], { chara: "Characters", set: "Gear", book: "Epiphanies" }[b.dataset.m]); });
}
document.addEventListener("change", e => {
  if (e.target.name !== "lang") return;
  lang = e.target.value === "en" ? "en" : "ja";
  localStorage.setItem("lang", lang);
  applyLang(); drawNew();
});
applyLang();
drawNew();
