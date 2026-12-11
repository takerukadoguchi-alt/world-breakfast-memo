// ====================================================
// 世界の朝食メモ
// localStorage に JSON で保存する
//   memos     : { "jp": [ {id, text, rating, date}, ... ], "u1712...": [...] }
//   favorites : [ "jp", "tr", ... ]
//   custom    : [ {id, code, dish, desc, hasPhoto, created}, ... ]  ← 自分で追加した朝食
//   lastCountry: 最後に開いた朝食のキー
// 追加した朝食の写真は容量が大きいので IndexedDB に保存する
// ====================================================

const MEMO_KEY = "worldBreakfast_memos";
const FAV_KEY = "worldBreakfast_favorites";
const CUSTOM_KEY = "worldBreakfast_custom";
const LAST_KEY = "worldBreakfast_last";

const REGION_NAMES = { asia: "アジア", europe: "ヨーロッパ", africa: "アフリカ", americas: "南北アメリカ", oceania: "オセアニア" };

let current = null;   // 今ひらいている朝食のキー
let rating = 0;       // 入力中の「おいしそう度」
let region = "all";   // 地域の絞り込み
let photoUrl = null;  // IndexedDB から作った写真URL（あとで解放する）

// 日本語の国名（例：Intl で "TR" → "トルコ"）
const jaRegion = new Intl.DisplayNames(["ja"], { type: "region" });
function countryName(code) {
    try { return jaRegion.of(code.toUpperCase()); } catch (e) { return code; }
}

// ---------- localStorage の読み書き ----------
function loadJSON(key, empty) {
    const json = localStorage.getItem(key);
    return json ? JSON.parse(json) : empty;
}
function saveJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
    if (typeof Cloud !== "undefined" && Cloud) Cloud.push();   // クラウド同期がオンなら送る
}
function loadMemos() { return loadJSON(MEMO_KEY, {}); }
function saveMemos(m) { saveJSON(MEMO_KEY, m); }
function loadFavs() { return loadJSON(FAV_KEY, []); }
function saveFavs(f) { saveJSON(FAV_KEY, f); }
function loadCustom() { return loadJSON(CUSTOM_KEY, []); }
function saveCustom(c) { saveJSON(CUSTOM_KEY, c); }

// ---------- IndexedDB（写真の保存） ----------
const PhotoDB = {
    open: function () {
        return new Promise(function (resolve, reject) {
            const req = indexedDB.open("worldBreakfast", 1);
            req.onupgradeneeded = function () { req.result.createObjectStore("photos"); };
            req.onsuccess = function () { resolve(req.result); };
            req.onerror = function () { reject(req.error); };
        });
    },
    run: function (mode, fn) {
        return PhotoDB.open().then(function (db) {
            return new Promise(function (resolve, reject) {
                const tx = db.transaction("photos", mode);
                const req = fn(tx.objectStore("photos"));
                tx.oncomplete = function () { resolve(req.result); };
                tx.onerror = function () { reject(tx.error); };
            });
        });
    },
    put: function (key, blob) { return PhotoDB.run("readwrite", function (s) { return s.put(blob, key); }); },
    get: function (key) { return PhotoDB.run("readonly", function (s) { return s.get(key); }); },
    remove: function (key) { return PhotoDB.run("readwrite", function (s) { return s.delete(key); }); }
};

// ---------- 朝食データ（元から入っている国 ＋ 自分で追加した朝食） ----------
function allItems() {
    const builtin = COUNTRIES.map(function (c) {
        return { key: c.code, code: c.code, name: c.name, dish: c.dish, desc: c.desc, file: c.file, wiki: c.wiki, builtin: true };
    });
    const custom = loadCustom().map(function (c) {
        return { key: "u" + c.id, code: c.code, name: countryName(c.code), dish: c.dish, desc: c.desc, hasPhoto: c.hasPhoto, builtin: false };
    });
    return builtin.concat(custom);
}
function findItem(key) {
    return allItems().find(function (x) { return x.key === key; });
}
function itemRegion(item) {
    return ISO_REGION[item.code] || "other";
}

// ---------- 表示用 ----------
function flagUrl(code) {
    return "https://flagcdn.com/w80/" + code + ".png";
}
function creditUrl(item) {
    const file = item.file.replace(/ /g, "_");
    // 追加した国は英語版Wikipediaの記事画像、最初の16か国は Wikimedia Commons
    return item.wiki
        ? "https://en.wikipedia.org/wiki/File:" + encodeURIComponent(file)
        : "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(file);
}
function stars(n) {
    return "★".repeat(n) + "☆".repeat(5 - n);
}

// 地域の絞り込みボタン
function renderRegions() {
    const items = allItems();
    $("#regions").empty();
    [["all", "すべて"]].concat(Object.entries(REGION_NAMES)).forEach(function (r) {
        const n = r[0] === "all" ? items.length : items.filter(function (x) { return itemRegion(x) === r[0]; }).length;
        $("#regions").append(
            $("<button>").attr({ type: "button", "data-r": r[0] }).toggleClass("on", region === r[0]).text(r[1] + " " + n)
        );
    });
}

// 国一覧を描画
function renderList() {
    const memos = loadMemos();
    const favs = loadFavs();
    const word = $("#search").val().trim();
    $("#countries").empty();
    let shown = 0;

    allItems().forEach(function (c) {
        if (region !== "all" && itemRegion(c) !== region) return;
        if (word && c.name.indexOf(word) === -1 && c.dish.indexOf(word) === -1) return;
        shown++;

        const count = (memos[c.key] || []).length;
        const li = $("<li>").attr("data-key", c.key).toggleClass("active", current === c.key);
        li.append($("<img>").attr({ src: flagUrl(c.code), alt: c.name + "の国旗", loading: "lazy" }));
        const body = $("<div>").addClass("names");
        body.append($("<span>").addClass("name").text(c.name));
        body.append($("<span>").addClass("dish").text(c.dish));
        li.append(body);
        if (!c.builtin) li.append($("<span>").addClass("mine").text("自分"));
        if (favs.indexOf(c.key) !== -1) li.append($("<span>").addClass("heart").text("♥"));
        if (count > 0) li.append($("<span>").addClass("badge").text(count));
        $("#countries").append(li);
    });
    if (shown === 0) $("#countries").append($("<li>").addClass("none").text("見つかりませんでした"));

    // 上部の集計
    let total = 0, countries = {};
    allItems().forEach(function (c) {
        const n = (memos[c.key] || []).length;
        if (n > 0) { total += n; countries[c.code] = true; }
    });
    $("#stat_count").text(total);
    $("#stat_countries").text(Object.keys(countries).length);
    $("#stat_all").text(new Set(allItems().map(function (x) { return x.code; })).size);

    renderRegions();
    WorldMap.paint();
}

// 朝食の詳細を描画
function showItem(key) {
    const c = findItem(key);
    if (!c) return;
    current = key;
    localStorage.setItem(LAST_KEY, key);

    $("#empty").hide();
    if (photoUrl) { URL.revokeObjectURL(photoUrl); photoUrl = null; }
    $("#photo_box").removeClass("no-photo");
    if (c.builtin) {
        $("#photo").attr({ src: "img/" + c.code + ".jpg", alt: c.dish }).show();
        $("#credit").html('Photo: <a target="_blank" rel="noopener"></a>').show();
        $("#credit a").attr("href", creditUrl(c)).text(c.wiki ? "Wikipedia" : "Wikimedia Commons");
    } else {
        $("#credit").text("あなたの写真").toggle(!!c.hasPhoto);
        $("#photo").attr({ src: "", alt: c.dish }).hide();
        $("#photo_box").addClass("no-photo");
        if (c.hasPhoto) {
            PhotoDB.get(key).then(function (blob) {
                if (!blob || current !== key) return;
                photoUrl = URL.createObjectURL(blob);
                $("#photo").attr("src", photoUrl).show();
                $("#photo_box").removeClass("no-photo");
            });
        }
    }
    $("#flag").attr({ src: flagUrl(c.code), alt: c.name + "の国旗" });
    $("#country").text(c.name);
    $("#dish").text(c.dish);
    $("#desc").text(c.desc || "");
    $("#remove_item").toggle(!c.builtin);

    resetForm();
    renderFav();
    renderMemos();
    renderList();
    CountryInfo.show(c.code);
    WorldMap.focus(c.code);
    $("#breakfast").hide().fadeIn(300);
}

function closeItem() {
    current = null;
    localStorage.removeItem(LAST_KEY);
    $("#breakfast").hide();
    $("#empty").show();
    renderList();
}

function renderFav() {
    const on = loadFavs().indexOf(current) !== -1;
    $("#fav").toggleClass("on", on).text(on ? "♥ 食べてみたい" : "♡ 食べてみたい");
}

// その朝食のメモ一覧を描画（新しい順）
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
// 国の基本情報（外部API：REST Countries）
// ====================================================
const CountryInfo = {
    cache: {},
    show: function (code) {
        const box = $("#country_info");
        if (CountryInfo.cache[code]) { CountryInfo.render(CountryInfo.cache[code]); return; }
        box.html('<span class="loading">国の情報を読み込み中…</span>');
        fetch("https://restcountries.com/v3.1/alpha/" + code + "?fields=capital,population,currencies,languages,subregion")
            .then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); })
            .then(function (data) {
                CountryInfo.cache[code] = data;
                if (findItem(current) && findItem(current).code === code) CountryInfo.render(data);
            })
            .catch(function () { box.empty(); });   // 取得できないときは何も出さない
    },
    render: function (d) {
        const jaCur = new Intl.DisplayNames(["ja"], { type: "currency" });
        const jaLang = new Intl.DisplayNames(["ja"], { type: "language" });
        const cur = Object.keys(d.currencies || {}).map(function (k) {
            try { return jaCur.of(k); } catch (e) { return d.currencies[k].name; }
        });
        const lang = Object.keys(d.languages || {}).map(function (k) {
            try { const n = jaLang.of(k); return n === k ? d.languages[k] : n; } catch (e) { return d.languages[k]; }
        });
        const rows = [
            ["首都", (d.capital || []).join("、") || "—"],
            ["人口", d.population ? Math.round(d.population / 10000).toLocaleString() + " 万人" : "—"],
            ["通貨", cur.join("、") || "—"],
            ["言語", lang.slice(0, 3).join("、") || "—"]
        ];
        const dl = $("<dl>");
        rows.forEach(function (r) { dl.append($("<dt>").text(r[0]), $("<dd>").text(r[1])); });
        $("#country_info").empty().append(dl).append($("<small>").text("出典：REST Countries API"));
    }
};

// ====================================================
// 世界地図（d3 + world-atlas）
// ====================================================
const WorldMap = {
    ready: false,
    svg: null, g: null, zoom: null, path: null, features: [],
    init: function () {
        if (!window.d3 || !window.topojson) { $("#map_loading").text("地図を読み込めませんでした"); return; }
        const svg = d3.select("#map");
        const g = svg.append("g");
        const projection = d3.geoNaturalEarth1().fitExtent([[8, 8], [952, 462]], { type: "Sphere" });
        const path = d3.geoPath(projection);
        WorldMap.svg = svg; WorldMap.g = g; WorldMap.path = path;

        g.append("path").attr("class", "sphere").attr("d", path({ type: "Sphere" }));

        WorldMap.zoom = d3.zoom()
            .scaleExtent([1, 12])
            .translateExtent([[0, 0], [960, 470]])
            // ホイールはトラックパッドのピンチ（ctrl付き）だけ反応させてページのスクロールを邪魔しない
            .filter(function (event) { return event.type !== "wheel" || event.ctrlKey; })
            .on("zoom", function (event) {
                g.attr("transform", event.transform);
                g.selectAll(".dot").attr("r", 3.2 / event.transform.k);
            });
        svg.call(WorldMap.zoom);

        fetch("https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json")
            .then(function (res) { return res.json(); })
            .then(function (world) {
                const fc = topojson.feature(world, world.objects.countries);
                WorldMap.features = fc.features.filter(function (f) { return f.id !== "010"; }); // 南極は除く
                WorldMap.features.forEach(function (f) { f.code = ISO_NUM_TO_A2[f.id] || null; });

                g.selectAll(".country").data(WorldMap.features).enter().append("path")
                    .attr("class", "country")
                    .attr("d", path)
                    .on("mousemove", WorldMap.hover)
                    .on("mouseleave", function () { $("#tooltip").hide(); })
                    .on("click", function (event, f) { WorldMap.click(f); });

                // 小さい国はクリックしやすいように点も置く
                g.selectAll(".dot").data(WorldMap.features.filter(function (f) { return f.code && path.area(f) < 25; }))
                    .enter().append("circle")
                    .attr("class", "dot")
                    .attr("r", 3.2)
                    .attr("cx", function (f) { return path.centroid(f)[0]; })
                    .attr("cy", function (f) { return path.centroid(f)[1]; })
                    .on("mousemove", WorldMap.hover)
                    .on("mouseleave", function () { $("#tooltip").hide(); })
                    .on("click", function (event, f) { WorldMap.click(f); });

                $("#map_loading").hide();
                WorldMap.ready = true;
                WorldMap.paint();
                const item = findItem(current);
                if (item) WorldMap.focus(item.code);
            })
            .catch(function () { $("#map_loading").text("地図を読み込めませんでした"); });
    },
    // 国ごとの状態：memo > fav > has > none
    status: function () {
        const memos = loadMemos(), favs = loadFavs(), st = {};
        allItems().forEach(function (c) {
            let s = "has";
            if (favs.indexOf(c.key) !== -1) s = "fav";
            if ((memos[c.key] || []).length > 0) s = "memo";
            const rank = { has: 1, fav: 2, memo: 3 };
            if (!st[c.code] || rank[s] > rank[st[c.code]]) st[c.code] = s;
        });
        return st;
    },
    paint: function () {
        if (!WorldMap.ready) return;
        const st = WorldMap.status();
        const cur = findItem(current);
        WorldMap.g.selectAll(".country, .dot")
            .attr("data-s", function (f) { return (f.code && st[f.code]) || "none"; })
            .classed("active", function (f) { return !!cur && f.code === cur.code; })
            .classed("unknown", function (f) { return !f.code; });
    },
    hover: function (event, f) {
        const name = f.code ? countryName(f.code) : f.properties.name;
        const dishes = allItems().filter(function (x) { return x.code === f.code; }).map(function (x) { return x.dish; });
        const box = $(".map-box")[0].getBoundingClientRect();
        $("#tooltip").empty()
            .append($("<b>").text(name))
            .append($("<span>").text(dishes.length ? dishes.join(" / ") : (f.code ? "クリックで朝食を追加" : "")))
            .css({ left: event.clientX - box.left + 12, top: event.clientY - box.top + 12 })
            .show();
    },
    click: function (f) {
        if (!f.code) return;
        const items = allItems().filter(function (x) { return x.code === f.code; });
        if (items.length === 0) {
            AddForm.open(f.code);
            return;
        }
        // 同じ国に複数あるときは、今ひらいているものの次を表示
        const idx = items.findIndex(function (x) { return x.key === current; });
        showItem(items[(idx + 1) % items.length].key);
    },
    focus: function (code) {
        if (!WorldMap.ready) return;
        WorldMap.paint();
        const f = WorldMap.features.find(function (x) { return x.code === code; });
        if (!f) return;
        // ロシアなど大きい国はズームしない
        const b = WorldMap.path.bounds(f);
        const w = b[1][0] - b[0][0], h = b[1][1] - b[0][1];
        if (w > 300 || h > 200) return;
        const k = Math.min(5, 0.35 / Math.max(w / 960, h / 470));
        const c = WorldMap.path.centroid(f);
        const t = d3.zoomIdentity.translate(480 - c[0] * Math.max(k, 1.5), 235 - c[1] * Math.max(k, 1.5)).scale(Math.max(k, 1.5));
        WorldMap.svg.transition().duration(600).call(WorldMap.zoom.transform, t);
    },
    zoomBy: function (k) { WorldMap.svg.transition().duration(300).call(WorldMap.zoom.scaleBy, k); },
    reset: function () { WorldMap.svg.transition().duration(400).call(WorldMap.zoom.transform, d3.zoomIdentity); }
};

// ====================================================
// 朝食を追加するフォーム
// ====================================================
const AddForm = {
    photo: null,   // 縮小した写真の Blob
    fillCountries: function () {
        const list = Object.values(ISO_NUM_TO_A2)
            .filter(function (c) { return c !== "aq"; })
            .map(function (c) { return { code: c, name: countryName(c) }; })
            .sort(function (a, b) { return a.name.localeCompare(b.name, "ja"); });
        const sel = $("#add_country").empty().append($("<option>").attr("value", "").text("国をえらぶ"));
        list.forEach(function (c) { sel.append($("<option>").attr("value", c.code).text(c.name)); });
    },
    open: function (code) {
        $("#add_form")[0].reset();
        $("#add_preview").attr("hidden", true).attr("src", "");
        AddForm.photo = null;
        $("#add_country").val(code || "");
        $("#add_title").text(code ? countryName(code) + "の朝食を追加" : "朝食を追加する");
        $("#add_dialog")[0].showModal();
        $(code ? "#add_dish" : "#add_country").trigger("focus");
    },
    // 写真を最大1000pxに縮小して JPEG にする
    resize: function (file) {
        return new Promise(function (resolve, reject) {
            const img = new Image();
            img.onload = function () {
                const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
                URL.revokeObjectURL(img.src);
                canvas.toBlob(resolve, "image/jpeg", 0.8);
            };
            img.onerror = reject;
            img.src = URL.createObjectURL(file);
        });
    },
    save: function () {
        const code = $("#add_country").val();
        const dish = $("#add_dish").val().trim();
        if (!code || !dish) return false;
        const id = Date.now();
        const custom = loadCustom();
        custom.push({ id: id, code: code, dish: dish, desc: $("#add_desc").val().trim(), hasPhoto: !!AddForm.photo, created: today() });
        const done = function () {
            saveCustom(custom);
            region = "all";
            showItem("u" + id);
        };
        if (AddForm.photo) {
            PhotoDB.put("u" + id, AddForm.photo).then(done).catch(function () {
                alert("写真を保存できませんでした。写真なしで追加します。");
                custom[custom.length - 1].hasPhoto = false;
                done();
            });
        } else {
            done();
        }
        return true;
    }
};

// ====================================================
// イベント
// ====================================================

// 国をクリック
$("#countries").on("click", "li[data-key]", function () {
    showItem(String($(this).data("key")));
    if (window.innerWidth < 800) {
        $("html, body").animate({ scrollTop: $("#detail").offset().top - 10 }, 300);
    }
});

// 検索
$("#search").on("input", renderList);

// 地域の絞り込み
$("#regions").on("click", "button", function () {
    region = $(this).data("r");
    renderList();
});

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

// 自分で追加した朝食を削除
$("#remove_item").on("click", function () {
    const c = findItem(current);
    if (!c || c.builtin) return;
    if (!confirm("「" + c.dish + "」とそのメモを削除しますか？")) return;
    const key = current;
    saveCustom(loadCustom().filter(function (x) { return "u" + x.id !== key; }));
    const memos = loadMemos(); delete memos[key]; saveMemos(memos);
    saveFavs(loadFavs().filter(function (k) { return k !== key; }));
    PhotoDB.remove(key).catch(function () {});
    closeItem();
});

// 地図のズームボタン
$("#zoom_in").on("click", function () { WorldMap.zoomBy(1.6); });
$("#zoom_out").on("click", function () { WorldMap.zoomBy(1 / 1.6); });
$("#zoom_reset").on("click", WorldMap.reset);

// 追加フォーム
$("#open_add").on("click", function () { AddForm.open(""); });
$("#add_country").on("change", function () {
    const code = $(this).val();
    $("#add_title").text(code ? countryName(code) + "の朝食を追加" : "朝食を追加する");
});
$("#add_photo").on("change", function () {
    const file = this.files[0];
    AddForm.photo = null;
    $("#add_preview").attr("hidden", true);
    if (!file) return;
    AddForm.resize(file).then(function (blob) {
        AddForm.photo = blob;
        $("#add_preview").attr("src", URL.createObjectURL(blob)).removeAttr("hidden");
    }).catch(function () { alert("この写真は読み込めませんでした"); });
});
$("#add_form").on("submit", function (e) {
    const btn = e.originalEvent && e.originalEvent.submitter;
    if (btn && btn.value === "cancel") return;      // キャンセルはそのまま閉じる
    if (!AddForm.save()) e.preventDefault();
});

// 3. ページ読み込み：保存データを取得して表示
AddForm.fillCountries();
renderList();
WorldMap.init();
const last = localStorage.getItem(LAST_KEY);
if (last && findItem(last)) {
    showItem(last);
}
$(".layout").hide().slideDown(500);
