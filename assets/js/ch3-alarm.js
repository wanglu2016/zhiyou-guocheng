/* 第三章：预警闭环——自产证据与截尾采样 */
PD.lab(function () {
  var fig = document.getElementById('lab-alarm');
  if (!fig) return;
  var cT = PD.canvas(fig.querySelector('.c-trial'), { height: 210 });
  var cB = PD.canvas(fig.querySelector('.c-prior'), { height: 170 });
  var side = fig.querySelector('.lab-side');

  /* ---------- 环路图 ---------- */
  var loopBox = document.getElementById('loop-svg');
  var NODES = [
    { id: 'roll', t: 'rollout 采样', s: '想象接近' },
    { id: 'body', t: '身体反应', s: '紧绷、屏息' },
    { id: 'sig', t: '信号上行', s: '当作外来证据' },
    { id: 'prec', t: '预警精度上升', s: '符合预测' },
    { id: 'route', t: 'routing', s: '引向别处' }
  ];
  (function buildLoop() {
    var W = 920, H = 168, nw = 150, nh = 52, y = 26, gap = (W - 20 - nw * 5) / 4;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="rollout 采样、身体反应、信号上行、预警精度上升、routing，再回到 rollout 采样，构成闭环">';
    s += '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#8f99a5"/></marker></defs>';
    NODES.forEach(function (n, i) {
      var x = 10 + i * (nw + gap);
      n.x = x;
      s += '<g class="nd" id="nd-' + n.id + '"><rect x="' + x + '" y="' + y + '" width="' + nw + '" height="' + nh + '" rx="4"/>' +
        '<text x="' + (x + nw / 2) + '" y="' + (y + 22) + '" text-anchor="middle">' + n.t + '</text>' +
        '<text x="' + (x + nw / 2) + '" y="' + (y + 40) + '" text-anchor="middle" style="font-size:11.5px;fill:#8f99a5" class="sub">' + n.s + '</text></g>';
      if (i < 4) {
        s += '<path class="ed" id="ed-' + i + '" d="M' + (x + nw + 4) + ',' + (y + nh / 2) + ' L' + (x + nw + gap - 4) + ',' + (y + nh / 2) + '" marker-end="url(#ah)"/>';
      }
    });
    var x0 = NODES[0].x + nw / 2, x4 = NODES[4].x + nw / 2;
    s += '<path class="ed" id="ed-4" d="M' + x4 + ',' + (y + nh + 4) + ' C' + x4 + ',' + (H - 6) + ' ' + x0 + ',' + (H - 6) + ' ' + x0 + ',' + (y + nh + 6) + '" marker-end="url(#ah)"/>';
    s += '<text class="gate" id="gate-t" x="' + (NODES[1].x + nw + gap / 2) + '" y="' + (y - 8) + '" text-anchor="middle">自产折扣 0</text>';
    s += '<text class="gate" x="' + ((x0 + x4) / 2) + '" y="' + (H - 18) + '" text-anchor="middle">下一次 rollout 被引向别处：后半段不再被看到</text>';
    s += '</svg>';
    loopBox.innerHTML = s;
  })();
  function nd(id) { return document.getElementById('nd-' + id); }
  function setLoop(state) {
    // state: 'idle' | 'rise' | 'route' | 'expose'
    var on = { roll: 0, body: 0, sig: 0, prec: 0, route: 0 };
    if (state === 'rise') { on.roll = on.body = on.sig = on.prec = 1; }
    if (state === 'route') { on.route = 1; on.prec = 1; }
    if (state === 'expose') { on.roll = on.body = 1; }
    Object.keys(on).forEach(function (k) { nd(k).classList.toggle('on', !!on[k]); });
    for (var i = 0; i < 5; i++) {
      var e = document.getElementById('ed-' + i);
      var lit = (state === 'rise' && i < 3) || (state === 'route' && (i === 3 || i === 4)) || (state === 'expose' && i === 0);
      e.classList.toggle('on', lit);
    }
    nd('route').classList.toggle('off', S.mode === 'expose');
    nd('route').querySelector('.sub').textContent = S.mode === 'expose' ? '暴露：被禁止' : '引向别处';
    document.getElementById('gate-t').textContent = '自产折扣 ' + S.alpha.toFixed(2);
  }

  /* ---------- 模型 ---------- */
  var T = 100, TP = 40, ETA = 0.1;
  var S = { mode: 'avoid', theta: 0.55, alpha: 0, r: 1.0, b0: 0.7, compare: false };
  function h(t) { var u = t / TP; return u * Math.exp(1 - u); }
  var A, B, trialNo = 0, cur = null, view = null, seed = 1;

  function agent(theta) { return { b: S.b0, hist: [S.b0], theta: theta }; }
  function reset() {
    A = agent(S.theta); B = agent(S.theta + 0.25);
    trialNo = 0; cur = null; view = null; seed = 1;
    setLoop('idle'); drawAll(); upd();
  }
  // 生成一次接近：返回完整的潜在曲线、结束时刻等
  function runTrial(ag, rnd) {
    var jit = 1 + 0.08 * rnd.gauss();
    var a = new Float32Array(T + 1), end = T, routed = false;
    for (var t = 0; t <= T; t++) {
      a[t] = Math.max(0, S.r * ag.b * h(t) * jit + 0.02 * rnd.gauss());
    }
    if (S.mode === 'avoid') {
      for (var t2 = 1; t2 <= T; t2++) { if (a[t2] >= ag.theta) { end = t2; routed = true; break; } }
    }
    var sum = 0;
    for (var t3 = 0; t3 <= end; t3++) sum += a[t3];
    var D = (1 - S.alpha) * (sum / (end + 1));
    var reached = end >= TP;
    var d = PD.clamp((end - TP) / (T - TP), 0, 1);
    var V = reached ? ag.b * (0.6 + 0.4 * d) : 0;
    return { a: a, end: end, routed: routed, D: D, V: V, bBefore: ag.b, bAfter: PD.clamp(ag.b + ETA * (D - V), 0.02, 2) };
  }
  function startTrial() {
    var sA = seed, sB = seed; seed++;
    A.theta = S.theta; B.theta = S.theta + 0.25;
    var ta = runTrial(A, PD.rng(sA * 97 + 3));
    var tb = S.compare ? runTrial(B, PD.rng(sB * 97 + 3)) : null;
    cur = { A: ta, B: tb, t: 0 };
  }
  function finishTrial() {
    A.b = cur.A.bAfter; A.hist.push(A.b);
    if (cur.B) { B.b = cur.B.bAfter; B.hist.push(B.b); }
    trialNo++;
    upd();
  }

  /* ---------- 控件 ---------- */
  PD.ui.seg(side, [{ v: 'avoid', label: '回避' }, { v: 'expose', label: '暴露' }], 'avoid', function (v) { S.mode = v; view = null; setLoop('idle'); drawAll(); }, '模式');
  var g = PD.ui.group(side);
  PD.ui.slider(g, { label: 'routing 阈值', min: 0.2, max: 1.4, step: 0.01, value: S.theta, ends: ['早', '晚'] }, function (v) { S.theta = v; view = null; drawAll(); upd(); });
  PD.ui.slider(g, { label: '自产信号的折扣', min: 0, max: 1, step: 0.01, value: S.alpha, ends: ['全部当作证据', '全部识别为自产'] }, function (v) { S.alpha = v; setLoop('idle'); });
  PD.ui.slider(g, { label: '身体反应性', min: 0.5, max: 1.8, step: 0.01, value: S.r }, function (v) { S.r = v; view = null; drawAll(); upd(); });
  PD.ui.slider(g, { label: '初始预警强度（重置时生效）', min: 0.2, max: 1.5, step: 0.01, value: S.b0 }, function (v) { S.b0 = v; });
  PD.ui.check(side, '对照：另一个人，同样的身体，routing 阈值高 0.25', false, function (v) { S.compare = v; reset(); });
  var row = PD.ui.row(side);
  var bOne = PD.ui.button(row, '接近一次', function () { if (!cur) { startTrial(); kick(); } }, 'primary');
  var cont = false;
  var bCont = PD.ui.button(row, '连续接近', function () {
    cont = !cont; bCont.textContent = cont ? '停止' : '连续接近';
    if (cont && !cur) startTrial();
    kick();
  });
  PD.ui.button(row, '重置', function () { cont = false; bCont.textContent = '连续接近'; reset(); });
  var ro = PD.ui.readouts(side);
  var rN = ro.add('已接近次数');
  var rB = ro.add('预警强度', 'prior');
  var rC = ro.add('临界点 = 阈值 ÷ 反应性');
  var rLast = ro.add('上一次');
  function upd() {
    rN.set(String(trialNo));
    rB.set(A.b.toFixed(2) + (S.compare ? '　对照 ' + B.b.toFixed(2) : ''));
    rC.set((S.theta / S.r).toFixed(2));
    if (A.hist.length < 2) rLast.set('—');
    else {
      var last = A.hist[A.hist.length - 1] - A.hist[A.hist.length - 2];
      rLast.set((last >= 0 ? '+' : '−') + Math.abs(last).toFixed(3));
    }
  }

  /* ---------- 绘制 ---------- */
  function drawTrial() {
    var ctx = cT.ctx; PD.clear(cT);
    var box = { x: 34, y: 14, w: cT.w - 44, h: cT.h - 40 };
    var ymax = Math.max(1.2, S.r * A.b * 1.15, S.theta * 1.25);
    var F = PD.frame(ctx, box, [0, T], [0, ymax], { xlabel: '时间 →' });
    // 阈值与预期时刻
    if (S.mode === 'avoid') {
      PD.hline(ctx, box.x, box.x + box.w, F.Y(S.theta), PD.C.ink, 1, [5, 4]);
      PD.text(ctx, 'routing 阈值', box.x + box.w, F.Y(S.theta) - 5, { align: 'right', size: 11, color: PD.C.ink });
    }
    PD.vrule(ctx, F.X(TP), box.y, box.y + box.h, PD.C.muted, 1, [2, 3]);
    PD.text(ctx, '预期出事的时刻', F.X(TP) + 5, box.y + box.h - 6, { size: 11, color: PD.C.muted });

    var act = cur || view;
    var tr = act ? act.A : null;
    var a, end, tcur;
    if (tr) { a = tr.a; end = tr.end; tcur = Math.min(act.t, T); }
    else {
      // 静止时，显示“如果此刻接近”的潜在曲线
      a = new Float32Array(T + 1);
      for (var t = 0; t <= T; t++) a[t] = S.r * A.b * h(t);
      end = S.mode === 'avoid' ? (function () { for (var t2 = 1; t2 <= T; t2++) if (a[t2] >= S.theta) return t2; return T; })() : T;
      tcur = -1;
    }
    var full = [];
    for (var i = 0; i <= T; i++) full.push([F.X(i), F.Y(a[i])]);
    PD.line(ctx, full, PD.C.muted, 1.5, [3, 4]);
    if (tcur >= 0) {
      var stop = Math.min(tcur, end);
      var rise = [], fall = [];
      for (var j = 0; j <= stop; j++) {
        if (j <= TP) rise.push([F.X(j), F.Y(a[j])]);
        if (j >= TP) fall.push([F.X(j), F.Y(a[j])]);
      }
      PD.line(ctx, rise, PD.C.err, 2.6);
      PD.line(ctx, fall, PD.C.evid, 2.6);
      if (tr.routed && tcur >= end) {
        var x = F.X(end), y = F.Y(a[end]);
        ctx.fillStyle = PD.C.err; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
        PD.text(ctx, '被引向别处', x + 8, y - 8, { size: 12, color: PD.C.err, weight: 500 });
        var tl = Math.min(T - 8, Math.max(end + 30, TP + 22));
        PD.text(ctx, '这一段没有被看到', F.X(tl), F.Y(a[tl]) + 18, { size: 11.5, color: PD.C.ink2, align: 'center' });
      }
      if (!tr.routed && tcur > TP + 15) {
        PD.text(ctx, '下降段：第一次被看到', F.X(TP + 30), F.Y(a[TP + 30]) - 10, { size: 12, color: PD.C.evid, weight: 500 });
      }
    } else {
      PD.text(ctx, '按“接近一次”开始', box.x + 8, box.y + box.h - 8, { size: 12, color: PD.C.ink2 });
    }
  }
  function drawPrior() {
    var ctx = cB.ctx; PD.clear(cB);
    var box = { x: 34, y: 12, w: cB.w - 44, h: cB.h - 34 };
    var n = Math.max(30, A.hist.length + 2);
    var F = PD.frame(ctx, box, [0, n], [0, 2], { xlabel: '第几次接近 →' });
    [0.5, 1, 1.5, 2].forEach(function (t) { PD.text(ctx, String(t), box.x - 6, F.Y(t) + 4, { align: 'right', size: 10.5, color: PD.C.muted }); });
    var crit = S.theta / S.r;
    if (crit <= 2) {
      PD.hline(ctx, box.x, box.x + box.w, F.Y(crit), PD.C.prior, 1, [5, 4]);
      PD.text(ctx, '临界点', box.x + box.w - 4, F.Y(crit) - 5, { size: 11, color: PD.C.prior, align: 'right' });
    }
    if (S.compare) {
      var cb = (S.theta + 0.25) / S.r;
      if (cb <= 2) {
        PD.hline(ctx, box.x, box.x + box.w, F.Y(cb), PD.C.int, 1, [2, 4]);
        PD.text(ctx, '对照的临界点', box.x + box.w - 4, F.Y(cb) - 5, { size: 11, color: PD.C.int, align: 'right' });
      }
      var pb = B.hist.map(function (v, i) { return [F.X(i), F.Y(v)]; });
      PD.line(ctx, pb, PD.C.int, 2);
      var lb = pb[pb.length - 1];
      PD.text(ctx, '对照', lb[0] + 6, lb[1] + 4, { size: 11.5, color: PD.C.int });
    }
    var pa = A.hist.map(function (v, i) { return [F.X(i), F.Y(v)]; });
    PD.vline(ctx, pa, function (i) { return 1 + A.hist[i] * 2.2; }, PD.C.prior);
    var last = pa[pa.length - 1];
    ctx.fillStyle = PD.C.prior; ctx.beginPath(); ctx.arc(last[0], last[1], 3.5, 0, Math.PI * 2); ctx.fill();
    if (S.compare) PD.text(ctx, '这个人', last[0] + 6, last[1] - 6, { size: 11.5, color: PD.C.prior });
  }
  function drawAll() { drawTrial(); drawPrior(); }

  /* ---------- 动画 ---------- */
  var anim = PD.animate(fig, function (dt) {
    if (!cur) {
      if (cont) { startTrial(); view = null; } else return;
    }
    var speed = cont ? 340 : 120;
    cur.t += speed * dt;
    var tr = cur.A;
    if (cur.t < tr.end) setLoop(S.mode === 'expose' && cur.t > TP ? 'expose' : 'rise');
    else setLoop(tr.routed ? 'route' : 'expose');
    var done = cur.t >= (tr.routed ? tr.end + 25 : T + 10);
    if (done) {
      finishTrial();
      cur.t = 1e9;
      view = cur;        // 保留最后一次的曲线
      cur = null;
      if (!cont) setLoop('idle');
    }
    drawAll();
  }, { autoplay: true });
  function kick() { view = null; anim.play(); }

  cT.onResize = cB.onResize = drawAll;
  reset();
  if (document.fonts) document.fonts.ready.then(drawAll);
});
