const db = require("../config/db");

db.query(`
  CREATE TABLE IF NOT EXISTS users_san (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    encrypted_refresh_token TEXT,
    scopes JSON DEFAULT (JSON_ARRAY()),
    consented_at DATETIME,
    revoked_at DATETIME
  ) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci
`);

const GoogleUser = {
  create: (userData, callback) => {
    const { email, encrypted_refresh_token, scopes, consented_at, revoked_at } = userData;
    db.query(
      `INSERT INTO google_users (email, encrypted_refresh_token, scopes, consented_at, revoked_at)
       VALUES (?, ?, ?, ?, ?)`,
      [
        email,
        encrypted_refresh_token,
        JSON.stringify(scopes || []),
        consented_at || null,
        revoked_at || null
      ],
      callback
    );
  },

  findByEmail: (email, callback) => {
    db.query(`SELECT * FROM google_users WHERE email = ?`, [email], callback);
  },

  updateToken: (email, encrypted_refresh_token, scopes, consented_at, callback) => {
    db.query(
      `UPDATE google_users 
       SET encrypted_refresh_token = ?, scopes = ?, consented_at = ? 
       WHERE email = ?`,
      [encrypted_refresh_token, JSON.stringify(scopes || []), consented_at || new Date(), email],
      callback
    );
  },

  revokeConsent: (email, callback) => {
    db.query(
      `UPDATE google_users SET revoked_at = ? WHERE email = ?`,
      [new Date(), email],
      callback
    );
  }
};

module.exports = GoogleUser;
