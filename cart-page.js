/* Full cart page */
(function () {
  'use strict';
  var XT = window.XT, root = document.getElementById('cartPage'); if (!XT || !root) return;
  var seq = 0;
  function render() {
    if (!XT.cart.count()) {
      root.className = ''; root.innerHTML = '<div class="empty"><h2>Your cart is empty</h2><p class="muted">Add something you like and it will show up here.</p><a class="btn btn-dark btn-lg" href="/shop">Browse the shop</a></div>'; return;
    }
    var my = ++seq;
    XT.quote().then(function (q) {
      if (my !== seq) return;
      if (!q.lines.length) { render(); return; }
      var blocked = q.issues.some(function (i) { return i.problem === 'out_of_stock'; });
      root.className = 'cart-page';
      root.innerHTML = '<div><ul class="lines">' + q.lines.map(function (l) { return window.XT_lineHtml(l); }).join('') + '</ul><p style="margin-top:20px"><a class="link-arrow" href="/shop">Continue shopping</a></p></div>' +
        '<aside class="panel"><h2 style="font-size:1.2rem">Order summary</h2><div class="sum-row"><span>Subtotal</span><span>' + XT.money(q.subtotal) + '</span></div>' +
        '<div class="sum-row"><span>Delivery</span><span>' + (q.freeDelivery ? '<strong style="color:var(--ok)">Free</strong>' : 'Calculated at checkout') + '</span></div>' +
        '<div class="sum-row total"><span>Estimated total</span><span>' + XT.money(q.subtotal) + '</span></div>' +
        '<p class="muted" style="font-size:.85rem">' + (q.freeDelivery ? 'Delivery is free on every order. ' : '') + (q.bankPercent ? 'Pay by bank transfer at checkout and get ' + q.bankPercent + '% off.' : '') + '</p>' +
        '<a class="btn btn-dark btn-lg block' + (blocked ? ' is-disabled' : '') + '" href="/checkout">Proceed to checkout</a></aside>';
    }).catch(function () { root.innerHTML = '<p class="muted">We could not load your cart. Please refresh.</p>'; });
  }
  XT.cart.onChange(render);
  render();
})();
