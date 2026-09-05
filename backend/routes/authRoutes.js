const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const { getProfile, uploadAvatar, sendTripRequest, acceptTripRequest, uploadDocument, deleteDocument } = require("../controllers/authController");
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

router.get("/profile", protect, getProfile);
router.post("/avatar", protect, upload.single("avatar"), uploadAvatar);
router.post("/invite", protect, sendTripRequest);
router.post("/accept", protect, acceptTripRequest);

router.post("/document", protect, upload.single("document"), uploadDocument);
router.delete("/document/:docId", protect, deleteDocument);

module.exports = router;
