// 積み上げ帳アプリの留守番係: 一度開けば、電波が無くても開ける。新しい版が有れば次に開いた時に入れ替わる
var V = "tsumiage-44d216be6c", KA = "tsumiage-a", KF = "tsumiage-f";   // KA: 絵と three.js（名前が中身で決まる）・KF: 字の形。どちらも版をまたいで持ち続ける
var FILES = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: "reload" }); }));   /* 新しい版は、必ずサーバーの今の物を入れる（ブラウザの手元の古い写しを入れない） */ }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("tsumiage-") === 0 && k !== V && k !== KA && k !== KF; /* 別の版（tsumiage79-）の箱は消さない */ }).map(function (k) { return caches.delete(k); }));
  }).then(function () {
    // 新しい本体で使わなくなった絵は捨てる（箱が太り続けない様に）
    return caches.match("index.html").then(function (res) { return res ? res.text() : null; }).then(function (html) {
      if (!html) return;
      return caches.open(KA).then(function (c) { return c.keys().then(function (ks) {
        return Promise.all(ks.filter(function (k) { var n = k.url.split("/a/").pop(); return html.indexOf("a/" + n) < 0; }).map(function (k) { return c.delete(k); }));
      }); });
    });
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET") return;
  var u = new URL(r.url);
  if (u.pathname.endsWith(".mp4")) return;   // 動画は途中から読む事が有るので、留守番係は通さない
  if (r.mode === "navigate" || u.pathname.endsWith("/index.html")) {
    // 本体は、手元の物をすぐ出す（待たない）。その後ろで新しい物を取りに行き、次に開いた時に入れ替わる。
    // 前は、まず新しい物を取りに行き、2.5秒まで待っていた（12/8 CEO「開く時に時間がかかる」）
    var net = fetch(new Request(u.origin + u.pathname.replace(/index\.html$/, ""), { cache: "no-cache" })).then(function (res) {
      if (res && res.ok) { var cp = res.clone(); return caches.open(V).then(function (c) { return c.put("index.html", cp); }).then(function () { return res; }); }
      return res;
    });
    e.respondWith(caches.match("index.html").then(function (hit) {
      if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
      return net;
    }).catch(function () { return net; }));
    return;
  }
  // 中身の印の名前の絵（a/…）は変わらないので、版をまたいで別の箱に持ち続ける
  if (u.pathname.indexOf("/a/") >= 0) {
    e.respondWith(caches.open(KA).then(function (c) { return c.match(r).then(function (hit) {
      return hit || fetch(r).then(function (res) { if (res && res.ok) c.put(r, res.clone()); return res; });
    }); }));
    return;
  }
  // 字の形（Google Fonts）は、手元に有ればそれを使い、無ければ取って、版をまたぐ箱（KF）に残す
  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.match(r).then(function (hit) {
      return hit || fetch(r).then(function (res) {
        if (res && (res.ok || res.type === "opaque")) { var cp = res.clone(); caches.open(KF).then(function (c) { c.put(r, cp); }); }
        return res;
      });
    }));
    return;
  }
  // ほかの物は、手元に有ればそれを使い、無ければ取って残す
  e.respondWith(caches.match(r).then(function (hit) {
    return hit || fetch(r).then(function (res) {
      if (res && (res.ok || res.type === "opaque")) { var cp = res.clone(); caches.open(V).then(function (c) { c.put(r, cp); }); }
      return res;
    });
  }));
});
