/* 第八章：行为不是单位——同样的表型，不同的机制；不同的表型，同样的机制 */
PD.lab(function () {
  var fig = document.getElementById('lab-beh');
  if (!fig) return;
  var box = fig.querySelector('.beh');
  var out = fig.querySelector('.beh-out');
  var ROWS = [
    { who: '甲', act: '跑步', mech: '对“长期健康”这条前瞻的持续确认', m: 1,
      txt: '<b>甲</b>的跑步，是对“长期健康”这条前瞻的持续确认。中断之后失去的是确认：那条前瞻的精度开始下滑，表现为隐约的担忧、对身体的过度留意。' },
    { who: '乙', act: '跑步', mech: '两段思维密集工作之间的过渡，卸下认知负荷', m: 2,
      txt: '<b>乙</b>的跑步，是两段思维密集工作之间的过渡。中断之后失去的是间隔：工作和工作黏在一起，表现为疲惫、烦躁、注意力涣散，和健康无关。' },
    { who: '丙', act: '跑步', mech: '“我是一个自律的人”在每日运行中的确认', m: 3,
      txt: '<b>丙</b>的跑步，是“我是一个自律的人”在每日运行中的确认。中断之后受到冲击的是自我表征：哪怕只停了三天，也可能体验为自我评价的动摇。' },
    { who: '丁', act: '跑步', mech: '一个持续的内感受偏差，需要结构确定、可以依靠的出口', m: 4, alt: '喝酒？刷手机？',
      txt: '<b>丁</b>的跑步，在处理一个持续的内感受偏差：它提供一个结构确定、可以依靠的出口。中断之后偏差还在，只是失去了出口，于是开始找别的出口。先找到哪一个，取决于可用路径的阻力，而不取决于偏差本身。' },
    { who: '戊', act: '喝酒', mech: '一个持续的内感受偏差，需要结构确定、可以依靠的出口', m: 4, alt: '跑步？刷手机？',
      txt: '<b>戊</b>喝酒，和丁跑步，处理的是同一类偏差。表型上一个叫“健康习惯”、一个叫“成瘾”，机制上却是近亲。只中断喝酒而不处理那个偏差，它会去找下一条低阻力的路。' }
  ];
  var head = PD.mk('div', 'beh-row beh-head', box);
  PD.mk('span', null, head, '');
  PD.mk('span', null, head, '表型层：行为');
  PD.mk('span', null, head, '');
  PD.mk('span', null, head, '机制层：它处理的是什么');
  var els = ROWS.map(function (r, i) {
    var row = PD.mk('div', 'beh-row', box);
    var who = PD.mk('button', 'beh-who', row, r.who);
    who.type = 'button';
    who.setAttribute('aria-pressed', 'false');
    who.setAttribute('aria-label', '中断' + r.who + '的' + r.act);
    var actCell = PD.mk('span', 'beh-actc', row);
    var act = PD.mk('span', 'beh-act', actCell, r.act);
    var alt = PD.mk('span', 'beh-alt', actCell, '找别的出口：' + (r.alt || ''));
    alt.hidden = true;
    PD.mk('span', 'beh-arrow', row, '→');
    var mech = PD.mk('span', 'beh-mech m' + r.m, row);
    PD.mk('span', 'beh-mt', mech, r.mech);
    var meter = PD.mk('span', 'beh-meter', mech);
    var fill = PD.mk('i', null, meter);
    var st = { cut: false, timer: 0 };
    who.addEventListener('click', function () {
      st.cut = !st.cut;
      row.classList.toggle('cut', st.cut);
      who.setAttribute('aria-pressed', st.cut ? 'true' : 'false');
      clearTimeout(st.timer);
      if (st.cut) {
        fill.style.width = '100%';
        out.innerHTML = r.txt;
        if (r.alt) st.timer = setTimeout(function () { alt.hidden = false; }, PD.reduced ? 0 : 900);
      } else {
        fill.style.width = '0';
        alt.hidden = true;
        summary();
      }
    });
    return { row: row, st: st };
  });
  function summary() {
    var cut = els.filter(function (e) { return e.st.cut; }).length;
    if (!cut) out.innerHTML = '四个人都在跑步，表型完全一样。点击“甲”“乙”“丙”“丁”，依次中断他们的跑步，看看失去的是不是同一样东西。';
  }
  summary();
});
