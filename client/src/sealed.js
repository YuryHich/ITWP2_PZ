const PEPPER = 'medconnect-pz24-storage';
const encoder = new TextEncoder();
let keyPromise;

function signingKey() {
  if (!keyPromise) {
    keyPromise = crypto.subtle.importKey(
      'raw',
      encoder.encode(PEPPER),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
  }
  return keyPromise;
}

export async function hmacHex(value) {
  const raw = await crypto.subtle.sign('HMAC', await signingKey(), encoder.encode(String(value)));
  return [...new Uint8Array(raw)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function matchAllowed(stored, allowed) {
  if (typeof stored !== 'string' || !stored) return null;
  for (const item of allowed) {
    if ((await hmacHex(item)) === stored) return item;
  }
  return null;
}

const HEX_64 = /^[0-9a-f]{64}$/;

export async function sealPlainValues(keep = []) {
  const kept = new Set(keep);
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    if (!key || kept.has(key) || HEX_64.test(key)) continue;
    const value = localStorage.getItem(key);
    if (!HEX_64.test(String(value || ''))) {
      localStorage.setItem(key, await hmacHex(String(value)));
    }
  }
}

export function dropHashedKeys() {
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    if (key && HEX_64.test(key)) localStorage.removeItem(key);
  }
}

export const SESSION_MARK = 'session';
