const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const { getIncidents, getIncident, createIncident, updateIncident, deleteIncident, uploadMedia, uploadStandaloneMedia } = require("../controllers/incidentController");
const protect = require("../middleware/authMiddleware");

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, "uploads/");
    },
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + "-" + Math.round(Math.random() * 1e9) + path.extname(file.originalname);
        cb(null, uniqueName);
    },
});

const upload = multer({
    storage,
    limits: { fileSize: 100 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        // Less strict filter for RN
        if (file) {
            cb(null, true);
        } else {
            cb(new Error("No file uploaded"));
        }
    },
});

router.use(protect);

router.get("/", getIncidents);
router.post("/upload", upload.single("media"), uploadStandaloneMedia);
router.post("/", createIncident);
router.get("/:id", getIncident);
router.put("/:id", updateIncident);
router.delete("/:id", deleteIncident);
router.post("/:id/media", upload.single("media"), uploadMedia);

module.exports = router;
