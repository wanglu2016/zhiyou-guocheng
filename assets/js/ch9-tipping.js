/* 第九章：状态是慢过程——双稳、滞后、闪烁、临界减速
   dx = (x − x³ + h) dt + σ dW；h 是“证据的倾斜”，作为慢变量缓慢扫描 */
PD.lab(function () {
  var fig = document.getElementById('lab-tip');
  if (!fig) return;
  var cP = PD.canvas(fig.querySelector('.c-pot'), { aspect: 0.62, minH: 170, maxH: 250 });
  var cH = PD.canvas(fig.querySelector('.c-hys'), { aspect: 0.62, minH: 170, maxH: 250 });
  var cX = PD.canvas(fig.querySelector('.c-x'), { height: 190 });
  var side = fig.querySelector('.lab-side');
  var rnd = PD.rng(41);
  var S = { h: -0.5, sig: 0.18, speed: 0.03, sweep: false, dir: 1 };
  var x = -1.2, flips = 0, lastSide = -1;
  var ema = -1.2, NB = 600, xb = new Float32Array(NB), rb = new Float32Array(NB), vb = new Float32Array(NB), ab = new Float32Array(NB), hd = 0, fl = 0;
  var TR = 1600, th = new Float32Array(TR), tx = new Float32Array(TR), thd = 0, tfl = 0;
  var WIN = 90;

  var g = PD.ui.group(side);
  var sH = PD.ui.slider(g, { label: '证据的倾斜 h', min: -0.6, max: 0.6, step: 0.005, value: S.h, ends: ['偏向甲', '偏向乙'] }, function (v) { S.h = v; });
  PD.ui.slider(g, { label: '噪声', min: 0, max: 0.6, step: 0.01, value: S.sig }, function (v) { S.sig = v; });
  PD.ui.slider(g, { label: '扫描速度', min: 0.005, max: 0.4, step: 0.005, value: S.speed, ends: ['慢', '快'] }, function (v) { S.speed = v; });
  var row = PD.ui.row(side);
  var bSw = PD.ui.button(row, '缓慢扫描', function () {
    S.sweep = !S.sweep; bSw.textContent = S.sweep ? '停止扫描' : '缓慢扫描';
    bSw.classList.toggle('primary', S.sweep);
    if (!anim.running) anim.play();
  }, 'primary');
  PD.ui.button(row, '清空轨迹', function () { fl = 0; tfl = 0; flips = 0; draw(); });
  var ro = PD.ui.readouts(side);
  var rH = ro.add('h');
  var rS = ro.add('当前的解释');
  var rF = ro.add('翻转次数', 'err');

  function step() {
    var dt = 0.01;
    for (var i = 0; i < 6; i++) {
      if (S.sweep) {
        S.h += S.dir * S.speed * dt;
        if (S.h > 0.6) { S.h = 0.6; S.dir = -1; }
        if (S.h < -0.6) { S.h = -0.6; S.dir = 1; }
      }
      x += (x - x * x * x + S.h) * dt + S.sig * Math.sqrt(dt) * rnd.gauss();
      x = PD.clamp(x, -2.2, 2.2);
    }
    var side_ = x > 0 ? 1 : -1;
    if (Math.abs(x) > 0.6 && side_ !== lastSide) { flips++; lastSide = side_; }
    if (S.sweep) sH.set(S.h);
    // 记录：去趋势后的残差，用来算方差与自相关
    xb[hd] = x;
    ema += 0.08 * (x - ema);
    rb[hd] = x - ema;
    var n = Math.min(fl + 1, WIN), v = 0, c1 = 0, mr = 0;
    for (var k = 0; k < n; k++) mr += rb[(hd - k + NB) % NB];
    mr /= n;
    for (var k2 = 0; k2 < n; k2++) {
      var e = rb[(hd - k2 + NB) % NB] - mr;
      v += e * e;
      if (k2 < n - 1) c1 += e * (rb[(hd - k2 - 1 + NB) % NB] - mr);
    }
    vb[hd] = v / n;
    ab[hd] = v > 1e-9 ? c1 / v : 0;
    hd = (hd + 1) % NB; if (fl < NB) fl++;
    th[thd] = S.h; tx[thd] = x; thd = (thd + 1) % TR; if (tfl < TR) tfl++;
  }
  function at(b, i) { return b[(hd - fl + i + NB) % NB]; }

  function draw() {
    // 势能
    var ctx = cP.ctx; PD.clear(cP);
    var box = { x: 10, y: 14, w: cP.w - 20, h: cP.h - 34 };
    function V(z) { return z * z * z * z / 4 - z * z / 2 - S.h * z; }
    var F = PD.frame(ctx, box, [-1.75, 1.75], [-0.9, 1.1]);
    var pts = [];
    for (var i = 0; i <= 160; i++) { var z = -1.75 + (3.5 * i) / 160; pts.push([F.X(z), F.Y(V(z))]); }
    ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y - 6, box.w, box.h + 6); ctx.clip();
    PD.line(ctx, pts, PD.C.ink, 2);
    ctx.restore();
    var bx = F.X(PD.clamp(x, -1.75, 1.75)), by = Math.max(box.y, F.Y(V(x)) - 8);
    ctx.fillStyle = PD.C.prior; ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.fill();
    PD.text(ctx, '解释甲', F.X(-1.1), box.y + box.h + 16, { size: 11.5, color: PD.C.ink2, align: 'center' });
    PD.text(ctx, '解释乙', F.X(1.1), box.y + box.h + 16, { size: 11.5, color: PD.C.ink2, align: 'center' });

    // 滞后环
    ctx = cH.ctx; PD.clear(cH);
    box = { x: 28, y: 10, w: cH.w - 36, h: cH.h - 30 };
    F = PD.frame(ctx, box, [-0.6, 0.6], [-1.8, 1.8], { xlabel: 'h →' });
    PD.vrule(ctx, F.X(0), box.y, box.y + box.h, PD.C.rule, 1, [2, 4]);
    var up = [], mid = [], lo = [];
    for (var j = 0; j <= 200; j++) {
      var z2 = -1.7 + (3.4 * j) / 200, hh = z2 * z2 * z2 - z2;
      if (hh < -0.6 || hh > 0.6) continue;
      var p = [F.X(hh), F.Y(z2)];
      if (z2 < -1 / Math.sqrt(3)) lo.push(p); else if (z2 > 1 / Math.sqrt(3)) up.push(p); else mid.push(p);
    }
    PD.line(ctx, lo, PD.C.muted, 1.5); PD.line(ctx, up, PD.C.muted, 1.5); PD.line(ctx, mid, PD.C.muted, 1.2, [3, 4]);
    for (var q = 1; q < tfl; q++) {
      var i0 = (thd - tfl + q - 1 + TR) % TR, i1 = (thd - tfl + q + TR) % TR;
      ctx.strokeStyle = PD.rgba(PD.C.prior, 0.15 + 0.75 * (q / tfl));
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(F.X(th[i0]), F.Y(tx[i0])); ctx.lineTo(F.X(th[i1]), F.Y(tx[i1])); ctx.stroke();
    }
    ctx.fillStyle = PD.C.prior; ctx.beginPath(); ctx.arc(F.X(S.h), F.Y(x), 4, 0, Math.PI * 2); ctx.fill();

    // 时间序列与预警
    ctx = cX.ctx; PD.clear(cX);
    var top = { x: 34, y: 6, w: cX.w - 44, h: (cX.h - 30) * 0.55 };
    var bot = { x: 34, y: top.y + top.h + 14, w: cX.w - 44, h: (cX.h - 30) * 0.45 };
    F = PD.frame(ctx, top, [0, NB - 1], [-1.9, 1.9]);
    PD.hline(ctx, top.x, top.x + top.w, F.Y(0), PD.C.rule, 1, [2, 4]);
    var off = NB - fl, px = [];
    for (var k = 0; k < fl; k++) px.push([F.X(off + k), F.Y(at(xb, k))]);
    PD.line(ctx, px, PD.C.prior, 1.6);
    PD.text(ctx, '乙', top.x - 8, F.Y(1) + 4, { size: 11, color: PD.C.muted, align: 'right' });
    PD.text(ctx, '甲', top.x - 8, F.Y(-1) + 4, { size: 11, color: PD.C.muted, align: 'right' });
    var G = PD.frame(ctx, bot, [0, NB - 1], [0, 1]);
    var pv = [], pa = [];
    for (var k3 = 0; k3 < fl; k3++) {
      pv.push([G.X(off + k3), G.Y(PD.clamp(at(vb, k3) / 0.03, 0, 1))]);
      pa.push([G.X(off + k3), G.Y(PD.clamp(at(ab, k3), 0, 1))]);
    }
    PD.line(ctx, pv, PD.C.err, 1.6);
    PD.line(ctx, pa, PD.C.int, 1.6);
    PD.text(ctx, '方差', bot.x + 4, bot.y + 10, { size: 11, color: PD.C.err });
    PD.text(ctx, '自相关', bot.x + 36, bot.y + 10, { size: 11, color: PD.C.int });

    rH.set(PD.fmt(S.h));
    rS.set(Math.abs(x) < 0.5 ? '在两者之间' : x < 0 ? '甲' : '乙');
    rF.set(String(flips));
  }
  var anim = PD.animate(fig, function () { step(); draw(); });
  for (var w = 0; w < 200; w++) step();
  flips = 0;
  draw();
  cP.onResize = cH.onResize = cX.onResize = draw;
});
