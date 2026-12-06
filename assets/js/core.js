/* 只有过程 · 共用工具：画布、动画循环、随机数、控件、绘图 */
(function () {
  'use strict';
  var PD = (window.PD = window.PD || {});

  PD.reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- 颜色 ---------- */
  PD.C = {};
  PD.initColors = function () {
    var cs = getComputedStyle(document.documentElement);
    ['paper', 'panel', 'ink', 'ink2', 'prior', 'evid', 'err', 'muted', 'int', 'rule'].forEach(function (k) {
      PD.C[k] = cs.getPropertyValue('--' + k).trim() || '#000';
    });
  };
  PD.rgba = function (hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  };

  /* ---------- 数学 ---------- */
  PD.clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  PD.lerp = function (a, b, t) { return a + (b - a) * t; };
  PD.rng = function (seed) {
    var s = (seed >>> 0) || 1;
    var r = function () {
      s = (s + 0x6d2b79f5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.gauss = function () {
      var u = 0, v = 0;
      while (u === 0) u = r();
      v = r();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
    return r;
  };
  PD.fmt = function (x, d) { return (d == null ? x.toFixed(2) : x.toFixed(d)).replace('-', '−'); };

  /* ---------- 画布 ---------- */
  // opts: {aspect, height, minH, maxH}
  PD.canvas = function (canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    var o = { canvas: canvas, ctx: ctx, w: 0, h: 0, onResize: null };
    var lastW = -1;
    function fit() {
      var parent = canvas.parentElement;
      var w = Math.max(220, Math.floor(parent.clientWidth));
      if (w === lastW) return;
      lastW = w;
      var h = opts.aspect ? Math.round(w * opts.aspect) : opts.height || 300;
      if (opts.minH) h = Math.max(opts.minH, h);
      if (opts.maxH) h = Math.min(opts.maxH, h);
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      o.w = w;
      o.h = h;
      if (o.onResize) o.onResize();
    }
    o.fit = fit;
    if (window.ResizeObserver) new ResizeObserver(fit).observe(canvas.parentElement);
    else window.addEventListener('resize', fit);
    fit();
    return o;
  };

  /* ---------- 动画循环：只在可见时运行 ---------- */
  PD.animate = function (el, frame, opts) {
    opts = opts || {};
    var visible = false, running = opts.autoplay === false ? false : !PD.reduced, raf = 0, last = 0;
    var api = {
      onState: null,
      play: function () { running = true; kick(); if (api.onState) api.onState(true); },
      pause: function () { running = false; if (api.onState) api.onState(false); },
      toggle: function () { running ? api.pause() : api.play(); },
      get running() { return running; },
      get visible() { return visible; }
    };
    function loop(t) {
      raf = 0;
      if (!visible || !running) return;
      var dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
      last = t;
      frame(dt);
      raf = requestAnimationFrame(loop);
    }
    function kick() {
      if (visible && running && !raf) { last = 0; raf = requestAnimationFrame(loop); }
    }
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        kick();
      }, { rootMargin: '120px' }).observe(el);
    } else { visible = true; kick(); }
    return api;
  };

  /* ---------- 控件 ---------- */
  function mk(tag, cls, parent, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  PD.mk = mk;
  var uid = 0;
  PD.ui = {
    group: function (parent, title) {
      var g = mk('div', 'ctl-group', parent);
      if (title) mk('div', 'ctl-title', g, title);
      return g;
    },
    slider: function (parent, o, onInput) {
      var id = 'ctl' + ++uid;
      var wrap = mk('div', 'ctl', parent);
      var top = mk('div', 'ctl-top', wrap);
      var lab = mk('label', 'ctl-l', top, o.label);
      lab.htmlFor = id;
      var out = mk('output', 'ctl-v', top);
      var inp = mk('input', null, wrap);
      inp.type = 'range'; inp.id = id;
      inp.min = o.min; inp.max = o.max; inp.step = o.step || 0.01; inp.value = o.value;
      if (o.ends) {
        var ends = mk('div', 'ctl-ends', wrap);
        mk('span', null, ends, o.ends[0]);
        mk('span', null, ends, o.ends[1]);
      }
      var fmt = o.fmt || function (v) { return PD.fmt(v); };
      function upd(fire) {
        var v = parseFloat(inp.value);
        out.textContent = fmt(v);
        if (fire && onInput) onInput(v);
      }
      inp.addEventListener('input', function () { upd(true); });
      upd(false);
      return {
        el: wrap,
        get: function () { return parseFloat(inp.value); },
        set: function (v, fire) { inp.value = v; upd(fire); }
      };
    },
    button: function (parent, label, onClick, cls) {
      var b = mk('button', 'btn' + (cls ? ' ' + cls : ''), parent, label);
      b.type = 'button';
      b.addEventListener('click', onClick);
      return b;
    },
    row: function (parent) { return mk('div', 'btn-row', parent); },
    seg: function (parent, opts, value, onChange, label) {
      var wrap = mk('div', 'seg-wrap', parent);
      if (label) mk('div', 'ctl-l', wrap, label);
      var seg = mk('div', 'seg', wrap);
      seg.setAttribute('role', 'radiogroup');
      var btns = opts.map(function (op) {
        var b = mk('button', 'seg-b', seg, op.label);
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.addEventListener('click', function () { set(op.v, true); });
        return b;
      });
      function set(v, fire) {
        value = v;
        opts.forEach(function (op, i) {
          var on = op.v === v;
          btns[i].classList.toggle('on', on);
          btns[i].setAttribute('aria-checked', on ? 'true' : 'false');
        });
        if (fire && onChange) onChange(v);
      }
      set(value, false);
      return { el: wrap, set: set, get: function () { return value; } };
    },
    check: function (parent, label, value, onChange) {
      var lab = mk('label', 'chk', parent);
      var inp = mk('input', null, lab);
      inp.type = 'checkbox'; inp.checked = !!value;
      mk('span', null, lab, label);
      inp.addEventListener('change', function () { onChange && onChange(inp.checked); });
      return { el: lab, get: function () { return inp.checked; }, set: function (v) { inp.checked = v; } };
    },
    readouts: function (parent) {
      var box = mk('dl', 'readouts', parent);
      return {
        el: box,
        add: function (label, cls) {
          var dt = mk('dt', null, box, label);
          var dd = mk('dd', cls || null, box, '—');
          return { set: function (t) { dd.textContent = t; }, dd: dd, dt: dt };
        }
      };
    },
    playBtn: function (parent, anim) {
      var b = PD.ui.button(parent, anim.running ? '暂停' : '播放', function () { anim.toggle(); });
      anim.onState = function (r) { b.textContent = r ? '暂停' : '播放'; };
      return b;
    }
  };

  /* ---------- 绘图 ---------- */
  PD.font = function (size, weight) {
    return (weight || 400) + ' ' + size + 'px "PD Sans","Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
  };
  PD.text = function (ctx, s, x, y, o) {
    o = o || {};
    ctx.font = PD.font(o.size || 12, o.weight);
    ctx.fillStyle = o.color || PD.C.ink2;
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = o.base || 'alphabetic';
    ctx.fillText(s, x, y);
  };
  // 可变粗细的折线：pts=[[x,y],...]，wfn(i) 返回线宽
  PD.vline = function (ctx, pts, wfn, color, alpha) {
    if (pts.length < 2) return;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    for (var i = 1; i < pts.length; i++) {
      ctx.lineWidth = Math.max(0.5, wfn(i));
      ctx.beginPath();
      ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
      ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  PD.line = function (ctx, pts, color, width, dash, alpha) {
    if (pts.length < 2) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = width || 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.setLineDash(dash || []);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  };
  PD.hline = function (ctx, x0, x1, y, color, width, dash) {
    PD.line(ctx, [[x0, y], [x1, y]], color, width, dash);
  };
  PD.vrule = function (ctx, x, y0, y1, color, width, dash) {
    PD.line(ctx, [[x, y0], [x, y1]], color, width, dash);
  };
  // 坐标轴框：返回映射函数
  PD.frame = function (ctx, box, xr, yr, o) {
    o = o || {};
    var X = function (v) { return box.x + ((v - xr[0]) / (xr[1] - xr[0])) * box.w; };
    var Y = function (v) { return box.y + box.h - ((v - yr[0]) / (yr[1] - yr[0])) * box.h; };
    ctx.strokeStyle = PD.C.rule;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(box.x, box.y);
    ctx.lineTo(box.x, box.y + box.h);
    ctx.lineTo(box.x + box.w, box.y + box.h);
    ctx.stroke();
    if (o.xlabel) PD.text(ctx, o.xlabel, box.x + box.w, box.y + box.h + 16, { align: 'right', size: 11, color: PD.C.muted });
    if (o.ylabel) PD.text(ctx, o.ylabel, box.x + 4, box.y - 6, { size: 11, color: PD.C.muted });
    return { X: X, Y: Y };
  };
  PD.clear = function (c) { c.ctx.clearRect(0, 0, c.w, c.h); };

  /* 页面就绪后运行所有注册的实验 */
  PD._labs = [];
  PD.lab = function (fn) { PD._labs.push(fn); };
  PD.start = function () {
    PD.initColors();
    PD._labs.forEach(function (fn) {
      try { fn(); } catch (e) { console.error(e); }
    });
  };
})();
