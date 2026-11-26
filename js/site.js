/* ============================================================
   St.Cassini — site.js
   1. 从 content/site.json 载入全部文字
   2. 渲染列表
   3. 动效：背景色连续过渡 / 进场揭示 / 导航状态 / Unix 时间戳
   无任何第三方依赖。
   ============================================================ */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- 工具 ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function get(obj, path) {
    return path.split('.').reduce(function (o, k) {
      return (o == null) ? undefined : o[k];
    }, obj);
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------------- 文本注入 ---------------- */
  function injectText(site) {
    $$('[data-t]').forEach(function (node) {
      var v = get(site, node.getAttribute('data-t'));
      if (typeof v === 'string') node.textContent = v;
    });
    var title = get(site, 'meta.title');
    var desc = get(site, 'meta.description');
    if (title) document.title = title;
    if (desc) {
      var m = $('meta[name="description"]');
      if (m) m.setAttribute('content', desc);
    }
  }

  /* ---------------- 列表渲染 ---------------- */
  function renderAbout(site) {
    var body = $('[data-about-body]');
    var facts = $('[data-about-facts]');
    if (body && site.about && site.about.paragraphs) {
      site.about.paragraphs.forEach(function (p) { body.appendChild(el('p', null, p)); });
    }
    if (facts && site.about && site.about.facts) {
      site.about.facts.forEach(function (f) {
        var row = el('div');
        row.appendChild(el('dt', null, f.k));
        row.appendChild(el('dd', null, f.v));
        facts.appendChild(row);
      });
    }
  }

  function renderWorks(site) {
    var list = $('[data-works-list]');
    if (!list || !site.works || !site.works.items) return;
    site.works.items.forEach(function (it) {
      var li = el('li');
      var row = el(it.link ? 'a' : 'div', 'works__row');
      if (it.link) { row.href = it.link; row.target = '_blank'; row.rel = 'noopener'; }

      row.appendChild(el('span', 'works__no', it.no || ''));

      var main = el('div', 'works__main');
      var t = el('span', 'works__title', it.title || '');
      var arrow = el('span', 'works__arrow', '↗');
      arrow.setAttribute('aria-hidden', 'true');
      t.appendChild(arrow);
      main.appendChild(t);
      if (it.subtitle) main.appendChild(el('span', 'works__sub', it.subtitle));
      if (it.note) main.appendChild(el('span', 'works__note', it.note));
      row.appendChild(main);

      row.appendChild(el('span', 'works__year', it.year || ''));
      li.appendChild(row);
      list.appendChild(li);
    });
  }

  function renderWriting(site) {
    var list = $('[data-writing-list]');
    if (!list || !site.writing || !site.writing.items) return;
    site.writing.items.forEach(function (it) {
      var li = el('li');
      var row = el(it.link ? 'a' : 'div', 'writing__row');
      if (it.link) { row.href = it.link; row.target = '_blank'; row.rel = 'noopener'; }

      row.appendChild(el('span', 'writing__date', it.date || ''));
      var main = el('div');
      main.appendChild(el('span', 'writing__title', it.title || ''));
      if (it.excerpt) main.appendChild(el('span', 'writing__excerpt', it.excerpt));
      row.appendChild(main);
      li.appendChild(row);
      list.appendChild(li);
    });
  }

  function renderContact(site) {
    var list = $('[data-contact-list]');
    if (!list || !site.contact || !site.contact.links) return;
    site.contact.links.forEach(function (it) {
      var li = el('li');
      var a = el('a', 'contact__row');
      a.href = it.href || '#';
      if (/^https?:/.test(it.href || '')) { a.target = '_blank'; a.rel = 'noopener'; }

      a.appendChild(el('span', 'contact__label', it.label || ''));
      a.appendChild(el('span', 'contact__value', it.value || ''));
      var arrow = el('span', 'contact__arrow', '↗');
      arrow.setAttribute('aria-hidden', 'true');
      a.appendChild(arrow);
      li.appendChild(a);
      list.appendChild(li);
    });
  }

  /* ---------------- 首屏逐词揭示 ---------------- */
  function splitHeroWords() {
    var h = $('.hero__statement');
    if (!h || h.dataset.split === '1') return;
    var text = h.textContent.trim();
    h.textContent = '';
    text.split(/\s+/).forEach(function (word, i) {
      var w = el('span', 'w');
      w.style.setProperty('--i', i);
      var inner = el('i', null, word);
      w.appendChild(inner);
      h.appendChild(w);
      if (i < text.split(/\s+/).length - 1) h.appendChild(document.createTextNode(' '));
    });
    h.dataset.split = '1';
  }

  /* ---------------- 进场揭示 ---------------- */
  function initReveal() {
    var nodes = $$('[data-reveal]');
    if (reduce || !('IntersectionObserver' in window)) {
      nodes.forEach(function (n) { n.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    nodes.forEach(function (n) { io.observe(n); });

    var hero = $('.hero__statement');
    if (hero) {
      // 不用 rAF：后台标签页/某些环境会把 rAF 挂起，文字会一直卡在遮罩下面
      setTimeout(function () { hero.classList.add('is-in'); }, 120);
    }

    // 兜底：2.6s 后凡是已经进入视口但还没显示出来的，直接写死为可见。
    // 应对过渡被冻结、IO 不回调等异常环境，保证文字永远不会"消失了找不回来"。
    setTimeout(function () {
      var vh = window.innerHeight;
      $$('[data-reveal]').forEach(function (n) {
        var r = n.getBoundingClientRect();
        if (r.top < vh && r.bottom > 0) {
          n.style.transition = 'none';
          n.style.opacity = '1';
          n.style.transform = 'none';
        }
      });
      $$('.hero__statement .w > i').forEach(function (i) {
        i.style.transition = 'none';
        i.style.transform = 'none';
      });
    }, 2600);
  }

  /* ---------------- 背景色连续过渡 ---------------- */
  function initBgMorph() {
    var bgLayer = $('[data-bg-layer]');
    var secs = $$('[data-bg]');
    if (!bgLayer || !secs.length) return;

    function hexToRgb(h) {
      h = h.replace('#', '');
      if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }

    var stops = [];

    function measure() {
      stops = secs.map(function (s) {
        return { y: s.offsetTop, rgb: hexToRgb(s.getAttribute('data-bg')) };
      });
    }

    function lerp(a, b, t) { return a + (b - a) * t; }
    function smooth(t) { return t * t * (3 - 2 * t); }

    var last = '';
    function paint() {
      var vh = window.innerHeight;
      // 以视口中线为采样点
      var y = window.scrollY + vh * 0.5;

      var out;
      if (y <= stops[0].y) {
        out = stops[0].rgb;
      } else if (y >= stops[stops.length - 1].y) {
        out = stops[stops.length - 1].rgb;
      } else {
        var i = 0;
        while (i < stops.length - 2 && y >= stops[i + 1].y) i++;
        var a = stops[i], b = stops[i + 1];
        // 过渡带以「下一章节的顶边」为中心，半宽取视口与章节高度的较小者
        // → 章节中段保持纯色，只在交界处平滑过渡
        var h = Math.max(1, Math.min(vh * 0.45, (b.y - a.y) * 0.35));
        var t = smooth(clamp((y - (b.y - h)) / (2 * h), 0, 1));
        out = [
          Math.round(lerp(a.rgb[0], b.rgb[0], t)),
          Math.round(lerp(a.rgb[1], b.rgb[1], t)),
          Math.round(lerp(a.rgb[2], b.rgb[2], t))
        ];
      }
      var css = 'rgb(' + out[0] + ',' + out[1] + ',' + out[2] + ')';
      if (css !== last) {
        last = css;
        bgLayer.style.backgroundColor = css;
        document.documentElement.style.setProperty('--page-bg', css);
      }
    }

    measure();
    paint();

    var ticking = false;
    function onScroll() {
      // 计算量极小（几次算术 + 一次背景色写入），直接在滚动回调里执行，
      // 不依赖 rAF —— 某些嵌入式 / 无头环境里 rAF 可能被节流或停摆
      paint();
      ticking = false;
    }
    ticking = false;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { measure(); paint(); });
    // 字体加载完成后高度会变，重测一次
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { measure(); paint(); });
    }
    window.addEventListener('load', function () { measure(); paint(); });
  }

  /* ---------------- 导航状态 + 进度条 ---------------- */
  function initNav() {
    var secs = $$('section[id]');
    var links = $$('.nav__links a');
    var secLabel = $('[data-nav-section]');
    var bar = $('[data-progress]');
    if (!secs.length) return;

    var current = '';

    function update() {
      var y = window.scrollY + window.innerHeight * 0.45;
      var active = secs[0];
      for (var i = 0; i < secs.length; i++) {
        if (secs[i].offsetTop <= y) active = secs[i];
      }
      if (active.id !== current) {
        current = active.id;
        links.forEach(function (a) {
          var on = a.getAttribute('href') === '#' + active.id;
          a.setAttribute('aria-current', on ? 'true' : 'false');
        });
        if (secLabel) {
          var n = active.getAttribute('data-sec') || '';
          secLabel.textContent = n === '06' ? 'END' : (n ? n + ' / 05' : '');
        }
      }

      if (bar) {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        var p = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
        bar.style.width = (p * 100).toFixed(2) + '%';
      }
    }

    var ticking = false;
    window.addEventListener('scroll', function () {
      update();
      ticking = false;
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ---------------- Unix 时间戳 ---------------- */
  function initEpoch() {
    var host = $('[data-epoch]');
    var digits = $('[data-epoch-digits]');
    if (!host || !digits) return;

    var lastVal = -1;
    var beatTimer = null;

    function tick() {
      var v = Math.floor(Date.now() / 1000);
      if (v === lastVal) return;
      lastVal = v;
      digits.textContent = String(v).padStart(10, '0');

      if (!reduce) {
        host.classList.add('is-beat');
        clearTimeout(beatTimer);
        beatTimer = setTimeout(function () { host.classList.remove('is-beat'); }, 130);
      }
    }

    tick();
    setInterval(tick, 200);
    // 切回标签页时立刻对齐
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) tick();
    });
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    fetch('content/site.json', { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (site) {
        injectText(site);
        renderAbout(site);
        renderWorks(site);
        renderWriting(site);
        renderContact(site);
        splitHeroWords();
        initReveal();
        initBgMorph();
        initNav();
        initEpoch();
        document.documentElement.classList.add('is-ready');
      })
      .catch(function (err) {
        // file:// 直接双击打开时，浏览器会阻止读取 content/site.json —— 这是安全策略，不是页面坏了
        console.error('[site] 内容载入失败：', err);
        document.body.classList.add('is-error');
        var h = $('.hero__statement');
        var cn = $('.hero__cn');
        if (h) h.textContent = '本地直接双击打不开，需要走本地服务器。';
        if (cn) {
          cn.textContent = '浏览器安全策略禁止 file:// 页面读取旁边的 content/site.json。' +
            '双击本文件夹里的「本地预览.cmd」即可，或用线上地址访问。';
        }
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
