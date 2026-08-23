const express = require("express");
const { sendSOS } = require("../controllers/sosController");
const protect = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", protect, sendSOS);

module.exports = router;
