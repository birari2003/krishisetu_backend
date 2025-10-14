// const { google } = require('googleapis');
// const db = require('../config/db');
// require('dotenv').config();

// const oauth2Client = new google.auth.OAuth2(
//   process.env.GOOGLE_CLIENT_ID,
//   process.env.GOOGLE_CLIENT_SECRET,
//   process.env.REDIRECT_URI
// );

// // Step 1: Redirect to Google OAuth
// exports.getAuthUrl = async (req, res) => {
//   const url = oauth2Client.generateAuthUrl({
//     access_type: 'offline',
//     scope: ['https://www.googleapis.com/auth/gmail.send', 'email', 'profile']
//   });
//   res.json({ url });
// };

// // Step 2: Handle Callback
// exports.googleCallback = async (req, res) => {
//   const { code, userId } = req.query;

//   const { tokens } = await oauth2Client.getToken(code);
//   await db.query(
//     `UPDATE users SET google_access_token=?, google_refresh_token=?, token_expiry=? WHERE user_id=?`,
//     [tokens.access_token, tokens.refresh_token, tokens.expiry_date, userId]
//   );

//   res.send('Google account linked successfully!');
// };
