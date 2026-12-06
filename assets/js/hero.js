/* 开篇：一条看起来静止的线，其实是持续的重新确认 */
PD.lab(function () {
  var root = document.getElementById('hero');
  if (!root) return;
  var cv = root.querySelector('canvas');
  var ctx = cv.getContext('2d');
  var W = 0, H = 0, dpr = 1;
  var rnd = PD.rng(7);
  var M = 96; // 信念曲线的采样点数
  var mu = new Float32Array(M), acc = new Float32Array(M), cnt = new Float32Array(M);
  var N, px, py, pv;
  var k = 3.2; // 确认强度
  var confirming = true;
  var sigma = 10, beta = 0.35;
  var pointer = null;

  function baseY(x) { return H * 0.66 + H * 0.035 * Math.sin((x / W) * Math.PI * 1.6 + 0.6); }
  function muAt(x) {
    var f = PD.clamp((x / W) * (M - 1), 0, M - 1), i = Math.floor(f), t = f - i;
    return i >= M - 1 ? mu[M - 1] : mu[i] * (1 - t) + mu[i + 1] * t;
  }
  function init() {
    var r = cv.getBoundingClientRect();
    W = Math.max(320, r.width); H = Math.max(360, r.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (var j = 0; j < M; j++) mu[j] = baseY((j / (M - 1)) * W);
    N = Math.round(Math.min(1800, W * 1.15));
    px = new Float32Array(N); py = new Float32Array(N); pv = new Float32Array(N);
    for (var i = 0; i < N; i++) {
      px[i] = rnd() * W;
      py[i] = muAt(px[i]) + rnd.gauss() * 3;
      pv[i] = 55 + rnd() * 50;
    }
  }

  var meter = root.querySelector('.meter');
  var btn = root.querySelector('.toggle-confirm');
  btn.addEventListener('click', function () {
    confirming = !confirming;
    btn.textContent = confirming ? '停止确认' : '恢复确认';
    btn.classList.toggle('primary', !confirming);
    if (!anim.running) anim.play();
  });
  var resetB = root.querySelector('.reset-line');
  resetB.addEventListener('click', function () {
    confirming = true; btn.textContent = '停止确认'; btn.classList.remove('primary');
    init(); draw();
  });

  function pos(e) {
    var r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  cv.addEventListener('pointermove', function (e) { pointer = pos(e); });
  cv.addEventListener('pointerdown', function (e) { pointer = pos(e); });
  cv.addEventListener('pointerleave', function () { pointer = null; });
  cv.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') pointer = null; });

  function step(dt) {
    var kk = confirming ? k : 0;
    var sq = sigma * Math.sqrt(dt);
    acc.fill(0); cnt.fill(0);
    var leftVar = 0, leftN = 0;
    for (var i = 0; i < N; i++) {
      var x = px[i] + pv[i] * dt;
      var m = muAt(x);
      var y = py[i] + -kk * (py[i] - m) * dt + sq * rnd.gauss();
      if (pointer) {
        var dx = x - pointer.x, dy = y - pointer.y, d = Math.sqrt(dx * dx + dy * dy), R = 80;
        if (d < R) y += (dy >= 0 ? 1 : -1) * 520 * dt * (1 - d / R);
      }
      if (x > W) {
        x -= W;
        var spread = Math.sqrt(Math.max(4, curVar));
        y = muAt(0) + rnd.gauss() * spread;
      }
      px[i] = x; py[i] = y;
      var j = Math.round((x / W) * (M - 1));
      acc[j] += y; cnt[j]++;
    }
    // 信念曲线由运行本身维持：它是近处运行的慢平均
    for (var j2 = 0; j2 < M; j2++) {
      if (cnt[j2] > 0) mu[j2] += beta * dt * (acc[j2] / cnt[j2] - mu[j2]);
    }
    // 轻微平滑，避免锯齿
    for (var s = 1; s < M - 1; s++) mu[s] = 0.25 * mu[s - 1] + 0.5 * mu[s] + 0.25 * mu[s + 1];
    // 精度：运行相对于信念曲线的方差的倒数
    var v = 0;
    for (var q = 0; q < N; q += 3) { var e = py[q] - muAt(px[q]); v += e * e; }
    curVar = v / Math.ceil(N / 3);
  }
  var curVar = 9;

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // 信念曲线（细）
    ctx.strokeStyle = PD.rgba(PD.C.prior, 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var j = 0; j < M; j++) {
      var x = (j / (M - 1)) * W;
      j ? ctx.lineTo(x, mu[j]) : ctx.moveTo(x, mu[j]);
    }
    ctx.stroke();
    // 运行（点）
    ctx.fillStyle = PD.C.ink;
    var sz = 1.6;
    for (var i = 0; i < N; i++) {
      var e = Math.abs(py[i] - muAt(px[i]));
      ctx.globalAlpha = 0.25 + 0.5 * Math.exp(-e / 30);
      ctx.fillRect(px[i] - sz / 2, py[i] - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;
    var prec = 100 / Math.max(1, curVar);
    meter.textContent = '精度 ' + prec.toFixed(1) + (confirming ? '　确认中' : '　已停止确认');
  }

  var anim = PD.animate(root, function (dt) { step(dt); draw(); });
  function warm() { for (var i = 0; i < 40; i++) step(0.03); draw(); }
  init(); warm();
  var lastW = W;
  window.addEventListener('resize', function () {
    var r = cv.getBoundingClientRect();
    if (Math.abs(r.width - lastW) > 40) { init(); warm(); lastW = W; }
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
});
