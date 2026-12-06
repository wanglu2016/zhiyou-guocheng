/* 第二章：三种“不确定”——精度的形态 */
PD.lab(function () {
  var fig = document.getElementById('lab-regime');
  if (!fig) return;
  var cP = PD.canvas(fig.querySelector('.c-prec'), { height: 150 });
  var cO = PD.canvas(fig.querySelector('.c-out'), { height: 110 });
  var cV = PD.canvas(fig.querySelector('.c-val'), { height: 80 });
  var side = fig.querySelector('.lab-side');
  var rnd = PD.rng(11);

  var PRE = {
    high: { m: Math.log(6), A: 0.1, om: 0.6, ps: 1.2, label: '稳态高精度' },
    low: { m: Math.log(0.45), A: 0.1, om: 0.6, ps: 0.35, label: '稳态低精度' },
    vol: { m: Math.log(0.45), A: 0.1, om: 0.6, ps: 3.0, label: '相信世界多变' },
    osc: { m: Math.log(1.6), A: 1.7, om: 1.4, ps: 1.2, label: '高振幅振荡' }
  };
  var P = Object.assign({}, PRE.osc);
  var N = 520;
  var bp = new Float32Array(N), bs = new Float32Array(N), bw = new Float32Array(N), bv = new Float32Array(N);
  var head = 0, filled = 0;
  var z = P.m, phi = 0, lastLog = null, vEma = 0;

  var seg = PD.ui.seg(side, [
    { v: 'high', label: '稳态高' }, { v: 'low', label: '稳态低' },
    { v: 'vol', label: '相信多变' }, { v: 'osc', label: '振荡' }
  ], 'osc', function (v) { apply(PRE[v]); }, '预设');
  var g = PD.ui.group(side);
  var sM = PD.ui.slider(g, { label: '平均先验精度', min: Math.log(0.15), max: Math.log(12), step: 0.01, value: P.m, fmt: function (v) { return Math.exp(v).toFixed(2); } }, function (v) { P.m = v; });
  var sA = PD.ui.slider(g, { label: '振幅', min: 0, max: 2.5, step: 0.01, value: P.A }, function (v) { P.A = v; });
  var sO = PD.ui.slider(g, { label: '振荡速度', min: 0.2, max: 4, step: 0.05, value: P.om }, function (v) { P.om = v; });
  var sS = PD.ui.slider(g, { label: '感觉精度', min: 0.1, max: 5, step: 0.05, value: P.ps }, function (v) { P.ps = v; });
  var ro = PD.ui.readouts(side);
  var rStd = ro.add('回答的离散度');
  var rTot = ro.add('总精度（投入程度）', 'prior');
  var rPull = ro.add('拉扯感（负效价累积）', 'err');
  var rLab = ro.add('大致的主观描述');
  var row = PD.ui.row(side);
  var anim;

  function apply(p) {
    P.m = p.m; P.A = p.A; P.om = p.om; P.ps = p.ps;
    sM.set(p.m); sA.set(p.A); sO.set(p.om); sS.set(p.ps);
  }

  function step() {
    var dt = 0.05;
    phi += P.om * dt * (1 + 0.5 * rnd.gauss()) + 0.45 * rnd.gauss() * Math.sqrt(dt);
    var target = P.m + P.A * Math.tanh(2.5 * Math.sin(phi));
    z += 1.8 * (target - z) * dt + 0.12 * rnd.gauss() * Math.sqrt(dt) * 3;
    var pp = Math.exp(z), ps = P.ps * Math.exp(0.05 * rnd.gauss());
    var w = ps / (pp + ps);
    var L = Math.log(pp + ps);
    var v = lastLog == null ? 0 : (L - lastLog) / dt;
    lastLog = L;
    vEma += 0.25 * (v - vEma);
    bp[head] = pp; bs[head] = ps; bw[head] = w; bv[head] = vEma;
    head = (head + 1) % N; if (filled < N) filled++;
  }
  function at(buf, i) { return buf[(head - filled + i + N) % N]; }

  function draw() {
    var n = filled;
    // 精度
    var ctx = cP.ctx; PD.clear(cP);
    var box = { x: 34, y: 8, w: cP.w - 42, h: cP.h - 22 };
    var F = PD.frame(ctx, box, [0, N - 1], [Math.log(0.12), Math.log(16)]);
    [0.2, 1, 5].forEach(function (t) {
      var y = F.Y(Math.log(t));
      PD.hline(ctx, box.x, box.x + box.w, y, PD.C.rule, 1, [2, 4]);
      PD.text(ctx, String(t), box.x - 6, y + 4, { align: 'right', size: 10.5, color: PD.C.muted });
    });
    var off = N - n;
    var ptsS = [], ptsP = [];
    for (var i = 0; i < n; i++) {
      ptsS.push([F.X(off + i), F.Y(Math.log(at(bs, i)))]);
      ptsP.push([F.X(off + i), F.Y(Math.log(at(bp, i)))]);
    }
    PD.line(ctx, ptsS, PD.C.evid, 1.5, null, 0.8);
    PD.vline(ctx, ptsP, function (k) { return PD.clamp(0.6 + at(bp, k) * 0.55, 0.6, 6.5); }, PD.C.prior);

    // 回答
    ctx = cO.ctx; PD.clear(cO);
    box = { x: 34, y: 6, w: cO.w - 42, h: cO.h - 18 };
    F = PD.frame(ctx, box, [0, N - 1], [0, 1]);
    [0, 0.5, 1].forEach(function (t) {
      PD.text(ctx, t === 0.5 ? '½' : String(t), box.x - 6, F.Y(t) + 4, { align: 'right', size: 10.5, color: PD.C.muted });
    });
    ctx.fillStyle = PD.C.ink;
    for (var j = 0; j < n; j += 2) {
      var a = 0.25 + 0.75 * (j / n);
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.arc(F.X(off + j), F.Y(at(bw, j)), 1.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 效价
    ctx = cV.ctx; PD.clear(cV);
    box = { x: 34, y: 4, w: cV.w - 42, h: cV.h - 10 };
    var vmax = 3;
    F = PD.frame(ctx, box, [0, N - 1], [-vmax, vmax]);
    PD.hline(ctx, box.x, box.x + box.w, F.Y(0), PD.C.rule, 1);
    var bwid = Math.max(1, box.w / N);
    for (var k = 0; k < n; k++) {
      var v = PD.clamp(at(bv, k), -vmax, vmax);
      ctx.fillStyle = v < 0 ? PD.C.err : PD.C.evid;
      var y0 = F.Y(0), y1 = F.Y(v);
      ctx.fillRect(F.X(off + k), Math.min(y0, y1), bwid, Math.abs(y1 - y0));
    }
    PD.text(ctx, '+', box.x - 6, box.y + 10, { align: 'right', size: 11, color: PD.C.muted });
    PD.text(ctx, '−', box.x - 6, box.y + box.h, { align: 'right', size: 11, color: PD.C.muted });

    // 读数（最近 300 步）
    var m = Math.min(n, 300), s = 0, s2 = 0, tot = 0, pull = 0;
    for (var q = n - m; q < n; q++) {
      var w = at(bw, q); s += w; s2 += w * w;
      tot += at(bp, q) + at(bs, q);
      pull += Math.max(0, -at(bv, q));
    }
    var mean = s / m, sd = Math.sqrt(Math.max(0, s2 / m - mean * mean));
    tot /= m; pull = (pull / m) * 100;
    rStd.set(sd.toFixed(3));
    rTot.set(tot.toFixed(2));
    rPull.set(pull.toFixed(1));
    var lab;
    if (sd > 0.09) lab = '拉扯，想不清';
    else if (tot < 1.4) lab = '模糊，懒得想';
    else if (mean > 0.6) lab = '警觉，学得快';
    else lab = '稳定，不被注意';
    rLab.set(lab);
  }

  anim = PD.animate(fig, function () { step(); step(); draw(); });
  PD.ui.playBtn(row, anim);
  PD.ui.button(row, '清空轨迹', function () { filled = 0; draw(); });
  for (var i = 0; i < N; i++) step();
  draw();
  cP.onResize = cO.onResize = cV.onResize = draw;
});
