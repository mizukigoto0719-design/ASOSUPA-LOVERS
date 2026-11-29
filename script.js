(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 0. 画像プレースホルダー ----------
     images/ にファイルを置けば本物の画像が表示され、無い場合だけ仮画像を生成します。 */
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function placeholder(img) {
    if (img.dataset.phDone) return;
    img.dataset.phDone = '1';
    const w = Number(img.getAttribute('width')) || 800;
    const h = Number(img.getAttribute('height')) || 600;
    const label = img.dataset.ph || 'IMAGE';
    const file = (img.getAttribute('src') || '').split('/').pop();
    let hash = 0;
    for (const c of label) hash = (hash * 31 + c.charCodeAt(0)) % 360;
    const m = Math.min(w, h);
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hash} 70% 88%)"/><stop offset="1" stop-color="hsl(${(hash + 55) % 360} 70% 78%)"/></linearGradient></defs>` +
      `<rect width="100%" height="100%" fill="url(#g)"/>` +
      `<path d="M0 ${h * .8} L${w * .26} ${h * .52} L${w * .44} ${h * .7} L${w * .68} ${h * .4} L${w} ${h * .82} V${h} H0Z" fill="hsl(${hash} 45% 58%)" fill-opacity=".4"/>` +
      `<circle cx="${w * .8}" cy="${h * .22}" r="${m * .08}" fill="#fff" fill-opacity=".75"/>` +
      `<text x="50%" y="47%" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="${Math.max(13, m * .085)}" fill="#3a3d33" fill-opacity=".75">${esc(label)}</text>` +
      `<text x="50%" y="${47 + (m * .13 / h) * 100}%" text-anchor="middle" font-family="monospace" font-size="${Math.max(10, m * .05)}" fill="#3a3d33" fill-opacity=".55">${esc(file)}</text>` +
      `</svg>`;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function watchImages(root) {
    $$('img', root).forEach((img) => {
      if (img.dataset.phDone || img.dataset.phWatch) return;
      img.dataset.phWatch = '1';
      if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) placeholder(img);
      else img.addEventListener('error', () => placeholder(img), { once: true });
    });
  }
  watchImages(document);

  /* ---------- 1. モーションタイポグラフィ ---------- */
  function splitText(el) {
    if (el.dataset.splitDone) return;
    el.dataset.splitDone = '1';
    const text = el.textContent.trim();
    const chars = Array.from(text);
    const n = Math.max(1, chars.filter((c) => c.trim()).length - 1);
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = text;
    const vis = document.createElement('span');
    vis.setAttribute('aria-hidden', 'true');
    let idx = 0;
    chars.forEach((c) => {
      if (!c.trim()) { vis.appendChild(document.createTextNode(c)); return; }
      const s = document.createElement('span');
      s.className = 'ch';
      s.style.setProperty('--i', idx++);
      s.style.setProperty('--n', n);
      s.textContent = c;
      vis.appendChild(s);
    });
    el.textContent = '';
    el.append(sr, vis);
  }
  $$('[data-split]').forEach(splitText);

  const revealTargets = $$('[data-split], .reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.2, rootMargin: '0px 0px -6% 0px' });
    revealTargets.forEach((el) => io.observe(el));
  } else {
    revealTargets.forEach((el) => el.classList.add('is-in'));
  }

  /* ---------- 3. パララックス ---------- */
  const px = $$('[data-parallax]');
  let ticking = false;
  function parallax() {
    ticking = false;
    const vh = window.innerHeight;
    px.forEach((el) => {
      const r = el.getBoundingClientRect();
      const cur = el._py || 0;
      const naturalCenter = r.top + r.height / 2 - cur;
      const dist = naturalCenter - vh / 2;
      if (Math.abs(dist) > vh * 1.6) return;
      const speed = parseFloat(el.dataset.parallax) || 0;
      const next = Math.round(-dist * speed * 10) / 10;
      el._py = next;
      el.style.setProperty('--py', next + 'px');
    });
  }
  function requestParallax() { if (!ticking) { ticking = true; requestAnimationFrame(parallax); } }
  if (!reduce) {
    window.addEventListener('scroll', requestParallax, { passive: true });
    window.addEventListener('resize', requestParallax);
    parallax();
  }

  /* ---------- 共通: スクロール固定 / 背景の無効化 ---------- */
  const locks = new Set();
  function lock(on, key) {
    on ? locks.add(key) : locks.delete(key);
    document.documentElement.style.overflow = locks.size ? 'hidden' : '';
  }
  const bgEls = () => $$('main, footer, #menuBtn, #menuPanel');
  function inertBg(on, except) {
    bgEls().forEach((el) => { if (el !== except) el.inert = on; });
  }

  /* ---------- 2. ハンバーガーメニュー ---------- */
  const menuBtn = $('#menuBtn');
  const menu = $('#menuPanel');
  const menuLabel = $('.menu-btn__label', menuBtn);
  let menuOpen = false;
  let menuTimer = 0;
  function setMenu(open, restoreFocus = true) {
    menuOpen = open;
    clearTimeout(menuTimer);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuLabel.textContent = open ? 'CLOSE' : 'MENU';
    document.body.classList.toggle('menu-open', open);
    lock(open, 'menu');
    $$('main, footer').forEach((el) => { el.inert = open; });
    if (open) {
      menu.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add('is-open')));
      menuTimer = setTimeout(() => { const a = $('a', menu); if (a && menuOpen) a.focus({ preventScroll: true }); }, reduce ? 0 : 400);
    } else {
      menu.classList.remove('is-open');
      menuTimer = setTimeout(() => { if (!menuOpen) menu.hidden = true; }, reduce ? 0 : 700);
      if (restoreFocus) menuBtn.focus({ preventScroll: true });
    }
  }
  menuBtn.addEventListener('click', () => setMenu(!menuOpen));
  $$('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false, false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuOpen) setMenu(false);
  });

  /* ---------- フロア切り替え ---------- */
  const floors = $$('.floor');
  const mapImg = $('#mapImg');
  const badge = $('#mapBadge');
  function selectFloor(btn, focus) {
    floors.forEach((b) => {
      const on = b === btn;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    $('#badgeFloor').textContent = btn.dataset.floor;
    $('#badgeName').textContent = btn.dataset.short;
    $('#mapTitle').textContent = btn.dataset.title;
    $('#mapText').textContent = btn.dataset.text;
    [mapImg, badge].forEach((el) => { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); });
    if (focus) btn.focus();
  }
  floors.forEach((b, i) => {
    b.addEventListener('click', () => selectFloor(b));
    b.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      selectFloor(floors[(i + d + floors.length) % floors.length], true);
    });
  });

  /* ---------- 5. モーダルウィンドウ ---------- */
  const modal = $('#modal');
  const modalBody = $('#modalBody');
  const modalClose = $('#modalClose');
  let modalOpen = false;
  let lastFocus = null;
  let modalTimer = 0;
  function openModal(content, trigger) {
    clearTimeout(modalTimer);
    modalBody.replaceChildren(content);
    watchImages(modalBody);
    lastFocus = trigger || document.activeElement;
    modal.hidden = false;
    modalOpen = true;
    lock(true, 'modal');
    inertBg(true);
    requestAnimationFrame(() => requestAnimationFrame(() => modal.classList.add('is-open')));
    modalClose.focus({ preventScroll: true });
  }
  function closeModal() {
    if (!modalOpen) return;
    modalOpen = false;
    modal.classList.remove('is-open');
    lock(false, 'modal');
    inertBg(false);
    $$('main, footer').forEach((el) => { el.inert = menuOpen; });
    modalTimer = setTimeout(() => { if (!modalOpen) { modal.hidden = true; modalBody.replaceChildren(); } }, reduce ? 0 : 400);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  /* ---------- 4. スライドショー ---------- */
  function initSlider(root) {
    const slides = $$('.slide', root);
    const n = slides.length;
    const dotsWrap = $('.slider__dots', root);
    const viewport = $('.slider__viewport', root);
    const pauseBtn = $('.slider__pause', root);
    let i = 0;
    let timer = 0;
    let paused = reduce;
    let hovering = false;
    const dots = slides.map((s, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', (k + 1) + '枚目を表示');
      b.addEventListener('click', () => go(k, true));
      dotsWrap.appendChild(b);
      return b;
    });
    function render() {
      slides.forEach((s, k) => {
        let d = (((k - i) % n) + n) % n;
        if (d > n / 2) d -= n;
        s.dataset.pos = Math.abs(d) <= 1 ? String(d) : 'x';
        s.setAttribute('aria-hidden', d === 0 ? 'false' : 'true');
      });
      dots.forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
    }
    function go(k, user) {
      i = ((k % n) + n) % n;
      render();
      if (user) restart();
    }
    function tick() { if (!paused && !hovering && !document.hidden) go(i + 1); }
    function restart() { clearInterval(timer); if (!reduce) timer = setInterval(tick, 5200); }
    $('.slider__btn--prev', root).addEventListener('click', () => go(i - 1, true));
    $('.slider__btn--next', root).addEventListener('click', () => go(i + 1, true));
    slides.forEach((s, k) => s.addEventListener('click', () => {
      if (s.dataset.pos === '-1' || s.dataset.pos === '1') {
        go(k, true);
      } else if (s.dataset.pos === '0' && s.dataset.modalTemplate) {
        const tpl = document.getElementById(s.dataset.modalTemplate);
        if (tpl) openModal(tpl.content.cloneNode(true), s);
      }
    }));
    viewport.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1, true); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1, true); }
    });
    // スワイプ
    let startX = 0, startY = 0, tracking = false;
    viewport.addEventListener('pointerdown', (e) => { startX = e.clientX; startY = e.clientY; tracking = true; });
    viewport.addEventListener('pointerup', (e) => {
      if (!tracking) return;
      tracking = false;
      const dx = e.clientX - startX, dy = e.clientY - startY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(i + (dx < 0 ? 1 : -1), true);
    });
    viewport.addEventListener('pointercancel', () => { tracking = false; });
    root.addEventListener('pointerenter', () => { hovering = true; });
    root.addEventListener('pointerleave', () => { hovering = false; });
    pauseBtn.addEventListener('click', () => {
      paused = !paused;
      pauseBtn.textContent = paused ? '▶' : '❚❚';
      pauseBtn.setAttribute('aria-label', paused ? '自動再生を開始' : '自動再生を停止');
    });
    if (reduce) { pauseBtn.textContent = '▶'; pauseBtn.setAttribute('aria-label', '自動再生を開始'); }
    render();
    restart();
  }
  $$('[data-slider]').forEach(initSlider);

  /* ---------- Instagram 絞り込み ---------- */
  const tabs = $$('.tabs [role="tab"]');
  const photoItems = $$('.photos li');
  tabs.forEach((t) => t.addEventListener('click', () => {
    tabs.forEach((x) => x.setAttribute('aria-selected', String(x === t)));
    const f = t.dataset.filter;
    photoItems.forEach((li) => {
      const show = f === 'all' || li.dataset.type === f;
      li.hidden = !show;
      if (show) { li.classList.remove('pop'); void li.offsetWidth; li.classList.add('pop'); }
    });
  }));

  $$('[data-modal-template]').forEach((btn) => {
    if (btn.classList.contains('slide')) return;
    btn.addEventListener('click', () => {
      const tpl = document.getElementById(btn.dataset.modalTemplate);
      if (tpl) openModal(tpl.content.cloneNode(true), btn);
    });
  });
  $$('[data-modal-photo]').forEach((btn) => btn.addEventListener('click', () => {
    const src = $('img', btn);
    const frag = document.createDocumentFragment();
    const wrap = document.createElement('div');
    wrap.className = 'modal__img modal__img--photo';
    const img = document.createElement('img');
    img.className = 'fill';
    img.src = src.currentSrc || src.src;
    img.alt = src.alt;
    img.width = src.width || 800;
    img.height = src.height || 600;
    img.dataset.ph = src.dataset.ph || 'IMAGE';
    img.dataset.phDone = src.dataset.phDone || '';
    const text = document.createElement('div');
    text.className = 'modal__text';
    text.innerHTML = '<p class="modal__date">#阿蘇カルデラスパ</p>';
    const h = document.createElement('h2');
    h.textContent = src.alt;
    text.appendChild(h);
    wrap.appendChild(img);
    frag.append(wrap, text);
    openModal(frag, btn);
  }));
  modal.addEventListener('click', (e) => { if (e.target.closest('[data-modal-close]')) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (!modalOpen) return;
    if (e.key === 'Escape') { closeModal(); return; }
    if (e.key === 'Tab') {
      const f = $$('button, a[href], [tabindex]:not([tabindex="-1"])', $('.modal__panel', modal)).filter((el) => !el.disabled);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------- 6. アコーディオン ---------- */
  $$('[data-accordion]').forEach((group) => {
    const single = group.dataset.accordion === 'single';
    const items = $$('.acc__item', group);
    items.forEach((item) => {
      const btn = $('.acc__btn', item);
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('is-open');
        if (single && willOpen) {
          items.forEach((o) => {
            if (o !== item && o.classList.contains('is-open')) {
              o.classList.remove('is-open');
              $('.acc__btn', o).setAttribute('aria-expanded', 'false');
            }
          });
        }
        item.classList.toggle('is-open', willOpen);
        btn.setAttribute('aria-expanded', String(willOpen));
      });
    });
  });
})();