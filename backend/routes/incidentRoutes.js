const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const { getIncidents, getIncident, createIncident, updateIncident, deleteIncident, uploadMedia, uploadStandaloneMedia } = require("../controllers/incidentController");
const protect = require("../middleware/authMiddleware");

const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: async (req, file) => {
        let resourceType = 'auto';
        if (file && file.mimetype) {
            if (file.mimetype.startsWith('video/')) {
                resourceType = 'video';
            } else if (file.mimetype.startsWith('image/')) {
                resourceType = 'image';
            }
        } else if (file && file.originalname && file.originalname.endsWith('.mp4')) {
            resourceType = 'video';
        }
        return {
            folder: 'tripguard_evidence',
            resource_type: resourceType,
        };
    },
});

const upload = multer({
    storage,
    limits: { fileSize: 100 * 1024 * 1024 }, // 100MB limit for videos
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
