const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

process.env.STORE_PATH = path.join(os.tmpdir(), `medconnect-pz22-api-${Date.now()}.json`);
process.env.USERS_PATH = path.join(os.tmpdir(), `medconnect-pz23-users-${Date.now()}.json`);

const app = require('../server');

function request(server, { method = 'GET', path = '/', headers = {}, body, json, cookies } = {}) {
  return new Promise((resolve, reject) => {
    const reqHeaders = { Accept: 'application/json', ...headers };
    if (cookies) reqHeaders.Cookie = cookies;
    let payload = body;
    if (json !== undefined) {
      payload = JSON.stringify(json);
      reqHeaders['Content-Type'] = reqHeaders['Content-Type'] || 'application/json';
    }
    if (payload != null && reqHeaders['Content-Length'] == null) {
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }
    const req = http.request({
      hostname: '127.0.0.1',
      port: server.address().port,
      method,
      path,
      headers: reqHeaders,
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        let parsed = null;
        try { parsed = JSON.parse(raw); } catch (err) { parsed = null; }
        resolve({
          status: res.statusCode,
          raw,
          json: parsed,
          location: res.headers.location,
          setCookie: res.headers['set-cookie'],
        });
      });
    });
    req.on('error', reject);
    req.setTimeout(8000, () => req.destroy(new Error(`timeout ${method} ${path}`)));
    if (payload != null) req.write(payload);
    req.end();
  });
}

async function run() {
  const failed = [];
  const passed = [];
  function check(name, cond, extra) {
    if (cond) passed.push(name);
    else failed.push(`${name}${extra ? `: ${extra}` : ''}`);
  }

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const admin = 'mc_auth=admin';
  const guest = 'mc_auth=doctor';
  const auth = admin;
  const doctor = {
    fullName: 'Тест Тестов',
    specialty: 'Терапевт',
    experienceYears: 3,
    pricePerHour: 40,
    about: 'Онлайн',
  };

  try {
    const index = await request(server, { path: '/api' });
    check('GET /api 200', index.status === 200 && index.json && index.json.data);

    const list = await request(server, { path: '/api/doctors' });
    check('GET doctors 200', list.status === 200 && Array.isArray(list.json.data));
    check('doctors have meta', list.json.meta && list.json.meta.total >= 1);

    const badId = await request(server, { path: '/api/doctors/abc' });
    check('bad id 400', badId.status === 400 && badId.json.error.status === 400);

    const leadingId = await request(server, { path: '/api/doctors/01' });
    check('leading zero id 400', leadingId.status === 400);

    const missing = await request(server, { path: '/api/doctors/999999' });
    check('missing 404', missing.status === 404 && missing.json.error.status === 404);

    const noRoute = await request(server, { path: '/api/does-not-exist' });
    check('unknown api 404', noRoute.status === 404 && noRoute.json.error.status === 404);

    const unauth = await request(server, { method: 'POST', path: '/api/doctors', json: doctor });
    check('POST without cookie 401', unauth.status === 401 && unauth.json.error.status === 401);

    const guestDoctor = await request(server, { method: 'POST', path: '/api/doctors', cookies: guest, json: doctor });
    check('guest POST doctor 403', guestDoctor.status === 403 && guestDoctor.json.error.status === 403);

    const empty = await request(server, { method: 'POST', path: '/api/doctors', cookies: auth, json: {} });
    check('empty body 400', empty.status === 400);

    const extra = await request(server, {
      method: 'POST', path: '/api/doctors', cookies: auth,
      json: { ...doctor, fullName: 'Лишний Ключев', admin: true },
    });
    check('extra key 400', extra.status === 400);

    const zeros = await request(server, {
      method: 'POST', path: '/api/doctors', cookies: auth,
      json: { ...doctor, fullName: 'Ноль Нулев', pricePerHour: '01.5' },
    });
    check('leading zero price 400', zeros.status === 400);

    const exp00 = await request(server, {
      method: 'POST', path: '/api/doctors', cookies: auth,
      json: { ...doctor, fullName: 'Ноль Стажев', experienceYears: '00' },
    });
    check('experience 00 400', exp00.status === 400);

    const neg = await request(server, {
      method: 'POST', path: '/api/doctors', cookies: auth,
      json: { ...doctor, fullName: 'Минус Минусов', pricePerHour: -5 },
    });
    check('neg price 400', neg.status === 400 && /от 0 до/.test(JSON.stringify(neg.json)));

    const xss = await request(server, {
      method: 'POST', path: '/api/doctors', cookies: auth,
      json: { ...doctor, fullName: '<script>x</script>' },
    });
    check('xss 400', xss.status === 400);

    const created = await request(server, { method: 'POST', path: '/api/doctors', cookies: auth, json: doctor });
    check('create 201', created.status === 201 && created.json.data && created.json.data.id);
    check('create revision 0', created.json && created.json.data && created.json.data.revision === 0);
    check('create location', String(created.location || '').includes(`/api/doctors/${created.json && created.json.data && created.json.data.id}`));
    const id = created.json && created.json.data && created.json.data.id;

    const dup = await request(server, { method: 'POST', path: '/api/doctors', cookies: auth, json: doctor });
    check('duplicate 409', dup.status === 409 && dup.json.error.status === 409);

    const patched = await request(server, {
      method: 'PATCH', path: `/api/doctors/${id}`, cookies: auth,
      json: { pricePerHour: 41, revision: created.json.data.revision },
    });
    check('patch 200', patched.status === 200 && patched.json.data.pricePerHour === 41);
    check('patch revision 1', patched.json.data.revision === 1);

    const stale = await request(server, {
      method: 'PATCH', path: `/api/doctors/${id}`, cookies: auth,
      json: { pricePerHour: 77, revision: 0 },
    });
    check('stale revision 409', stale.status === 409 && stale.json.error.code === 'STALE_REVISION');
    const still = await request(server, { path: `/api/doctors/${id}` });
    check('stale did not overwrite', still.json.data.pricePerHour === 41 && still.json.data.revision === 1);

    const emptyPatch = await request(server, {
      method: 'PATCH', path: `/api/doctors/${id}`, cookies: auth, json: {},
    });
    check('empty patch 400', emptyPatch.status === 400);

    const replaced = await request(server, {
      method: 'PUT', path: `/api/doctors/${id}`, cookies: auth,
      json: { ...doctor, specialty: 'Хирург', pricePerHour: 42, revision: patched.json.data.revision },
    });
    check('put 200', replaced.status === 200 && replaced.json.data.specialty === 'Хирург');
    check('put revision 2', replaced.json.data.revision === 2);

    const broken = await request(server, {
      method: 'POST', path: '/api/doctors', cookies: auth,
      headers: { 'Content-Type': 'application/json' },
      body: '{not json',
    });
    check('broken json 400', broken.status === 400);

    const asArray = await request(server, {
      method: 'POST', path: '/api/doctors', cookies: auth, json: [doctor],
    });
    check('json array 400', asArray.status === 400);

    const huge = await request(server, {
      method: 'POST', path: '/api/doctors', cookies: auth,
      json: { ...doctor, about: 'я'.repeat(40000) },
    });
    check('huge body 413 or 400', huge.status === 413 || huge.status === 400);

    const badPage = await request(server, { path: '/api/doctors?page=-1' });
    check('bad page 400', badPage.status === 400);

    const badOrder = await request(server, { path: '/api/doctors?order=sideways' });
    check('bad order 400', badOrder.status === 400);

    const nested = await request(server, { path: `/api/doctors/${id}/consultations` });
    check('doctor consultations 200', nested.status === 200 && Array.isArray(nested.json.data));

    const slot = {
      doctorId: id,
      patientName: 'Пациент Пациентов',
      date: '2026-11-01',
      startTime: '10:00',
      endTime: '11:00',
      format: 'video',
      price: 50,
    };
    const firstSlot = await request(server, { method: 'POST', path: '/api/consultations', cookies: guest, json: slot });
    check('slot 201', firstSlot.status === 201, firstSlot.raw.slice(0, 180));
    const slotId = firstSlot.json && firstSlot.json.data && firstSlot.json.data.id;

    const clash = await request(server, {
      method: 'POST', path: '/api/consultations', cookies: guest,
      json: { ...slot, patientName: 'Другой Пациентов', startTime: '10:30', endTime: '11:30' },
    });
    check('overlap 409', clash.status === 409);

    const inverted = await request(server, {
      method: 'POST', path: '/api/consultations', cookies: guest,
      json: { ...slot, date: '2026-11-02', startTime: '12:00', endTime: '11:00' },
    });
    check('end before start 400', inverted.status === 400);

    const noDoctor = await request(server, {
      method: 'POST', path: '/api/consultations', cookies: guest,
      json: { ...slot, doctorId: 999999, date: '2026-11-03' },
    });
    check('unknown doctorId 400', noDoctor.status === 400);

    if (slotId) {
      const guestCancel = await request(server, {
        method: 'POST', path: `/api/consultations/${slotId}/cancel`, cookies: guest,
      });
      check('guest cancel 403', guestCancel.status === 403);

      const cancelled = await request(server, {
        method: 'POST', path: `/api/consultations/${slotId}/cancel`, cookies: auth,
      });
      check('cancel 200', cancelled.status === 200 && cancelled.json.data.status === 'cancelled');

      const patchedSlot = await request(server, {
        method: 'PATCH', path: `/api/consultations/${slotId}`, cookies: auth,
        json: { price: 51, revision: cancelled.json.data.revision },
      });
      check('patch consultation 200', patchedSlot.status === 200 && patchedSlot.json.data.price === 51);
    }

    const busyDel = await request(server, { method: 'DELETE', path: `/api/doctors/${id}`, cookies: auth });
    check('delete busy 409', busyDel.status === 409);

    const reviewBadRating = await request(server, {
      method: 'POST', path: '/api/reviews', cookies: guest,
      json: { doctorId: 4, author: 'Гость Тестов', rating: 9, comment: 'Слишком высокая оценка' },
    });
    check('review rating 400', reviewBadRating.status === 400);

    const reviewMissingDoctor = await request(server, {
      method: 'POST', path: '/api/reviews', cookies: guest,
      json: { doctorId: 999999, author: 'Гость Тестов', rating: 5, comment: 'Нет такого врача в каталоге' },
    });
    check('review missing doctor 400', reviewMissingDoctor.status === 400);

    const reviewOk = await request(server, {
      method: 'POST', path: '/api/reviews', cookies: guest,
      json: { doctorId: 4, author: 'Гость Тестов', rating: 5, comment: 'Понятно объяснил, когда нужен очный осмотр.' },
    });
    check('review 201', reviewOk.status === 201 && reviewOk.json.data && reviewOk.json.data.id);
    const guestReviewPut = await request(server, {
      method: 'PUT', path: `/api/reviews/${reviewOk.json.data.id}`, cookies: guest,
      json: {
        doctorId: 4, author: 'Гость Тестов', rating: 5, comment: 'Чужую правку гость не сохраняет.',
        revision: reviewOk.json.data.revision,
      },
    });
    check('guest PUT review 403', guestReviewPut.status === 403);
    const doctorAfterReview = await request(server, { path: '/api/doctors/4' });
    check('rating recalculated', doctorAfterReview.status === 200 && Number(doctorAfterReview.json.data.rating) > 0);

    const free = await request(server, {
      method: 'POST', path: '/api/doctors', cookies: auth,
      json: { fullName: 'Свободный Врачев', specialty: 'ЛОР', experienceYears: 2, pricePerHour: 20 },
    });
    const freeId = free.json && free.json.data && free.json.data.id;
    const freeDel = await request(server, { method: 'DELETE', path: `/api/doctors/${freeId}`, cookies: auth });
    check('delete free 204', freeDel.status === 204 && freeDel.raw === '');

    const hidden = `${process.env.STORE_PATH}.hidden`;
    fs.renameSync(process.env.STORE_PATH, hidden);
    const boom = await request(server, { path: '/api/doctors' });
    check('unreadable store 500', boom.status === 500 && boom.json && boom.json.error && boom.json.error.status === 500, boom.raw.slice(0, 180));
    const htmlBoom = await request(server, { path: '/', headers: { Accept: 'text/html' } });
    check('unreadable store html 500', htmlBoom.status === 500);
    fs.renameSync(hidden, process.env.STORE_PATH);

    const afterCrash = await request(server, { path: '/api/doctors' });
    check('server alive after error', afterCrash.status === 200);
    const afterSlots = await request(server, { path: '/api/consultations' });
    check('consultations survive reload', afterSlots.status === 200 && afterSlots.json.meta.total >= 1);
    const afterReviews = await request(server, { path: '/api/reviews' });
    check('reviews survive reload', afterReviews.status === 200 && afterReviews.json.meta.total >= 1);

    const goneRoute = await request(server, { path: '/cause-error', headers: { Accept: 'application/json' } });
    check('old cause-error is 404', goneRoute.status === 404);

    const mail = `pz23-${Date.now()}@example.com`;
    const password = 'secret12';
    const registered = await request(server, {
      method: 'POST', path: '/api/auth/register', json: { email: `  ${mail} `, password },
    });
    check('register 201', registered.status === 201 && registered.json.data.email === mail);
    const duplicate = await request(server, {
      method: 'POST', path: '/api/auth/register', json: { email: mail, password: 'other123' },
    });
    check('duplicate email 409', duplicate.status === 409 && duplicate.json.error.message === 'Такая почта уже зарегистрирована.');
    const badLogin = await request(server, {
      method: 'POST', path: '/api/auth/login', json: { email: mail, password: 'wrong12' },
    });
    check('bad login 401', badLogin.status === 401 && badLogin.json.error.message === 'Почта или пароль не подходят.');
    const patientLogin = await request(server, {
      method: 'POST', path: '/api/auth/login', json: { email: mail, password },
    });
    const cookieHeader = Array.isArray(patientLogin.setCookie)
      ? patientLogin.setCookie[0]
      : (patientLogin.setCookie || '');
    const patientCookie = cookieHeader.split(';')[0];
    check('patient login cookie', patientLogin.status === 200 && patientCookie.startsWith('mc_auth=s.'));
    const storedUsers = JSON.parse(fs.readFileSync(process.env.USERS_PATH, 'utf8'));
    const row = storedUsers.find((item) => item.email === mail);
    const { credentialHash } = require('../lib/credentialHash');
    check('open email and pair hash', Boolean(row)
      && row.credentialHash === credentialHash(mail, password)
      && row.credentialHash.length === 64
      && !JSON.stringify(row).includes(password));
    const patientReview = await request(server, {
      method: 'POST', path: '/api/reviews', cookies: patientCookie,
      json: { doctorId: 1, author: 'Пациент Тестов', rating: 5, comment: 'Запись после регистрации прошла.' },
    });
    check('patient can review', patientReview.status === 201);

    const guestAdd = await request(server, { path: '/add', headers: { Accept: 'text/html' } });
    check('anonymous GET /add redirect', guestAdd.status === 302 || guestAdd.status === 401);
    const patientAdd = await request(server, { path: '/add', headers: { Accept: 'text/html' }, cookies: guest });
    check('guest GET /add 403', patientAdd.status === 403);

    const htmlItem = await request(server, { path: '/item/abc', headers: { Accept: 'text/html' } });
    check('html bad id 400', htmlItem.status === 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    try { fs.unlinkSync(process.env.STORE_PATH); } catch (err) { /* ignore */ }
    try { fs.unlinkSync(`${process.env.STORE_PATH}.tmp`); } catch (err) { /* ignore */ }
    try { fs.unlinkSync(process.env.USERS_PATH); } catch (err) { /* ignore */ }
    try { fs.unlinkSync(`${process.env.USERS_PATH}.tmp`); } catch (err) { /* ignore */ }
  }

  console.log(`passed ${passed.length}, failed ${failed.length}`);
  failed.forEach((item) => console.log('FAIL', item));
  if (failed.length) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
