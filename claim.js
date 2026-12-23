/* Report a problem / warranty claim form. Photos are resized in the browser before upload. */
(function () {
  'use strict';
  var XT = window.XT, form = document.getElementById('claimForm'); if (!XT || !form) return;
  var err = document.getElementById('claimError'), btn = document.getElementById('claimBtn');
  var files = document.getElementById('c-files'), thumbs = document.getElementById('claimThumbs');
  var prod = document.getElementById('c-product'), other = document.getElementById('otherBox');
  var images = [];

  // clear a field's error message as soon as the customer edits that field
  ['input', 'change'].forEach(function (ev) { form.addEventListener(ev, function (e) { var n = e.target && e.target.name && form.querySelector('[data-err=' + e.target.name + ']'); if (n && e.target.name !== 'files') n.textContent = ''; }); });
  prod.addEventListener('change', function () { other.hidden = prod.value !== '0'; });

  function resize(file) {
    // FileReader gives a data: URL; the site's Content-Security-Policy allows data: images but not blob: ones.
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('That file could not be read.')); };
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 1600, s = Math.min(1, max / Math.max(img.width, img.height));
          var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = function () { reject(new Error('That file is not a readable image.')); };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function draw() {
    thumbs.innerHTML = '';
    images.forEach(function (d, i) {
      var f = document.createElement('figure'), im = document.createElement('img'), b = document.createElement('button');
      im.src = d; im.alt = 'Attached photo ' + (i + 1); b.type = 'button'; b.textContent = 'Remove'; b.setAttribute('aria-label', 'Remove photo ' + (i + 1));
      b.addEventListener('click', function () { images.splice(i, 1); draw(); });
      f.appendChild(im); f.appendChild(b); thumbs.appendChild(f);
    });
  }
  files.addEventListener('change', function () {
    var list = Array.prototype.slice.call(files.files), msg = form.querySelector('[data-err=images]'); msg.textContent = '';
    var room = 4 - images.length;
    if (list.length > room) msg.textContent = 'You can attach up to 4 photos.';
    list.slice(0, Math.max(0, room)).reduce(function (p, f) {
      return p.then(function () { return resize(f).then(function (d) { images.push(d); }, function (e) { msg.textContent = e.message; }); });
    }, Promise.resolve()).then(function () { files.value = ''; draw(); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault(); err.hidden = true;
    Array.prototype.forEach.call(form.querySelectorAll('[data-err]'), function (n) { if (n.getAttribute('data-err') !== 'images') n.textContent = ''; });
    btn.disabled = true; btn.textContent = 'Submitting…';
    XT.post('/api/claims', {
      order_number: form.order_number.value, product_id: prod.value === '' ? '' : Number(prod.value), product_other: form.product_other.value, category: form.category.value,
      description: form.description.value, name: form.name.value, phone: form.phone.value, email: form.email.value, images: images, website: form.website.value
    }).then(function (r) { window.location.href = r.url; }).catch(function (x) {
      btn.disabled = false; btn.textContent = 'Submit claim';
      Object.keys(x.fields || {}).forEach(function (k) { var n = form.querySelector('[data-err=' + k + ']'); if (n) n.textContent = x.fields[k]; });
      err.textContent = x.message || 'Something went wrong. Please try again, or message us on WhatsApp.'; err.hidden = false; err.scrollIntoView({ block: 'center' });
    });
  });
})();
