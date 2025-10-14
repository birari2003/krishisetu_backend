const db = require("../config/db");

// Ensure the send_audit table exists
db.query(`
  CREATE TABLE IF NOT EXISTS send_audit (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_email VARCHAR(255) NOT NULL,
    admin_action_by VARCHAR(255),
    subject VARCHAR(255),
    raw_preview TEXT,
    sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    gmail_message_id VARCHAR(255)
  ) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci
`);

const SendAudit = {
  create: (auditData, callback) => {
    const { user_email, admin_action_by, subject, raw_preview, gmail_message_id } = auditData;
    db.query(
      `INSERT INTO send_audit (user_email, admin_action_by, subject, raw_preview, gmail_message_id)
       VALUES (?, ?, ?, ?, ?)`,
      [user_email, admin_action_by, subject, raw_preview, gmail_message_id],
      callback
    );
  },

  findAll: (callback) => {
    db.query("SELECT * FROM send_audit ORDER BY sent_at DESC", callback);
  },

  findByEmail: (user_email, callback) => {
    db.query("SELECT * FROM send_audit WHERE user_email = ?", [user_email], callback);
  }
};

module.exports = SendAudit;
