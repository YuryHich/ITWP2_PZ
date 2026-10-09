(function () {
  'use strict';

  var NAME_RE = /^[A-Za-zА-Яа-яЁёІіЎў'’.\-]+(?:\s+[A-Za-zА-Яа-яЁёІіЎў'’.\-]+){1,4}$/;
  var SPECIALTY_RE = /^[A-Za-zА-Яа-яЁёІіЎў0-9\s\-]+$/;
  var INTEGER_RE = /^(0|[1-9]\d*)$/;
  var PRICE_RE = /^(0|[1-9]\d*)(?:[.,]\d{1,2})?$/;
  var HTML_META_RE = /[<>]/;
  var URL_RE = /https?:\/\/|www\./i;

  var modal = document.getElementById('app-modal');
  var modalList = document.getElementById('app-modal-list');
  var modalTitle = document.getElementById('app-modal-title');
  var modalCode = document.getElementById('app-modal-code');

  function collapseSpaces(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  function letterCount(value) {
    var matches = value.match(/[A-Za-zА-Яа-яЁёІіЎў]/g);
    return matches ? matches.length : 0;
  }

  function showModal(title, messages, code) {
    if (!modal || !modalList || !modalTitle) {
      window.alert((code ? code + '. ' : '') + title + '\n\n' + messages.join('\n'));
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
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    var closeBtn = modal.querySelector('[data-close-modal].btn');
    if (closeBtn) closeBtn.focus();
  }

  function hideModal() {
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
  }

  function readLimit(form, name, fallback) {
    var raw = form.getAttribute(name);
    var value = Number(raw);
    return Number.isFinite(value) ? value : fallback;
  }

  function validateDoctorForm(form) {
    var errors = [];
    var maxName = readLimit(form, 'data-max-full-name', 120);
    var maxSpecialty = readLimit(form, 'data-max-specialty', 80);
    var maxAbout = readLimit(form, 'data-max-about', 2000);
    var minExp = readLimit(form, 'data-min-experience', 0);
    var maxExp = readLimit(form, 'data-max-experience', 70);
    var minPrice = readLimit(form, 'data-min-price', 0);
    var maxPrice = readLimit(form, 'data-max-price', 10000);
    var fullName = collapseSpaces(form.fullName && form.fullName.value);
    var specialty = collapseSpaces(form.specialty && form.specialty.value);
    var experience = String((form.experienceYears && form.experienceYears.value) || '').trim();
    var price = String((form.pricePerHour && form.pricePerHour.value) || '').trim();
    var about = String((form.about && form.about.value) || '').trim();

    if (!fullName) errors.push('Укажите ФИО врача');
    else if (fullName.length > maxName) errors.push('ФИО не длиннее ' + maxName + ' символов');
    else if (HTML_META_RE.test(fullName) || URL_RE.test(fullName)) errors.push('ФИО содержит недопустимые символы');
    else if (letterCount(fullName) < 3 || !NAME_RE.test(fullName)) {
      errors.push('ФИО: имя и фамилия буквами, можно отчество, дефис, точку и апостроф');
    }

    if (!specialty) errors.push('Укажите специализацию');
    else if (specialty.length > maxSpecialty) errors.push('Специализация не длиннее ' + maxSpecialty + ' символов');
    else if (HTML_META_RE.test(specialty) || URL_RE.test(specialty)) errors.push('Специализация содержит недопустимые символы');
    else if (specialty.length < 2 || !SPECIALTY_RE.test(specialty)) {
      errors.push('Специализация: буквы, цифры, пробел и дефис');
    }

    if (!experience) errors.push('Укажите стаж');
    else if (/^-/.test(experience)) errors.push('Стаж не может быть отрицательным');
    else if (!INTEGER_RE.test(experience)) errors.push('Стаж должен быть целым числом без ведущих нулей');
    else {
      var years = Number(experience);
      if (years < minExp || years > maxExp) errors.push('Стаж должен быть от ' + minExp + ' до ' + maxExp + ' лет');
    }

    if (!price) errors.push('Укажите стоимость часа');
    else if (!PRICE_RE.test(price)) errors.push('Стоимость часа должна быть числом, не больше двух знаков в копейках');
    else {
      var amount = Number(price.replace(',', '.'));
      if (!isFinite(amount) || amount < minPrice || amount > maxPrice) {
        errors.push('Стоимость часа должна быть от ' + minPrice + ' до ' + maxPrice + ' BYN');
      }
    }

    if (HTML_META_RE.test(about) || URL_RE.test(about)) {
      errors.push('Описание не должно содержать ссылки или символы < и >');
    }
    if (about.length > maxAbout) errors.push('Описание не длиннее ' + maxAbout + ' символов');

    return errors;
  }

  function bindDoctorForm(form) {
    form.addEventListener('submit', function (event) {
      if (form.getAttribute('data-sent') === '1') {
        event.preventDefault();
        showModal('Подождите', ['Запрос уже отправляется. Не нажимайте кнопку повторно.'], 'Код 429');
        return;
      }

      var errors = validateDoctorForm(form);
      if (errors.length) {
        event.preventDefault();
        showModal('Карточка не отправлена', errors, 'Код 400');
        return;
      }

      var name = collapseSpaces(form.fullName.value);
      var confirmed = window.confirm('Добавить карточку врача «' + name + '» в список?');
      if (!confirmed) {
        event.preventDefault();
        showModal('Операция отменена', ['Карточка не была сохранена. Можно поправить поля и отправить форму снова.'], 'Отмена');
        return;
      }

      form.setAttribute('data-sent', '1');
      var button = form.querySelector('[type="submit"]');
      if (button) {
        button.disabled = true;
        button.textContent = 'Сохранение…';
      }
    });
  }

  function bindLoginForm(form) {
    form.addEventListener('submit', function (event) {
      if (form.getAttribute('data-sent') === '1') {
        event.preventDefault();
        return;
      }
      form.setAttribute('data-sent', '1');
      var button = form.querySelector('[type="submit"]');
      if (button) {
        button.disabled = true;
        button.textContent = 'Вход…';
      }
    });
  }

  document.querySelectorAll('form[data-validate="doctor"]').forEach(bindDoctorForm);
  document.querySelectorAll('form[data-validate="login"]').forEach(bindLoginForm);

  if (modal) {
    modal.addEventListener('click', function (event) {
      if (event.target && event.target.hasAttribute('data-close-modal')) hideModal();
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') hideModal();
  });

  var serverErrors = document.querySelector('.errors');
  if (serverErrors) {
    var items = Array.prototype.map.call(serverErrors.querySelectorAll('li'), function (node) {
      return node.textContent;
    }).filter(Boolean);
    if (items.length) showModal('Карточка не принята', items, 'Код 400');
  }

  window.addEventListener('pageshow', function (event) {
    if (!event.persisted) return;
    document.querySelectorAll('form[data-sent="1"]').forEach(function (form) {
      form.removeAttribute('data-sent');
      var button = form.querySelector('[type="submit"]');
      if (button) {
        button.disabled = false;
        button.textContent = form.getAttribute('data-validate') === 'login' ? 'Войти как Анна Соколова' : 'Добавить';
      }
    });
  });
})();
