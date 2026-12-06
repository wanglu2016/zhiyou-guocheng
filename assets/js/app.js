/* 页面：目录高亮，启动所有实验 */
(function () {
  function init() {
    PD.start();
    var links = Array.prototype.slice.call(document.querySelectorAll('.rail li a'));
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    if (!window.IntersectionObserver) return;
    var current = null;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) {
          var a = map[e.target.id];
          if (!a || a === current) return;
          if (current) current.classList.remove('on');
          a.classList.add('on');
          current = a;
          if (window.matchMedia('(max-width: 960px)').matches) {
            var rail = document.querySelector('.rail');
            rail.scrollTo({ left: a.offsetLeft - 60, behavior: 'auto' });
          }
        }
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
