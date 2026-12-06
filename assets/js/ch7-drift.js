/* 第七章：偏好的漂移——核心结构与运行输出
   偏好先验被看作“什么有价值”的预测模型：它只沿着默认采样清单里的维度学习。
   清单不变时，它已经和经验一致，于是稳定；清单扩展后，新维度开始被学习，核心慢慢漂移。 */
PD.lab(function () {
  var fig = document.getElementById('lab-drift');
  if (!fig) return;
  var NAMES = ['安全', '成就', '亲密', '安宁', '公正', '自由', '美', '新奇'];
  var P0 = [0.22, 0.2, 0.18, 0.12, 0.1, 0.07, 0.06, 0.05];
  var Vr = [0.22, 0.2, 0.18, 0.12, 0.1, 0.17, 0.15, 0.13];
  var vs = Vr.reduce(function (a, b) { return a + b; }, 0);
  var V = Vr.map(function (x) { return x / vs; }); // 潜在的“经验价值”，只能沿被采样的维度学到
  var S0 = [1, 1, 1, 1, 1, 0, 0, 0];
  var DIL = [
    ['稳定的工作', '去远方的机会', [0.85, 0.55, 0.6, 0.7, 0.5, 0.2, 0.3, 0.1], [0.35, 0.6, 0.45, 0.4, 0.5, 0.9, 0.7, 0.95]],
    ['留在熟悉的城市', '搬到海边小城', [0.72, 0.6, 0.72, 0.5, 0.5, 0.3, 0.3, 0.2], [0.55, 0.4, 0.45, 0.85, 0.5, 0.7, 0.9, 0.7]],
    ['加班争取升职', '周末学画画', [0.6, 0.9, 0.3, 0.3, 0.5, 0.3, 0.2, 0.3], [0.5, 0.35, 0.45, 0.75, 0.5, 0.6, 0.95, 0.7]],
    ['和老朋友过节', '一个人去旅行', [0.7, 0.4, 0.95, 0.6, 0.5, 0.4, 0.4, 0.2], [0.5, 0.4, 0.2, 0.65, 0.5, 0.95, 0.8, 0.95]],
    ['买实用的车', '买一张演出季票', [0.72, 0.55, 0.5, 0.5, 0.5, 0.45, 0.2, 0.2], [0.45, 0.4, 0.6, 0.55, 0.5, 0.4, 0.95, 0.75]],
    ['读工作相关的书', '读一本诗集', [0.55, 0.85, 0.3, 0.4, 0.55, 0.3, 0.3, 0.3], [0.4, 0.3, 0.45, 0.7, 0.5, 0.5, 0.95, 0.6]]
  ];
  var rnd = PD.rng(31);
  // 一组随机测试情境，用于计算一致率
  var TEST = [];
  for (var i = 0; i < 80; i++) {
    var a = [], b = [];
    for (var d = 0; d < 8; d++) { a.push(rnd()); b.push(rnd()); }
    TEST.push([a, b]);
  }
  function score(P, S, o) { var s = 0; for (var d = 0; d < 8; d++) s += S[d] * P[d] * o[d]; return s; }
  function choose(P, S, a, b) { return score(P, S, a) >= score(P, S, b) ? 0 : 1; }
  var base = TEST.map(function (t) { return choose(P0, S0, t[0], t[1]); });
  var baseD = DIL.map(function (t) { return choose(P0, S0, t[2], t[3]); });
  function cos(x, y) { var a = 0, b = 0, c = 0; for (var i = 0; i < x.length; i++) { a += x[i] * y[i]; b += x[i] * x[i]; c += y[i] * y[i]; } return a / Math.sqrt(b * c); }

  var P, S, hist, steps;
  var EPS = 0.0005;
  function reset() { P = P0.slice(); S = S0.slice(); hist = []; steps = 0; record(); }
  function agree() { var n = 0; TEST.forEach(function (t, i) { if (choose(P, S, t[0], t[1]) === base[i]) n++; }); return n / TEST.length; }
  function record() { hist.push([cos(P, P0), agree()]); if (hist.length > 700) hist.shift(); }
  function step() {
    var a = [], b = [];
    for (var d = 0; d < 8; d++) { a.push(rnd()); b.push(rnd()); }
    var o = choose(P, S, a, b) === 0 ? a : b;
    var mP = 0, mV = 0;
    for (var d2 = 0; d2 < 8; d2++) if (S[d2]) { mP += P[d2]; mV += V[d2]; }
    var k = mP / mV;
    for (var d3 = 0; d3 < 8; d3++) if (S[d3]) P[d3] += EPS * o[d3] * (k * V[d3] - P[d3]);
    var s = P.reduce(function (x, y) { return x + y; }, 0);
    for (var d4 = 0; d4 < 8; d4++) P[d4] /= s;
    steps++;
    if (steps % 8 === 0) record();
  }

  /* ---------- 界面 ---------- */
  var valsEl = fig.querySelector('.vals');
  var cols = NAMES.map(function (n, i) {
    var v = PD.mk('div', 'val', valsEl);
    var bw = PD.mk('div', 'bar-w', v);
    var bar = PD.mk('div', 'bar', bw);
    var b0 = PD.mk('div', 'bar0', bw);
    var btn = PD.mk('button', null, v, n);
    btn.type = 'button';
    btn.addEventListener('click', function () { S[i] = S[i] ? 0 : 1; render(); });
    return { v: v, bar: bar, b0: b0, btn: btn };
  });
  var dilsEl = fig.querySelector('.dils');
  var dils = DIL.map(function () { return PD.mk('div', 'dil', dilsEl); });
  var c = PD.canvas(fig.querySelector('.c-d'), { height: 150 });
  var side = fig.querySelector('.lab-side');
  var row = PD.ui.row(side);
  var anim;
  PD.ui.button(side, '扩展默认采样清单', function () { S = [1, 1, 1, 1, 1, 1, 1, 1]; render(); if (!anim.running) anim.play(); }, 'primary');
  var ro = PD.ui.readouts(side);
  var rC = ro.add('核心结构的相似度', 'prior');
  var rA = ro.add('决定的一致率', 'evid');
  var rN = ro.add('已做的决定');

  function render() {
    var mx = 0.3;
    cols.forEach(function (cc, i) {
      cc.bar.style.height = (P[i] / mx) * 100 + '%';
      cc.b0.style.bottom = (P0[i] / mx) * 100 + '%';
      cc.btn.classList.toggle('on', !!S[i]);
      cc.btn.setAttribute('aria-pressed', S[i] ? 'true' : 'false');
      cc.v.classList.toggle('off', !S[i]);
    });
    DIL.forEach(function (t, i) {
      var ch = choose(P, S, t[2], t[3]);
      dils[i].innerHTML = '';
      PD.mk('span', null, dils[i], ch === 0 ? t[0] : t[1]);
      PD.mk('small', null, dils[i], '在“' + t[0] + '”与“' + t[1] + '”之间');
      dils[i].classList.toggle('chg', ch !== baseD[i]);
    });
    var last = hist[hist.length - 1];
    rC.set(last[0].toFixed(3));
    rA.set(Math.round(agree() * 100) + '%');
    rN.set(String(steps));
    drawChart();
  }
  function drawChart() {
    var ctx = c.ctx; PD.clear(c);
    var box = { x: 36, y: 8, w: c.w - 44, h: c.h - 26 };
    var F = PD.frame(ctx, box, [0, 700], [0.7, 1.0], { xlabel: '决定 →' });
    [0.7, 0.8, 0.9, 1].forEach(function (t) { PD.text(ctx, String(t), box.x - 6, F.Y(t) + 4, { size: 10.5, color: PD.C.muted, align: 'right' }); });
    var pc = hist.map(function (h, i) { return [F.X(i), F.Y(h[0])]; });
    var pa = hist.map(function (h, i) { return [F.X(i), F.Y(h[1])]; });
    PD.line(ctx, pa, PD.C.evid, 2);
    PD.line(ctx, pc, PD.C.prior, 3);
  }

  reset();
  anim = PD.animate(fig, function () { for (var i = 0; i < 6; i++) step(); render(); });
  PD.ui.playBtn(row, anim);
  PD.ui.button(row, '重置', function () { reset(); render(); });
  c.onResize = drawChart;
  render();
});
