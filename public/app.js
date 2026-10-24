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

  var NAME_CHARS = /[A-Za-zА-Яа-яЁёІіЎў'’.\-\s]/;
  var SPECIALTY_CHARS = /[A-Za-zА-Яа-яЁёІіЎў0-9\s\-]/;

  function collapseSpaces(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  function stripLeadingPlus(text) {
    return text.charAt(0) === '+' ? text.slice(1) : text;
  }

  function numericValue(text) {
    return Number(String(text).replace(',', '.'));
  }

  function isSignedZero(text) {
    var normalized = stripLeadingPlus(String(text || '').trim());
    return /^-?0(?:[.,]0+)?$/.test(normalized);
  }

  function fractionDigits(text) {
    var normalized = String(text).replace(',', '.');
    var dot = normalized.indexOf('.');
    if (dot < 0) return 0;
    return normalized.slice(dot + 1).replace(/[^\d]/g, '').length;
  }

  function keepChars(value, test) {
    return String(value || '').split('').filter(function (ch) {
      return test.test(ch);
    }).join('');
  }

  function sanitizePrice(value) {
    var next = '';
    var sep = '';
    String(value || '').split('').forEach(function (ch) {
      if (/\d/.test(ch)) {
        if (!sep && next === '0' && ch === '0') return;
        next += ch;
        return;
      }
      if ((ch === '.' || ch === ',') && !sep) {
        sep = ch;
        next += ch;
      }
    });
    if (sep) {
      var parts = next.split(sep);
      next = parts[0] + sep + String(parts[1] || '').slice(0, 2);
    }
    return next;
  }

  function sanitizeField(kind, value) {
    if (kind === 'fullName') return keepChars(value, NAME_CHARS);
    if (kind === 'specialty') return keepChars(value, SPECIALTY_CHARS);
    if (kind === 'experience') return String(value || '').replace(/\D/g, '');
    if (kind === 'price') return sanitizePrice(value);
    if (kind === 'about') return String(value || '').replace(/[<>]/g, '');
    return value;
  }

  function bindFieldFilters(form) {
    form.querySelectorAll('[data-filter]').forEach(function (field) {
      var kind = field.getAttribute('data-filter');
      field.addEventListener('input', function () {
        var cleaned = sanitizeField(kind, field.value);
        if (cleaned === field.value) return;
        var pos = field.selectionStart;
        field.value = cleaned;
        if (typeof pos === 'number') {
          field.setSelectionRange(Math.min(pos, cleaned.length), Math.min(pos, cleaned.length));
        }
      });
    });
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
    else if (specialty.length < 2 || letterCount(specialty) < 2 || !SPECIALTY_RE.test(specialty)) {
      errors.push('Специализация: буквы, цифры, пробел и дефис');
    }

    if (!experience) errors.push('Укажите стаж');
    else {
      experience = stripLeadingPlus(experience);
      if (isSignedZero(experience)) experience = '0';
      var years = numericValue(experience);
      if (isFinite(years)) {
        if (years < minExp || years > maxExp) {
          errors.push('Стаж должен быть от ' + minExp + ' до ' + maxExp + ' лет');
        } else if (!INTEGER_RE.test(experience)) {
          errors.push('Стаж должен быть целым числом без ведущих нулей');
        }
      } else {
        errors.push('Стаж должен быть целым числом без ведущих нулей');
      }
    }

    if (!price) errors.push('Укажите стоимость часа');
    else {
      price = stripLeadingPlus(price);
      if (isSignedZero(price)) price = '0';
      var amount = numericValue(price);
      if (isFinite(amount)) {
        if (amount < minPrice || amount > maxPrice) {
          errors.push('Стоимость часа должна быть от ' + minPrice + ' до ' + maxPrice + ' BYN');
        } else if (fractionDigits(price) > 2 || !PRICE_RE.test(price.replace(',', '.'))) {
          errors.push('Стоимость часа должна быть числом без ведущих нулей');
        }
      } else {
        errors.push('Стоимость часа должна быть числом без ведущих нулей');
      }
    }

    if (HTML_META_RE.test(about) || URL_RE.test(about)) {
      errors.push('Описание не должно содержать ссылки или символы < и >');
    }
    if (about.length > maxAbout) errors.push('Описание не длиннее ' + maxAbout + ' символов');

    if (!errors.length) {
      var existing = [];
      try {
        existing = JSON.parse(form.getAttribute('data-existing') || '[]');
      } catch (err) {
        existing = [];
      }
      if (Array.isArray(existing)) {
        var key = (fullName + '\n' + specialty).toLowerCase();
        if (existing.indexOf(key) !== -1) {
          errors.push('Такой врач с этой специализацией уже есть в списке');
        }
      }
    }

    return errors;
  }

  function bindDoctorForm(form) {
    form.addEventListener('submit', function (event) {
      if (form.getAttribute('data-sent') === '1') {
        event.preventDefault();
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

  document.querySelectorAll('form[data-validate="doctor"]').forEach(function (form) {
    bindFieldFilters(form);
    bindDoctorForm(form);
  });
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
    if (items.length) showModal('Карточка не отправлена', items, 'Код 400');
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
