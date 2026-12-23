/* XTECH admin dashboard (vanilla JS). All server data is rendered with textContent, never innerHTML. */
(function () {
  'use strict';
  var app = document.getElementById('app');
  var ME = null, STATUSES = [];

  // ------------------------------------------------------------ tiny DOM helper
  function h(tag, attrs) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k]; if (v == null || v === false) return;
      if (k === 'class') e.className = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') e[k] = v;
      else e.setAttribute(k, v === true ? '' : v);
    });
    (function add(list) { list.forEach(function (c) { if (c == null || c === false) return; if (Array.isArray(c)) add(c); else e.appendChild(c.nodeType ? c : document.createTextNode(String(c))); }); })(Array.prototype.slice.call(arguments, 2));
    return e;
  }
  var money = function (n) { return 'PKR ' + Number(n || 0).toLocaleString('en-US'); };
  var when = function (s) { return s ? new Date(String(s).replace(' ', 'T') + 'Z').toLocaleString('en-GB', { timeZone: 'Asia/Karachi', dateStyle: 'medium', timeStyle: 'short' }) : ''; };
  var METHOD = { cod: 'Cash on Delivery', bank_transfer: 'Bank transfer' };

  function api(method, path, body) {
    return fetch('/admin/api' + path, { method: method, headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'xtech-admin' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401 && path !== '/login' && path !== '/me') { ME = null; showLogin(); throw new Error('Signed out'); }
        if (!r.ok) { var e = new Error(j.error || 'Request failed'); e.fields = j.fields; throw e; } return j;
      });
    });
  }
  function upload(file) {
    return fetch('/admin/api/upload', { method: 'POST', headers: { 'X-Requested-With': 'xtech-admin', 'Content-Type': file.type || 'application/octet-stream' }, body: file }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Upload failed'); return j.url; }); });
  }
  var flashT;
  function flash(msg, kind) {
    var n = document.getElementById('flash');
    if (!n) { n = h('div', { id: 'flash', style: 'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:50;padding:11px 20px;border-radius:999px;font-weight:600;font-size:.9rem;color:#fff;max-width:92vw' }); document.body.appendChild(n); }
    n.style.background = kind === 'err' ? '#C0352B' : '#0A0A0A'; n.textContent = msg; n.style.display = 'block';
    clearTimeout(flashT); flashT = setTimeout(function () { n.style.display = 'none'; }, kind === 'err' ? 5000 : 2200);
  }
  var fail = function (e) { flash(e.message || 'Something went wrong', 'err'); };

  // ------------------------------------------------------------ form building blocks
  function field(label, input, hint) { return h('label', { class: 'f' }, label, hint ? h('span', { class: 'hint' }, hint) : null, input); }
  function imageInput(value) {
    var inp = h('input', { type: 'text', value: value || '', placeholder: '/img/… or https://…' });
    var prev = h('img', { alt: '', src: value || '', style: value ? '' : 'display:none' });
    var file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', style: 'display:none' });
    var sync = function () { prev.src = inp.value; prev.style.display = inp.value ? '' : 'none'; };
    inp.addEventListener('input', sync);
    file.addEventListener('change', function () { if (!file.files[0]) return; flash('Uploading…'); upload(file.files[0]).then(function (u) { inp.value = u; sync(); flash('Uploaded'); }).catch(fail); });
    return { el: h('div', { class: 'imgf' }, prev, inp, h('button', { class: 'btn ghost sm', type: 'button', onclick: function () { file.click(); } }, 'Upload'), file), get: function () { return inp.value.trim(); } };
  }

  // schema field: {k,label,type,hint,options,rows}
  function buildField(f, val) {
    var t = f.type || 'text', ctl, get;
    if (t === 'checkbox') { ctl = h('input', { type: 'checkbox', checked: !!val }); return { el: h('label', { class: 'chk' }, ctl, f.label, f.hint ? h('span', { class: 'muted small' }, ' ' + f.hint) : null), get: function () { return ctl.checked; } }; }
    if (t === 'image') { var im = imageInput(val); return { el: field(f.label, im.el, f.hint), get: im.get }; }
    if (t === 'imgs') {
      var arr = Array.isArray(val) ? val : [], parts = [0, 1, 2].map(function (i) { return imageInput(arr[i] || ''); });
      return { el: h('div', null, h('div', { class: 'muted small', style: 'margin-bottom:6px;font-weight:600' }, f.label + (f.hint ? ' (' + f.hint + ')' : '')), parts.map(function (p) { return h('div', { style: 'margin-bottom:8px' }, p.el); })), get: function () { return parts.map(function (p) { return p.get(); }).filter(Boolean); } };
    }
    if (t === 'select') { ctl = h('select', null, f.options.map(function (o) { return h('option', { value: o, selected: o === val }, o); })); return { el: field(f.label, ctl, f.hint), get: function () { return ctl.value; } }; }
    if (t === 'textarea') { ctl = h('textarea', { rows: f.rows || 4, value: val || '' }); return { el: field(f.label, ctl, f.hint), get: function () { return ctl.value; } }; }
    if (t === 'lines') { ctl = h('textarea', { rows: f.rows || 4, value: (val || []).join('\n') }); return { el: field(f.label, ctl, f.hint || 'One per line'), get: function () { return ctl.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); } }; }
    if (t === 'paras') { ctl = h('textarea', { rows: f.rows || 8, value: (val || []).join('\n\n') }); return { el: field(f.label, ctl, f.hint || 'Separate paragraphs with a blank line'), get: function () { return ctl.value.split(/\n{2,}/).map(function (x) { return x.trim(); }).filter(Boolean); } }; }
    if (t === 'number') { ctl = h('input', { type: 'number', min: 0, step: 1, value: val == null ? '' : val }); return { el: field(f.label, ctl, f.hint), get: function () { return ctl.value === '' ? null : Number(ctl.value); } }; }
    if (t === 'kvfees') {
      var rows = h('div'), entries = Object.keys(val || {}).map(function (k) { return [k, val[k]]; });
      var addRow = function (c, fee) {
        var ci = h('input', { type: 'text', value: c || '', placeholder: 'City, e.g. Karachi' }), fi = h('input', { type: 'number', min: 0, value: fee == null ? '' : fee, placeholder: 'PKR' });
        var r = h('div', { class: 'row', style: 'margin-bottom:6px' }, h('div', { style: 'flex:2' }, ci), h('div', { style: 'flex:1' }, fi), h('button', { class: 'btn danger sm', type: 'button', onclick: function () { r.remove(); } }, 'Remove'));
        r._get = function () { return [ci.value.trim(), fi.value]; }; rows.appendChild(r);
      };
      entries.forEach(function (e) { addRow(e[0], e[1]); });
      return { el: h('div', { class: 'f' }, h('div', { style: 'font-weight:600;font-size:.82rem;margin-bottom:6px' }, f.label), h('div', { class: 'muted small', style: 'margin-bottom:8px' }, f.hint || ''), rows, h('button', { class: 'btn ghost sm', type: 'button', onclick: function () { addRow('', ''); } }, 'Add city')),
        get: function () { var o = {}; Array.prototype.forEach.call(rows.children, function (r) { var p = r._get(); if (p[0]) o[p[0]] = p[1]; }); return o; } };
    }
    if (t === 'list') {
      var box = h('div'), items = [];
      var addItem = function (v) {
        var sub = buildForm(f.item, v || {}), wrap = h('div', { class: 'sub' }, sub.el, h('button', { class: 'btn danger sm', type: 'button', style: 'margin-top:8px', onclick: function () { wrap.remove(); items = items.filter(function (x) { return x !== sub; }); } }, 'Remove'));
        items.push(sub); box.appendChild(wrap);
      };
      (val || []).forEach(addItem);
      return { el: h('div', { class: 'f' }, h('div', { style: 'font-weight:600;font-size:.82rem;margin-bottom:8px' }, f.label), box, h('button', { class: 'btn ghost sm', type: 'button', onclick: function () { addItem({}); } }, '+ ' + (f.add || 'Add'))), get: function () { return items.map(function (s) { return s.get(); }); } };
    }
    ctl = h('input', { type: 'text', value: val == null ? '' : val, placeholder: f.placeholder || '' });
    return { el: field(f.label, ctl, f.hint), get: function () { return ctl.value; } };
  }
  function buildForm(schema, data) {
    var parts = schema.map(function (f) { return { f: f, b: buildField(f, data[f.k]) }; });
    var el = h('div', null, parts.map(function (p) { return p.b.el; }));
    var wide = parts.length > 1 && parts.every(function (p) { return ['text', 'number', 'checkbox'].indexOf(p.f.type || 'text') >= 0; });
    if (wide) { el = h('div', { class: 'grid2' }, parts.map(function (p) { return p.b.el; })); }
    return { el: el, get: function () { var o = {}; parts.forEach(function (p) { o[p.f.k] = p.b.get(); }); return o; } };
  }

  // ------------------------------------------------------------ settings forms
  var F = {
    announcement: { title: 'Announcement bar', schema: [{ k: 'enabled', type: 'checkbox', label: 'Show announcement bar' }, { k: 'items', type: 'lines', rows: 7, label: 'Messages', hint: 'One per line. They scroll continuously right to left. Keep each short.' }, { k: 'link', label: 'Link (optional)', hint: 'e.g. /shop. Makes the whole strip clickable' }] },
    hero: { title: 'Homepage hero', schema: [{ k: 'eyebrow', label: 'Small label above headline' }, { k: 'headline', label: 'Headline' }, { k: 'text', type: 'textarea', label: 'Supporting text', rows: 3 },
      { k: 'cta1_label', label: 'Button 1 label' }, { k: 'cta1_href', label: 'Button 1 link' }, { k: 'cta2_label', label: 'Button 2 label' }, { k: 'cta2_href', label: 'Button 2 link', hint: 'Button 2 only shows once at least one product is flagged Best seller' },
      { k: 'images', type: 'imgs', label: 'Hero images', hint: 'up to 3; first is the large one' }] },
    promo: { title: 'Promotional banner', schema: [{ k: 'enabled', type: 'checkbox', label: 'Show promo banner' }, { k: 'eyebrow', label: 'Small label' }, { k: 'headline', label: 'Headline' }, { k: 'text', type: 'textarea', label: 'Text', rows: 3 }, { k: 'cta_label', label: 'Button label' }, { k: 'cta_href', label: 'Button link' }, { k: 'image', type: 'image', label: 'Image' }] },
    trust: { title: 'Trust indicators', root: { k: 'value', type: 'list', label: 'Indicators (max 6)', add: 'Add indicator', item: [{ k: 'icon', type: 'select', options: ['check', 'tag', 'truck', 'chat', 'shield', 'gift'], label: 'Icon' }, { k: 'title', label: 'Title' }, { k: 'text', label: 'Short text' }] } },
    why: { title: 'Why XTECH?', schema: [{ k: 'heading', label: 'Heading' }, { k: 'text', type: 'textarea', label: 'Intro', rows: 3 }, { k: 'points', type: 'list', label: 'Points (max 4)', add: 'Add point', item: [{ k: 'title', label: 'Title' }, { k: 'text', label: 'Text' }] }] },
    brands: { title: 'Featured brands', root: { k: 'value', type: 'lines', label: 'Brand names', hint: 'One per line, shown as text on the homepage' } },
    about: { title: 'About us page', schema: [{ k: 'heading', label: 'Heading' }, { k: 'intro', type: 'textarea', label: 'Intro', rows: 2 }, { k: 'body', type: 'paras', label: 'Story', hint: 'Blank line between paragraphs. Start a line with ## for a section heading, ### for a numbered point, > for a highlighted quote. **bold** works. A line with only [founder] marks where the founder card appears.' },
      { k: 'founder_title', label: 'Founder card label' }, { k: 'founder_name', label: 'Founder name' }, { k: 'founder_role', label: 'Founder role line' }, { k: 'founder_photo', type: 'image', label: 'Founder photo (optional)', hint: 'Square or portrait. Without a photo the card shows the initials.' }, { k: 'founder_linkedin', label: 'Founder LinkedIn URL' },
      { k: 'founder_body', type: 'paras', label: 'Founder story', hint: 'Same formatting as the story above. Leave empty to hide the founder card.' }] },
    site: { title: 'Contact details and site info', schema: [{ k: 'name', label: 'Store name' }, { k: 'tagline', label: 'Tagline (footer)' }, { k: 'whatsapp', label: 'WhatsApp number (international)', hint: 'Digits only, e.g. 923222589151' }, { k: 'whatsapp_display', label: 'WhatsApp number (as displayed)' },
      { k: 'instagram', label: 'Instagram URL' }, { k: 'instagram_handle', label: 'Instagram handle' }, { k: 'facebook', label: 'Facebook page URL' }, { k: 'email', label: 'Email' }, { k: 'address', label: 'Address' }, { k: 'city', label: 'City / location line' }, { k: 'hours', label: 'Opening hours' },
      { k: 'site_url', label: 'Public site URL', hint: 'e.g. https://xtech.pk. Used for canonical links and the sitemap' }, { k: 'description', type: 'textarea', label: 'Default SEO description', rows: 3 }] },
    contact: { title: 'Contact page intro', schema: [{ k: 'intro', type: 'textarea', label: 'Intro text', rows: 2 }] },
    faq: { title: 'FAQ', root: { k: 'value', type: 'list', label: 'Questions', add: 'Add question', item: [{ k: 'q', label: 'Question' }, { k: 'a', type: 'textarea', label: 'Answer', rows: 3 }] } },
    policies: { title: 'Policies', schema: [{ k: 'privacy', type: 'textarea', rows: 14, label: 'Privacy policy', hint: 'Use “## Heading”, “- bullet” and blank lines between paragraphs' }, { k: 'shipping', type: 'textarea', rows: 12, label: 'Shipping and delivery policy' }, { k: 'returns', type: 'textarea', rows: 12, label: 'Returns, Refunds & Warranty policy', hint: 'Saving a change to this or the warranty text records a new policy version on future orders and claims' }, { k: 'warranty', type: 'textarea', rows: 12, label: 'Warranty policy' }] },
    instagram_tiles: { title: 'Instagram gallery', root: { k: 'value', type: 'list', label: 'Posts (max 6)', add: 'Add post', item: [{ k: 'image', type: 'image', label: 'Post image' }, { k: 'href', label: 'Link to the Instagram post' }, { k: 'alt', label: 'Description' }] } },
    bank: { title: 'Advance bank transfer details', schema: [{ k: 'enabled', type: 'checkbox', label: 'Offer advance bank transfer at checkout' }, { k: 'accounts', type: 'list', label: 'Bank accounts (shown to customers at checkout and on the order page)', add: 'Add bank account', item: [{ k: 'bank_name', label: 'Bank name' }, { k: 'account_title', label: 'Account title' }, { k: 'account_number', label: 'Account number' }, { k: 'iban', label: 'IBAN' }] }, { k: 'instructions', type: 'textarea', rows: 3, label: 'Extra payment instructions (optional)' }] },
    delivery: { title: 'Delivery charges', schema: [{ k: 'free_delivery', type: 'checkbox', label: 'Free delivery on every order (turn off to use the charges below)' }, { k: 'bank_discount_percent', type: 'number', label: 'Bank transfer discount (%)', hint: 'Flat percentage off the product price when the customer pays by advance bank transfer. Enter 0 to switch it off.' }, { k: 'prepaid_free', type: 'checkbox', label: 'Only when free delivery is off: free delivery on full advance bank transfer' }, { k: 'karachi_text', label: 'Karachi delivery line', hint: 'Shown on product pages and checkout, e.g. Same-day delivery in Karachi' }, { k: 'express_text', label: 'Express delivery line', hint: 'e.g. Express delivery to major cities' }, { k: 'karachi_urgent_label', label: 'Karachi: immediate delivery name' }, { k: 'urgent_phone', label: 'Phone number for immediate delivery', hint: 'Shown in the Immediate delivery box at checkout and on the order confirmation page, e.g. 0322-3398727.' }, { k: 'karachi_urgent_text', label: 'Karachi: immediate delivery text', hint: 'Shown at checkout. The customer is told to call you after ordering.' }, { k: 'karachi_sameday_label', label: 'Karachi: same-day name' }, { k: 'karachi_sameday_text', label: 'Karachi: same-day text' }, { k: 'karachi_nextday_label', label: 'Karachi: next-day name' }, { k: 'karachi_nextday_text', label: 'Karachi: next-day text' }, { k: 'outstation_text', label: 'Other cities delivery text', hint: 'e.g. TCS Overnight: delivered in 1-3 working days.' }, { k: 'gift_wrap_enabled', type: 'checkbox', label: 'Offer gift wrapping at checkout' }, { k: 'gift_wrap_fee', type: 'number', label: 'Gift wrapping fee (PKR)' }, { k: 'cod_fee_default', type: 'number', label: 'Cash on Delivery charge, all cities (PKR)', hint: 'Leave empty if not decided: checkout then shows “to be confirmed by our team”' },
      { k: 'cod_fee_by_brand', type: 'kvfees', label: 'Cash on Delivery charge by brand', hint: 'Brand name and charge, e.g. Dyson 2500. Used instead of the default for that brand. In a mixed cart the highest charge applies once.' }, { k: 'cod_fee_by_city', type: 'kvfees', label: 'Cash on Delivery charge for specific cities', hint: 'Overrides brand and default charges' }, { k: 'timeline_text', label: 'Delivery timeline text (optional)', hint: 'Shown on product pages only if you fill it in. Example: Delivered within 2-4 working days' }] },
    google: { title: 'Google reviews', schema: [{ k: 'place_id', label: 'Google Place ID', hint: 'From Google’s Place ID finder for your business profile' }, { k: 'maps_url', label: 'Google Maps / reviews page link' }, { k: 'write_review_url', label: '“Write a review” link (optional)' }, { k: 'sync_hours', type: 'number', label: 'Refresh reviews every (hours)', hint: '1 to 48. Default 6.' }] }
  };
  function settingsCard(key, all, after) {
    var def = F[key], data = all[key], form;
    if (def.root) { var b = buildField(def.root, data); form = { el: b.el, get: function () { return b.get(); } }; } else form = buildForm(def.schema, data);
    var btn = h('button', { class: 'btn', type: 'button', onclick: function () {
      btn.disabled = true;
      api('PUT', '/settings/' + key, { value: form.get() }).then(function (r) { all[key] = r.value; flash('Saved'); if (after) after(); }).catch(fail).then(function () { btn.disabled = false; });
    } }, 'Save');
    return h('div', { class: 'card' }, h('h2', null, def.title), form.el, h('div', { class: 'row', style: 'margin-top:8px' }, btn));
  }

  // ------------------------------------------------------------ shell
  var NAV = [['#/', 'Dashboard'], ['#/orders', 'Orders'], ['#/claims', 'Claims'], ['#/products', 'Products'], ['#/categories', 'Categories'], ['#/content', 'Site content'], ['#/payments', 'Payments & delivery'], ['#/discounts', 'Discount codes'], ['#/reviews', 'Google reviews'], ['#/messages', 'Messages'], ['#/account', 'Account']];
  var counts = {};
  function shell(content, active) {
    var side = h('nav', { class: 'side', 'aria-label': 'Admin' }, h('img', { src: '/img/logo.png', alt: 'XTECH' }),
      NAV.map(function (n) { var c = n[1] === 'Orders' ? counts.awaiting : n[1] === 'Messages' ? counts.messages : n[1] === 'Claims' ? counts.claims : 0; return h('a', { href: n[0], class: active === n[0] ? 'on' : '' }, n[1], c ? h('span', { class: 'badge' }, c) : null); }),
      h('a', { href: '/', target: '_blank', rel: 'noopener' }, 'View storefront ↗'),
      h('div', { class: 'foot' }, ME ? ME.email : '', h('br'), h('a', { href: '#', onclick: function (e) { e.preventDefault(); api('POST', '/logout').then(function () { ME = null; showLogin(); }); }, style: 'padding:0;display:inline;text-decoration:underline' }, 'Sign out')));
    app.replaceChildren(h('div', { class: 'shell' }, side, h('main', { class: 'main' }, content)));
  }
  function showLogin(msg) {
    var email = h('input', { type: 'email', required: true, autocomplete: 'username' }), pw = h('input', { type: 'password', required: true, autocomplete: 'current-password' }), err = h('div', { class: 'alert err', style: 'display:none' });
    var form = h('form', { class: 'login', onsubmit: function (e) {
      e.preventDefault(); err.style.display = 'none';
      api('POST', '/login', { email: email.value, password: pw.value }).then(function () { return boot(); }).catch(function (x) { err.textContent = x.message; err.style.display = 'block'; });
    } }, h('img', { src: '/img/logo.png', alt: 'XTECH' }), h('h1', { style: 'font-size:1.3rem' }, 'Admin sign in'), msg ? h('div', { class: 'alert warn' }, msg) : null, err, field('Email', email), field('Password', pw), h('button', { class: 'btn', style: 'width:100%' }, 'Sign in'));
    app.replaceChildren(form);
  }

  // ------------------------------------------------------------ views
  function Dashboard() {
    return api('GET', '/dashboard').then(function (d) {
      counts.awaiting = d.awaitingPayment; counts.messages = d.messages; counts.claims = d.claimsOpen;
      shell(h('div', null, h('h1', null, 'Dashboard'),
        d.warnings.map(function (w) { return h('div', { class: 'alert warn' }, w); }),
        h('div', { class: 'grid4', style: 'margin-bottom:18px' },
          h('div', { class: 'stat' }, h('b', null, d.awaitingPayment), h('span', null, 'Awaiting payment verification')),
          h('div', { class: 'stat' }, h('b', null, d.pending), h('span', null, 'Pending (COD)')),
          h('div', { class: 'stat' }, h('b', null, d.orders), h('span', null, 'Total orders')),
          h('div', { class: 'stat' }, h('b', null, money(d.revenueConfirmed)), h('span', null, 'Confirmed order value'))),
        h('div', { class: 'card' }, h('h2', null, 'Recent orders'), orderTable(d.recent))), '#/');
    });
  }
  function statusTag(s) { var c = s === 'Awaiting Payment Verification' ? 'warn' : s === 'Cancelled' ? 'bad' : s === 'Delivered' || s === 'Payment Confirmed' ? 'ok' : s === 'Pending' ? '' : 'dark'; return h('span', { class: 'tag ' + c }, s); }
  function orderTable(rows) {
    if (!rows.length) return h('p', { class: 'muted' }, 'No orders yet.');
    return h('table', null, h('thead', null, h('tr', null, ['Order', 'Date', 'Customer', 'Payment', 'Status', 'Total'].map(function (x) { return h('th', null, x); }))),
      h('tbody', null, rows.map(function (o) { return h('tr', { class: 'click', onclick: function () { location.hash = '#/orders/' + o.id; } }, h('td', null, h('strong', null, o.number)), h('td', null, when(o.created_at)), h('td', null, o.customer_name, o.city ? h('div', { class: 'muted small' }, o.city) : null), h('td', null, METHOD[o.payment_method]), h('td', null, statusTag(o.status)), h('td', null, money(o.total))); })));
  }
  var ordersState = { q: '', status: '', method: '', page: 1 };
  function Orders() {
    var qs = new URLSearchParams({ q: ordersState.q, status: ordersState.status, method: ordersState.method, page: ordersState.page });
    return api('GET', '/orders?' + qs).then(function (r) {
      var q = h('input', { type: 'search', value: ordersState.q, placeholder: 'Search order no., name, phone, city', onkeydown: function (e) { if (e.key === 'Enter') { ordersState.q = q.value; ordersState.page = 1; route(); } } });
      var st = h('select', { onchange: function () { ordersState.status = st.value; ordersState.page = 1; route(); } }, h('option', { value: '' }, 'All statuses'), STATUSES.map(function (s) { return h('option', { value: s, selected: s === ordersState.status }, s); }));
      var me = h('select', { onchange: function () { ordersState.method = me.value; ordersState.page = 1; route(); } }, h('option', { value: '' }, 'All payment methods'), Object.keys(METHOD).map(function (k) { return h('option', { value: k, selected: k === ordersState.method }, METHOD[k]); }));
      shell(h('div', null, h('h1', null, 'Orders'), h('div', { class: 'card' }, h('div', { class: 'grid3', style: 'margin-bottom:12px' }, q, st, me), orderTable(r.orders),
        h('div', { class: 'row between', style: 'margin-top:14px' }, h('span', { class: 'muted small' }, r.total + ' orders · page ' + r.page + ' of ' + r.pages),
          h('div', { class: 'row' }, h('button', { class: 'btn ghost sm', disabled: r.page <= 1, onclick: function () { ordersState.page--; route(); } }, 'Previous'), h('button', { class: 'btn ghost sm', disabled: r.page >= r.pages, onclick: function () { ordersState.page++; route(); } }, 'Next'))))), '#/orders');
    });
  }
  function OrderDetail(id) {
    return api('GET', '/orders/' + id).then(function (o) {
      var st = h('select', null, STATUSES.map(function (s) { return h('option', { value: s, selected: s === o.status }, s); }));
      var notes = h('textarea', { rows: 4, value: o.admin_notes || '' }), fee = h('input', { type: 'number', min: 0, placeholder: o.delivery_tbc ? 'Set delivery charge (PKR)' : String(o.delivery_fee) });
      var save = function (extra) { return api('PATCH', '/orders/' + id, extra).then(function () { flash('Saved'); route(); }).catch(fail); };
      var waText = 'Hi ' + o.customer_name.split(' ')[0] + ', this is XTECH regarding your order ' + o.number + '.';
      var phoneIntl = '92' + o.phone.replace(/^0/, '');
      shell(h('div', null, h('p', null, h('a', { href: '#/orders' }, '← All orders')),
        h('div', { class: 'row between' }, h('h1', null, o.number), statusTag(o.status)),
        o.status === 'Awaiting Payment Verification' ? h('div', { class: 'alert warn' }, 'Waiting for the customer’s bank transfer receipt. Check your bank account / the WhatsApp receipt, then mark the payment as confirmed. ', h('button', { class: 'btn ok sm', onclick: function () { if (confirm('Mark payment as confirmed for ' + o.number + '?')) save({ status: 'Payment Confirmed' }); } }, 'Mark Payment Confirmed')) : null,
        o.gift_wrap ? h('div', { class: 'alert' }, 'Gift wrapping requested for this order.') : null,
        o.delivery_tbc ? h('div', { class: 'alert warn' }, 'Delivery charge is still to be confirmed for this Cash on Delivery order. Set it below.') : null,
        h('div', { class: 'grid2' },
          h('div', { class: 'card' }, h('h2', null, 'Customer'), h('dl', { class: 'kv' }, h('dt', null, 'Name'), h('dd', null, o.customer_name), h('dt', null, 'Phone'), h('dd', null, o.phone, ' ', h('a', { href: 'https://wa.me/' + phoneIntl + '?text=' + encodeURIComponent(waText), target: '_blank', rel: 'noopener' }, '(WhatsApp)')),
            o.email ? [h('dt', null, 'Email'), h('dd', null, o.email)] : null, h('dt', null, 'City'), h('dd', null, o.city), o.delivery_speed_label ? [h('dt', null, 'Delivery speed'), h('dd', null, o.delivery_speed === 'immediate' ? h('strong', null, o.delivery_speed_label + ' (customer will call you)') : o.delivery_speed_label)] : null, h('dt', null, 'Address'), h('dd', null, o.address), o.notes ? [h('dt', null, 'Customer notes'), h('dd', null, o.notes)] : null, o.gift_wrap ? [h('dt', null, 'Gift wrapping'), h('dd', null, 'Requested' + (o.gift_message ? ': “' + o.gift_message + '”' : ' (no message)'))] : null,
            o.policy_ack ? [h('dt', null, 'Policy acknowledged'), h('dd', null, 'Yes · version ' + (o.policy_version || '?') + ' · ' + when(o.policy_ack_at))] : null, h('dt', null, 'Placed'), h('dd', null, when(o.created_at)), h('dt', null, 'Payment'), h('dd', null, METHOD[o.payment_method]))),
          h('div', { class: 'card' }, h('h2', null, 'Update order'),
            field('Status', st), h('button', { class: 'btn', onclick: function () { save({ status: st.value }); } }, 'Save status'),
            h('hr', { style: 'border:0;border-top:1px solid var(--line);margin:16px 0' }),
            field('Delivery charge (PKR)', fee, 'Current: ' + (o.delivery_tbc ? 'to be confirmed' : money(o.delivery_fee))), h('button', { class: 'btn ghost', onclick: function () { if (fee.value === '') return flash('Enter a delivery charge', 'err'); save({ delivery_fee: fee.value }); } }, 'Set delivery charge'),
            h('hr', { style: 'border:0;border-top:1px solid var(--line);margin:16px 0' }),
            field('Internal notes (never shown to the customer)', notes), h('button', { class: 'btn ghost', onclick: function () { save({ admin_notes: notes.value }); } }, 'Save notes'))),
        h('div', { class: 'card' }, h('h2', null, 'Items'), h('table', null, h('thead', null, h('tr', null, ['Item', 'SKU', 'Unit price', 'Qty', 'Total'].map(function (x) { return h('th', null, x); }))),
          h('tbody', null, o.items.map(function (i) { return h('tr', null, h('td', null, i.name, i.variant_label ? h('div', { class: 'muted small' }, i.variant_label) : null), h('td', { class: 'muted small' }, i.sku), h('td', null, money(i.unit_price)), h('td', null, i.qty), h('td', null, money(i.line_total))); }))),
          h('dl', { class: 'kv', style: 'margin-top:14px;max-width:360px;margin-left:auto' }, h('dt', null, 'Subtotal'), h('dd', null, money(o.subtotal)), o.discount_amount ? [h('dt', null, 'Discount (' + o.discount_code + ')'), h('dd', null, '−' + money(o.discount_amount))] : null, o.bank_discount ? [h('dt', null, 'Bank transfer discount'), h('dd', null, '−' + money(o.bank_discount))] : null, o.gift_wrap ? [h('dt', null, 'Gift wrapping'), h('dd', null, money(o.gift_wrap_fee))] : null, h('dt', null, o.delivery_label || 'Delivery'), h('dd', null, o.delivery_tbc ? 'To be confirmed' : o.delivery_fee === 0 ? 'Free' : money(o.delivery_fee)), h('dt', null, h('strong', null, 'Total')), h('dd', null, h('strong', null, money(o.total))))),
        h('div', { class: 'card' }, h('h2', null, 'History'), h('ul', { class: 'events' }, o.events.map(function (e) { return h('li', null, h('span', { class: 'muted' }, when(e.at) + ' · ' + e.who + ': '), e.text); })))), '#/orders');
    });
  }

  // ---- products
  function Products() {
    return api('GET', '/products').then(function (r) {
      var bulkCat = h('select', null, r.categories.map(function (c) { return h('option', { value: c.id }, (c.parent_id ? '   ↳ ' : '') + c.name); }));
      var bulk = function (on) { if (!confirm((on ? 'Mark every variant in this category (and its sub-categories) as available for sale?' : 'Mark every variant in this category as unavailable?'))) return; api('POST', '/products/bulk-availability', { category_id: Number(bulkCat.value), available: on }).then(function (x) { flash(x.changed + ' variants updated'); route(); }).catch(fail); };
      shell(h('div', null, h('div', { class: 'row between' }, h('h1', null, 'Products'), h('a', { class: 'btn', href: '#/products/new' }, '+ New product')),
        h('div', { class: 'card' }, h('h2', null, 'Bulk availability'), h('p', { class: 'muted small' }, 'Switch every variant in a category on or off at once, for example after you confirm stock of the PS5 controllers. You can still change single variants in each product.'),
          h('div', { class: 'row' }, bulkCat, h('button', { class: 'btn', type: 'button', onclick: function () { bulk(true); } }, 'Mark available'), h('button', { class: 'btn ghost', type: 'button', onclick: function () { bulk(false); } }, 'Mark unavailable'))),
        h('div', { class: 'card' }, h('table', null, h('thead', null, h('tr', null, ['', 'Product', 'Category', 'Price', 'Variants', 'Status'].map(function (x) { return h('th', null, x); }))),
          h('tbody', null, r.products.map(function (p) { return h('tr', { class: 'click', onclick: function () { location.hash = '#/products/' + p.id; } },
            h('td', { style: 'width:56px' }, p.image ? h('img', { src: p.image, alt: '', style: 'width:44px;height:44px;object-fit:contain;background:#F5F5F7;border-radius:8px' }) : h('span', { class: 'tag warn', title: 'This product has no photo yet' }, 'No photo')),
            h('td', null, h('strong', null, p.name), h('div', { class: 'muted small' }, p.brand)), h('td', null, p.category || ''), h('td', null, p.priceMin === p.priceMax ? money(p.priceMin) : money(p.priceMin) + ' to ' + money(p.priceMax)), h('td', null, p.variants),
            h('td', null, p.active ? (p.inStock ? h('span', { class: 'tag ok' }, 'Live') : h('span', { class: 'tag bad' }, 'Unavailable')) : h('span', { class: 'tag' }, 'Hidden'), p.featured ? h('span', { class: 'tag dark', style: 'margin-left:4px' }, 'Featured') : null, p.bestSeller ? h('span', { class: 'tag warn', style: 'margin-left:4px' }, 'Best seller') : null)); })))), ), '#/products');
    });
  }
  function ProductEditor(id) {
    var load = id === 'new' ? Promise.resolve({ name: '', slug: '', brand: '', category_id: null, model: '', tagline: '', short: '', overview: '', features: [], specs: [], box: [], warranty: '', delivery_note: '', bundle: null, options: [], faq: [], featured: false, best_seller: false, active: true, seo_title: '', seo_desc: '', variants: [{ label: 'Standard', opts: {}, price: 0, stock_qty: null, available: true }], images: [] }) : api('GET', '/products/' + id);
    return Promise.all([load, api('GET', '/products')]).then(function (res) {
      var p = res[0], cats = res[1].categories;
      var optNames = function () { return optionRows.map(function (r) { return r.get(); }).filter(function (o) { return o.name; }); };
      var basic = buildForm([{ k: 'name', label: 'Product name' }, { k: 'slug', label: 'URL slug', hint: 'Leave blank to create from the name' }, { k: 'brand', label: 'Brand' }, { k: 'model', label: 'Model' }], p);
      var cat = h('select', null, h('option', { value: '' }, 'Choose…'), cats.map(function (c) { return h('option', { value: c.id, selected: c.id === p.category_id }, (c.parent_id ? '   ↳ ' : '') + c.name); }));
      var text = buildForm([{ k: 'tagline', label: 'Tagline' }, { k: 'short', type: 'textarea', rows: 2, label: 'Short description', hint: 'Shown near the price and in search results' }, { k: 'overview', type: 'textarea', rows: 4, label: 'Overview' }, { k: 'features', type: 'lines', label: 'Features' },
        { k: 'box', type: 'lines', label: 'What’s in the box', hint: 'One per line. Section is hidden if empty. Only list what you have confirmed.' }, { k: 'warranty', type: 'textarea', rows: 2, label: 'Warranty', hint: 'Only fill in what you have confirmed. Empty = shows a link to the warranty policy.' }, { k: 'delivery_note', type: 'textarea', rows: 2, label: 'Extra delivery note (optional)' }], p);
      var flags = buildForm([{ k: 'active', type: 'checkbox', label: 'Visible on the storefront' }, { k: 'featured', type: 'checkbox', label: 'Featured (homepage)' }, { k: 'best_seller', type: 'checkbox', label: 'Best seller (homepage + Best sellers page)' }], p);
      var imgs = buildField({ k: 'images', type: 'list', label: 'Product images (first image is the main one)', add: 'Add image', item: [{ k: 'url', type: 'image', label: 'Image' }, { k: 'alt', label: 'Alt text' }, { k: 'opt', label: 'Show only for this option (optional)', hint: 'Type an option value exactly, e.g. Ceramic Pink. Leave empty to show for every option.' }] }, p.images);
      var specs = buildField({ k: 'specs', type: 'list', label: 'Specifications', add: 'Add row', item: [{ k: 'k', label: 'Label' }, { k: 'v', label: 'Value' }] }, p.specs.map(function (r) { return { k: r[0], v: r[1] }; }));
      var bundleOn = h('input', { type: 'checkbox', checked: !!p.bundle }), bTitle = h('input', { type: 'text', value: p.bundle ? p.bundle.title : 'Included with your order' }), bItems = h('textarea', { rows: 3, value: p.bundle ? p.bundle.items.join('\n') : '' });
      var faq = buildField({ k: 'faq', type: 'list', label: 'Product-specific FAQ (optional; otherwise the store FAQ is used)', add: 'Add question', item: [{ k: 'q', label: 'Question' }, { k: 'a', type: 'textarea', rows: 2, label: 'Answer' }] }, p.faq);
      var wi0 = p.warranty_info || {};
      var wForm = buildForm([{ k: 'provider', type: 'select', options: ['', 'manufacturer', 'supplier', 'xtech', 'none'], label: 'Warranty provider', hint: 'blank = not confirmed. manufacturer / supplier / xtech / none (no warranty)' },
        { k: 'duration', label: 'Duration', hint: 'e.g. 12 months. Only fill in what you have confirmed' }, { k: 'coverage', type: 'textarea', rows: 2, label: 'What is covered' }, { k: 'exclusions', type: 'textarea', rows: 2, label: 'What is not covered' },
        { k: 'claim', type: 'textarea', rows: 2, label: 'How to claim' }, { k: 'notes', type: 'textarea', rows: 2, label: 'Notes shown to customers' }, { k: 'verified', type: 'checkbox', label: 'I have verified this warranty information (shows it to customers as confirmed)' }], wi0);
      var seo = buildForm([{ k: 'seo_title', label: 'SEO title (optional)' }, { k: 'seo_desc', type: 'textarea', rows: 2, label: 'SEO description (optional)' }], p);

      // options
      var optBox = h('div'), optionRows = [];
      var addOption = function (o) {
        var name = h('input', { type: 'text', value: o.name || '', placeholder: 'e.g. Colour, Storage, Lens' }), vals = h('div'), vrows = [];
        var addVal = function (v) { var vi = h('input', { type: 'text', value: v.value || '', placeholder: 'Value' }), si = h('input', { type: 'text', value: v.swatch || '', placeholder: 'Swatch #hex (optional)' });
          var r = h('div', { class: 'row', style: 'margin-bottom:5px' }, h('div', { style: 'flex:2' }, vi), h('div', { style: 'flex:1' }, si), h('button', { class: 'btn danger sm', type: 'button', onclick: function () { r.remove(); vrows = vrows.filter(function (x) { return x !== r; }); rebuildVariantCols(); } }, '×')); r._get = function () { return { value: vi.value.trim(), swatch: si.value.trim() }; }; vrows.push(r); vals.appendChild(r); };
        (o.values || []).forEach(addVal);
        var box = h('div', { class: 'sub' }, field('Option name', name), vals, h('button', { class: 'btn ghost sm', type: 'button', onclick: function () { addVal({}); } }, '+ Value'), ' ', h('button', { class: 'btn danger sm', type: 'button', onclick: function () { box.remove(); optionRows = optionRows.filter(function (x) { return x !== box; }); rebuildVariantCols(); } }, 'Remove option'));
        box.get = function () { return { name: name.value.trim(), values: vrows.map(function (r) { return r._get(); }).filter(function (v) { return v.value; }) }; };
        optionRows.push(box); optBox.appendChild(box);
      };
      p.options.forEach(addOption);

      // variants
      var vBody = h('tbody'), vHead = h('thead'), vrowsList = [];
      function rebuildVariantCols() { var cur = vrowsList.map(function (r) { return r.get(); }); renderVariants(cur); }
      function renderVariants(list) {
        var on = optNames(); vBody.replaceChildren(); vrowsList = [];
        vHead.replaceChildren(h('tr', null, ['Label'].concat(on.map(function (o) { return o.name; }), ['Price (PKR)', 'Stock', 'In stock', 'SKU', ''].map(String)).map(function (x) { return h('th', null, x); })));
        list.forEach(function (v) {
          var label = h('input', { type: 'text', value: v.label || '' });
          var sels = on.map(function (o) { return h('select', null, h('option', { value: '' }, 'None'), o.values.map(function (x) { return h('option', { value: x.value, selected: (v.opts || {})[o.name] === x.value }, x.value); })); });
          var price = h('input', { type: 'number', min: 0, step: 1, value: v.price == null ? '' : v.price }), stock = h('input', { type: 'number', min: 0, step: 1, value: v.stock_qty == null ? '' : v.stock_qty, placeholder: 'untracked' });
          var av = h('input', { type: 'checkbox', checked: v.available !== false }), sku = h('input', { type: 'text', value: v.sku || '' });
          var tr = h('tr', null, h('td', null, label), sels.map(function (s) { return h('td', null, s); }), h('td', null, price), h('td', null, stock), h('td', null, av), h('td', null, sku), h('td', null, h('button', { class: 'btn danger sm', type: 'button', onclick: function () { tr.remove(); vrowsList = vrowsList.filter(function (x) { return x !== tr; }); } }, '×')));
          tr.get = function () { var opts = {}; on.forEach(function (o, i) { if (sels[i].value) opts[o.name] = sels[i].value; }); return { id: v.id, label: label.value, opts: opts, price: price.value === '' ? 0 : Number(price.value), stock_qty: stock.value === '' ? null : Number(stock.value), available: av.checked, sku: sku.value, image: v.image || '' }; };
          vrowsList.push(tr); vBody.appendChild(tr);
        });
      }
      renderVariants(p.variants);
      var genBtn = h('button', { class: 'btn ghost sm', type: 'button', onclick: function () {
        var on = optNames().filter(function (o) { return o.values.length; }); if (!on.length) return flash('Add an option with values first', 'err');
        var combos = [{}]; on.forEach(function (o) { var n = []; combos.forEach(function (c) { o.values.forEach(function (v) { var x = Object.assign({}, c); x[o.name] = v.value; n.push(x); }); }); combos = n; });
        var old = vrowsList.map(function (r) { return r.get(); }), basePrice = old.length ? old[0].price : 0;
        renderVariants(combos.map(function (c) { var m = old.find(function (v) { return on.every(function (o) { return v.opts[o.name] === c[o.name]; }); }); return m || { label: Object.keys(c).map(function (k) { return c[k]; }).join(' / '), opts: c, price: basePrice, stock_qty: null, available: true }; }));
        flash('Variants generated. Check each price.');
      } }, 'Generate variants from options');

      var save = h('button', { class: 'btn', type: 'button', onclick: function () {
        var body = Object.assign({}, basic.get(), text.get(), flags.get(), seo.get(), { category_id: cat.value ? Number(cat.value) : null,
          images: imgs.get().filter(function (i) { return i.url; }), specs: specs.get().filter(function (r) { return r.k; }).map(function (r) { return [r.k, r.v]; }), faq: faq.get(),
          warranty_info: wForm.get(),
          bundle: bundleOn.checked ? { title: bTitle.value, items: bItems.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean) } : null,
          options: optNames(), variants: vrowsList.map(function (r) { return r.get(); }) });
        save.disabled = true;
        api(id === 'new' ? 'POST' : 'PUT', id === 'new' ? '/products' : '/products/' + id, body).then(function (r) { flash('Product saved'); location.hash = '#/products/' + r.id; if (id !== 'new') route(); }).catch(function (e) { fail(e); }).then(function () { save.disabled = false; });
      } }, 'Save product');
      var del = id === 'new' ? null : h('button', { class: 'btn danger', type: 'button', onclick: function () { if (confirm('Delete this product? If it has orders it will only be hidden.')) api('DELETE', '/products/' + id).then(function (r) { flash(r.deactivated ? 'Product hidden (it has orders)' : 'Deleted'); location.hash = '#/products'; }).catch(fail); } }, 'Delete');
      shell(h('div', null, h('p', null, h('a', { href: '#/products' }, '← All products')), h('h1', null, id === 'new' ? 'New product' : p.name),
        h('div', { class: 'card' }, h('h2', null, 'Basics'), basic.el, field('Category', cat), flags.el),
        h('div', { class: 'card' }, h('h2', null, 'Content'), text.el),
        h('div', { class: 'card' }, h('h2', null, 'Images'), imgs.el),
        h('div', { class: 'card' }, h('h2', null, 'Options and variants'), h('p', { class: 'muted small' }, 'Options (like Colour or Storage) are what the customer picks. Each variant is one combination with its own price and stock. Leave Stock empty if you do not track it.'), optBox,
          h('div', { class: 'row', style: 'margin:8px 0 14px' }, h('button', { class: 'btn ghost sm', type: 'button', onclick: function () { addOption({ name: '', values: [{}] }); } }, '+ Add option'), genBtn),
          h('div', { style: 'overflow-x:auto' }, h('table', { class: 'vtbl' }, vHead, vBody)), h('button', { class: 'btn ghost sm', type: 'button', style: 'margin-top:10px', onclick: function () { var cur = vrowsList.map(function (r) { return r.get(); }); cur.push({ label: '', opts: {}, price: 0, stock_qty: null, available: true }); renderVariants(cur); } }, '+ Add variant')),
        h('div', { class: 'card' }, h('h2', null, 'Warranty'), h('p', { class: 'muted small' }, 'Until a warranty is verified, customers see “Warranty not confirmed”. Choose “none” and tick verified to show “No warranty”.', wi0.updated ? ' Last updated ' + wi0.updated + '.' : ''), wForm.el),
        h('div', { class: 'card' }, h('h2', null, 'Specifications'), specs.el),
        h('div', { class: 'card' }, h('h2', null, 'Bundle benefits'), h('p', { class: 'muted small' }, 'Use only for products that really include these (for example the WHOOP bundles).'), h('label', { class: 'chk' }, bundleOn, 'This product has a bundle section'), field('Section title', bTitle), field('Included items (one per line)', bItems)),
        h('div', { class: 'card' }, h('h2', null, 'FAQ'), faq.el), h('div', { class: 'card' }, h('h2', null, 'SEO'), seo.el),
        h('div', { class: 'sticky-save' }, save, del)), '#/products');
    });
  }

  function Categories() {
    return api('GET', '/categories').then(function (r) {
      var rows = r.categories.map(function (c) {
        var name = h('input', { type: 'text', value: c.name }), im = imageInput(c.image), blurb = h('input', { type: 'text', value: c.blurb || '' }), sort = h('input', { type: 'number', value: c.sort, style: 'width:70px' });
        return h('div', { class: 'sub' }, h('div', { class: 'row' }, h('strong', { style: 'flex:1;min-width:160px' }, (c.parent_id ? '↳ ' : '') + c.name, h('span', { class: 'muted small' }, ' /' + c.slug)), h('div', { style: 'width:70px' }, 'Order', sort)),
          h('div', { class: 'grid2', style: 'margin-top:8px' }, field('Name', name), field('Description (optional)', blurb)), h('div', { style: 'margin:8px 0' }, 'Image (used on the homepage category grid)', im.el),
          h('button', { class: 'btn sm', onclick: function () { api('PUT', '/categories/' + c.id, { name: name.value, image: im.get(), blurb: blurb.value, sort: sort.value }).then(function () { flash('Saved'); }).catch(fail); } }, 'Save'));
      });
      var nn = h('input', { type: 'text', placeholder: 'New category name' }), par = h('select', null, h('option', { value: '' }, 'Top level'), r.categories.filter(function (c) { return !c.parent_id; }).map(function (c) { return h('option', { value: c.id }, 'Inside: ' + c.name); }));
      shell(h('div', null, h('h1', null, 'Categories'), rows, h('div', { class: 'card' }, h('h2', null, 'Add a category'), h('div', { class: 'grid2' }, nn, par), h('button', { class: 'btn', style: 'margin-top:10px', onclick: function () { if (!nn.value.trim()) return; api('POST', '/categories', { name: nn.value, parent_id: par.value || null }).then(function () { flash('Added'); route(); }).catch(fail); } }, 'Add category'))), '#/categories');
    });
  }

  var CONTENT_TABS = [['announcement', 'Announcement'], ['hero', 'Hero'], ['promo', 'Promo banner'], ['trust', 'Trust'], ['why', 'Why XTECH'], ['brands', 'Brands'], ['about', 'About'], ['site', 'Contact & site'], ['contact', 'Contact page'], ['faq', 'FAQ'], ['policies', 'Policies'], ['instagram_tiles', 'Instagram']];
  function Content(tab) {
    tab = tab || 'announcement';
    return api('GET', '/settings').then(function (all) {
      shell(h('div', null, h('h1', null, 'Site content'), h('div', { class: 'tabs' }, CONTENT_TABS.map(function (t) { return h('a', { href: '#/content/' + t[0], class: tab === t[0] ? 'on' : '' }, t[1]); })), settingsCard(tab, all)), '#/content');
    });
  }
  function Payments() {
    return api('GET', '/settings').then(function (all) {
      shell(h('div', null, h('h1', null, 'Payments & delivery'), h('div', { class: 'alert warn' }, 'Delivery is free on every order and bank transfer customers get a flat discount (both can be changed in the Delivery charges card below). Bank transfer orders stay at “Awaiting Payment Verification” until you mark them “Payment Confirmed”.'), settingsCard('bank', all), settingsCard('delivery', all)), '#/payments');
    });
  }
  function Discounts() {
    return api('GET', '/discounts').then(function (r) {
      function codeForm(c) {
        var isNew = !c; c = c || { code: '', type: 'percent', value: '', min_subtotal: 0, max_discount: 0, max_uses: null, starts_on: '', ends_on: '', active: 1, note: '', used_count: 0 };
        var code = h('input', { type: 'text', value: c.code, placeholder: 'e.g. WELCOME10', maxlength: 30, style: 'text-transform:uppercase' });
        var type = h('select', null, h('option', { value: 'percent', selected: c.type === 'percent' }, 'Percentage off'), h('option', { value: 'fixed', selected: c.type === 'fixed' }, 'Fixed amount off (PKR)'));
        var value = h('input', { type: 'number', min: 1, step: 1, value: c.value });
        var min = h('input', { type: 'number', min: 0, step: 1, value: c.min_subtotal || '', placeholder: 'No minimum' });
        var cap = h('input', { type: 'number', min: 0, step: 1, value: c.max_discount || '', placeholder: 'No cap' });
        var uses = h('input', { type: 'number', min: 1, step: 1, value: c.max_uses == null ? '' : c.max_uses, placeholder: 'Unlimited' });
        var from = h('input', { type: 'date', value: c.starts_on || '' }), to = h('input', { type: 'date', value: c.ends_on || '' });
        var note = h('input', { type: 'text', value: c.note || '', maxlength: 120, placeholder: 'Only you see this, e.g. Instagram giveaway' });
        var active = h('input', { type: 'checkbox', checked: !!c.active });
        var capField = field('Maximum discount (PKR, percentage codes only)', cap);
        function sync() { capField.style.display = type.value === 'percent' ? '' : 'none'; value.placeholder = type.value === 'percent' ? '1 to 100' : 'Rupees'; }
        type.addEventListener('change', sync); sync();
        function body() { return { code: code.value, type: type.value, value: value.value, min_subtotal: min.value, max_discount: cap.value, max_uses: uses.value, starts_on: from.value, ends_on: to.value, active: active.checked, note: note.value }; }
        var save = h('button', { class: 'btn', onclick: function () {
          api(isNew ? 'POST' : 'PUT', isNew ? '/discounts' : '/discounts/' + c.id, body()).then(function () { flash(isNew ? 'Code created' : 'Saved'); route(); }).catch(fail);
        } }, isNew ? 'Create code' : 'Save');
        var del = isNew ? null : h('button', { class: 'btn ghost', onclick: function () { if (confirm('Delete the code ' + c.code + '? Past orders keep their discount.')) api('DELETE', '/discounts/' + c.id).then(function () { flash('Deleted'); route(); }).catch(fail); } }, 'Delete');
        return h('div', { class: isNew ? 'card' : 'sub' },
          isNew ? h('h2', null, 'Create a discount code') : h('div', { class: 'row between' }, h('strong', null, c.code, ' ', h('span', { class: 'tag ' + (c.active ? 'ok' : 'warn') }, c.active ? 'active' : 'off')), h('span', { class: 'muted small' }, 'Used ' + c.used_count + (c.max_uses ? ' of ' + c.max_uses : '') + ' time' + (c.used_count === 1 ? '' : 's'))),
          h('div', { class: 'grid2', style: 'margin-top:10px' }, field('Code (customers type this)', code), field('Type', type), field('Value', value), field('Minimum product subtotal (PKR)', min), capField, field('Maximum total uses', uses), field('Starts on (optional)', from), field('Ends on (optional, inclusive)', to)),
          field('Note (optional)', note), h('label', { class: 'chk' }, active, ' Code is active'),
          h('div', { class: 'row', style: 'margin-top:10px;gap:8px' }, save, del));
      }
      shell(h('div', null, h('h1', null, 'Discount codes'),
        h('div', { class: 'alert' }, 'Customers enter a code at checkout. It reduces the product subtotal only: delivery and gift wrapping are never discounted. Codes are checked again when the order is placed, usage limits are enforced, and dates use Pakistan time.'),
        codeForm(null), r.codes.length ? h('h2', { style: 'margin:22px 0 8px' }, 'Your codes') : h('p', { class: 'muted' }, 'No codes yet.'), r.codes.map(codeForm)), '#/discounts');
    });
  }
  function Reviews() {
    return api('GET', '/reviews').then(function (r) {
      return api('GET', '/settings').then(function (all) {
        var g = r.google, tag = g.status === 'ok' ? 'ok' : (g.status === 'error' || g.status === 'wrong_place') ? 'bad' : 'warn';
        var prodName = {}; r.products.forEach(function (x) { prodName[x.slug] = x.name; });
        function prodSelect(selected) {
          var sel = h('select', { multiple: true, size: 6 }, r.products.map(function (x) { return h('option', { value: x.slug, selected: selected.indexOf(x.slug) >= 0 }, x.name); }));
          return { el: sel, get: function () { return Array.prototype.filter.call(sel.options, function (o) { return o.selected; }).map(function (o) { return o.value; }).join(','); } };
        }
        var sync = h('button', { class: 'btn', onclick: function () { sync.disabled = true; api('POST', '/reviews/sync').then(function () { flash('Sync finished'); route(); }).catch(fail).then(function () { sync.disabled = false; }); } }, 'Sync reviews now');
        var status = h('div', { class: 'card' }, h('h2', null, 'Sync status'), h('p', null, h('span', { class: 'tag ' + tag }, g.status.replace('_', ' ')), ' ', g.message || ''),
          h('dl', { class: 'kv' }, h('dt', null, 'Last sync'), h('dd', null, g.last_sync ? when(String(g.last_sync).replace('T', ' ').slice(0, 19)) : 'Never'), h('dt', null, 'Google listing'), h('dd', null, g.verified ? (g.place_name || '') + (g.place_address ? ', ' + g.place_address : '') + ' (checked against Xtech Pakistan, DHA Phase 1)' : 'Not checked yet'), h('dt', null, 'Rating'), h('dd', null, g.rating ? g.rating + ' (' + (g.count || '?') + ' reviews)' : 'None'), h('dt', null, 'Refreshes'), h('dd', null, 'About every ' + r.syncHours + ' hours, and when a product page is opened after that time'), h('dt', null, 'API key'), h('dd', null, r.keyConfigured ? 'Set on the server' : 'Not set: add GOOGLE_PLACES_API_KEY to the server settings')),
          h('p', { class: 'muted small', style: 'margin-top:12px' }, 'Reviews come from the official Google Places API and are matched to products by keywords (e.g. a review that says “Airwrap” appears on the Dyson Airwrap listings). Google returns only a handful of reviews per request, so the full history builds up over time. Synced reviews are never edited. Google does not supply photos that reviewers upload, only their profile picture; you can add a photo to a review yourself below.'), sync);

        // add by hand
        var an = h('input', { type: 'text', maxlength: 80, placeholder: 'Reviewer name' }), at = h('textarea', { rows: 3, maxlength: 2000, placeholder: 'Review text' });
        var ar = h('select', null, [5, 4, 3, 2, 1].map(function (n) { return h('option', { value: n }, n + ' stars'); })), ad = h('input', { type: 'date' });
        var ap = prodSelect([]), ai = imageInput(''), ag = h('input', { type: 'checkbox' });
        var addCard = h('div', { class: 'card' }, h('h2', null, 'Add a review by hand'), h('p', { class: 'muted small' }, 'Use this for real reviews you want shown now, for example an existing Google review. Only add reviews customers actually wrote.'),
          h('div', { class: 'grid2' }, field('Reviewer name', an), field('Rating', ar)), field('Review text', at), h('div', { class: 'grid2' }, field('Date (optional)', ad), field('Show on these products (Ctrl/Cmd-click for several; leave empty to match by keywords)', ap.el)),
          h('div', { style: 'margin:8px 0' }, 'Photo from the reviewer (optional)', ai.el), h('label', { class: 'chk' }, ag, ' This review was posted on Google'),
          h('div', { style: 'margin-top:10px' }, h('button', { class: 'btn', onclick: function () {
            api('POST', '/reviews', { author: an.value, text: at.value, rating: ar.value, published: ad.value, products: ap.get(), image: ai.get(), from_google: ag.checked }).then(function () { flash('Review added'); route(); }).catch(fail);
          } }, 'Add review')));

        // list
        var list = r.reviews.map(function (x) {
          var pin = prodSelect(String(x.products || '').split(',').filter(Boolean)), img = imageInput(x.image || '');
          var where = x.hidden ? 'Hidden everywhere' : x.matched.length ? 'Shows on: ' + x.matched.slice(0, 6).map(function (s) { return prodName[s] || s; }).join(', ') + (x.matched.length > 6 ? ' and ' + (x.matched.length - 6) + ' more' : '') : 'No matching product: only shown in site-wide review sections';
          return h('div', { class: 'sub', style: x.hidden ? 'opacity:.6' : '' },
            h('div', { class: 'row between' }, h('strong', null, x.author + ' · ' + x.rating + '★'), h('span', { class: 'muted small' }, (x.source === 'manual' ? 'Added by you' : x.source === 'google_manual' ? 'Google (added by you)' : 'Google') + (x.relative ? ' · ' + x.relative : ''))),
            h('p', { style: 'margin:6px 0' }, x.text), h('p', { class: 'muted small' }, where),
            h('details', null, h('summary', null, 'Choose products or add a photo'), field('Pin to these products (empty = match by keywords)', pin.el), h('div', { style: 'margin:8px 0' }, 'Photo', img.el),
              h('button', { class: 'btn sm', onclick: function () { api('PATCH', '/reviews/' + encodeURIComponent(x.id), { products: pin.get(), image: img.get() }).then(function () { flash('Saved'); route(); }).catch(fail); } }, 'Save')),
            h('div', { class: 'row', style: 'margin-top:8px;gap:8px' }, h('button', { class: 'btn ghost sm', onclick: function () { api('PATCH', '/reviews/' + encodeURIComponent(x.id), { hidden: !x.hidden }).then(function () { route(); }).catch(fail); } }, x.hidden ? 'Show again' : 'Hide'),
              x.source === 'google' ? null : h('button', { class: 'btn ghost sm', onclick: function () { if (confirm('Delete this review?')) api('DELETE', '/reviews/' + encodeURIComponent(x.id)).then(function () { route(); }).catch(fail); } }, 'Delete')));
        });

        // keywords
        var kws = {}; var kwRows = r.products.map(function (x) {
          var inp = h('input', { type: 'text', value: x.keywords || '', placeholder: x.defaults || (x.brand || '').toLowerCase() }); kws[x.slug] = inp;
          return h('div', { class: 'row', style: 'gap:10px;margin:4px 0' }, h('span', { style: 'flex:0 0 38%;font-size:.9rem' }, x.name), h('div', { style: 'flex:1' }, inp));
        });
        var kwCard = h('div', { class: 'card' }, h('h2', null, 'Matching keywords'), h('p', { class: 'muted small' }, 'A review is shown on a product when its text contains one of these words. Leave a field empty to use the default (shown greyed). A review that only names the brand, such as “Dyson”, shows on all products of that brand.'),
          kwRows, h('div', { style: 'margin-top:10px' }, h('button', { class: 'btn', onclick: function () { var o = {}; Object.keys(kws).forEach(function (k) { if (kws[k].value.trim()) o[k] = kws[k].value.trim(); }); api('PUT', '/reviews/keywords', o).then(function () { flash('Keywords saved'); route(); }).catch(fail); } }, 'Save keywords')));

        shell(h('div', null, h('h1', null, 'Google reviews'), status, settingsCard('google', all), addCard, h('h2', { style: 'margin:22px 0 8px' }, 'Reviews (' + r.reviews.length + ')'), list.length ? list : h('p', { class: 'muted' }, 'No reviews yet. They appear here after the first successful sync.'), kwCard), '#/reviews');
      });
    });
  }
  function Messages() {
    return api('GET', '/messages').then(function (r) {
      shell(h('div', null, h('h1', null, 'Contact messages'), r.messages.length ? r.messages.map(function (m) {
        var done = h('input', { type: 'checkbox', checked: !!m.handled, onchange: function () { api('PATCH', '/messages/' + m.id, { handled: done.checked }).catch(fail); } });
        return h('div', { class: 'card' }, h('div', { class: 'row between' }, h('strong', null, m.name), h('span', { class: 'muted small' }, when(m.created_at))), h('div', { class: 'muted small' }, [m.phone, m.email].filter(Boolean).join(' · ')), h('p', { style: 'white-space:pre-wrap' }, m.message), h('label', { class: 'chk' }, done, 'Handled'));
      }) : h('div', { class: 'card muted' }, 'No messages yet.')), '#/messages');
    });
  }
  function Account() {
    var cur = h('input', { type: 'password', autocomplete: 'current-password' }), nw = h('input', { type: 'password', autocomplete: 'new-password' });
    shell(h('div', null, h('h1', null, 'Account'), h('div', { class: 'card', style: 'max-width:460px' }, h('h2', null, 'Change password'), field('Current password', cur), field('New password (min. 10 characters)', nw),
      h('button', { class: 'btn', onclick: function () { api('POST', '/password', { current: cur.value, next: nw.value }).then(function () { flash('Password changed'); cur.value = nw.value = ''; }).catch(fail); } }, 'Change password'))), '#/account');
    return Promise.resolve();
  }

  // ------------------------------------------------------------ router

  // ---- claims
  var claimsState = { status: '' };
  function Claims() {
    return api('GET', '/claims' + (claimsState.status ? '?status=' + encodeURIComponent(claimsState.status) : '')).then(function (r) {
      counts.claims = r.open;
      var sel = h('select', { onchange: function () { claimsState.status = sel.value; route(); } }, h('option', { value: '' }, 'All statuses'), r.statuses.map(function (x) { return h('option', { value: x, selected: x === claimsState.status }, x); }));
      var table = r.claims.length ? h('table', null, h('thead', null, h('tr', null, ['Claim', 'Date', 'Customer', 'Product', 'Issue', 'Order', 'Status'].map(function (x) { return h('th', null, x); }))),
        h('tbody', null, r.claims.map(function (c) { return h('tr', { class: 'click', onclick: function () { location.hash = '#/claims/' + c.id; } }, h('td', null, h('strong', null, c.ref)), h('td', null, when(c.created_at)), h('td', null, c.customer, h('div', { class: 'muted small' }, c.phone)), h('td', null, c.product), h('td', null, c.category, c.window === 'after' ? h('div', { class: 'muted small' }, 'Reported after 48 h') : null), h('td', null, c.order || '-', c.order ? h('div', { class: 'muted small' }, c.verified ? 'verified' : 'not verified') : null), h('td', null, claimTag(c.status))); })))
        : h('p', { class: 'muted' }, 'No claims yet.');
      shell(h('div', null, h('h1', null, 'Returns and warranty claims'), h('div', { class: 'card' }, h('div', { class: 'grid3', style: 'margin-bottom:12px' }, sel), table)), '#/claims');
    });
  }
  function claimTag(s) { var c = s === 'Resolved' || s === 'Approved' || s === 'Refund Approved' || s === 'Replacement Arranged' ? 'ok' : s === 'Rejected' ? 'bad' : s === 'Submitted' || s === 'Awaiting Customer Information' ? 'warn' : 'dark'; return h('span', { class: 'tag ' + c }, s); }
  function ClaimDetail(id) {
    return api('GET', '/claims/' + id).then(function (r) {
      var c = r.claim;
      var st = h('select', null, r.statuses.map(function (x) { return h('option', { value: x, selected: x === c.status }, x); }));
      var rt = h('select', null, r.resolutionTypes.map(function (x) { return h('option', { value: x, selected: x === c.resolution_type }, x || 'Not decided'); }));
      var insp = h('textarea', { rows: 4, value: c.inspection || '' }), res = h('textarea', { rows: 3, value: c.resolution || '' }), notes = h('textarea', { rows: 3, value: c.admin_notes || '' }), msg = h('textarea', { rows: 3, value: '', placeholder: 'Message the customer will see on their claim page' });
      var ver = h('input', { type: 'checkbox', checked: !!c.order_verified });
      var statusUrl = location.origin + '/claims/' + c.token, phoneIntl = '92' + String(c.phone).replace(/^0/, '');
      var save = function (extra) { return api('PATCH', '/claims/' + id, extra).then(function () { flash('Saved'); route(); }).catch(fail); };
      shell(h('div', null, h('p', null, h('a', { href: '#/claims' }, '← All claims')),
        h('div', { class: 'row between' }, h('h1', null, c.ref), claimTag(c.status)),
        c.delivery_window === 'after' ? h('div', { class: 'alert warn' }, 'Reported more than 48 hours after delivery. Review it on its merits: late reports are not automatically rejected and a latent defect or a legal right may still apply.') : null,
        c.delivery_window === 'within' ? h('div', { class: 'alert' }, 'Reported within 48 hours of delivery.') : null,
        h('div', { class: 'grid2' },
          h('div', { class: 'card' }, h('h2', null, 'Claim'), h('dl', { class: 'kv' }, h('dt', null, 'Issue'), h('dd', null, c.categoryLabel), h('dt', null, 'Product'), h('dd', null, c.product_name, c.variant_label ? ' · ' + c.variant_label : ''),
            h('dt', null, 'Warranty status'), h('dd', null, c.productWarranty || c.warranty_summary || 'Not confirmed'),
            h('dt', null, 'Order'), h('dd', null, c.order_number || 'None given', c.order ? [' · ', h('a', { href: '#/orders/' + c.order_id }, 'open order'), ' · ' + c.order.status] : ''),
            h('dt', null, 'Customer'), h('dd', null, c.customer_name, ' · ', c.phone, ' ', h('a', { href: 'https://wa.me/' + phoneIntl + '?text=' + encodeURIComponent('Hi ' + c.customer_name.split(' ')[0] + ', this is XTECH regarding your claim ' + c.ref + '.'), target: '_blank', rel: 'noopener' }, 'WhatsApp')),
            c.email ? [h('dt', null, 'Email'), h('dd', null, c.email)] : null, h('dt', null, 'Submitted'), h('dd', null, when(c.created_at)), h('dt', null, 'Policy version'), h('dd', null, c.policy_version || '')),
            h('p', { style: 'margin-top:12px;white-space:pre-wrap' }, c.description)),
          h('div', { class: 'card' }, h('h2', null, 'Evidence (' + c.files.length + ')'), c.files.length ? h('div', { class: 'thumbs-adm' }, c.files.map(function (f) { var u = '/admin/api/claims/' + c.id + '/file/' + f.id; return h('a', { href: u, target: '_blank', rel: 'noopener' }, h('img', { src: u, alt: 'Claim photo', loading: 'lazy' })); })) : h('p', { class: 'muted' }, 'No photos attached. Videos are sent by the customer on WhatsApp.'))),
        h('div', { class: 'card' }, h('h2', null, 'Review'),
          h('label', { class: 'chk' }, ver, 'Order and customer verified (number and phone match)'),
          field('Status', st), field('Inspection findings (internal)', insp), field('Resolution', rt), field('Resolution notes (internal)', res), field('Internal notes', notes),
          h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { class: 'btn', onclick: function () { save({ status: st.value, resolution_type: rt.value, inspection: insp.value, resolution: res.value, admin_notes: notes.value, order_verified: ver.checked }); } }, 'Save review'))),
        h('div', { class: 'card' }, h('h2', null, 'Update the customer'), h('p', { class: 'muted small' }, 'The message appears on the customer’s private claim page. Share the link with them on WhatsApp.'), msg,
          h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { class: 'btn', onclick: function () { if (!msg.value.trim()) return flash('Write a message first', 'err'); save({ customer_update: msg.value }); } }, 'Post update'),
            h('a', { class: 'btn ghost', target: '_blank', rel: 'noopener', href: 'https://wa.me/' + phoneIntl + '?text=' + encodeURIComponent('Hi ' + c.customer_name.split(' ')[0] + ', an update on your XTECH claim ' + c.ref + ' (' + c.status + '). You can follow it here: ' + statusUrl) }, 'Send claim link on WhatsApp'))),
        h('div', { class: 'card' }, h('h2', null, 'Audit trail'), h('ul', { class: 'events' }, c.events.slice().reverse().map(function (e) { return h('li', null, h('span', { class: 'muted' }, when(e.at) + ' · ' + e.who + (e.public ? '' : ' (internal)') + ': '), e.text); })))), '#/claims');
    });
  }
  function route() {
    if (!ME) return;
    var hash = location.hash || '#/', m;
    var done = function (p) { return p && p.catch ? p.catch(function (e) { if (e.message !== 'Signed out') shell(h('div', { class: 'alert err' }, e.message), ''); }) : p; };
    if (hash === '#/') return done(Dashboard());
    if (hash === '#/orders') return done(Orders());
    if ((m = hash.match(/^#\/orders\/(\d+)$/))) return done(OrderDetail(m[1]));
    if (hash === '#/claims') return done(Claims());
    if ((m = hash.match(/^#\/claims\/(\d+)$/))) return done(ClaimDetail(m[1]));
    if (hash === '#/products') return done(Products());
    if ((m = hash.match(/^#\/products\/(new|\d+)$/))) return done(ProductEditor(m[1]));
    if (hash === '#/categories') return done(Categories());
    if ((m = hash.match(/^#\/content(?:\/([a-z_]+))?$/))) return done(Content(m[1]));
    if (hash === '#/payments') return done(Payments());
    if (hash === '#/discounts') return done(Discounts());
    if (hash === '#/reviews') return done(Reviews());
    if (hash === '#/messages') return done(Messages());
    if (hash === '#/account') return done(Account());
    location.hash = '#/';
  }
  window.addEventListener('hashchange', route);
  function boot() {
    return api('GET', '/me').then(function (r) { ME = r; STATUSES = r.statuses; return api('GET', '/dashboard').then(function (d) { counts.awaiting = d.awaitingPayment; counts.messages = d.messages; counts.claims = d.claimsOpen; }).catch(function () {}); })
      .then(route).catch(function () { showLogin(); });
  }
  boot();
})();
