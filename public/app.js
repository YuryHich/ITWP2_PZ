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
    if (kind === 'experience' || kind === 'digits') return String(value || '').replace(/\D/g, '');
    if (kind === 'price') return sanitizePrice(value);
    if (kind === 'about') return String(value || '').replace(/[<>]/g, '');
    if (kind === 'comment') return String(value || '').replace(/[<>]/g, '').replace(/[\u0000-\u001F\u007F]/g, ' ');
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

  function fieldValue(form, name) {
    var field = form.elements[name];
    return field ? String(field.value || '') : '';
  }

  function checkPersonName(value, label, empty, max) {
    if (!value) return empty;
    if (value.length > max) return label + ' не длиннее ' + max + ' символов';
    if (HTML_META_RE.test(value)) return 'Поле «' + label + '» не должно содержать символы < и >';
    if (URL_RE.test(value)) return 'Поле «' + label + '» не должно содержать ссылку';
    if (letterCount(value) < 3) return label + ' должно содержать имя и фамилию буквами';
    if (!NAME_RE.test(value)) {
      return label + ': имя и фамилия буквами, можно отчество, дефис, точку и апостроф. Цифры не допускаются';
    }
    return null;
  }

  function checkPrice(raw, label, min, max) {
    var text = stripLeadingPlus(String(raw || '').trim());
    if (!text) return 'Укажите ' + label.toLowerCase();
    if (text.indexOf(',') !== -1 && text.indexOf('.') !== -1) return label + ' должна быть числом без ведущих нулей';
    if (isSignedZero(text)) text = '0';
    var amount = numericValue(text);
    if (!isFinite(amount)) return label + ' должна быть числом без ведущих нулей';
    if (amount < min || amount > max) return label + ' должна быть от ' + min + ' до ' + max + ' BYN';
    if (fractionDigits(text) > 2 || !PRICE_RE.test(text)) return label + ' должна быть числом без ведущих нулей';
    return null;
  }

  function validateReviewForm(form) {
    var errors = [];
    var maxAuthor = readLimit(form, 'data-max-author', 80);
    var minRating = readLimit(form, 'data-min-rating', 1);
    var maxRating = readLimit(form, 'data-max-rating', 5);
    var maxComment = readLimit(form, 'data-max-comment', 2000);
    var author = collapseSpaces(fieldValue(form, 'author'));
    var rating = stripLeadingPlus(fieldValue(form, 'rating').trim());
    var comment = fieldValue(form, 'comment').trim();

    var authorError = checkPersonName(author, 'Автор', 'Укажите автора отзыва', maxAuthor);
    if (authorError) errors.push(authorError);

    if (!rating) errors.push('Укажите рейтинг');
    else {
      if (isSignedZero(rating)) rating = '0';
      var stars = numericValue(rating);
      if (!isFinite(stars)) errors.push('Рейтинг должен быть целым числом без ведущих нулей');
      else if (stars < minRating || stars > maxRating) errors.push('Рейтинг должен быть от ' + minRating + ' до ' + maxRating);
      else if (!INTEGER_RE.test(rating)) errors.push('Рейтинг должен быть целым числом без ведущих нулей');
    }

    if (!comment) errors.push('Укажите комментарий');
    else if (comment.length > maxComment) errors.push('Комментарий не длиннее ' + maxComment + ' символов');
    else if (/[\u0000-\u001F\u007F]/.test(comment)) errors.push('Поле «комментарий» содержит служебные символы');
    else if (HTML_META_RE.test(comment)) errors.push('Поле «комментарий» не должно содержать символы < и >');
    else if (URL_RE.test(comment)) errors.push('Поле «комментарий» не должно содержать ссылку');

    return errors;
  }

  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  var TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

  function minutesOf(value) {
    if (!TIME_RE.test(value)) return null;
    var parts = value.split(':');
    return Number(parts[0]) * 60 + Number(parts[1]);
  }

  function realDate(value) {
    if (!DATE_RE.test(value)) return false;
    var date = new Date(value + 'T00:00:00Z');
    return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  function localToday() {
    var now = new Date();
    var month = String(now.getMonth() + 1);
    var day = String(now.getDate());
    return now.getFullYear() + '-' + (month.length < 2 ? '0' + month : month) + '-' + (day.length < 2 ? '0' + day : day);
  }

  function readBusy(form) {
    try {
      var list = JSON.parse(form.getAttribute('data-busy') || '[]');
      return Array.isArray(list) ? list : [];
    } catch (err) {
      return [];
    }
  }

  function validateConsultationForm(form) {
    var errors = [];
    var maxName = readLimit(form, 'data-max-patient-name', 120);
    var minPrice = readLimit(form, 'data-min-price', 0);
    var maxPrice = readLimit(form, 'data-max-price', 10000);
    var today = form.getAttribute('data-today') || localToday();
    var lastDay = form.getAttribute('data-last-day') || '';
    var days = form.getAttribute('data-days') || '';
    var patient = collapseSpaces(fieldValue(form, 'patientName'));
    var date = fieldValue(form, 'date').trim();
    var start = fieldValue(form, 'startTime').trim();
    var end = fieldValue(form, 'endTime').trim();
    var format = fieldValue(form, 'format').trim();
    var price = fieldValue(form, 'price');

    var nameError = checkPersonName(patient, 'Имя пациента', 'Укажите имя пациента', maxName);
    if (nameError) errors.push(nameError);

    var dateOk = false;
    if (!date) errors.push('Укажите дату консультации');
    else if (!DATE_RE.test(date)) errors.push('Дата должна быть в формате ГГГГ-ММ-ДД');
    else if (!realDate(date)) errors.push('Дата должна быть существующим календарным днём');
    else dateOk = true;

    var startMin = null;
    var endMin = null;
    if (!start) errors.push('Укажите время начала');
    else if ((startMin = minutesOf(start)) == null) errors.push('Время начала должно быть в формате ЧЧ:ММ');
    if (!end) errors.push('Укажите время окончания');
    else if ((endMin = minutesOf(end)) == null) errors.push('Время окончания должно быть в формате ЧЧ:ММ');

    if (!format) errors.push('Укажите формат');
    else if (format !== 'chat' && format !== 'video') errors.push('Формат: chat или video');

    var statusField = form.elements.status;
    var status = statusField ? String(statusField.value || '').trim() : 'scheduled';
    if (statusField && status !== 'scheduled' && status !== 'completed' && status !== 'cancelled') {
      errors.push('Укажите статус');
    }

    var priceError = checkPrice(price, 'Стоимость консультации', minPrice, maxPrice);
    if (priceError) errors.push(priceError);

    if (startMin != null && endMin != null && startMin >= endMin) {
      errors.push('Время окончания должно быть позже времени начала');
    }

    var editing = form.getAttribute('data-edit') === '1';
    var keepSlot = editing
      && date === (form.getAttribute('data-original-date') || '')
      && start === (form.getAttribute('data-original-start') || '');
    if (dateOk && status === 'scheduled' && !keepSlot) {
      if (date < today) errors.push('Дата консультации не может быть раньше сегодняшнего дня');
      else if (lastDay && date > lastDay) errors.push('Записаться можно не дальше чем на ' + days + ' дней вперёд');
      else if (date === today && date === localToday() && startMin != null) {
        var now = new Date();
        if (startMin <= now.getHours() * 60 + now.getMinutes()) {
          errors.push('Время начала на сегодня уже прошло. Выберите более позднее время или другой день');
        }
      }
    }

    if (!errors.length && status !== 'cancelled') {
      var clash = readBusy(form).some(function (slot) {
        var slotStart = minutesOf(String(slot.startTime || ''));
        var slotEnd = minutesOf(String(slot.endTime || ''));
        return slot.date === date && slotStart != null && slotEnd != null && startMin < slotEnd && slotStart < endMin;
      });
      if (clash) errors.push('У этого врача уже есть консультация на эту дату в указанный интервал');
    }

    return errors;
  }

  function bindTouched(form) {
    var names = [];
    Array.prototype.forEach.call(form.elements, function (field) {
      if (!field.name || field.type === 'hidden' || field.type === 'submit' || field.type === 'button') return;
      if (names.indexOf(field.name) === -1) names.push(field.name);
      function mark() { field.setAttribute('data-touched', '1'); }
      field.addEventListener('input', mark);
      field.addEventListener('change', mark);
    });
    form.addEventListener('submit', function () {
      var box = form.elements.touched;
      if (!box) return;
      box.value = names.filter(function (name) {
        var field = form.elements[name];
        return field && field.getAttribute('data-touched') === '1';
      }).join(',');
    });
  }

  function assignField(field, value) {
    var next = value == null ? '' : String(value);
    if (field.value !== next) field.value = next;
  }

  function bindSync(form) {
    var url = form.getAttribute('data-sync-url');
    if (!url || !window.fetch) return;
    var note = form.parentElement ? form.parentElement.querySelector('.sync-note') : null;
    var timer = null;
    function stop() {
      if (timer) clearInterval(timer);
      timer = null;
      form.setAttribute('data-dead', '1');
      var button = form.querySelector('[type="submit"]');
      if (button) button.disabled = true;
      if (note) {
        note.hidden = false;
        note.textContent = form.getAttribute('data-gone') || 'Запись уже удалена.';
      }
    }
    function tick() {
      if (document.hidden || form.getAttribute('data-sent') === '1' || form.getAttribute('data-dead') === '1') return;
      window.fetch(url, { headers: { Accept: 'application/json' } })
        .then(function (res) {
          if (res.status === 404) {
            stop();
            return null;
          }
          if (!res.ok) return null;
          return res.json();
        })
        .then(function (payload) {
          if (!payload || !payload.data || !form.elements.revision) return;
          var remote = payload.data;
          var current = Number(form.elements.revision.value);
          var next = Number(remote.revision);
          if (!isFinite(next) || next === current) return;
          Array.prototype.forEach.call(form.elements, function (field) {
            if (!field.name || field.name === 'revision' || field.name === 'touched' || field.name === 'doctorId') return;
            if (field.getAttribute('data-touched') === '1') return;
            if (!Object.prototype.hasOwnProperty.call(remote, field.name)) return;
            assignField(field, remote[field.name]);
          });
          form.elements.revision.value = String(next);
          if (note) {
            note.hidden = false;
            note.textContent = 'Запись уже сохранил другой администратор. Незатронутые поля обновлены, ваши правки на месте.';
          }
        })
        .catch(function () {});
    }
    timer = setInterval(tick, 4000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) tick();
    });
  }

  function bindPriceSuggestion(form) {
    var price = form.elements.price;
    var perHour = Number(form.getAttribute('data-price-per-hour'));
    if (!price || !isFinite(perHour)) return;
    price.addEventListener('input', function () { price.setAttribute('data-touched', '1'); });
    function suggest() {
      if (price.getAttribute('data-touched') === '1') return;
      var start = minutesOf(fieldValue(form, 'startTime'));
      var end = minutesOf(fieldValue(form, 'endTime'));
      if (start == null || end == null || end <= start) return;
      var amount = Math.round(perHour * (end - start) / 60 * 100) / 100;
      price.value = String(amount);
    }
    ['startTime', 'endTime'].forEach(function (name) {
      var field = form.elements[name];
      if (field) field.addEventListener('change', suggest);
    });
  }

  function lockForm(form, busyText) {
    form.setAttribute('data-sent', '1');
    var button = form.querySelector('[type="submit"]');
    if (!button) return;
    if (!button.getAttribute('data-idle')) button.setAttribute('data-idle', button.textContent);
    button.textContent = busyText;
    setTimeout(function () { button.disabled = true; }, 0);
  }

  function bindCheckedForm(form, options) {
    form.addEventListener('submit', function (event) {
      if (form.getAttribute('data-sent') === '1') {
        event.preventDefault();
        return;
      }
      var errors = options.validate(form);
      if (errors.length) {
        event.preventDefault();
        showModal(options.failTitle, errors, 'Код 400');
        return;
      }
      if (!window.confirm(options.question(form))) {
        event.preventDefault();
        showModal('Операция отменена', [options.cancelText], 'Отмена');
        return;
      }
      lockForm(form, 'Сохранение…');
    });
  }

  function bindConfirmForm(form) {
    form.addEventListener('submit', function (event) {
      if (form.getAttribute('data-sent') === '1') {
        event.preventDefault();
        return;
      }
      if (!window.confirm(form.getAttribute('data-confirm'))) {
        event.preventDefault();
        return;
      }
      lockForm(form, 'Удаление…');
    });
  }

  function bindLoginForm(form) {
    form.addEventListener('submit', function (event) {
      if (form.getAttribute('data-sent') === '1') {
        event.preventDefault();
        return;
      }
      lockForm(form, 'Вход…');
    });
  }

  document.querySelectorAll('form[data-validate="doctor"]').forEach(function (form) {
    var editing = form.getAttribute('data-mode') === 'edit';
    bindFieldFilters(form);
    if (form.getAttribute('data-sync-url')) {
      bindTouched(form);
      bindSync(form);
    }
    bindCheckedForm(form, {
      validate: validateDoctorForm,
      failTitle: editing ? 'Карточка не сохранена' : 'Карточка не отправлена',
      question: function () {
        var name = collapseSpaces(form.fullName.value);
        if (editing) return 'Сохранить изменения карточки врача «' + name + '»?';
        return 'Добавить карточку врача «' + name + '» в список?';
      },
      cancelText: editing
        ? 'Изменения не были сохранены. Можно поправить поля и отправить форму снова.'
        : 'Карточка не была сохранена. Можно поправить поля и отправить форму снова.',
    });
  });
  document.querySelectorAll('form[data-validate="review"]').forEach(function (form) {
    bindFieldFilters(form);
    bindCheckedForm(form, {
      validate: validateReviewForm,
      failTitle: 'Отзыв не отправлен',
      question: function () {
        return 'Опубликовать отзыв о враче «' + form.getAttribute('data-doctor-name') + '»?';
      },
      cancelText: 'Отзыв не был сохранён. Можно поправить поля и отправить форму снова.',
    });
  });
  document.querySelectorAll('form[data-validate="consultation"]').forEach(function (form) {
    var editing = form.getAttribute('data-edit') === '1';
    bindFieldFilters(form);
    if (!editing) bindPriceSuggestion(form);
    if (form.getAttribute('data-sync-url')) {
      bindTouched(form);
      bindSync(form);
    }
    bindCheckedForm(form, {
      validate: validateConsultationForm,
      failTitle: editing ? 'Консультация не сохранена' : 'Консультация не отправлена',
      question: function () {
        var when = fieldValue(form, 'date') + ', ' + fieldValue(form, 'startTime') + '–' + fieldValue(form, 'endTime');
        if (editing) return 'Сохранить консультацию ' + when + '?';
        return 'Назначить консультацию у врача «' + form.getAttribute('data-doctor-name') + '» на ' + when + '?';
      },
      cancelText: editing
        ? 'Изменения консультации не были сохранены. Можно поправить поля и отправить форму снова.'
        : 'Консультация не была назначена. Можно поправить поля и отправить форму снова.',
    });
  });
  document.querySelectorAll('form[data-confirm]').forEach(bindConfirmForm);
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
    if (items.length) {
      showModal(
        serverErrors.getAttribute('data-title') || 'Карточка не принята',
        items,
        serverErrors.getAttribute('data-code') || 'Код 400'
      );
      var section = serverErrors.closest('.subform');
      if (section && section.scrollIntoView) section.scrollIntoView({ block: 'start' });
    }
  }

  window.addEventListener('pageshow', function (event) {
    if (!event.persisted) return;
    document.querySelectorAll('form[data-sent="1"]').forEach(function (form) {
      form.removeAttribute('data-sent');
      var button = form.querySelector('[type="submit"]');
      if (button) {
        button.disabled = false;
        button.textContent = button.getAttribute('data-idle') || button.textContent;
      }
    });
  });
})();
