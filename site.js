/* XTECH storefront: cart store, drawer, search, mobile menu, reveal. No dependencies. */
(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var money = function (n) { return 'PKR ' + Number(n || 0).toLocaleString('en-US'); };
  var MAX = 10, KEY = 'xtech_cart_v1';

  // ---------------------------------------------------------------- cart store (localStorage, variant-aware)
  var listeners = [];
  function read() {
    try {
      var a = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(a) ? a.filter(function (i) { return i && Number.isInteger(i.v) && i.q > 0; }).map(function (i) { return { v: i.v, q: Math.min(MAX, Math.floor(i.q)) }; }) : [];
    } catch (e) { return []; }
  }
  var items = read();
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) { /* private mode: cart lives for this page only */ } listeners.forEach(function (f) { f(); }); }
  var cart = {
    items: function () { return items.slice(); },
    count: function () { return items.reduce(function (s, i) { return s + i.q; }, 0); },
    add: function (v, q) { var f = items.find(function (i) { return i.v === v; }); if (f) f.q = Math.min(MAX, f.q + (q || 1)); else items.push({ v: v, q: Math.min(MAX, q || 1) }); persist(); },
    set: function (v, q) { var f = items.find(function (i) { return i.v === v; }); if (!f) return; if (q < 1) items = items.filter(function (i) { return i.v !== v; }); else f.q = Math.min(MAX, q); persist(); },
    remove: function (v) { items = items.filter(function (i) { return i.v !== v; }); persist(); },
    clear: function () { items = []; persist(); },
    onChange: function (f) { listeners.push(f); }
  };
  window.addEventListener('storage', function (e) { if (e.key === KEY) { items = read(); listeners.forEach(function (f) { f(); }); } });

  function post(url, body) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || 'Request failed'); e.fields = j.fields; e.status = r.status; throw e; } return j; });
    });
  }
  function quote(method, city) {
    return post('/api/quote', { items: items.map(function (i) { return { variantId: i.v, qty: i.q }; }), payment_method: method || null, city: city || '' }).then(function (q) {
      // prune anything the server says no longer exists, clamp quantities to stock
      var changed = false;
      q.issues.forEach(function (is) { if (is.problem === 'removed') { items = items.filter(function (i) { if (i.v === is.variantId) { changed = true; return false; } return true; }); } });
      q.lines.forEach(function (l) { var f = items.find(function (i) { return i.v === l.variantId; }); if (f && l.problem === 'limited' && f.q !== l.qty) { f.q = l.qty; changed = true; } });
      if (changed) { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} }
      return q;
    });
  }

  // ---------------------------------------------------------------- toast
  var toastEl = $('[data-toast]'), toastT;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg; toastEl.hidden = false;
    requestAnimationFrame(function () { toastEl.classList.add('show'); });
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('show'); setTimeout(function () { toastEl.hidden = true; }, 300); }, 2200);
  }

  window.XT = { cart: cart, quote: quote, post: post, esc: esc, money: money, toast: toast, MAX: MAX, refresh: function () { renderBadge(); renderDrawer(); } };

  // ---------------------------------------------------------------- badge
  var badge = $('[data-cart-count]');
  function renderBadge(bump) {
    if (!badge) return;
    var n = cart.count();
    badge.hidden = n === 0; badge.textContent = n;
    if (bump) { badge.classList.remove('bump'); void badge.offsetWidth; badge.classList.add('bump'); }
  }

  // ---------------------------------------------------------------- drawer
  var drawer = $('#drawer'), scrim = $('.scrim'), dBody = $('[data-cart-body]'), dFoot = $('[data-cart-foot]'), lastFocus = null;
  var lineHtml = window.XT_lineHtml = function (l, opts) {
    opts = opts || {};
    return '<li data-line="' + l.variantId + '"><div class="lthumb">' + (l.image ? '<img src="' + esc(l.image) + '" alt="" loading="lazy">' : '') + '</div>' +
      '<div class="lmain"><strong><a href="/products/' + esc(l.slug) + '">' + esc(l.name) + '</a></strong>' + (l.variantLabel ? '<span>' + esc(l.variantLabel) + '</span>' : '') +
      '<span>' + money(l.unitPrice) + ' each</span>' +
      '<div class="line-ctl"><div class="qty-s" role="group" aria-label="Quantity for ' + esc(l.name) + '"><button type="button" data-dec="' + l.variantId + '" aria-label="Decrease quantity">−</button><span>' + l.qty + '</span><button type="button" data-inc="' + l.variantId + '" aria-label="Increase quantity"' + (l.qty >= MAX || l.atLimit ? ' disabled' : '') + '>+</button></div>' +
      '<button type="button" class="rm" data-rm="' + l.variantId + '">Remove</button></div>' +
      (l.problem === 'out_of_stock' ? '<div class="warn">Out of stock: remove this item to continue.</div>' : l.problem === 'limited' ? '<div class="warn">We could not add that many of this item. Quantity adjusted.</div>' : '') +
      '</div><div class="lprice">' + (l.available ? money(l.lineTotal) : '') + '</div></li>';
  };
  var seq = 0;
  function renderDrawer() {
    if (!dBody) return;
    if (!cart.count()) {
      dBody.innerHTML = '<div class="empty"><h2>Your cart is empty</h2><p class="muted">Add something you like.</p><a class="btn btn-dark" href="/shop">Browse the shop</a></div>';
      dFoot.innerHTML = ''; return;
    }
    var my = ++seq;
    quote().then(function (q) {
      if (my !== seq) return;
      renderBadge();
      if (!q.lines.length) { renderDrawer(); return; }
      var blocked = q.issues.some(function (i) { return i.problem === 'out_of_stock'; });
      dBody.innerHTML = '<ul class="lines">' + q.lines.map(function (l) { return lineHtml(l); }).join('') + '</ul>';
      dFoot.innerHTML = '<div class="sum-row total"><span>Subtotal</span><span>' + money(q.subtotal) + '</span></div><p class="muted" style="font-size:.85rem;margin:-6px 0 14px">' + (q.freeDelivery ? 'Delivery is free on every order.' : 'Delivery is calculated at checkout.') + (q.bankPercent ? ' Pay by bank transfer and get ' + q.bankPercent + '% off.' : '') + '</p>' +
        '<a class="btn btn-dark btn-lg block' + (blocked ? ' is-disabled' : '') + '" href="/checkout">Checkout</a><a class="btn btn-ghost block" style="margin-top:10px" href="/cart">View cart</a>';
    }).catch(function () { dBody.innerHTML = '<p class="muted" style="padding:24px 0">We could not load your cart. Please try again.</p>'; });
  }
  function openDrawer() {
    if (!drawer) return;
    lastFocus = document.activeElement; renderDrawer();
    scrim.hidden = false; requestAnimationFrame(function () { scrim.classList.add('show'); drawer.classList.add('open'); });
    drawer.setAttribute('aria-hidden', 'false'); document.body.classList.add('lock');
    setTimeout(function () { var c = $('[data-cart-close]', drawer); if (c) c.focus(); }, 60);
  }
  function closeDrawer() {
    if (!drawer || !drawer.classList.contains('open')) return;
    drawer.classList.remove('open'); scrim.classList.remove('show'); drawer.setAttribute('aria-hidden', 'true'); document.body.classList.remove('lock');
    setTimeout(function () { scrim.hidden = true; }, 300); if (lastFocus) lastFocus.focus();
  }
  window.XT.openCart = openDrawer;

  // ---------------------------------------------------------------- search
  var sBox = $('#search'), sInput = $('[data-search-input]'), sRes = $('[data-search-results]'), sT, sSeq = 0;
  function openSearch() { sBox.hidden = false; document.body.classList.add('lock'); setTimeout(function () { sInput.focus(); }, 30); }
  function closeSearch() { if (sBox.hidden) return; sBox.hidden = true; document.body.classList.remove('lock'); sInput.value = ''; sRes.innerHTML = ''; }
  function runSearch() {
    var q = sInput.value.trim(), my = ++sSeq;
    if (q.length < 2) { sRes.innerHTML = ''; return; }
    fetch('/api/search?q=' + encodeURIComponent(q)).then(function (r) { return r.json(); }).then(function (j) {
      if (my !== sSeq) return;
      if (!j.results.length) { sRes.innerHTML = '<p class="muted" style="padding:14px 12px">No products match “' + esc(q) + '”. Try another word, or <a href="/shop">browse everything</a>.</p>'; return; }
      sRes.innerHTML = j.results.map(function (r) { return '<a class="sr" href="/products/' + esc(r.slug) + '">' + (r.image ? '<img src="' + esc(r.image) + '" alt="">' : '<div class="ph"></div>') + '<div><strong>' + esc(r.name) + '</strong><span>' + esc(r.brand) + ' · ' + esc(r.price) + '</span></div></a>'; }).join('') +
        '<a class="sr-all link-arrow" href="/shop?q=' + encodeURIComponent(q) + '">See all results</a>';
    }).catch(function () {});
  }
  if (sInput) sInput.addEventListener('input', function () { clearTimeout(sT); sT = setTimeout(runSearch, 180); });

  // ---------------------------------------------------------------- mobile menu & dropdown
  var mnav = $('#mnav'), menuBtn = $('[data-menu]');
  function openMenu() { mnav.hidden = false; void mnav.offsetWidth; mnav.classList.add('open'); menuBtn.setAttribute('aria-expanded', 'true'); document.body.classList.add('lock'); }
  function closeMenu() { if (mnav.hidden) return; mnav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); document.body.classList.remove('lock'); setTimeout(function () { mnav.hidden = true; }, 300); }
  if (mnav) { var cb = document.createElement('button'); cb.type = 'button'; cb.className = 'icon-btn mnav-close'; cb.setAttribute('aria-label', 'Close menu'); cb.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'; cb.addEventListener('click', closeMenu); mnav.appendChild(cb); }
  $$('.dd-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      var d = b.parentNode, o = !d.classList.contains('open');
      $$('.dd.open').forEach(function (x) { x.classList.remove('open'); var xb = $('.dd-btn', x); if (xb) xb.setAttribute('aria-expanded', 'false'); });
      if (o) d.classList.add('open'); b.setAttribute('aria-expanded', o);
    });
  });

  // ---------------------------------------------------------------- light / dark theme (the first paint is set by the inline script in <head>)
  var root = document.documentElement, themeMq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function stored() { try { var t = localStorage.getItem('xtech-theme'); return t === 'light' || t === 'dark' ? t : null; } catch (e) { return null; } }
  function paintTheme(t) {
    root.setAttribute('data-theme', t);
    var m = $('meta[name=theme-color]'); if (m) m.setAttribute('content', t === 'dark' ? '#0B0B0C' : '#ffffff');
    $$('[data-theme-toggle]').forEach(function (b) { b.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false'); b.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'); });
  }
  paintTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  // only follow the device while the visitor has not chosen a theme themselves
  if (themeMq) { var follow = function (e) { if (!stored()) paintTheme(e.matches ? 'dark' : 'light'); }; if (themeMq.addEventListener) themeMq.addEventListener('change', follow); else if (themeMq.addListener) themeMq.addListener(follow); }

  // ---------------------------------------------------------------- delegated clicks
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, a, [data-cart-close]'); if (!t) return;
    if (t.matches('[data-theme-toggle]')) { var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('xtech-theme', next); } catch (er) { /* private mode: applies for this visit only */ } return paintTheme(next); }
    if (t.matches('[data-cart-open]')) return openDrawer();
    if (t.matches('[data-cart-close]')) return closeDrawer();
    if (t.matches('[data-search-open]')) return openSearch();
    if (t.matches('[data-search-close]')) return closeSearch();
    if (t.matches('[data-menu]')) return openMenu();
    if (t.matches('#mnav a')) closeMenu();
    if (t.dataset.add) { cart.add(parseInt(t.dataset.add, 10), 1); renderBadge(true); toast((t.dataset.name || 'Item') + ' added to cart'); return; }
    var host = t.closest('#drawer, #cartPage'); if (!host) return;
    var id;
    if ((id = t.dataset.inc)) { var c = items.find(function (i) { return i.v === +id; }); if (c) cart.set(+id, c.q + 1); }
    else if ((id = t.dataset.dec)) { var d = items.find(function (i) { return i.v === +id; }); if (d) cart.set(+id, d.q - 1); }
    else if ((id = t.dataset.rm)) cart.remove(+id);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeDrawer(); closeSearch(); closeMenu(); var d = $('.dd.open'); if (d) { d.classList.remove('open'); } } });
  document.addEventListener('click', function (e) { var d = $('.dd.open'); if (d && !d.contains(e.target)) d.classList.remove('open'); });
  cart.onChange(function () { renderBadge(); if (drawer && drawer.classList.contains('open')) renderDrawer(); });
  renderBadge();

  // ---------------------------------------------------------------- announcement marquee: constant speed (~55 px/s)
  $$('[data-mq]').forEach(function (mq) {
    var tr = $('.mq-track', mq), g = $('.mq-group', mq);
    function tune() { var w = g.getBoundingClientRect().width; if (w > 0) tr.style.setProperty('--mq-dur', Math.max(20, Math.round((w * 2) / 55)) + 's'); }
    tune(); window.addEventListener('resize', tune);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(tune);
  });

  // ---------------------------------------------------------------- reveal on scroll
  var rev = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    rev.forEach(function (el) { io.observe(el); });
  } else rev.forEach(function (el) { el.classList.add('in'); });
})();
