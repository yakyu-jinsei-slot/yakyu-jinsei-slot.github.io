/* 野球人生🎰 公開版 Service Worker
   方針：既知の同一オリジン資産だけをキャッシュファースト＋裏側でネットワーク更新する。
   ・index.html の install 取得に失敗したら install 自体を失敗させ、
     旧 SW・旧キャッシュを残す（新版が有効化して旧キャッシュを消す事故防止）。
   ・activate で旧キャッシュを消すのは、新キャッシュに index.html があるときだけ。
   ・未知の同一オリジン GET・Range リクエスト・クロスオリジンは素通し。
   ・caches.match が reject してもネットワークへフォールバックする。
   ・ナビゲーションは正規キー（./index.html）を取得し、オフライン時は
     キャッシュ済み index.html を返す。
   ※ ゲームを更新したら CACHE_NAME のバージョンを上げること（例: yjs-pwa-v4）。 */
var CACHE_NAME = "yjs-pwa-v4";
var CORE_ASSETS = [
  "./index.html",
  "./og-image.png",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png"
];
var KNOWN_PATHS = [
  "/index.html",
  "/og-image.png",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png",
  "/robots.txt",
  "/sitemap.xml"
];

function indexKey() {
  return new URL("./index.html", self.registration.scope).href;
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      /* index.html は必須。失敗したら install を失敗させる */
      var indexReq = new Request("./index.html", { cache: "reload" });
      return fetch(indexReq).then(function (res) {
        if (!res || !res.ok) throw new Error("index.html fetch failed");
        return cache.put("./index.html", res);
      }).then(function () {
        /* その他資産はベストエフォート */
        return Promise.all(CORE_ASSETS.slice(1).map(function (asset) {
          var req = new Request(asset, { cache: "reload" });
          return fetch(req).then(function (res) {
            if (res && res.ok) return cache.put(asset, res);
            return undefined;
          }).catch(function () { return undefined; });
        }));
      });
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(indexKey());
    }).then(function (hasIndex) {
      if (!hasIndex) return undefined; /* 新版本体が無ければ旧キャッシュを消さない */
      return caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key !== CACHE_NAME && key.indexOf("yjs-pwa-") === 0) return caches.delete(key);
          return undefined;
        }));
      });
    }).catch(function () { return undefined; }).then(function () {
      return self.clients.claim();
    })
  );
});

/* 既知資産だけ正規キャッシュキーへ寄せる。未知パスは null（素通し）。 */
function canonicalKey(url) {
  var scopePath = new URL(self.registration.scope).pathname;
  var path = url.pathname;
  if (path === scopePath || path === "/" || /\/index\.html$/.test(path)) {
    return indexKey();
  }
  for (var i = 0; i < KNOWN_PATHS.length; i++) {
    if (path === scopePath.replace(/\/$/, "") + KNOWN_PATHS[i] || path === KNOWN_PATHS[i]) {
      var clean = new URL(url.href);
      clean.search = "";
      clean.hash = "";
      return clean.href;
    }
  }
  return null;
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  if (req.headers && req.headers.get("range")) return; /* Range は素通し */
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  var key = canonicalKey(url);
  if (!key) return; /* 未知の同一オリジン GET はキャッシュしない */

  var isHtml = key === indexKey();
  /* ナビゲーション取得は正規キーで新規リクエスト（元の navigate リクエストは書き換えない） */
  var networkReq = isHtml ? new Request(key, { cache: "no-cache" }) : req;
  var network = fetch(networkReq).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      return caches.open(CACHE_NAME).then(function (cache) {
        return cache.put(key, copy);
      }).then(function () { return res; }, function () { return res; });
    }
    return res;
  });
  event.waitUntil(network.then(function () {}, function () {}));

  event.respondWith(
    caches.match(key).then(function (cached) {
      if (cached) return cached;
      return network;
    }).catch(function () {
      return network;
    }).catch(function () {
      if (req.mode === "navigate") {
        return caches.match(indexKey()).then(function (cached) {
          return cached || Response.error();
        }).catch(function () { return Response.error(); });
      }
      return Response.error();
    })
  );
});
