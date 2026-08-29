const express = require("express");
const router = express.Router();
const { getTrips, getTrip, createTrip, updateTrip, deleteTrip, generateAIBudget, joinTrip } = require("../controllers/tripController");
const protect = require("../middleware/authMiddleware");

router.use(protect);

router.post("/join", joinTrip);
router.post("/ai-budget", generateAIBudget);
router.get("/", getTrips);
router.post("/", createTrip);
router.get("/:id", getTrip);
router.put("/:id", updateTrip);
router.delete("/:id", deleteTrip);

module.exports = router;
