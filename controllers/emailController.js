const { google } = require('googleapis');
const nodemailer = require('nodemailer');
const db = require('../config/db');
const { clientId, clientSecret, redirectUri } = require('../config/googleOAuth');

// Get access token from refresh token
async function getAccessToken(refreshToken) {
  const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  oAuth2Client.setCredentials({ refresh_token: refreshToken });
  const accessTokenResponse = await oAuth2Client.getAccessToken();
  return accessTokenResponse.token;
}

// Send email on behalf of one user
async function sendEmailOnBehalf(userEmail, refreshToken, toEmail, subject, body) {
  try {
    const accessToken = await getAccessToken(refreshToken);

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        type: 'OAuth2',
        user: userEmail,
        clientId,
        clientSecret,
        refreshToken,
        accessToken
      }
    });

    const mailOptions = {
      from: userEmail,
      to: toEmail,
      subject,
      text: body
    };

    const info = await transporter.sendMail(mailOptions);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`Error sending email from ${userEmail}:`, error);
    return { success: false, error: error.message };
  }
}

// Controller: Send email on behalf of selected users
exports.sendEmail = async (req, res) => {
  try {
    const { userIds, toEmail, subject, body } = req.body;
    
    if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one user ID is required' });
    }
    if (!toEmail || !subject || !body) {
      return res.status(400).json({ success: false, message: 'Recipient email, subject, and body are required' });
    }

    const [users] = await db.query(
      `SELECT user_id, email, google_refresh_token FROM users WHERE user_id IN (?)`,
      [userIds]
    );

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'No valid users found' });
    }

    const results = [];
    for (const user of users) {
      if (!user.google_refresh_token) {
        results.push({ 
          userId: user.user_id, 
          email: user.email, 
          success: false, 
          message: 'No Google refresh token available' 
        });
        continue;
      }

      const result = await sendEmailOnBehalf(
        user.email, 
        user.google_refresh_token, 
        toEmail, 
        subject, 
        body
      );

      results.push({
        userId: user.user_id,
        email: user.email,
        ...result
      });
    }

    const successCount = results.filter(r => r.success).length;
    res.json({
      success: true,
      totalUsers: results.length,
      successCount,
      failedCount: results.length - successCount,
      results
    });
  } catch (err) {
    console.error('Error in sendEmail controller:', err);
    res.status(500).json({ 
      success: false, 
      message: 'Error processing email sending',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
  }
};
