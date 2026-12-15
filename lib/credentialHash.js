const crypto = require('crypto');

const PEPPER = 'medconnect-pz23-credential';

function credentialHash(email, password) {
  const mail = String(email || '').trim().toLowerCase();
  const material = `${mail}\n${String(password || '')}`;
  return crypto.createHmac('sha256', PEPPER).update(material).digest('hex');
}

module.exports = { credentialHash };
