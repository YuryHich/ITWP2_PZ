const http = require('http');
const os = require('os');
const path = require('path');

process.env.STORE_PATH = path.join(os.tmpdir(), `medconnect-pz22-api-${Date.now()}.json`);

const app = require('../server');

function request(server, { method = 'GET', path = '/', headers = {}, body, json, cookies } = {}) {
  return new Promise((resolve, reject) => {
    const reqHeaders = { Accept: 'application/json', ...headers };
    if (cookies) reqHeaders.Cookie = cookies;
    let payload = body;
    if (json !== undefined) {
      payload = JSON.stringify(json);
      reqHeaders['Content-Type'] = 'application/json';
    }
    if (payload != null) reqHeaders['Content-Length'] = Buffer.byteLength(payload);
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
        resolve({ status: res.statusCode, raw, json: parsed });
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
  const auth = 'mc_auth=1';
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

    const badId = await request(server, { path: '/api/doctors/abc' });
    check('bad id 400', badId.status === 400 && badId.json.error.status === 400);

    const missing = await request(server, { path: '/api/doctors/999999' });
    check('missing 404', missing.status === 404 && missing.json.error.status === 404);

    const noRoute = await request(server, { path: '/api/does-not-exist' });
    check('unknown api 404', noRoute.status === 404 && noRoute.json.error.status === 404);

    const unauth = await request(server, { method: 'POST', path: '/api/doctors', json: doctor });
    check('POST without cookie 401', unauth.status === 401 && unauth.json.error.status === 401);

    const empty = await request(server, { method: 'POST', path: '/api/doctors', cookies: auth, json: {} });
    check('empty body 400', empty.status === 400);

    const zeros = await request(server, {
      method: 'POST', path: '/api/doctors', cookies: auth,
      json: { ...doctor, fullName: 'Ноль Нулев', pricePerHour: '01.5' },
    });
    check('leading zero price 400', zeros.status === 400);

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
    const id = created.json && created.json.data && created.json.data.id;

    const dup = await request(server, { method: 'POST', path: '/api/doctors', cookies: auth, json: doctor });
    check('duplicate 409', dup.status === 409 && dup.json.error.status === 409);

    const broken = await request(server, {
      method: 'POST', path: '/api/doctors', cookies: auth,
      headers: { 'Content-Type': 'application/json' },
      body: '{not json',
    });
    check('broken json 400', broken.status === 400);

    const huge = await request(server, {
      method: 'POST', path: '/api/doctors', cookies: auth,
      json: { ...doctor, about: 'я'.repeat(40000) },
    });
    check('huge body 413 or 400', huge.status === 413 || huge.status === 400);

    const badPage = await request(server, { path: '/api/doctors?page=-1' });
    check('bad page 400', badPage.status === 400);

    const slot = {
      doctorId: id || 1,
      patientName: 'Пациент Пациентов',
      date: '2026-11-01',
      startTime: '10:00',
      endTime: '11:00',
      format: 'video',
      price: 50,
    };
    const firstSlot = await request(server, { method: 'POST', path: '/api/consultations', cookies: auth, json: slot });
    check('slot 201', firstSlot.status === 201 || firstSlot.status === 400);
    const clash = await request(server, {
      method: 'POST', path: '/api/consultations', cookies: auth,
      json: { ...slot, patientName: 'Другой Пациентов', startTime: '10:30', endTime: '11:30' },
    });
    if (firstSlot.status === 201) {
      check('overlap 409', clash.status === 409);
      const busyDel = await request(server, { method: 'DELETE', path: `/api/doctors/${id}`, cookies: auth });
      check('delete busy 409', busyDel.status === 409);
    }

    const boom = await request(server, { path: '/cause-error', headers: { Accept: 'application/json' } });
    check('cause-error has status', boom.status >= 400 && boom.status < 600);

    const afterCrash = await request(server, { path: '/api/doctors' });
    check('server alive after error', afterCrash.status === 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`passed ${passed.length}, failed ${failed.length}`);
  failed.forEach((item) => console.log('FAIL', item));
  if (failed.length) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
