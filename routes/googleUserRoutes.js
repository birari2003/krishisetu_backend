const express = require("express");
const router = express.Router();
const googleUserController = require("../controllers/googleUserController");

// Create new Google user
router.post("/google-users", googleUserController.createGoogleUser);

// Get Google user by email
router.get("/google-users/:email", googleUserController.getGoogleUser);

// Update token info
router.put("/google-users/token", googleUserController.updateToken);

// Revoke consent



router.get("/auth/google/url", googleUserController.authUrl);

router.get("/auth/google/callback", googleUserController.callBackUrl);

router.post("/admin/send-as-user", googleUserController.sendMail);

router.post("/user/revoke", googleUserController.revokeConsent);


module.exports = router;
