const crypto = require('crypto');

const ENC_KEY = Buffer.from(process.env.ENCRYPTION_KEY_BASE64, 'base64'); // 32 bytes
function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENC_KEY, iv);
  const enc = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString('base64');
}
function decrypt(enc) {
  const buf = Buffer.from(enc, 'base64');
  const iv = buf.slice(0, 12);
  const tag = buf.slice(12, 28);
  const text = buf.slice(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', ENC_KEY, iv);
  decipher.setAuthTag(tag);
  return decipher.update(text, null, 'utf8') + decipher.final('utf8');
}
function base64UrlEncode(str) {
  return Buffer.from(str).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

module.exports = { encrypt, decrypt, base64UrlEncode };