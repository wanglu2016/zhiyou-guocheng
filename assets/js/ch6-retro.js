/* 第六章：过去不是存档——回溯性的新误差，以及绕行激活 */
PD.lab(function () {
  var fig = document.getElementById('lab-retro');
  if (!fig) return;
  var list = fig.querySelector('.mem-list');
  var side = fig.querySelector('.lab-side');
  var FR = [
    { n: '我不够重要', w: 0.6 },
    { n: '他们也在承受各自的东西', w: 0.2 },
    { n: '爱常以笨拙的方式出现', w: 0.2 }
  ];
  var MEM = [
    { age: '七岁', t: '父亲周末总在加班', v: [-0.7, 0.2, 0.5], then: -0.3 },
    { age: '十岁', t: '考了第一，母亲只说了句“别骄傲”', v: [-0.8, -0.1, 0.4], then: -0.5 },
    { age: '十四岁', t: '搬家，和最好的朋友断了联系', v: [-0.5, -0.2, 0.05], then: -0.6 },
    { age: '十九岁', t: '第一次离家，站台上父亲一句话也没说', v: [-0.6, 0.3, 0.8], then: -0.2 },
    { age: '二十六岁', t: '生病时母亲每天打来，只问吃了没有', v: [-0.2, 0.4, 0.9], then: -0.1 },
    { age: '二十九岁', t: '事故之后的那个夜晚', v: [-0.9, -0.4, -0.3], then: -0.95, bypass: 0.92 }
  ];
  MEM.forEach(function (m) { m.last = m.then; m.b0 = m.bypass || 0; m.b = m.b0; });

  var g = PD.ui.group(side, '当前的解释生态（各框架的精度）');
  var sliders = FR.map(function (f, i) {
    return PD.ui.slider(g, { label: f.n, min: 0, max: 1, step: 0.01, value: f.w }, function (v) { FR[i].w = v; render(); });
  });
  var row = PD.ui.row(side);
  PD.ui.button(row, '全部回想一次', function () { MEM.forEach(function (m) { m.last = now(m); }); render(true); }, 'primary');
  PD.ui.button(row, '回到最初', function () {
    [0.6, 0.2, 0.2].forEach(function (w, i) { FR[i].w = w; sliders[i].set(w); });
    MEM.forEach(function (m) { m.last = m.then; m.b = m.b0; });
    render();
  });
  var ro = PD.ui.readouts(side);
  var rTot = ro.add('回溯误差总量', 'err');
  var rMov = ro.add('被改写的记忆');

  function frameOut(m) {
    var s = 0, ws = 0;
    for (var i = 0; i < FR.length; i++) { s += FR[i].w * m.v[i]; ws += FR[i].w; }
    return ws > 0.001 ? s / ws : 0;
  }
  function now(m) { return m.b * m.then + (1 - m.b) * frameOut(m); }
  function pos(v) { return ((PD.clamp(v, -1, 1) + 1) / 2) * 100; }

  var rows = MEM.map(function (m, i) {
    var el = PD.mk('div', 'mem' + (m.bypass ? ' bypass' : ''), list);
    var h = PD.mk('div', 'mem-h', el);
    PD.mk('span', null, h, m.t);
    PD.mk('span', 'age', h, m.age);
    var bar = PD.mk('div', 'mem-bar', el);
    PD.mk('div', 'ax', bar); PD.mk('div', 'mid', bar);
    var gap = PD.mk('div', 'gap', bar), th = PD.mk('div', 'then', bar), nw = PD.mk('div', 'now', bar);
    th.title = '上一次处理时的意义'; nw.title = '此刻运行出的意义';
    var f = PD.mk('div', 'mem-f', el);
    var path = PD.mk('span', 'mem-path', f);
    var btn = PD.ui.button(f, m.bypass ? '意象重构：让它经过当前框架' : '回想', function () {
      if (m.bypass) m.b = Math.max(0, m.b - 0.3);
      m.last = now(m);
      render(true);
    });
    return { el: el, gap: gap, th: th, nw: nw, path: path, btn: btn, m: m };
  });

  function render() {
    var tot = 0, moved = 0;
    rows.forEach(function (r) {
      var m = r.m, v = now(m), l = m.last;
      var a = pos(l), b = pos(v);
      r.th.style.left = a + '%';
      r.nw.style.left = b + '%';
      r.gap.style.left = Math.min(a, b) + '%';
      r.gap.style.width = Math.abs(b - a) + '%';
      var err = Math.abs(v - l);
      tot += err;
      if (Math.abs(v - m.then) > 0.15) moved++;
      if (m.bypass) {
        r.path.textContent = m.b > 0.05 ? '绕行：底层线索直接激活，绕行程度 ' + Math.round(m.b * 100) + '%' : '已经经过当前框架';
        r.el.classList.toggle('bypass', m.b > 0.05);
      } else {
        r.path.textContent = '经过当前框架　回溯误差 ' + err.toFixed(2);
      }
    });
    rTot.set(tot.toFixed(2));
    rMov.set(moved + ' / ' + MEM.length);
  }
  render();
});
