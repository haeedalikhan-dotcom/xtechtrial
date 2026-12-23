/* Product page: variant selection, price, availability, gallery, zoom, add to cart / buy now / WhatsApp. */
(function () {
  'use strict';
  var XT = window.XT; if (!XT) return;
  var data; try { data = JSON.parse(document.getElementById('pdata').textContent); } catch (e) { return; }
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var V = data.variants, names = data.options;
  var firstAvail = V.find(function (v) { return v.available; }) || V[0];
  var sel = Object.assign({}, firstAvail.opts);
  var price = $('#price'), avail = $('#avail'), qtyIn = $('#qty'), addBtn = $('#addBtn'), buyBtn = $('#buyBtn'), waBtn = $('#waBtn'), main = $('#mainimg');

  function match(s) { return V.find(function (v) { return names.every(function (n) { return v.opts[n] === s[n]; }); }); }
  function current() { return names.length ? match(sel) : V[0]; }

  function select(name, value) {
    var cands = V.filter(function (v) { return v.opts[name] === value; });
    if (!cands.length) return;
    var pick = cands.find(function (v) { return names.every(function (n) { return n === name || v.opts[n] === sel[n]; }); }) || cands.find(function (v) { return v.available; }) || cands[0];
    sel = Object.assign({}, pick.opts);
    render();
  }

  function render() {
    var v = current(); if (!v) return;
    price.textContent = XT.money(v.price);
    var was = $('#was'); if (was) { was.hidden = !v.compareAt; was.textContent = v.compareAt ? XT.money(v.compareAt) : ''; }
    avail.className = 'stock ' + (v.available ? 'in' : 'out');
    avail.textContent = v.available ? 'In stock' : 'Currently unavailable';
    var hint = $('#availHint'); if (hint) hint.hidden = !!v.available;
    $$('.opt').forEach(function (g) {
      var n = g.dataset.opt;
      $('.optval', g).textContent = sel[n] || '';
      $$('.chip', g).forEach(function (c) {
        var val = c.dataset.value;
        c.setAttribute('aria-pressed', sel[n] === val ? 'true' : 'false');
        var cands = V.filter(function (x) { return x.opts[n] === val && names.every(function (m) { return m === n || x.opts[m] === sel[m]; }); });
        c.classList.toggle('na', cands.length > 0 && !cands.some(function (x) { return x.available; }));
      });
    });
    addBtn.disabled = buyBtn.disabled = !v.available;
    addBtn.textContent = v.available ? 'Add to cart' : 'Currently unavailable';
    var max = Math.min(XT.MAX, v.maxQty || XT.MAX);
    qtyIn.max = max; if (+qtyIn.value > max) qtyIn.value = max;
    var label = names.length || V.length > 1 ? ' ' + v.label : '';
    waBtn.href = 'https://wa.me/' + data.waNumber + '?text=' + encodeURIComponent('Hi XTECH, I am interested in ' + data.name + label + '. Please share more details and availability.');
    gallery();
  }

  // Photos tagged with an option value (e.g. a colour) show only for that value; untagged photos show for all.
  var imgs = data.images || [], thumbs = $$('.thumb'), galNote = $('#galNote'), thumbRow = $('.gal-thumbs');
  function gallery() {
    var vals = names.map(function (n) { return sel[n]; });
    var tagged = imgs.filter(function (i) { return i.opt; });
    var fallback = false, keep;
    if (tagged.length && !tagged.some(function (i) { return vals.indexOf(i.opt) > -1; })) {
      var fb = tagged[0].opt; fallback = true;
      keep = imgs.filter(function (i) { return !i.opt || i.opt === fb; });
    } else keep = imgs.filter(function (i) { return !i.opt || vals.indexOf(i.opt) > -1; });
    var urls = keep.map(function (i) { return i.url; });
    thumbs.forEach(function (t) { t.hidden = urls.indexOf(t.dataset.thumb) < 0; });
    if (thumbRow) thumbRow.hidden = keep.length < 2;
    if (galNote) galNote.hidden = !fallback;
    if (main && keep.length && urls.indexOf(main.dataset.url) < 0) setMain(keep[0].url);
  }

  function setMain(url) {
    if (!main || main.dataset.url === url) return;
    main.style.opacity = '0'; main.dataset.url = url;
    var im = imgs.find(function (i) { return i.url === url; });
    setTimeout(function () {
      if (im && im.set) { main.srcset = im.set; main.sizes = '(max-width:768px) calc(100vw - 32px), 560px'; } else { main.removeAttribute('srcset'); main.removeAttribute('sizes'); }
      main.removeAttribute('width'); main.removeAttribute('height'); main.src = url; main.style.opacity = '1';
    }, 120);
    $$('.thumb').forEach(function (t) { t.setAttribute('aria-pressed', t.dataset.thumb === url ? 'true' : 'false'); });
  }
  if (main) main.style.transition = 'opacity .15s, transform .25s';

  document.addEventListener('click', function (e) {
    var chip = e.target.closest('.chip'); if (chip && chip.closest('.opt')) { select(chip.closest('.opt').dataset.opt, chip.dataset.value); return; }
    var th = e.target.closest('.thumb'); if (th) { setMain(th.dataset.thumb); return; }
    var q = e.target.closest('[data-qty]'); if (q) { var n = (parseInt(qtyIn.value, 10) || 1) + parseInt(q.dataset.qty, 10); qtyIn.value = Math.max(1, Math.min(+qtyIn.max || XT.MAX, n)); }
  });
  qtyIn.addEventListener('change', function () { var n = parseInt(qtyIn.value, 10); qtyIn.value = isNaN(n) ? 1 : Math.max(1, Math.min(+qtyIn.max || XT.MAX, n)); });

  function qty() { return Math.max(1, Math.min(+qtyIn.max || XT.MAX, parseInt(qtyIn.value, 10) || 1)); }
  addBtn.addEventListener('click', function () {
    var v = current(); if (!v || !v.available) return;
    XT.cart.add(v.id, qty()); XT.openCart();
  });
  buyBtn.addEventListener('click', function () {
    var v = current(); if (!v || !v.available) return;
    try { sessionStorage.setItem('xtech_buynow', JSON.stringify([{ v: v.id, q: qty() }])); } catch (e) { XT.cart.add(v.id, qty()); location.href = '/checkout'; return; }
    location.href = '/checkout?buy=1';
  });

  // zoom: hover (mouse) or tap (touch)
  var z = $('[data-zoom]');
  if (z && main) {
    var fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
    var at = function (e) { var r = z.getBoundingClientRect(); main.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + '% ' + ((e.clientY - r.top) / r.height * 100) + '%'; };
    if (fine) {
      z.addEventListener('mouseenter', function () { z.classList.add('zooming'); });
      z.addEventListener('mousemove', at);
      z.addEventListener('mouseleave', function () { z.classList.remove('zooming'); main.style.transformOrigin = '50% 50%'; });
    } else {
      z.addEventListener('click', function (e) { at(e); z.classList.toggle('zooming'); });
    }
  }
  // swipe between photos on touch screens; a swipe never triggers the tap-to-zoom
  var swiped = false;
  function shown() { return $$('.thumb').filter(function (t) { return !t.hidden; }); }
  function step(d) {
    var list = shown(); if (list.length < 2) return;
    var i = list.findIndex(function (t) { return t.getAttribute('aria-pressed') === 'true'; });
    var t = list[(i + d + list.length) % list.length]; setMain(t.dataset.thumb);
    if (t.scrollIntoView) { try { t.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { /* older browsers */ } }
  }
  if (z && main) {
    var sx = 0, sy = 0, tracking = false;
    z.addEventListener('touchstart', function (e) { var t = e.touches[0]; sx = t.clientX; sy = t.clientY; tracking = e.touches.length === 1; swiped = false; }, { passive: true });
    z.addEventListener('touchend', function (e) {
      if (!tracking) return; tracking = false; var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = true; step(dx < 0 ? 1 : -1); }
    }, { passive: true });
    z.addEventListener('click', function (e) { if (swiped) { e.stopImmediatePropagation(); swiped = false; } }, true);
  }

  // phone-only sticky buy bar: appears once the main buy buttons have scrolled out of view
  var buyRow = $('.buy');
  if (buyRow && 'IntersectionObserver' in window) {
    var bar = document.createElement('div'); bar.className = 'sticky-buy'; bar.hidden = true;
    bar.innerHTML = '<div class="sb-info"><span class="sb-name"></span><strong class="sb-price"></strong></div><button type="button" class="btn btn-dark sb-btn"></button>';
    document.body.appendChild(bar);
    var sbName = $('.sb-name', bar), sbPrice = $('.sb-price', bar), sbBtn = $('.sb-btn', bar);
    sbName.textContent = data.name;
    var sync = function () { sbPrice.textContent = price.textContent; sbBtn.textContent = addBtn.disabled ? 'Unavailable' : 'Add to cart'; sbBtn.disabled = addBtn.disabled; };
    new MutationObserver(sync).observe(price, { childList: true, characterData: true, subtree: true });
    new MutationObserver(sync).observe(addBtn, { attributes: true, childList: true, characterData: true, subtree: true });
    sbBtn.addEventListener('click', function () { addBtn.click(); });
    new IntersectionObserver(function (en) {
      var e = en[0]; var past = !e.isIntersecting && e.boundingClientRect.top < 0;
      bar.hidden = !past; document.body.classList.toggle('has-sticky-buy', past);
    }, { threshold: 0 }).observe(buyRow);
    sync();
  }
  render();
})();
