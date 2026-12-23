(function () {
  'use strict';
  var XT = window.XT, form = document.getElementById('contactForm'); if (!XT || !form) return;
  var err = document.getElementById('formError'), ok = document.getElementById('formOk');
  form.addEventListener('submit', function (e) {
    e.preventDefault(); err.hidden = ok.hidden = true;
    Array.prototype.forEach.call(form.querySelectorAll('[data-err]'), function (n) { n.textContent = ''; });
    var b = form.querySelector('button[type=submit]'); b.disabled = true;
    XT.post('/api/contact', { name: form.name.value, phone: form.phone.value, email: form.email.value, message: form.message.value, website: form.website.value }).then(function () {
      ok.textContent = 'Thank you. Your message has been sent and we will get back to you soon. For a faster reply, message us on WhatsApp.'; ok.hidden = false; form.reset(); b.disabled = false;
    }).catch(function (x) {
      b.disabled = false; Object.keys(x.fields || {}).forEach(function (k) { var n = form.querySelector('[data-err=' + k + ']'); if (n) n.textContent = x.fields[k]; });
      err.textContent = x.message; err.hidden = false;
    });
  });
})();
