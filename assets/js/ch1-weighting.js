/* 第一章：精度加权——一次推断的解剖 */
PD.lab(function () {
  var fig = document.getElementById('lab-weight');
  if (!fig) return;
  var c = PD.canvas(fig.querySelector('canvas'), { aspect: 0.5, minH: 280, maxH: 420 });
  var side = fig.querySelector('.lab-side');
  var S = { pp: 2.0, ps: 1.0, mp: -1.0, x: 1.6 };

  var g = PD.ui.group(side);
  var sp = PD.ui.slider(g, { label: '先验精度 π先', min: 0.1, max: 8, step: 0.05, value: S.pp }, function (v) { S.pp = v; draw(); });
  var ss = PD.ui.slider(g, { label: '感觉精度 π感', min: 0.1, max: 8, step: 0.05, value: S.ps }, function (v) { S.ps = v; draw(); });
  var ro = PD.ui.readouts(side);
  var rErr = ro.add('预测误差 ε', 'err');
  var rW = ro.add('证据权重 π感 /(π先+π感)', 'evid');
  var rD = ro.add('修正量 = 权重 × ε', 'prior');
  var rP = ro.add('后验精度 = π先 + π感');
  var row = PD.ui.row(side);
  PD.ui.button(row, '先验精度减半', function () { S.pp = Math.max(0.1, S.pp / 2); sp.set(S.pp); draw(); });
  PD.ui.button(row, '复原', function () { S.pp = 2; S.ps = 1; S.x = 1.6; sp.set(2); ss.set(1); draw(); });

  var XR = [-4.5, 4.5];
  function gauss(x, m, p) { return Math.sqrt(p / (2 * Math.PI)) * Math.exp(-0.5 * p * (x - m) * (x - m)); }

  function draw() {
    var ctx = c.ctx;
    PD.clear(c);
    var pad = { l: 16, r: 16, t: 54, b: 40 };
    var box = { x: pad.l, y: pad.t, w: c.w - pad.l - pad.r, h: c.h - pad.t - pad.b };
    var pq = S.pp + S.ps, mq = (S.pp * S.mp + S.ps * S.x) / pq;
    var ymax = Math.max(gauss(0, 0, pq), 0.5) * 1.08;
    var F = PD.frame(ctx, box, XR, [0, ymax]);
    var w = S.ps / pq, eps = S.x - S.mp;

    // 权重条
    var bw = Math.min(360, box.w), bx = box.x, by = 14;
    ctx.fillStyle = PD.C.prior; ctx.fillRect(bx, by, bw * (1 - w), 10);
    ctx.fillStyle = PD.C.evid; ctx.fillRect(bx + bw * (1 - w), by, bw * w, 10);
    PD.text(ctx, '先验的分量 ' + Math.round((1 - w) * 100) + '%', bx, by + 26, { size: 11.5, color: PD.C.prior });
    PD.text(ctx, '证据的分量 ' + Math.round(w * 100) + '%', bx + bw, by + 26, { size: 11.5, color: PD.C.evid, align: 'right' });

    function curve(m, p, col, lw, fill) {
      var pts = [];
      for (var i = 0; i <= 240; i++) {
        var x = XR[0] + ((XR[1] - XR[0]) * i) / 240;
        pts.push([F.X(x), F.Y(gauss(x, m, p))]);
      }
      if (fill) {
        ctx.beginPath(); ctx.moveTo(pts[0][0], F.Y(0));
        pts.forEach(function (q) { ctx.lineTo(q[0], q[1]); });
        ctx.lineTo(pts[pts.length - 1][0], F.Y(0)); ctx.closePath();
        ctx.fillStyle = PD.rgba(col, 0.12); ctx.fill();
      }
      PD.line(ctx, pts, col, lw);
    }
    var lw = function (p) { return PD.clamp(0.8 + p * 0.75, 0.8, 7); };
    curve(S.mp, S.pp, PD.C.prior, lw(S.pp));
    curve(S.x, S.ps, PD.C.evid, lw(S.ps));
    curve(mq, pq, PD.C.ink, lw(pq), true);

    // 误差与修正
    var yb = F.Y(0) + 14;
    PD.line(ctx, [[F.X(S.mp), yb], [F.X(S.x), yb]], PD.C.err, 2);
    PD.text(ctx, 'ε', (F.X(S.mp) + F.X(S.x)) / 2, yb + 15, { color: PD.C.err, align: 'center', size: 13 });
    var ya = F.Y(gauss(mq, mq, pq)) - 10;
    PD.line(ctx, [[F.X(S.mp), ya], [F.X(mq), ya]], PD.C.ink, 1.5);
    ctx.fillStyle = PD.C.ink; ctx.beginPath();
    var dir = mq >= S.mp ? 1 : -1;
    ctx.moveTo(F.X(mq), ya); ctx.lineTo(F.X(mq) - dir * 7, ya - 4); ctx.lineTo(F.X(mq) - dir * 7, ya + 4); ctx.fill();

    // 标签
    PD.text(ctx, '先验', F.X(S.mp), F.Y(gauss(S.mp, S.mp, S.pp)) - 8, { color: PD.C.prior, align: 'center', size: 12 });
    PD.text(ctx, '输入（拖动）', F.X(S.x), Math.max(box.y + 10, F.Y(gauss(S.x, S.x, S.ps)) - 8), { color: PD.C.evid, align: 'center', size: 12 });
    PD.text(ctx, '后验', F.X(mq) + 8, ya - 8, { color: PD.C.ink, size: 12 });
    // 输入把手
    ctx.fillStyle = PD.C.evid;
    ctx.beginPath(); ctx.arc(F.X(S.x), F.Y(0), 6, 0, Math.PI * 2); ctx.fill();

    rErr.set(PD.fmt(eps));
    rW.set(PD.fmt(w));
    rD.set(PD.fmt(w * eps));
    rP.set(PD.fmt(pq));
    c._F = F;
  }

  var drag = false;
  function setX(e) {
    if (!c._F) return;
    var r = c.canvas.getBoundingClientRect();
    var px = e.clientX - r.left;
    var x = XR[0] + ((px - 16) / (c.w - 32)) * (XR[1] - XR[0]);
    S.x = PD.clamp(x, -4, 4);
    draw();
  }
  c.canvas.style.touchAction = 'pan-y';
  c.canvas.style.cursor = 'ew-resize';
  c.canvas.addEventListener('pointerdown', function (e) { drag = true; c.canvas.setPointerCapture(e.pointerId); setX(e); });
  c.canvas.addEventListener('pointermove', function (e) { if (drag) setX(e); });
  c.canvas.addEventListener('pointerup', function () { drag = false; });
  c.canvas.tabIndex = 0;
  c.canvas.setAttribute('aria-label', '精度加权示意图。用左右方向键移动输入。');
  c.canvas.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { S.x = Math.max(-4, S.x - 0.1); draw(); e.preventDefault(); }
    if (e.key === 'ArrowRight') { S.x = Math.min(4, S.x + 0.1); draw(); e.preventDefault(); }
  });
  c.onResize = draw;
  draw();
  if (document.fonts) document.fonts.ready.then(draw);
});
