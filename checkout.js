/* Checkout: live server-side quote, validation, order placement. */
(function () {
  'use strict';
  var XT = window.XT, form = document.getElementById('coForm'); if (!XT || !form) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var gift = $('#giftWrap'), giftBox = $('#giftMsgBox');
  var sum = $('[data-sum]'), errBox = $('#formError'), btn = $('#placeBtn'), bankBox = $('#bankBox');
  var buyNow = new URLSearchParams(location.search).get('buy') === '1', bn = null;
  if (buyNow) { try { bn = JSON.parse(sessionStorage.getItem('xtech_buynow') || 'null'); } catch (e) {} }
  var useBN = !!(buyNow && bn && bn.length);
  function items() { return (useBN ? bn : XT.cart.items()).map(function (i) { return { variantId: i.v, qty: i.q }; }); }
  var speedBox = $('#speedBox'), outBox = $('#outBox');
  function isK() { return /^\s*karachi\b/i.test(form.city.value || ''); }
  function speed() { var r = $('input[name=delivery_speed]:checked'); return isK() && r ? r.value : ''; }
  function syncSpeed() { var k = isK(); if (speedBox) speedBox.hidden = !k; if (outBox) outBox.hidden = k || !(form.city.value || '').trim(); }
  function giftOn() { return !!(gift && gift.checked); }
  function method() { var r = $('input[name=payment_method]:checked'); return r ? r.value : 'cod'; }
  var codeIn = $('#f-code'), codeBtn = $('#applyCode'), codeMsg = $('#codeMsg'), applied = '';
  function setCodeUi(q) {
    if (!codeIn) return;
    if (applied && q && q.discount) { codeMsg.className = 'code-msg ok'; codeMsg.textContent = q.discount.code + ' applied: ' + q.discount.label + '.'; codeIn.value = q.discount.code; codeIn.readOnly = true; codeBtn.textContent = 'Remove'; }
    else if (applied && q && q.discountError) { codeMsg.className = 'code-msg bad'; codeMsg.textContent = q.discountError; applied = ''; codeIn.readOnly = false; codeBtn.textContent = 'Apply'; }
    else if (!applied) { codeIn.readOnly = false; codeBtn.textContent = 'Apply'; }
  }
  function toggleCode() {
    if (applied) { applied = ''; codeIn.value = ''; codeMsg.textContent = ''; codeMsg.className = 'code-msg'; refresh(); return; }
    var v = (codeIn.value || '').trim(); if (!v) { codeMsg.className = 'code-msg bad'; codeMsg.textContent = 'Enter a discount code first.'; return; }
    applied = v; codeMsg.className = 'code-msg'; codeMsg.textContent = 'Checking…'; refresh();
  }
  if (codeBtn) { codeBtn.addEventListener('click', toggleCode); codeIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); toggleCode(); } }); }
  var last = null, seq = 0, t;

  function lines(q) {
    return '<ul class="lines">' + q.lines.map(function (l) {
      return '<li><div class="lthumb">' + (l.image ? '<img src="' + XT.esc(l.image) + '" alt="">' : '') + '</div><div class="lmain"><strong>' + XT.esc(l.name) + '</strong>' + (l.variantLabel ? '<span>' + XT.esc(l.variantLabel) + '</span>' : '') + '<span>Qty ' + l.qty + '</span>' + (l.problem ? '<div class="warn">' + (l.problem === 'out_of_stock' ? 'Out of stock' : 'Quantity adjusted to what we can supply') + '</div>' : '') + '</div><div class="lprice">' + (l.available ? XT.money(l.lineTotal) : '') + '</div></li>';
    }).join('') + '</ul>';
  }
  function renderSum(q) {
    last = q;
    var d = q.delivery;
    sum.innerHTML = lines(q) + '<dl class="totals"><dt>Subtotal</dt><dd>' + XT.money(q.subtotal) + '</dd>' +
      (q.discount ? '<dt>Discount (' + XT.esc(q.discount.code) + ')</dt><dd style="color:var(--ok)">−' + XT.money(q.discount.amount) + '</dd>' : '') +
      (q.bankDiscount && q.bankDiscount.amount ? '<dt>' + XT.esc(q.bankDiscount.label) + '</dt><dd style="color:var(--ok)">−' + XT.money(q.bankDiscount.amount) + '</dd>' : '') +
      (q.gift && q.gift.selected ? '<dt>Gift wrapping</dt><dd>' + XT.money(q.gift.fee) + '</dd>' : '') +
      '<dt>' + XT.esc(d.label) + '</dt><dd>' + (d.tbc ? 'To be confirmed' : d.fee === 0 ? '<strong style="color:var(--ok)">Free</strong>' : XT.money(d.fee)) + '</dd>' +
      '<dt class="grand">Total</dt><dd class="grand">' + XT.money(q.total) + '</dd></dl>' +
      (d.tbc ? '<p class="muted" style="font-size:.85rem;margin-top:12px">Our team will confirm the delivery charge with you before dispatch.</p>' : '') +
      (useBN ? '<p class="muted" style="font-size:.85rem;margin-top:12px">Buying this item only. <a href="/cart">Go to cart instead</a></p>' : '');
    btn.disabled = !q.lines.length || q.issues.some(function (i) { return i.problem === 'out_of_stock'; });
  }
  function refresh() {
    var my = ++seq;
    if (!items().length) { $('#checkout').innerHTML = '<div class="empty" style="grid-column:1/-1"><h2>Your cart is empty</h2><p class="muted">Add a product to check out.</p><a class="btn btn-dark btn-lg" href="/shop">Browse the shop</a></div>'; return; }
    XT.post('/api/quote', { items: items(), payment_method: method(), city: form.city.value, gift_wrap: giftOn(), delivery_speed: speed(), code: applied }).then(function (q) {
      if (my !== seq) return;
      setCodeUi(q);
      if (!q.lines.length) { if (!useBN) XT.cart.clear(); refresh(); return; }
      renderSum(q);
    }).catch(function () { sum.innerHTML = '<p class="muted">We could not load your order. Please refresh.</p>'; });
  }

  function showErrors(fields, msg) {
    $$('.field').forEach(function (f) { f.classList.remove('bad'); });
    $$('[data-err]').forEach(function (e) { e.textContent = ''; });
    var first = null;
    Object.keys(fields || {}).forEach(function (k) {
      var e = $('[data-err=' + k + ']'); if (e) e.textContent = fields[k];
      var inp = form.elements[k]; if (inp && inp.closest) { var f = inp.closest('.field'); if (f) f.classList.add('bad'); if (!first) first = inp; }
    });
    if (msg && !Object.keys(fields || {}).length) { errBox.textContent = msg; errBox.hidden = false; } else errBox.hidden = true;
    if (first && first.focus) first.focus();
  }

  $$('input[name=payment_method]').forEach(function (r) { r.addEventListener('change', function () { if (bankBox) bankBox.hidden = method() !== 'bank_transfer'; refresh(); }); });
  if (gift) gift.addEventListener('change', function () { if (giftBox) giftBox.hidden = !giftOn(); refresh(); });
  form.city.addEventListener('input', function () { syncSpeed(); clearTimeout(t); t = setTimeout(refresh, 350); });
  form.city.addEventListener('change', syncSpeed); syncSpeed();

  form.addEventListener('submit', function (e) {
    e.preventDefault(); showErrors({}, '');
    btn.disabled = true; var label = btn.textContent; btn.textContent = 'Placing order…';
    XT.post('/api/orders', {
      items: items(), payment_method: method(), website: form.website.value, gift_wrap: giftOn(), delivery_speed: speed(), discount_code: applied, gift_message: giftOn() && form.gift_message ? form.gift_message.value : '',
      customer: { name: form.name.value, phone: form.phone.value, email: form.email.value, city: form.city.value, address: form.address.value, notes: form.notes.value }
    }).then(function (r) {
      if (useBN) { try { sessionStorage.removeItem('xtech_buynow'); } catch (e) {} } else XT.cart.clear();
      location.href = r.url;
    }).catch(function (err) {
      btn.disabled = false; btn.textContent = label;
      if (err.fields && err.fields.discount_code && codeMsg) { codeMsg.className = 'code-msg bad'; codeMsg.textContent = err.fields.discount_code; applied = ''; if (codeIn) codeIn.readOnly = false; if (codeBtn) codeBtn.textContent = 'Apply'; refresh(); }
      showErrors(err.fields, err.message);
      if (err.fields && Object.keys(err.fields).length) { errBox.textContent = err.message; errBox.hidden = false; }
      if (err.status === 409) refresh();
    });
  });
  refresh();
})();
