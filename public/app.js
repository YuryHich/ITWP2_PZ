(function () {
  'use strict';
  var modal = document.getElementById('app-modal');
  var modalList = document.getElementById('app-modal-list');
  var modalTitle = document.getElementById('app-modal-title');
  var modalCode = document.getElementById('app-modal-code');

  function showModal(title, messages, code) {
    if (!modal || !modalList || !modalTitle) {
      window.alert(title + '\n' + messages.join('\n'));
      return;
    }
    modalTitle.textContent = title;
    if (modalCode) modalCode.textContent = code || 'Ошибка';
    modalList.innerHTML = '';
    messages.forEach(function (message) {
      var item = document.createElement('li');
      item.textContent = message;
      modalList.appendChild(item);
    });
    modal.hidden = false;
    document.body.classList.add('modal-open');
  }

  function hideModal() {
    if (!modal) return;
    modal.hidden = true;
    document.body.classList.remove('modal-open');
  }

  function readLimit(form, name, fallback) {
    var value = Number(form.getAttribute(name));
    return Number.isFinite(value) ? value : fallback;
  }

  function validateDoctorForm(form) {
    var errors = [];
    var maxName = readLimit(form, 'data-max-full-name', 120);
    var maxExp = readLimit(form, 'data-max-experience', 70);
    var maxPrice = readLimit(form, 'data-max-price', 10000);
    var fullName = String(form.fullName && form.fullName.value || '').trim();
    var specialty = String(form.specialty && form.specialty.value || '').trim();
    var experience = String(form.experienceYears && form.experienceYears.value || '').trim();
    var price = String(form.pricePerHour && form.pricePerHour.value || '').trim();
    if (!fullName) errors.push('Укажите ФИО врача');
    else if (fullName.length > maxName) errors.push('ФИО не длиннее ' + maxName + ' символов');
    if (!specialty) errors.push('Укажите специализацию');
    if (!experience) errors.push('Укажите стаж');
    else if (Number(experience) > maxExp) errors.push('Стаж слишком большой');
    if (!price) errors.push('Укажите стоимость часа');
    else if (Number(price) > maxPrice) errors.push('Стоимость часа слишком большая');
    return errors;
  }

  document.querySelectorAll('form[data-validate="doctor"]').forEach(function (form) {
    form.addEventListener('submit', function (event) {
      var errors = validateDoctorForm(form);
      if (errors.length) {
        event.preventDefault();
        showModal('Карточка не отправлена', errors, 'Код 400');
      }
    });
  });

  var serverErrors = document.querySelector('.errors');
  if (serverErrors) {
    var items = Array.prototype.map.call(serverErrors.querySelectorAll('li'), function (node) {
      return node.textContent;
    }).filter(Boolean);
    if (items.length) showModal('Карточка не принята', items, 'Код 400');
  }

  if (modal) {
    modal.addEventListener('click', function (event) {
      if (event.target && event.target.hasAttribute('data-close-modal')) hideModal();
    });
  }
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') hideModal();
  });
})();
