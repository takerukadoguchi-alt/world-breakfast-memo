// ====================================================
// クラウド同期（Firebase Authentication + Cloud Firestore）
// firebase-config.js に設定があるときだけ動く
//   Firestore: users/{uid} = { memos, favorites, custom, updatedAt }
// ※ 自分で追加した朝食の「写真」は端末の中（IndexedDB）だけに保存されます
// ====================================================

const Cloud = (function () {
    if (typeof FIREBASE_CONFIG === "undefined" || !FIREBASE_CONFIG) return null;

    const SDK = "https://www.gstatic.com/firebasejs/10.12.5/";
    let db = null, user = null, timer = null, applying = false;

    function loadScript(src) {
        return new Promise(function (resolve, reject) {
            const s = document.createElement("script");
            s.src = src; s.onload = resolve; s.onerror = reject;
            document.head.appendChild(s);
        });
    }

    function local() {
        return { memos: loadMemos(), favorites: loadFavs(), custom: loadCustom() };
    }

    // 端末のデータとクラウドのデータを合体（id が同じものは1つにまとめる）
    function merge(a, b) {
        const memos = {};
        [a.memos || {}, b.memos || {}].forEach(function (m) {
            Object.keys(m).forEach(function (k) {
                const byId = {};
                (memos[k] || []).concat(m[k]).forEach(function (x) { byId[x.id] = x; });
                memos[k] = Object.values(byId).sort(function (x, y) { return x.id - y.id; });
            });
        });
        const favorites = Array.from(new Set((a.favorites || []).concat(b.favorites || [])));
        const byId = {};
        (a.custom || []).concat(b.custom || []).forEach(function (x) { byId[x.id] = x; });
        const custom = Object.values(byId).sort(function (x, y) { return x.id - y.id; });
        return { memos: memos, favorites: favorites, custom: custom };
    }

    // クラウドから来たデータを端末に反映して描画しなおす
    function apply(data) {
        applying = true;
        localStorage.setItem(MEMO_KEY, JSON.stringify(data.memos || {}));
        localStorage.setItem(FAV_KEY, JSON.stringify(data.favorites || []));
        localStorage.setItem(CUSTOM_KEY, JSON.stringify(data.custom || []));
        applying = false;
        if (current && findItem(current)) { renderFav(); renderMemos(); }
        renderList();
    }

    function setStatus(text) { $("#cloud_status").text(text); }

    function renderBox() {
        const box = $("#cloud_box").empty().show();
        if (user) {
            box.append($("<span>").attr("id", "cloud_status").text("☁ 同期中：" + (user.displayName || "ログイン中")));
            box.append($("<button>").attr({ type: "button", id: "cloud_logout" }).text("ログアウト"));
        } else {
            box.append($("<button>").attr({ type: "button", id: "cloud_login" }).text("☁ Googleでログインして同期"));
        }
    }

    function start() {
        Promise.all([
            loadScript(SDK + "firebase-app-compat.js")
        ]).then(function () {
            return Promise.all([
                loadScript(SDK + "firebase-auth-compat.js"),
                loadScript(SDK + "firebase-firestore-compat.js")
            ]);
        }).then(function () {
            firebase.initializeApp(FIREBASE_CONFIG);
            db = firebase.firestore();
            let unsubscribe = null;

            firebase.auth().onAuthStateChanged(function (u) {
                user = u;
                renderBox();
                if (unsubscribe) { unsubscribe(); unsubscribe = null; }
                if (!u) return;

                const ref = db.collection("users").doc(u.uid);
                // 最初の1回：端末とクラウドを合体して保存
                ref.get().then(function (snap) {
                    const merged = merge(snap.exists ? snap.data() : {}, local());
                    apply(merged);
                    return ref.set(Object.assign({ updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, merged));
                }).then(function () {
                    // その後は他の端末での変更をリアルタイムで受け取る
                    unsubscribe = ref.onSnapshot(function (snap) {
                        if (snap.metadata.hasPendingWrites || !snap.exists) return;
                        apply(snap.data());
                        setStatus("☁ 同期済み：" + (u.displayName || ""));
                    });
                }).catch(function (e) {
                    console.error(e);
                    setStatus("☁ 同期に失敗しました");
                });
            });
        }).catch(function () {
            $("#cloud_box").text("☁ クラウド同期を読み込めませんでした").show();
        });

        $(document).on("click", "#cloud_login", function () {
            firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider())
                .catch(function (e) { alert("ログインできませんでした：" + e.message); });
        });
        $(document).on("click", "#cloud_logout", function () { firebase.auth().signOut(); });
    }

    // 保存のたびに呼ばれる（0.8秒まとめてから送る）
    function push() {
        if (!user || !db || applying) return;
        clearTimeout(timer);
        setStatus("☁ 保存中…");
        timer = setTimeout(function () {
            db.collection("users").doc(user.uid)
                .set(Object.assign({ updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, local()))
                .then(function () { setStatus("☁ 同期済み：" + (user.displayName || "")); })
                .catch(function () { setStatus("☁ 保存に失敗しました"); });
        }, 800);
    }

    $(start);
    return { push: push };
})();
