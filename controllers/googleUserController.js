const GoogleUser = require("../models/googleUser");
const { encrypt, decrypt, base64UrlEncode } = require("../utils/enciptionDecription");
const express = require("express");
const rateLimit = require("express-rate-limit");
const { google } = require('googleapis');
const crypto = require('crypto');
const db = require('../config/db');



require('dotenv').config();

const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.REDIRECT_URI
  );

exports.authUrl = (req, res) => {
    const scopes = [
        'openid',
        'email',
        'profile',
        'https://www.googleapis.com/auth/gmail.send',
    ];
    const url = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        prompt: 'consent',
        scope: scopes,
    });
    res.json({ url });
};

// ---------------------------------------------
// 2️⃣ Handle Google OAuth Callback
// ---------------------------------------------
exports.callBackUrl = async (req, res) => {
    const code = req.query.code;
    if (!code) return res.status(400).send('Missing code');
    
    // Get a connection from the pool
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const { tokens } = await oauth2Client.getToken(code);
        const idToken = tokens.id_token;
        const ticket = await oauth2Client.verifyIdToken({
            idToken,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();
        const email = payload.email;
        const refresh_token = tokens.refresh_token;
        const enc = refresh_token ? encrypt(refresh_token) : null;

        // Check if user exists
        const [rows] = await connection.query('SELECT * FROM users_san WHERE email = ?', [email]);

        // Convert scopes from space-separated string to JSON array
        const scopesArray = tokens.scope ? tokens.scope.split(' ') : [];
        
        if (rows.length > 0) {
            await connection.query(
                'UPDATE users_san SET encrypted_refresh_token = ?, scopes = ?, consented_at = NOW(), revoked_at = NULL WHERE email = ?',
                [enc, JSON.stringify(scopesArray), email]
            );
        } else {
            await connection.query(
                'INSERT INTO users_san (email, encrypted_refresh_token, scopes, consented_at, revoked_at) VALUES (?, ?, ?, NOW(), NULL)',
                [email, enc, JSON.stringify(scopesArray)]
            );
        }

        await connection.commit();
        
        const redirect = process.env.FRONTEND_AFTER_AUTH || `${process.env.FRONTEND_ORIGIN}/connected`;
        res.redirect(`${redirect}?email=${encodeURIComponent(email)}&connected=1`);
    } catch (err) {
        console.error('OAuth error:', err);
        if (connection) await connection.rollback();
        res.status(500).send('OAuth error: ' + (err.message || 'Unknown error occurred'));
    } finally {
        if (connection) connection.release();
    }
  };

// ---------------------------------------------
// 3️⃣ Send Email via Gmail API
// ---------------------------------------------
exports.sendMail = async (req, res) => {
    const adminKey = req.headers['x-admin-key'];
    if (adminKey !== process.env.ADMIN_KEY) {
        return res.status(403).json({ error: 'unauthorized' });
    }

    const { userEmail, toEmail, subject, bodyPlain } = req.body;
    if (!userEmail || !subject || !bodyPlain) {
        return res.status(400).json({ error: 'Missing required parameters' });
    }

    let connection;
    try {
        // Get a connection from the pool
        connection = await db.getConnection();
        
        // Fetch user from MySQL using the connection
        const [users] = await connection.query('SELECT * FROM users_san WHERE email = ?', [userEmail]);
        
        if (users.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        const user = users[0];
        if (!user.encrypted_refresh_token) {
            return res.status(400).json({ error: 'User has not granted send access' });
        }

        const refresh_token = decrypt(user.encrypted_refresh_token);

        const oauth = new google.auth.OAuth2(
            process.env.GOOGLE_CLIENT_ID,
            process.env.GOOGLE_CLIENT_SECRET,
            process.env.REDIRECT_URI
        );

        oauth.setCredentials({ refresh_token });
        const gmail = google.gmail({ version: 'v1', auth: oauth });

        const message = [
            `From: ${userEmail}`,
            `To: ${toEmail}`,
            `Subject: ${subject}`,
            'Content-Type: text/plain; charset=utf-8',
            '',
            bodyPlain
        ].join('\n');

        const encodedMessage = Buffer.from(message)
            .toString('base64')
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=+$/, '');

        const response = await gmail.users.messages.send({
            userId: 'me',
            requestBody: {
                raw: encodedMessage,
            },
        });

        res.json({ ok: true, id: response.data.id });
    } catch (err) {
        console.error('Send failed:', err);
        res.status(500).json({ error: 'Send failed', detail: err.message });
    }
};



//SQL
exports.createGoogleUser = (req, res) => {
    const { email, encrypted_refresh_token, scopes, consented_at, revoked_at } = req.body;

    if (!email) {
        return res.status(400).json({ success: false, message: "Email is required" });
    }

    GoogleUser.create({ email, encrypted_refresh_token, scopes, consented_at, revoked_at }, (err, result) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ success: false, message: "Error creating user" });
        }
        res.status(201).json({ success: true, message: "User created successfully", id: result.insertId });
    });
};

// Get user by email
exports.getGoogleUser = (req, res) => {
    const { email } = req.params;
    GoogleUser.findByEmail(email, (err, result) => {
        if (err) return res.status(500).json({ success: false, message: "Error fetching user" });
        if (result.length === 0) return res.status(404).json({ success: false, message: "User not found" });
        res.json({ success: true, data: result[0] });
    });
};

// Update refresh token and scopes
exports.updateToken = (req, res) => {
    const { email, encrypted_refresh_token, scopes, consented_at } = req.body;

    if (!email) return res.status(400).json({ success: false, message: "Email is required" });

    GoogleUser.updateToken(email, encrypted_refresh_token, scopes, consented_at, (err, result) => {
        if (err) return res.status(500).json({ success: false, message: "Error updating token" });
        res.json({ success: true, message: "Token updated successfully" });
    });
};

// Revoke user consent
exports.revokeConsent = (req, res) => {
    const { email } = req.body;

    if (!email) return res.status(400).json({ success: false, message: "Email is required" });

    GoogleUser.revokeConsent(email, (err, result) => {
        if (err) return res.status(500).json({ success: false, message: "Error revoking consent" });
        res.json({ success: true, message: "Consent revoked successfully" });
    });
};


//close SQL



// exports.redirectUrl = async (req, res) => {
//     const code = req.query.code;
//   if (!code) return res.status(400).send('Missing code');
//   try {
//     const { tokens } = await oauth2Client.getToken(code);
//     const idToken = tokens.id_token;
//     const ticket = await oauth2Client.verifyIdToken({
//       idToken,
//       audience: process.env.GOOGLE_CLIENT_ID,
//     });
//     const payload = ticket.getPayload();
//     const email = payload.email;

//     const refresh_token = tokens.refresh_token;
//     const enc = refresh_token ? encrypt(refresh_token) : null;

//     // ✅ Mongoose version
//     await User.findOneAndUpdate(
//       { email },
//       {
//         encrypted_refresh_token: enc,
//         scopes: tokens.scope || [],
//         consented_at: new Date(),
//         revoked_at: null
//       },
//       { upsert: true }
//     );

//     const redirect = process.env.FRONTEND_AFTER_AUTH || `${process.env.FRONTEND_ORIGIN}/connected`;
//     res.redirect(`${redirect}?email=${encodeURIComponent(email)}&connected=1`);
//   } catch (err) {
//     console.error('OAuth error:', err);
//     res.status(500).send('OAuth error');
//   }
// }


