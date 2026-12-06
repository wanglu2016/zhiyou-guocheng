/* 第五章：崩塌与重分配——多速率、守恒说 vs 相对精度、γ 与习惯 */
PD.lab(function () {
  /* ---------- A. 三个层级，三种速度 ---------- */
  (function () {
    var fig = document.getElementById('lab-collapse');
    if (!fig) return;
    var c = PD.canvas(fig.querySelector('.c-col'), { aspect: 0.42, minH: 240, maxH: 340 });
    var side = fig.querySelector('.lab-side');
    var S = { core: false, tMid: 40, tCore: 400 };
    var g = PD.ui.group(side);
    PD.ui.check(g, '事件触及了自我结构的核心支撑', S.core, function (v) { S.core = v; draw(); });
    PD.ui.slider(g, { label: '中层（关系形象）的时间常数', min: 8, max: 150, step: 1, value: S.tMid, fmt: function (v) { return v + ' 天'; } }, function (v) { S.tMid = v; draw(); });
    PD.ui.slider(g, { label: '深层（自我结构）的时间常数', min: 80, max: 1200, step: 10, value: S.tCore, fmt: function (v) { return v + ' 天'; } }, function (v) { S.tCore = v; draw(); });
    var ro = PD.ui.readouts(side);
    var rA = ro.add('调整期的误差总量', 'err');
    var rH = ro.add('误差回落到峰值一半');

    var LV = [
      { n: '具体计划', tau: 4, T: 0.15 },
      { n: '关系的整体形象', tau: 40, T: 0.38 },
      { n: '自我结构', tau: 400, T: 0.55 }
    ];
    var DMAX = 730;
    function X(F, t) { return F.box.x + (Math.log(1 + t) / Math.log(1 + DMAX)) * F.box.w; }
    function draw() {
      var ctx = c.ctx; PD.clear(c);
      var box = { x: 40, y: 18, w: c.w - 150, h: c.h - 46 };
      var F = PD.frame(ctx, box, [0, 1], [0, 1.05]);
      F.box = box;
      [[1, '1 天'], [7, '1 周'], [30, '1 个月'], [90, '3 个月'], [365, '1 年'], [730, '2 年']].forEach(function (tk) {
        var x = X(F, tk[0]);
        PD.vrule(ctx, x, box.y, box.y + box.h, PD.C.rule, 1, [2, 4]);
        PD.text(ctx, tk[1], x, box.y + box.h + 15, { size: 10.5, color: PD.C.muted, align: 'center' });
      });
      PD.text(ctx, '精度', box.x - 8, box.y + 4, { size: 10.5, color: PD.C.muted, align: 'right' });
      LV[1].tau = S.tMid; LV[2].tau = S.tCore;
      var coreT = S.core ? LV[2].T : 1;
      function p(i, t) {
        var T = i === 2 ? coreT : LV[i].T;
        return T + (1 - T) * Math.exp(-t / LV[i].tau);
      }
      function prog(i, t) { var T = i === 2 ? coreT : LV[i].T; return T >= 1 ? 1 : (1 - p(i, t)) / (1 - T); }
      var mis = [], area = 0, peak = 0, peakT = 0;
      var N = 400;
      for (var k = 0; k <= N; k++) {
        var t = Math.exp((k / N) * Math.log(1 + DMAX)) - 1;
        var m12 = Math.abs(p(0, t) - (1 - prog(1, t) * (1 - LV[0].T)));
        var m23 = S.core ? Math.abs(p(1, t) - (1 - prog(2, t) * (1 - LV[1].T))) : 0;
        var m = m12 + m23;
        mis.push([t, m]);
        if (m > peak) { peak = m; peakT = t; }
      }
      for (var d = 0; d < DMAX; d++) {
        var m12b = Math.abs(p(0, d) - (1 - prog(1, d) * (1 - LV[0].T)));
        var m23b = S.core ? Math.abs(p(1, d) - (1 - prog(2, d) * (1 - LV[1].T))) : 0;
        area += m12b + m23b;
      }
      var half = null;
      for (var q = 0; q < mis.length; q++) if (mis[q][0] > peakT && mis[q][1] < peak / 2) { half = mis[q][0]; break; }
      // 误差
      var pm = mis.map(function (z) { return [X(F, z[0]), F.Y(z[1])]; });
      ctx.beginPath(); ctx.moveTo(pm[0][0], F.Y(0));
      pm.forEach(function (z) { ctx.lineTo(z[0], z[1]); });
      ctx.lineTo(pm[pm.length - 1][0], F.Y(0)); ctx.closePath();
      ctx.fillStyle = PD.rgba(PD.C.err, 0.12); ctx.fill();
      PD.line(ctx, pm, PD.C.err, 2);
      // 层级
      for (var i = 0; i < 3; i++) {
        var pts = [];
        for (var k2 = 0; k2 <= N; k2++) {
          var t2 = Math.exp((k2 / N) * Math.log(1 + DMAX)) - 1;
          pts.push([X(F, t2), F.Y(p(i, t2))]);
        }
        var vals = pts.map(function (z) { return z; });
        PD.vline(ctx, vals, function (j) { return 1 + 4 * (1 - (vals[j][1] - box.y) / box.h); }, PD.C.prior, i === 2 && !S.core ? 0.5 : 1);
        var endY = pts[pts.length - 1][1];
        PD.text(ctx, LV[i].n, box.x + box.w + 8, endY + 4 + (i === 1 ? 0 : 0), { size: 11.5, color: PD.C.prior });
      }
      PD.text(ctx, '层间不一致', X(F, peakT) + 6, F.Y(peak) - 6, { size: 11.5, color: PD.C.err });
      rA.set(area.toFixed(1));
      rH.set(half == null ? '两年内未回落' : (half < 30 ? Math.round(half) + ' 天' : (half / 30).toFixed(1) + ' 个月'));
    }
    c.onResize = draw;
    draw();
    if (document.fonts) document.fonts.ready.then(draw);
  })();

  /* ---------- B. 守恒说 vs 相对精度 ---------- */
  (function () {
    var fig = document.getElementById('lab-budget');
    if (!fig) return;
    var c1 = PD.canvas(fig.querySelector('.c-b1'), { aspect: 0.9, minH: 200, maxH: 330 });
    var c2 = PD.canvas(fig.querySelector('.c-b2'), { aspect: 0.9, minH: 200, maxH: 330 });
    var side = fig.querySelector('.lab-side');
    var DOM = ['她的消息', '傍晚', '周末计划', '那家餐馆', '工作邮件', '街上的噪音', '同事的语气', '新闻', '身体的疼', '天气', '陌生人的眼神', '账单', '朋友的玩笑', '气味', '电话铃', '睡眠'];
    var REL = 4, m = 0.7;
    PD.ui.slider(side, { label: '崩塌程度', min: 0, max: 1, step: 0.01, value: m }, function (v) { m = v; draw(); });
    var ro = PD.ui.readouts(side);
    var r1a = ro.add('守恒说：相关领域', 'err');
    var r1b = ro.add('守恒说：无关领域', 'err');
    var r2a = ro.add('相对精度：相关领域', 'evid');
    var r2b = ro.add('相对精度：无关领域', 'evid');
    PD.mk('p', 'ctl-title', side, '数字是敏感性相对于崩塌前的变化。');

    function weights(model) {
      var pp = DOM.map(function (_, i) { return i < REL ? 4 : 3; });
      var base = pp.map(function (p) { return 1 / (p + 1); });
      var released = 0;
      var pp2 = pp.map(function (p, i) { if (i < REL) { released += p * 0.9 * m; return p * (1 - 0.9 * m); } return p; });
      var ps = model === 'cons' ? 1 + released / DOM.length : 1;
      var w = pp2.map(function (p) { return ps / (p + ps); });
      return { w: w, base: base };
    }
    function grid(c, model) {
      var ctx = c.ctx; PD.clear(c);
      var R = weights(model), cols = 4, gap = 5;
      var gw = (c.w - gap * (cols - 1)) / cols, gh = (c.h - gap * 3) / 4;
      for (var i = 0; i < DOM.length; i++) {
        var x = (i % cols) * (gw + gap), y = Math.floor(i / cols) * (gh + gap);
        ctx.fillStyle = PD.C.paper; ctx.fillRect(x, y, gw, gh);
        ctx.fillStyle = PD.rgba(PD.C.evid, PD.clamp(R.w[i] * 1.6, 0.05, 1));
        ctx.fillRect(x, y, gw, gh);
        if (R.w[i] - R.base[i] > 0.04) { ctx.strokeStyle = PD.C.err; ctx.lineWidth = 2.5; ctx.strokeRect(x + 1.5, y + 1.5, gw - 3, gh - 3); }
        var dark = R.w[i] * 1.6 > 0.55;
        var fs = gw < 70 ? 10.5 : 12;
        PD.text(ctx, DOM[i], x + 6, y + 16, { size: fs, color: dark ? '#fff' : PD.C.ink });
        if (i < REL) { ctx.fillStyle = dark ? '#fff' : PD.C.ink; ctx.fillRect(x + 6, y + 20, Math.min(gw - 12, ctx.measureText(DOM[i]).width), 1.5); }
        PD.text(ctx, R.w[i].toFixed(2), x + gw - 6, y + gh - 6, { size: 10.5, color: dark ? '#fff' : PD.C.ink2, align: 'right' });
      }
      var da = 0, db = 0;
      for (var j = 0; j < DOM.length; j++) { var dlt = R.w[j] - R.base[j]; if (j < REL) da += dlt; else db += dlt; }
      return [da / REL, db / (DOM.length - REL)];
    }
    function sgn(x) { return (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(3); }
    function draw() {
      var a = grid(c1, 'cons'), b = grid(c2, 'rel');
      r1a.set(sgn(a[0])); r1b.set(sgn(a[1])); r2a.set(sgn(b[0])); r2b.set(sgn(b[1]));
    }
    c1.onResize = c2.onResize = draw;
    draw();
    if (document.fonts) document.fonts.ready.then(draw);
  })();

  /* ---------- C. γ 与习惯 ---------- */
  (function () {
    var fig = document.getElementById('lab-habit');
    if (!fig) return;
    var c = PD.canvas(fig.querySelector('.c-h'), { height: 230 });
    var side = fig.querySelector('.lab-side');
    var POL = [
      { n: '刷手机', E: 0.36, G: 2.0, hab: true },
      { n: '喝一杯', E: 0.26, G: 2.4, hab: true },
      { n: '给朋友打电话', E: 0.08, G: 0.7 },
      { n: '出门走走', E: 0.12, G: 0.95 },
      { n: '把发生的事写下来', E: 0.05, G: 0.85 }
    ];
    var gamma = 3;
    var sl = PD.ui.slider(side, { label: 'γ：对自己行动模型的信心', min: 0, max: 6, step: 0.05, value: gamma, ends: ['低', '高'] }, function (v) { gamma = v; draw(); });
    var ro = PD.ui.readouts(side);
    var rH = ro.add('选中习惯性行动的概率', 'err');
    var row = PD.ui.row(side);
    PD.ui.button(row, '崩塌：γ 降到 0.5', function () { sl.set(0.5, true); });
    PD.ui.button(row, '平常：γ = 3', function () { sl.set(3, true); });

    function draw() {
      var ctx = c.ctx; PD.clear(c);
      var Es = POL.reduce(function (s, p) { return s + p.E; }, 0);
      var logits = POL.map(function (p) { return Math.log(p.E / Es) - gamma * p.G; });
      var mx = Math.max.apply(null, logits);
      var ex = logits.map(function (l) { return Math.exp(l - mx); });
      var Z = ex.reduce(function (a, b) { return a + b; }, 0);
      var P = ex.map(function (e) { return e / Z; });
      var lw = Math.min(150, c.w * 0.36), bx = lw + 10, bwMax = c.w - bx - 50;
      var rowH = (c.h - 10) / POL.length;
      var habit = 0;
      POL.forEach(function (p, i) {
        var y = 6 + i * rowH, h = Math.min(24, rowH - 12);
        PD.text(ctx, p.n, lw, y + h / 2 + 4, { size: 13, color: PD.C.ink, align: 'right' });
        ctx.fillStyle = PD.C.paper; ctx.fillRect(bx, y, bwMax, h);
        ctx.fillStyle = p.hab ? PD.C.err : PD.C.prior;
        ctx.fillRect(bx, y, bwMax * P[i], h);
        var ex0 = bx + bwMax * (p.E / Es);
        PD.vrule(ctx, ex0, y - 3, y + h + 3, PD.C.ink, 1.5);
        PD.text(ctx, Math.round(P[i] * 100) + '%', bx + bwMax * P[i] + 6, y + h / 2 + 4, { size: 12, color: PD.C.ink2 });
        if (p.hab) habit += P[i];
      });
      rH.set(Math.round(habit * 100) + '%');
    }
    c.onResize = draw;
    draw();
    if (document.fonts) document.fonts.ready.then(draw);
  })();
});
