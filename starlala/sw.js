/* 자동으로 만든 파일이에요 (make_pwa.py). 버전: 1.10.0-20261227063757 */
var SHELL = "stl-shell", VOICE = "stl-voice", WAIT = 3000;
var CORE = ["./", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(SHELL).then(function (c) {
    return c.addAll(CORE.map(function (u) { return new Request(u, { cache: "reload" }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });

/* 새것 먼저: 서버에 물어보고, 3초 안에 안 오거나 끊기면 저장해 둔 것. 늦게 와도 저장은 해 둬요. */
function fresh(e, key) {
  var net = fetch(e.request.mode === "navigate" ? new Request(key, { cache: "no-cache" }) : new Request(e.request, { cache: "no-cache" }))
    .then(function (r) {
      if (r.status !== 200 || r.redirected) return r;
      var copy = r.clone();
      return caches.open(SHELL).then(function (c) { return c.put(key, copy); }).then(function () { return r; }, function () { return r; });
    });
  e.waitUntil(net.catch(function () {}));
  return caches.open(SHELL).then(function (c) { return c.match(key); }).then(function (old) {
    if (!old) return net;
    var slow = new Promise(function (ok) { setTimeout(function () { ok(old); }, WAIT); });
    return Promise.race([net.then(function (r) { return r.status === 200 ? r : old; }, function () { return old; }), slow]);
  });
}
/* 소리: 이름이 내용마다 달라서 한 번 받으면 계속 써요. */
function voice(req) {
  return caches.open(VOICE).then(function (c) {
    return c.match(req.url).then(function (hit) {
      return hit || fetch(req.url).then(function (r) {
        if (r.status !== 200) return r;
        return c.put(req.url, r.clone()).then(function () { return r; }, function () { return r; });
      });
    });
  }).then(function (r) {
    var m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range") || "");
    if (!m || r.status !== 200) return r;
    return r.arrayBuffer().then(function (b) {
      var a = +m[1], z = m[2] ? Math.min(+m[2], b.byteLength - 1) : b.byteLength - 1;
      if (a > z) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + b.byteLength } });
      return new Response(b.slice(a, z + 1), { status: 206, headers: { "Content-Type": "audio/mpeg", "Accept-Ranges": "bytes",
        "Content-Length": String(z - a + 1), "Content-Range": "bytes " + a + "-" + z + "/" + b.byteLength } });
    });
  });
}
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url), base = new URL("./", self.location.href);
  if (e.request.method !== "GET" || u.origin !== base.origin || u.pathname.indexOf(base.pathname) !== 0) return;
  var p = u.pathname.slice(base.pathname.length);
  if (p === "version.json" || p === "sw.js" || /^app\//.test(p) || /\.apk$/.test(p)) return;
  if (/^voice\/.+\.mp3$/.test(p)) { e.respondWith(voice(e.request)); return; }
  if (p === "" || p === "index.html") { e.respondWith(fresh(e, base.href)); return; }
  e.respondWith(fresh(e, u.origin + u.pathname));
});
