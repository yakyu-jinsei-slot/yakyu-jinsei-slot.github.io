/* 野球人生🎰 公開版 Service Worker
   方針：同一オリジンの GET（ページ・マニフェスト・アイコン・og-image）だけを
   キャッシュファースト＋裏側でネットワーク更新する。クロスオリジンには触らない。
   ・裏側更新は event.waitUntil() で延命し、途中で打ち切られないようにする。
   ・"./" と "./index.html"、クエリ付きURLは正規キーに寄せて二重管理しない。
   ・install は資産ごとに個別キャッシュし、1件失敗しても SW 自体は有効化する。
   ・install/裏側更新の取得は HTTP キャッシュを経由しない（古い index を取り込まない）。
   ・activate で消すのは自ゲームの旧キャッシュ（yjs-pwa- 接頭辞）だけ。
     他ゲームのキャッシュには触らない。
   ※ ゲームを更新したら CACHE_NAME のバージョンを上げること（例: yjs-pwa-v2）。 */
var CACHE_NAME = "yjs-pwa-v1";
var CORE_ASSETS = [
  "./index.html",
  "./og-image.png",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(CORE_ASSETS.map(function (asset) {
        var req = new Request(asset, { cache: "reload" });
        return fetch(req).then(function (res) {
          if (res && res.ok) return cache.put(asset, res);
          return undefined;
        }).catch(function () { return undefined; }); /* 1件失敗しても install を失敗させない */
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE_NAME && key.indexOf("yjs-pwa-") === 0) return caches.delete(key);
        return undefined;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

/* 同一オリジンURLを正規キャッシュキーへ寄せる。
   ルート / index.html / クエリ付きはすべて ./index.html として扱う。 */
function canonicalKey(url) {
  var path = url.pathname;
  if (path === "/" || /\/$/.test(path) || /\/index\.html$/.test(path)) {
    return new URL("./index.html", self.registration.scope).href;
  }
  var clean = new URL(url.href);
  clean.search = "";
  clean.hash = "";
  return clean.href;
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; /* クロスオリジンは素通し */

  var key = canonicalKey(url);
  var isHtml = /\.html$/.test(new URL(key).pathname);
  /* 裏側更新: HTMLは HTTP キャッシュを再検証し、古い版を取り込まない */
  var network = fetch(req, isHtml ? { cache: "no-cache" } : undefined).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      return caches.open(CACHE_NAME).then(function (cache) {
        return cache.put(key, copy);
      }).then(function () { return res; }, function () { return res; });
    }
    return res;
  });
  /* respondWith の解決後も裏側 fetch/put が打ち切られないよう延命する */
  event.waitUntil(network.then(function () {}, function () {}));

  event.respondWith(
    caches.match(key).then(function (cached) {
      if (cached) return cached; /* キャッシュ即返し、裏で network が更新する */
      return network.catch(function () {
        /* オフラインで未キャッシュ: ナビゲーションは本体へ寄せる */
        if (req.mode === "navigate") return caches.match(new URL("./index.html", self.registration.scope).href);
        return Response.error();
      });
    })
  );
});
