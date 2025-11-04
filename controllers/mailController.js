const { google } = require('googleapis');
const db = require('../config/db');
const { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET, redirectUri: REDIRECT_URI } = require('../config/googleOAuth');

/**
 * Send email using Gmail API on behalf of users
 * @param {Object} req - Express request object
 * @param {Array} req.body.userIds - Array of user IDs to send emails from
 * @param {string} req.body.toEmail - Recipient email address
 * @param {string} req.body.subject - Email subject
 * @param {string} req.body.message - Email body content
 */
exports.sendEmailFromUsers = async (req, res) => {
  try {
    const { userIds, toEmail, subject, message } = req.body;

    // Input validation
    if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'At least one user ID is required' 
      });
    }
    if (!toEmail || !subject || !message) {
      return res.status(400).json({ 
        success: false, 
        message: 'Recipient email, subject, and message are required' 
      });
    }

    // Get users with their OAuth tokens
    const [users] = await db.query(
      `SELECT user_id, name, email, google_access_token, google_refresh_token 
       FROM users 
       WHERE user_id IN (?)`,
      [userIds]
    );

    if (users.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'No valid users found with the provided IDs' 
      });
    }

    const gmail = google.gmail({ version: 'v1' });
    const results = [];

    for (const user of users) {
      try {
        if (!user.google_access_token || !user.google_refresh_token) {
          results.push({
            userId: user.user_id,
            email: user.email,
            success: false,
            message: 'Missing Google OAuth tokens'
          });
          continue;
        }

        const oauth2Client = new google.auth.OAuth2(
          GOOGLE_CLIENT_ID,
          GOOGLE_CLIENT_SECRET,
          REDIRECT_URI
        );

        oauth2Client.setCredentials({
          access_token: user.google_access_token,
          refresh_token: user.google_refresh_token
        });

        // Create email message
        const emailLines = [
          `To: ${toEmail}`,
          `From: ${user.name} <${user.email}>`,
          `Subject: ${subject}\r\n`,
          message
        ];

        const rawMessage = emailLines.join('\r\n');
        const encodedMessage = Buffer.from(rawMessage)
          .toString('base64')
          .replace(/\+/g, '-')
          .replace(/\//g, '_')
          .replace(/=+$/, '');

        // Send email using Gmail API
        const emailResponse = await gmail.users.messages.send({
          userId: 'me',
          auth: oauth2Client,
          requestBody: {
            raw: encodedMessage
          }
        });

        results.push({
          userId: user.user_id,
          email: user.email,
          success: true,
          messageId: emailResponse.data.id,
          message: 'Email sent successfully'
        });
      } catch (error) {
        console.error(`Error sending email from user ${user.user_id}:`, error);
        results.push({
          userId: user.user_id,
          email: user.email,
          success: false,
          message: error.message || 'Failed to send email'
        });
      }
    }                                                                                                                                                                                                                                                                   

    // Calculate success/failure counts
    const successCount = results.filter(r => r.success).length;
    
    res.json({
      success: true,
      totalUsers: results.length,
      successCount,
      failedCount: results.length - successCount,
      results
    });

  } catch (err) {
    console.error('Error in sendEmailFromUsers controller:', err);
    res.status(500).json({ 
      success: false, 
      message: 'Error processing email sending request',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
  }
};
