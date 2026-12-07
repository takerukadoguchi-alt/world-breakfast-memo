// ====================================================
// 世界の朝食メモ
// localStorage に JSON で「複数メモ」を保存する
//   memos     : { "jp": [ {id, text, rating, date}, ... ], "fr": [...] }
//   favorites : [ "jp", "tr", ... ]
//   lastCountry: 最後に開いた国コード
// ====================================================

const MEMO_KEY = "worldBreakfast_memos";
const FAV_KEY = "worldBreakfast_favorites";
const LAST_KEY = "worldBreakfast_last";

let current = null;   // 今ひらいている国
let rating = 0;       // 入力中の「おいしそう度」

// ---------- localStorage の読み書き ----------
function loadMemos() {
    const json = localStorage.getItem(MEMO_KEY);
    return json ? JSON.parse(json) : {};
}
function saveMemos(memos) {
    localStorage.setItem(MEMO_KEY, JSON.stringify(memos));
}
function loadFavs() {
    const json = localStorage.getItem(FAV_KEY);
    return json ? JSON.parse(json) : [];
}
function saveFavs(favs) {
    localStorage.setItem(FAV_KEY, JSON.stringify(favs));
}

// ---------- 表示用 ----------
function flagUrl(code) {
    return "https://flagcdn.com/w80/" + code + ".png";
}
function commonsPage(file) {
    return "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(file.replace(/ /g, "_"));
}
function stars(n) {
    return "★".repeat(n) + "☆".repeat(5 - n);
}

// 国一覧を描画
function renderList() {
    const memos = loadMemos();
    const favs = loadFavs();
    const word = $("#search").val().trim();
    $("#countries").empty();

    COUNTRIES.forEach(function (c) {
        if (word && c.name.indexOf(word) === -1 && c.dish.indexOf(word) === -1) return;

        const count = (memos[c.code] || []).length;
        const li = $("<li>").attr("data-code", c.code).toggleClass("active", current === c.code);
        li.append($("<img>").attr({ src: flagUrl(c.code), alt: c.name + "の国旗" }));
        const body = $("<div>").addClass("names");
        body.append($("<span>").addClass("name").text(c.name));
        body.append($("<span>").addClass("dish").text(c.dish));
        li.append(body);
        if (favs.indexOf(c.code) !== -1) li.append($("<span>").addClass("heart").text("♥"));
        if (count > 0) li.append($("<span>").addClass("badge").text(count));
        $("#countries").append(li);
    });

    // 上部の集計
    let total = 0, countries = 0;
    for (const code in memos) {
        if (memos[code].length > 0) { total += memos[code].length; countries++; }
    }
    $("#stat_count").text(total);
    $("#stat_countries").text(countries);
}

// 朝食の詳細を描画
function showCountry(code) {
    const c = COUNTRIES.find(function (x) { return x.code === code; });
    if (!c) return;
    current = code;
    localStorage.setItem(LAST_KEY, code);

    $("#empty").hide();
    $("#photo").attr({ src: "img/" + code + ".jpg", alt: c.dish });
    $("#credit").html('Photo: <a target="_blank" rel="noopener">Wikimedia Commons</a>');
    $("#credit a").attr("href", commonsPage(c.file));
    $("#flag").attr({ src: flagUrl(code), alt: c.name + "の国旗" });
    $("#country").text(c.name);
    $("#dish").text(c.dish);
    $("#desc").text(c.desc);

    resetForm();
    renderFav();
    renderMemos();
    renderList();
    $("#breakfast").hide().fadeIn(300);
}

function renderFav() {
    const on = loadFavs().indexOf(current) !== -1;
    $("#fav").toggleClass("on", on).text(on ? "♥ 食べてみたい" : "♡ 食べてみたい");
}

// その国のメモ一覧を描画（新しい順）
function renderMemos() {
    const list = (loadMemos()[current] || []).slice().reverse();
    $("#memos").empty();
    $("#memo_count").text(list.length ? "（" + list.length + "件）" : "");

    if (list.length === 0) {
        $("#memos").append($("<li>").addClass("none").text("まだメモはありません"));
        return;
    }
    list.forEach(function (m) {
        const li = $("<li>");
        const head = $("<div>").addClass("memo-head");
        head.append($("<span>").addClass("stars").text(m.rating ? stars(m.rating) : ""));
        head.append($("<time>").text(m.date));
        head.append($("<button>").addClass("delete").attr({ type: "button", "data-id": m.id, title: "削除" }).text("×"));
        li.append(head);
        li.append($("<p>").text(m.text));
        $("#memos").append(li);
    });
}

function setRating(v) {
    rating = v;
    $("#rating button").each(function () {
        $(this).toggleClass("on", Number($(this).data("v")) <= v);
    });
}
function resetForm() {
    $("#text_area").val("");
    setRating(0);
}

function today() {
    const d = new Date();
    return d.getFullYear() + "/" + (d.getMonth() + 1) + "/" + d.getDate() + " " +
        String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

// ====================================================
// イベント
// ====================================================

// 国をクリック
$("#countries").on("click", "li", function () {
    showCountry($(this).data("code"));
    if (window.innerWidth < 800) {
        $("html, body").animate({ scrollTop: $("#detail").offset().top - 10 }, 300);
    }
});

// 検索
$("#search").on("input", renderList);

// おいしそう度
$("#rating").on("click", "button", function () {
    const v = Number($(this).data("v"));
    setRating(v === rating ? 0 : v);
});

// 1. Save：メモを追加保存
$("#save").on("click", function () {
    const text = $("#text_area").val().trim();
    if (!text) {
        alert("メモを入力してください");
        return;
    }
    const memos = loadMemos();
    if (!memos[current]) memos[current] = [];
    memos[current].push({ id: Date.now(), text: text, rating: rating, date: today() });
    saveMemos(memos);

    resetForm();
    renderMemos();
    renderList();
});

// 2. Clear：入力欄をクリア
$("#clear").on("click", function () {
    resetForm();
});

// メモを1件削除
$("#memos").on("click", ".delete", function () {
    if (!confirm("このメモを削除しますか？")) return;
    const id = Number($(this).data("id"));
    const memos = loadMemos();
    memos[current] = (memos[current] || []).filter(function (m) { return m.id !== id; });
    saveMemos(memos);
    renderMemos();
    renderList();
});

// 食べてみたい（お気に入り）
$("#fav").on("click", function () {
    let favs = loadFavs();
    if (favs.indexOf(current) === -1) {
        favs.push(current);
    } else {
        favs = favs.filter(function (c) { return c !== current; });
    }
    saveFavs(favs);
    renderFav();
    renderList();
});

// 3. ページ読み込み：保存データを取得して表示
renderList();
const last = localStorage.getItem(LAST_KEY);
if (last) {
    showCountry(last);
}
$(".layout").hide().slideDown(500);
