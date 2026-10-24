const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { URL } = require('url');

process.env.STORE_PATH = path.join(os.tmpdir(), `medconnect-pz21-test-${Date.now()}.json`);

const app = require('../server');
const { validateDoctorInput, parseDoctorId, getValidation } = require('../data/validate');

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

function request(server, { method = 'GET', path = '/', headers = {}, body, cookies } = {}) {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const reqHeaders = { ...headers };
    if (cookies && cookies.length) reqHeaders.Cookie = cookies.join('; ');
    if (body != null && !reqHeaders['Content-Type'] && !reqHeaders['content-type']) {
      reqHeaders['Content-Type'] = 'application/x-www-form-urlencoded';
    }
    if (body != null && reqHeaders['Content-Length'] == null) {
      reqHeaders['Content-Length'] = Buffer.byteLength(body);
    }

    const req = http.request({
      hostname: '127.0.0.1',
      port: address.port,
      method,
      path,
      headers: reqHeaders,
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        const setCookie = res.headers['set-cookie'] || [];
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: raw,
          cookies: setCookie.map((value) => value.split(';')[0]),
        });
      });
    });
    req.on('error', reject);
    req.setTimeout(5000, () => req.destroy(new Error(`timeout ${method} ${path}`)));
    if (body != null) req.write(body);
    req.end();
  });
}

function form(data) {
  return new URLSearchParams(data).toString();
}

async function login(server) {
  const res = await request(server, { method: 'POST', path: '/login', body: '' });
  assert(res.status === 302, `login status ${res.status}`);
  assert(res.cookies.some((c) => c.startsWith('mc_auth=1')), 'login cookie missing');
  return res.cookies;
}

async function run() {
  const failed = [];
  const passed = [];

  function check(name, cond, extra) {
    if (cond) passed.push(name);
    else failed.push(`${name}${extra ? `: ${extra}` : ''}`);
  }

  check('id 1', parseDoctorId('1') === 1);
  check('id 01 rejected', parseDoctorId('01') == null);
  check('id abc rejected', parseDoctorId('abc') == null);
  check('id 1e2 rejected', parseDoctorId('1e2') == null);
  check('id -1 rejected', parseDoctorId('-1') == null);
  check('id 0 rejected', parseDoctorId('0') == null);
  check('id empty rejected', parseDoctorId('') == null);

  const empty = validateDoctorInput({});
  const limits = getValidation();
  check('validation.txt loaded', limits.MAX_FULL_NAME >= 1 && limits.MAX_DOCTORS >= 1);

  check('empty form has errors', empty.errors.length >= 3);

  const xss = validateDoctorInput({
    fullName: '<script>alert(1)</script>',
    specialty: 'Терапевт',
    experienceYears: '5',
    pricePerHour: '40',
  });
  check('xss name rejected', !xss.ok);

  const digits = validateDoctorInput({
    fullName: '123 456',
    specialty: 'Терапевт',
    experienceYears: '5',
    pricePerHour: '40',
  });
  check('digit name rejected', !digits.ok);

  const ok = validateDoctorInput({
    fullName: '  Анна   Петрова  ',
    specialty: ' Терапевт ',
    experienceYears: '8',
    pricePerHour: '60,5',
    about: 'Принимает онлайн',
  });
  check('valid doctor ok', ok.ok, ok.errors.join('; '));
  check('name collapsed', ok.values.fullName === 'Анна Петрова');
  check('price comma', ok.values.pricePerHour === 60.5);

  const leadingExp = validateDoctorInput({
    fullName: 'Иван Иванов',
    specialty: 'Хирург',
    experienceYears: '00',
    pricePerHour: '10',
  });
  check('experience 00 rejected', !leadingExp.ok && leadingExp.errors.some((e) => /ведущих нулей/.test(e)));

  const digitsSpecialty = validateDoctorInput({
    fullName: 'Иван Иванов',
    specialty: '12',
    experienceYears: '3',
    pricePerHour: '10',
  });
  check('digits-only specialty rejected', !digitsSpecialty.ok);

  const signedZero = validateDoctorInput({
    fullName: 'Иван Иванов',
    specialty: 'Хирург',
    experienceYears: '-0',
    pricePerHour: '+0',
  });
  check('signed zero ok', signedZero.ok, signedZero.errors.join('; '));
  check('signed zero years', signedZero.values.experienceYears === 0);
  check('signed zero price', signedZero.values.pricePerHour === 0);

  const negYears = validateDoctorInput({
    fullName: 'Иван Иванов',
    specialty: 'Хирург',
    experienceYears: '-3',
    pricePerHour: '10',
  });
  check('neg years uses range', negYears.errors.some((e) => /от 0 до 70/.test(e)));
  check('no separate negative years', !negYears.errors.some((e) => /отрицательн/.test(e)));

  const negPrice = validateDoctorInput({
    fullName: 'Иван Иванов',
    specialty: 'Хирург',
    experienceYears: '3',
    pricePerHour: '-5',
  });
  check('neg price uses range', negPrice.errors.some((e) => /от 0 до 10000/.test(e)));

  const threeDec = validateDoctorInput({
    fullName: 'Иван Иванов',
    specialty: 'Хирург',
    experienceYears: '3',
    pricePerHour: '1.234',
  });
  check('three decimals', threeDec.errors.some((e) => /ведущих нулей/.test(e)));

  const zeroYears = validateDoctorInput({
    fullName: 'Иван Иванов',
    specialty: 'Хирург',
    experienceYears: '',
    pricePerHour: '10',
  });
  check('empty experience is not zero', !zeroYears.ok && zeroYears.errors.some((e) => /стаж/i.test(e)));

  const huge = validateDoctorInput({
    fullName: 'Иван Иванов',
    specialty: 'Хирург',
    experienceYears: '1e2',
    pricePerHour: '10',
  });
  check('scientific experience rejected', !huge.ok);

  const proto = validateDoctorInput(JSON.parse('{"fullName":"Иван Иванов","specialty":"Хирург","experienceYears":"3","pricePerHour":"20","__proto__":{"admin":true}}'));
  check('proto ignored and valid', proto.ok);
  check('no pollution', ({}.admin === undefined));

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const home = await request(server, { path: '/' });
    check('GET / 200', home.status === 200);
    check('home has doctor', home.body.includes('Анна Ковалевская'));

    const missing = await request(server, { path: '/no-such-page' });
    check('unknown path 404', missing.status === 404);
    check('404 template', missing.body.includes('404'));

    const badId = await request(server, { path: '/item/abc' });
    check('bad id 400', badId.status === 400, String(badId.status));

    const leading = await request(server, { path: '/item/01' });
    check('leading zero 400', leading.status === 400);

    const missingItem = await request(server, { path: '/item/999999' });
    check('missing item 404', missingItem.status === 404);

    const okItem = await request(server, { path: '/item/1' });
    check('item 1 200', okItem.status === 200);
    check('item escaped', !okItem.body.includes('<script>'));

    const addGuest = await request(server, { path: '/add' });
    check('guest GET /add 302', addGuest.status === 302);
    check('guest redirected to login', String(addGuest.headers.location).includes('/login'));

    const postGuest = await request(server, {
      method: 'POST',
      path: '/add',
      body: form({ fullName: 'Иван Иванов', specialty: 'Терапевт', experienceYears: '3', pricePerHour: '20' }),
    });
    check('guest POST /add 401', postGuest.status === 401, String(postGuest.status));

    const cookies = await login(server);

    const addAuth = await request(server, { path: '/add', cookies });
    check('auth GET /add 200', addAuth.status === 200);

    const invalidPost = await request(server, {
      method: 'POST',
      path: '/add',
      cookies,
      body: form({ fullName: '', specialty: '', experienceYears: '-3', pricePerHour: 'nope' }),
    });
    check('invalid POST 400', invalidPost.status === 400);
    check('invalid shows errors', invalidPost.body.includes('Код 400'));

    const xssPost = await request(server, {
      method: 'POST',
      path: '/add',
      cookies,
      body: form({
        fullName: '<img src=x onerror=alert(1)>',
        specialty: 'Терапевт',
        experienceYears: '4',
        pricePerHour: '30',
      }),
    });
    check('xss POST 400', xssPost.status === 400);
    check('xss not stored raw as tag', !xssPost.body.includes('<img src=x'));

    const jsonBad = await request(server, {
      method: 'POST',
      path: '/add',
      cookies,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: '{',
    });
    check('broken json 400', jsonBad.status === 400);
    check('broken json message', jsonBad.body.includes('JSON'));

    const jsonArray = await request(server, {
      method: 'POST',
      path: '/add',
      cookies,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: '[]',
    });
    check('json array 400', jsonArray.status === 400);

    const jsonOk = await request(server, {
      method: 'POST',
      path: '/add',
      cookies,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        fullName: 'Ольга Никитина',
        specialty: 'Эндокринолог',
        experienceYears: 11,
        pricePerHour: 90,
        about: 'Консультирует по анализам.',
      }),
    });
    check('json add 201', jsonOk.status === 201, jsonOk.body.slice(0, 180));

    const created = await request(server, {
      method: 'POST',
      path: '/add',
      cookies,
      body: form({
        fullName: 'Сергей Волков',
        specialty: 'Офтальмолог',
        experienceYears: '6',
        pricePerHour: '65',
        about: 'Проверяет зрение онлайн по снимкам.',
      }),
    });
    check('form add 303', created.status === 303, String(created.status));
    check('form add redirect', String(created.headers.location) === '/?created=1');

    const listed = await request(server, { path: '/?created=1' });
    check('listed new doctor', listed.body.includes('Сергей Волков'));
    check('success notice', listed.body.includes('Карточка врача добавлена'));

    const duplicate = await request(server, {
      method: 'POST',
      path: '/add',
      cookies,
      body: form({
        fullName: 'Сергей Волков',
        specialty: 'Офтальмолог',
        experienceYears: '6',
        pricePerHour: '65',
      }),
    });
    check('duplicate 400', duplicate.status === 400);

    const method = await request(server, { method: 'DELETE', path: '/item/1' });
    check('DELETE item 405', method.status === 405);

    const postHome = await request(server, { method: 'POST', path: '/', body: 'a=1' });
    check('POST / 405', postHome.status === 405);

    const hidden = `${process.env.STORE_PATH}.hidden`;
    fs.renameSync(process.env.STORE_PATH, hidden);
    const boom = await request(server, { path: '/' });
    check('unreadable store 500', boom.status === 500);
    check('500 page rendered', boom.body.includes('500'));
    fs.renameSync(hidden, process.env.STORE_PATH);
    const goneRoute = await request(server, { path: '/cause-error' });
    check('old cause-error is 404', goneRoute.status === 404);

    const badCookie = await request(server, {
      path: '/',
      headers: { Cookie: 'mc_auth=%E0%' },
    });
    check('bad cookie 200', badCookie.status === 200);
    check('bad cookie is guest', badCookie.body.includes('Гость'));

    const longCookie = await request(server, {
      path: '/',
      headers: { Cookie: `mc_auth=1; junk=${'a'.repeat(8000)}` },
    });
    check('huge cookie 200', longCookie.status === 200);

    const authQuery = await request(server, { path: '/?auth=1' });
    check('auth query sets cookie', (authQuery.headers['set-cookie'] || []).some((c) => c.includes('mc_auth=1')));

    const fakeAuth = await request(server, { path: '/?auth=true' });
    check('auth=true ignored', fakeAuth.body.includes('Гость'));

    const multipart = await request(server, {
      method: 'POST',
      path: '/add',
      cookies,
      headers: { 'Content-Type': 'multipart/form-data; boundary=----x' },
      body: '------x--',
    });
    check('multipart 415', multipart.status === 415, String(multipart.status));

    const tooBig = await request(server, {
      method: 'POST',
      path: '/add',
      cookies,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ about: 'я'.repeat(40000), fullName: 'Иван Иванов', specialty: 'Терапевт', experienceYears: 1, pricePerHour: 1 }),
    });
    check('too large 413', tooBig.status === 413, String(tooBig.status));

    const jsonErrors = await request(server, {
      method: 'POST',
      path: '/add',
      cookies,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ fullName: 'x' }),
    });
    const parsed = JSON.parse(jsonErrors.body);
    check('json validation envelope', parsed.error && parsed.error.status === 400 && parsed.error.code === 'VALIDATION_ERROR');

    const xssUrl = await request(server, { path: '/<script>alert(1)</script>' });
    check('xss url 404', xssUrl.status === 404);
    check('xss url escaped', !xssUrl.body.includes('<script>alert(1)</script>'));

    const stressGets = await Promise.all(Array.from({ length: 40 }, () => request(server, { path: '/' })));
    check('parallel GET / all 200', stressGets.every((res) => res.status === 200));

    const rapid = [];
    for (let i = 0; i < 30; i += 1) {
      rapid.push(request(server, {
        method: 'POST',
        path: '/add',
        cookies,
        body: form({
          fullName: `Павел Смирнов${i}`,
          specialty: 'Терапевт',
          experienceYears: '2',
          pricePerHour: '25',
        }),
      }));
    }
    const rapidRes = await Promise.all(rapid);
    const statuses = rapidRes.map((res) => res.status);
    check('rate limit eventually 429', statuses.includes(429), statuses.join(','));

    const logout = await request(server, { path: '/logout', cookies });
    check('logout 302', logout.status === 302);

    const afterLogout = await request(server, { path: '/add', cookies: ['mc_auth='] });
    check('after logout add forbidden', afterLogout.status === 302);
    const persisted = JSON.parse(fs.readFileSync(process.env.STORE_PATH, 'utf8'));
    check('store persisted to file', persisted.doctors.some((d) => d.fullName === 'Сергей Волков'));

    const cfg = await request(server, { path: '/config/validation' });
    check('GET /config/validation 200', cfg.status === 200);
    check('config json has limits', JSON.parse(cfg.body).MAX_FULL_NAME === limits.MAX_FULL_NAME);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    try { fs.unlinkSync(process.env.STORE_PATH); } catch (err) { /* ignore */ }
    try { fs.unlinkSync(`${process.env.STORE_PATH}.tmp`); } catch (err) { /* ignore */ }
  }

  console.log(`Пройдено: ${passed.length}`);
  if (failed.length) {
    console.error('Провалено:\n' + failed.map((item) => `- ${item}`).join('\n'));
    process.exit(1);
  }
  console.log('Все проверки устойчивости пройдены.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
