/* 第四章：振荡是关系——两个假设的竞争，以及两年尺度上的线索空间遍历 */
PD.lab(function () {
  var figR = document.getElementById('lab-rival');
  var figG = document.getElementById('lab-grief');
  if (!figR || !figG) return;

  /* ================= 微观：一次发作内部的竞争 ================= */
  var cR = PD.canvas(figR.querySelector('.c-riv'), { height: 170 });
  var cRV = PD.canvas(figR.querySelector('.c-rv'), { height: 70 });
  var sideR = figR.querySelector('.lab-side');
  var M = { I1: 1.0, I2: 0.85, integ: 0, src: '自定义' };
  var NB = 900, DT = 0.005, SUB = 8; // 每个缓冲点 = 8 个积分步
  var u1b = new Float32Array(NB), u2b = new Float32Array(NB), vb = new Float32Array(NB);
  var hd = 0, fl = 0;
  var st = { u1: 0.7, u2: 0.1, a1: 0, a2: 0, n1: 0, n2: 0, prevC: null, vE: 0 };
  var rr = PD.rng(21);
  function Sg(x) { return 1 / (1 + Math.exp(-(x - 0.2) / 0.08)); }
  function rivStep() {
    var beta = 1.2 * (1 - M.integ), g = 0.7 * (1 - 0.6 * M.integ), top = 0.9 * M.integ;
    var tau = 0.05, ta = 1.5, tn = 0.1, sig = 0.07, k = sig * Math.sqrt(2 / tn) * Math.sqrt(DT);
    for (var i = 0; i < SUB; i++) {
      st.n1 += (-st.n1 / tn) * DT + k * rr.gauss();
      st.n2 += (-st.n2 / tn) * DT + k * rr.gauss();
      var d1 = (-st.u1 + Sg(M.I1 + top - beta * st.u2 - g * st.a1 + st.n1)) / tau;
      var d2 = (-st.u2 + Sg(M.I2 + top - beta * st.u1 - g * st.a2 + st.n2)) / tau;
      st.u1 += d1 * DT; st.u2 += d2 * DT;
      st.a1 += ((-st.a1 + st.u1) / ta) * DT; st.a2 += ((-st.a2 + st.u2) / ta) * DT;
    }
    var c = Math.abs(st.u1 - st.u2);
    var v = st.prevC == null ? 0 : (c - st.prevC) / (DT * SUB);
    st.prevC = c;
    st.vE += 0.3 * (v - st.vE);
    u1b[hd] = st.u1; u2b[hd] = st.u2; vb[hd] = st.vE;
    hd = (hd + 1) % NB; if (fl < NB) fl++;
  }
  function at(b, i) { return b[(hd - fl + i + NB) % NB]; }

  var srcEl = PD.mk('div', 'ctl-title', sideR, '来源：自定义');
  var gR = PD.ui.group(sideR);
  var sI1 = PD.ui.slider(gR, { label: '“她在”的线索驱动', min: 0.1, max: 1.3, step: 0.01, value: M.I1 }, function (v) { M.I1 = v; setSrc('自定义'); });
  var sI2 = PD.ui.slider(gR, { label: '“她不在”的证据强度', min: 0.1, max: 1.3, step: 0.01, value: M.I2 }, function (v) { M.I2 = v; setSrc('自定义'); });
  var sIg = PD.ui.slider(gR, { label: '高层整合', min: 0, max: 1, step: 0.01, value: M.integ }, function (v) { M.integ = v; setSrc('自定义'); });
  var roR = PD.ui.readouts(sideR);
  var rSw = roR.add('大的翻转（每分钟）');
  var rCo = roR.add('两者共存的时间', 'int');
  var rPn = roR.add('负效价', 'err');
  var rowR = PD.ui.row(sideR);
  function setSrc(s) { M.src = s; srcEl.textContent = '来源：' + s; }

  function drawRiv() {
    var ctx = cR.ctx; PD.clear(cR);
    var box = { x: 30, y: 8, w: cR.w - 38, h: cR.h - 26 };
    var F = PD.frame(ctx, box, [0, NB - 1], [0, 1.08], { xlabel: '时间 →' });
    var off = NB - fl;
    // 主导区底色：合并连续区段
    var runK = null, runS = 0;
    function flush(endI) {
      if (runK == null) return;
      ctx.fillStyle = runK === 'co' ? PD.rgba(PD.C.int, 0.14) : PD.rgba(PD.C.prior, 0.08);
      ctx.fillRect(F.X(off + runS), box.y, F.X(off + endI) - F.X(off + runS), box.h);
    }
    for (var i = 0; i < fl; i++) {
      var a = at(u1b, i), b = at(u2b, i);
      var kk = a > 0.5 && b > 0.5 ? 'co' : a - b > 0.4 ? 'in' : null;
      if (kk !== runK) { flush(i); runK = kk; runS = i; }
    }
    flush(fl - 1);
    var p1 = [], p2 = [];
    for (var j = 0; j < fl; j++) { p1.push([F.X(off + j), F.Y(at(u1b, j))]); p2.push([F.X(off + j), F.Y(at(u2b, j))]); }
    PD.line(ctx, p2, PD.C.muted, 2.2);
    PD.line(ctx, p1, PD.C.prior, 2.6);
    // 效价
    ctx = cRV.ctx; PD.clear(cRV);
    box = { x: 30, y: 4, w: cRV.w - 38, h: cRV.h - 8 };
    var vm = 5;
    F = PD.frame(ctx, box, [0, NB - 1], [-vm, vm]);
    PD.hline(ctx, box.x, box.x + box.w, F.Y(0), PD.C.rule, 1);
    var bw = Math.max(1, box.w / NB);
    var pain = 0, big = 0, co = 0, last = 0;
    for (var k = 0; k < fl; k++) {
      var v = PD.clamp(at(vb, k), -vm, vm);
      if (v < 0) pain += -v;
      ctx.fillStyle = v < 0 ? PD.C.err : PD.C.evid;
      ctx.fillRect(F.X(off + k), Math.min(F.Y(0), F.Y(v)), bw, Math.abs(F.Y(v) - F.Y(0)));
      var d = at(u1b, k) - at(u2b, k), s = d > 0.5 ? 1 : d < -0.5 ? -1 : 0;
      if (s && last && s !== last) big++;
      if (s) last = s;
      if (at(u1b, k) > 0.5 && at(u2b, k) > 0.5) co++;
    }
    var secs = fl * DT * SUB;
    rSw.set((big / secs * 60).toFixed(1));
    rCo.set(Math.round((co / Math.max(1, fl)) * 100) + '%');
    rPn.set((pain / Math.max(1, fl)).toFixed(2));
  }
  var animR = PD.animate(figR, function () { for (var i = 0; i < 4; i++) rivStep(); drawRiv(); });
  PD.ui.playBtn(rowR, animR);
  PD.ui.button(rowR, '回到第 1 天', function () { selectDay(0, true); });
  for (var w = 0; w < NB; w++) rivStep();
  cR.onResize = cRV.onResize = drawRiv;

  /* ================= 宏观：两年 ================= */
  var CUES = [
    { n: '傍晚的门锁声', t: 'daily', p: 1, home: 1, w: 1 },
    { n: '第二副碗筷', t: 'daily', p: 0.9, home: 1, w: 1 },
    { n: '她常坐的椅子', t: 'daily', p: 0.7, home: 1, w: 1 },
    { n: '想分享给她的消息', t: 'rand', p: 0.5, w: 1 },
    { n: '周末的电话', t: 'weekly', dow: 5, w: 1.3 },
    { n: '常去的那家餐馆', t: 'rand', p: 0.05, w: 1.5 },
    { n: '那首歌', t: 'rand', p: 0.04, w: 1.5 },
    { n: '换季收拾衣柜', t: 'days', days: [80, 170, 260, 350], home: 1, w: 2 },
    { n: '春节', t: 'annual', day: 45, w: 3.5 },
    { n: '她的生日', t: 'annual', day: 130, w: 3.5 },
    { n: '结婚纪念日', t: 'annual', day: 240, w: 3.5 },
    { n: '一起旅行过的城市', t: 'rand', p: 0.012, w: 2 }
  ];
  var K = CUES.length, DAYS = 730;
  var BASE = { D: 1, F: 1, I0: 0.05, av: 0, move: false, rho: 1 };
  var PRE = {
    deep: { label: '沉积深' }, shallow: { label: '沉积浅', D: 0.4 }, frame: { label: '已有高层框架', I0: 0.6 },
    sparse: { label: '线索稀疏', rho: 0.3 }, move: { label: '搬家', move: true }, avoid: { label: '回避线索', av: 0.55 },
    ambig: { label: '模糊丧失', F: 0.4 }
  };
  var PKEYS = Object.keys(PRE);
  function params(key) { var p = Object.assign({}, BASE); Object.keys(PRE[key]).forEach(function (k) { if (k !== 'label') p[k] = PRE[key][k]; }); return p; }

  function run(P) {
    var r = PD.rng(3), rk = new Float32Array(K), R = 0, I = P.I0;
    var G = new Float32Array(DAYS), Iv = new Float32Array(DAYS), dom = new Int8Array(DAYS), cov = new Float32Array(DAYS * K), ev = [];
    var lam = 0.015, lamR = 0.006, mu = 0.004;
    for (var d = 0; d < DAYS; d++) {
      var evs = [];
      var moved = P.move && d >= 120, visit = P.move && d === 500;
      for (var k = 0; k < K; k++) {
        var c = CUES[k], occ = false;
        if (c.home && moved && !visit) continue;
        if (visit && c.home) occ = true;
        else if (c.t === 'daily') occ = r() < Math.min(1, c.p * P.rho);
        else if (c.t === 'rand') occ = r() < c.p * P.rho;
        else if (c.t === 'weekly') occ = d % 7 === c.dow && r() < Math.min(1, P.rho);
        else if (c.t === 'days') occ = c.days.indexOf(d % 365) >= 0;
        else if (c.t === 'annual') occ = d % 365 === c.day;
        if (occ) evs.push(k);
      }
      var pain = 0, sd = 0, n = 0;
      for (var e = 0; e < evs.length; e++) {
        var kk = evs[e], cc = CUES[kk], w = visit && cc.home ? 3 : cc.w;
        if (r() < P.av) continue;
        var cv = 1 - (1 - R) * (1 - rk[kk]);
        var ain = P.D * (1 - cv);
        var contact = ain * P.F;
        pain += w * contact * (1 - 0.85 * I);
        rk[kk] += Math.min(0.9, (lam * w * P.F * (1 + 2 * I)) / (0.25 + P.D)) * (1 - rk[kk]);
        R += (lamR * w * contact * (1 + I) * (1 - R)) / (0.25 + P.D);
        I += mu * w * contact * (1 - I);
        sd += 1 - cv; n++;
      }
      G[d] = pain; Iv[d] = I;
      for (var q = 0; q < K; q++) cov[d * K + q] = 1 - (1 - R) * (1 - rk[q]);
      if (n === 0) dom[d] = 0;
      else { var s = sd / n + 0.13 * r.gauss(); dom[d] = s > 0.32 ? 1 : I > 0.5 ? 3 : 2; }
      ev.push(evs);
    }
    return { G: G, Iv: Iv, dom: dom, cov: cov, ev: ev, P: P };
  }
  var cache = {};
  PKEYS.forEach(function (k) { cache[k] = run(params(k)); });

  var cG = PD.canvas(figG.querySelector('.c-g'), { height: 210 });
  var cS = PD.canvas(figG.querySelector('.c-strip'), { height: 64 });
  var cC = PD.canvas(figG.querySelector('.c-cues'), { height: 210 });
  var sideG = figG.querySelector('.g-side');
  var cur = 'deep', P = params('deep'), RES = cache.deep, sel = DAYS - 1, playing = false, playT = 0;

  var segG = PD.ui.seg(sideG, PKEYS.map(function (k) { return { v: k, label: PRE[k].label }; }), 'deep', function (v) {
    cur = v; P = params(v); RES = cache[v]; syncSliders(); restart();
  }, '情形');
  var gG = PD.ui.group(sideG);
  var sD = PD.ui.slider(gG, { label: '沉积深度', min: 0.2, max: 2, step: 0.05, value: P.D }, function (v) { custom('D', v); });
  var sF = PD.ui.slider(gG, { label: '丧失的确定性', min: 0.2, max: 1, step: 0.05, value: P.F }, function (v) { custom('F', v); });
  var sI0 = PD.ui.slider(gG, { label: '高层框架的初始强度', min: 0, max: 0.8, step: 0.05, value: P.I0 }, function (v) { custom('I0', v); });
  var sRho = PD.ui.slider(gG, { label: '线索密度', min: 0.2, max: 1.5, step: 0.05, value: P.rho }, function (v) { custom('rho', v); });
  var sAv = PD.ui.slider(gG, { label: '回避线索的概率', min: 0, max: 0.8, step: 0.05, value: P.av }, function (v) { custom('av', v); });
  var cMove = PD.ui.check(gG, '第 120 天搬家，第 500 天回一次旧居', P.move, function (v) { custom('move', v); });
  var rowG = PD.ui.row(sideG);
  var bPlay = PD.ui.button(rowG, '从头播放两年', function () { playing = !playing; if (playing && sel >= DAYS - 1) playT = 0; else if (playing) playT = sel; bPlay.textContent = playing ? '暂停' : '继续播放'; animG.play(); }, 'primary');
  PD.ui.button(rowG, '看全部', function () { playing = false; bPlay.textContent = '从头播放两年'; sel = DAYS - 1; drawG(); });
  var showAll = PD.ui.check(sideG, '叠加其余情形（浅灰）', true, function () { drawG(); });
  var roG = PD.ui.readouts(sideG);
  var rDay = roG.add('选中的日子');
  var rPain = roG.add('当天痛苦', 'err');
  var rInt = roG.add('整合假设', 'int');
  var rCov = roG.add('线索空间已修订', 'evid');

  function syncSliders() { sD.set(P.D); sF.set(P.F); sI0.set(P.I0); sRho.set(P.rho); sAv.set(P.av); cMove.set(P.move); }
  function custom(k, v) { P[k] = v; cur = 'custom'; segG.set('__none__'); RES = run(P); restart(true); }
  function restart(keep) { playing = false; bPlay.textContent = '从头播放两年'; sel = keep ? sel : DAYS - 1; drawG(); selectDay(sel, false); }

  var labelDays = [[45, '第一个春节'], [130, '她的生日'], [240, '纪念日'], [410, '第二个春节'], [495, '生日'], [605, '纪念日']];
  function drawG() {
    var limit = playing ? Math.floor(playT) : DAYS - 1;
    // 曲线
    var ctx = cG.ctx; PD.clear(cG);
    var box = { x: 34, y: 18, w: cG.w - 44, h: cG.h - 42 };
    var ymax = 3.2;
    var F0 = PD.frame(ctx, box, [0, DAYS - 1], [0, Math.sqrt(ymax)], { xlabel: '天 →' });
    var F = { X: F0.X, Y: function (v) { return F0.Y(Math.sqrt(Math.max(0, v))); } };
    [0.25, 1, 2.5].forEach(function (t) { PD.hline(ctx, box.x, box.x + box.w, F.Y(t), PD.C.rule, 1, [2, 5]); PD.text(ctx, String(t), box.x - 6, F.Y(t) + 4, { size: 10, color: PD.C.muted, align: 'right' }); });
    [0, 365].forEach(function (d) { PD.vrule(ctx, F.X(d), box.y, box.y + box.h, PD.C.rule, 1); });
    PD.text(ctx, '第一年', F.X(4), box.y + box.h + 15, { size: 11, color: PD.C.muted });
    PD.text(ctx, '第二年', F.X(369), box.y + box.h + 15, { size: 11, color: PD.C.muted });
    function smooth(G) { var o = [], acc = 0, n = 0, win = 7; for (var d = 0; d < DAYS; d++) { acc += G[d]; n++; if (n > win) { acc -= G[d - win]; n = win; } o.push(acc / n); } return o; }
    if (showAll.get()) {
      PKEYS.forEach(function (k) {
        if (k === cur) return;
        var sm = smooth(cache[k].G), pts = [];
        for (var d = 0; d < DAYS; d += 2) pts.push([F.X(d), F.Y(Math.min(ymax, sm[d]))]);
        PD.line(ctx, pts, PD.C.muted, 1, null, 0.55);
      });
    }
    // 每日竖线
    var bw = Math.max(1, box.w / DAYS);
    ctx.fillStyle = PD.rgba(PD.C.err, 0.35);
    for (var d = 0; d <= limit; d++) {
      var v = Math.min(ymax, RES.G[d]);
      if (v > 0.002) ctx.fillRect(F.X(d), F.Y(v), bw, F.Y(0) - F.Y(v));
    }
    var sm2 = smooth(RES.G), pts2 = [];
    for (var d2 = 0; d2 <= limit; d2++) pts2.push([F.X(d2), F.Y(Math.min(ymax, sm2[d2]))]);
    PD.vline(ctx, pts2, function (i) { return 1.2 + sm2[i] * 1.6; }, PD.C.err);
    // 整合
    var pI = [];
    for (var d3 = 0; d3 <= limit; d3++) pI.push([F.X(d3), F0.Y(RES.Iv[d3] * Math.sqrt(ymax))]);
    PD.line(ctx, pI, PD.C.int, 2);
    // 标注
    labelDays.forEach(function (ld) {
      if (ld[0] > limit) return;
      var y = F.Y(Math.min(ymax, RES.G[ld[0]])) - 6;
      if (RES.G[ld[0]] < 0.08) return;
      PD.text(ctx, ld[1], F.X(ld[0]), Math.max(box.y + 10, y), { size: 11, color: PD.C.err, align: 'center' });
    });
    if (P.move) {
      [[120, '搬家'], [500, '回旧居：复燃']].forEach(function (m) {
        if (m[0] > limit) return;
        PD.vrule(ctx, F.X(m[0]), box.y, box.y + box.h, PD.C.ink, 1, [3, 3]);
        PD.text(ctx, m[1], F.X(m[0]) + 4, box.y + 8, { size: 11, color: PD.C.ink });
      });
    }
    PD.vrule(ctx, F.X(sel), box.y, box.y + box.h, PD.C.ink, 1.2);

    // 日条
    ctx = cS.ctx; PD.clear(cS);
    var sb = { x: 34, y: 4, w: cS.w - 44, h: cS.h - 8 };
    var rowH = (sb.h - 6) / 2, cw = sb.w / 365;
    var cols = { 1: PD.C.prior, 2: '#a9c4c3', 3: PD.rgba(PD.C.int, 0.55) };
    for (var dd = 0; dd <= limit; dd++) {
      var c = RES.dom[dd]; if (!c) continue;
      var yr = dd < 365 ? 0 : 1, x = sb.x + (dd % 365) * cw;
      ctx.fillStyle = cols[c];
      ctx.fillRect(x, sb.y + yr * (rowH + 6), Math.max(1, cw + 0.3), rowH);
    }
    PD.text(ctx, '一', sb.x - 8, sb.y + rowH * 0.7, { size: 11, color: PD.C.muted, align: 'right' });
    PD.text(ctx, '二', sb.x - 8, sb.y + rowH + 6 + rowH * 0.7, { size: 11, color: PD.C.muted, align: 'right' });
    var sx = sb.x + (sel % 365) * cw + cw / 2, sy = sb.y + (sel < 365 ? 0 : rowH + 6);
    ctx.strokeStyle = PD.C.ink; ctx.lineWidth = 2;
    ctx.strokeRect(sx - 3, sy - 2, 6, rowH + 4);

    drawCues(playing ? Math.floor(playT) : sel);
    var day = playing ? Math.floor(playT) : sel;
    rDay.set('第 ' + (day + 1) + ' 天');
    rPain.set(RES.G[day].toFixed(2));
    rInt.set(RES.Iv[day].toFixed(2));
    var m = 0; for (var q = 0; q < K; q++) m += RES.cov[day * K + q];
    rCov.set(Math.round((m / K) * 100) + '%');
  }
  function drawCues(day) {
    var ctx = cC.ctx; PD.clear(cC);
    var cols = cC.w < 330 ? 2 : 3, rows = Math.ceil(K / cols);
    var gw = (cC.w - (cols - 1) * 6) / cols, gh = (cC.h - (rows - 1) * 6) / rows;
    var todays = RES.ev[day] || [];
    for (var k = 0; k < K; k++) {
      var cx = (k % cols) * (gw + 6), cy = Math.floor(k / cols) * (gh + 6);
      var v = RES.cov[day * K + k];
      ctx.fillStyle = PD.C.paper; ctx.fillRect(cx, cy, gw, gh);
      ctx.fillStyle = PD.rgba(PD.C.evid, 0.28); ctx.fillRect(cx, cy + gh * (1 - v), gw, gh * v);
      if (todays.indexOf(k) >= 0) { ctx.strokeStyle = PD.C.err; ctx.lineWidth = 2; ctx.strokeRect(cx + 1, cy + 1, gw - 2, gh - 2); }
      var hideHome = P.move && CUES[k].home && day >= 120 && day !== 500;
      PD.text(ctx, CUES[k].n, cx + 6, cy + 15, { size: 11.5, color: hideHome ? PD.C.muted : PD.C.ink });
      PD.text(ctx, Math.round(v * 100) + '%', cx + gw - 6, cy + gh - 6, { size: 11, color: PD.C.evid, align: 'right' });
    }
  }
  function selectDay(d, push) {
    sel = PD.clamp(d, 0, DAYS - 1);
    var m = 0; for (var q = 0; q < K; q++) m += 1 - RES.cov[sel * K + q];
    var s = m / K;
    M.I1 = 0.15 + 1.0 * s; M.I2 = 0.45 + 0.4 * RES.P.F; M.integ = RES.Iv[sel];
    sI1.set(M.I1); sI2.set(M.I2); sIg.set(M.integ);
    setSrc('“' + (PRE[cur] ? PRE[cur].label : '自定义') + '”的第 ' + (sel + 1) + ' 天');
    if (push) drawG();
  }
  cS.canvas.style.cursor = 'pointer';
  cS.canvas.addEventListener('click', function (e) {
    var r = cS.canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    var sb = { x: 34, y: 4, w: cS.w - 44, h: cS.h - 8 }, rowH = (sb.h - 6) / 2;
    var day = Math.floor(((x - sb.x) / sb.w) * 365);
    if (day < 0 || day > 364) return;
    if (y > sb.y + rowH + 3) day += 365;
    playing = false; bPlay.textContent = '从头播放两年';
    selectDay(day, true);
    figR.scrollIntoView({ behavior: PD.reduced ? 'auto' : 'smooth', block: 'center' });
  });

  var animG = PD.animate(figG, function (dt) {
    if (!playing) return;
    playT += dt * 48;
    if (playT >= DAYS - 1) { playT = DAYS - 1; playing = false; bPlay.textContent = '从头播放两年'; sel = DAYS - 1; }
    else sel = Math.floor(playT);
    drawG();
  });
  cG.onResize = cS.onResize = cC.onResize = drawG;
  selectDay(20, false);
  sel = DAYS - 1;
  drawG();
  if (document.fonts) document.fonts.ready.then(function () { drawG(); drawRiv(); });
});
