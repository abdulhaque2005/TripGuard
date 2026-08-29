const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const { getProfile, uploadAvatar } = require("../controllers/authController");
const protect = require("../middleware/authMiddleware");

const storage = multer.diskStorage({
    destination(req, file, cb) {
        cb(null, "uploads/");
    },
    filename(req, file, cb) {
        cb(null, `avatar-${Date.now()}${path.extname(file.originalname)}`);
    }
});
const upload = multer({ storage });

// Clerk handles register/login — only profile endpoints remain
router.get("/profile", protect, getProfile);
router.post("/avatar", protect, upload.single("avatar"), uploadAvatar);

module.exports = router;
