const express = require('express');
const router = express.Router();
const { getAuthUrl, googleCallback } = require('../controllers/authController');

router.get('/google', getAuthUrl);
router.get('/google/callback', googleCallback);

module.exports = router;
