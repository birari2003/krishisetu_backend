const express = require('express');
const router = express.Router();
const { sendEmailFromUsers } = require('../controllers/mailController');

// Route to send emails on behalf of users
router.post('/send', sendEmailFromUsers);

module.exports = router;
