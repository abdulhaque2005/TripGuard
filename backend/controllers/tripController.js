const Trip = require("../models/Trip");

const getTrips = async (req, res) => {
    try {
        const trips = await Trip.find({ $or: [{ userId: req.user._id }, { members: req.user._id }] }).sort({ createdAt: -1 });
        res.json(trips);
    } catch (error) {
        res.status(500).json({ message: "Could not fetch trips" });
    }
};

const getTrip = async (req, res) => {
    try {
        const trip = await Trip.findOne({ _id: req.params.id, $or: [{ userId: req.user._id }, { members: req.user._id }] });
        if (!trip) {
            return res.status(404).json({ message: "Trip not found" });
        }
        res.json(trip);
    } catch (error) {
        res.status(500).json({ message: "Could not fetch trip" });
    }
};

const createTrip = async (req, res) => {
    try {
        const { title, origin, destination, budget, startDate, endDate, description, status, trustedPersons } = req.body;

        if (!title || !destination) {
            return res.status(400).json({ message: "Title and destination are required" });
        }

        const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();

        const trip = await Trip.create({
            userId: req.user._id,
            title,
            origin: origin || "",
            destination,
            budget: budget || 0,
            startDate: startDate || null,
            endDate: endDate || null,
            description: description || "",
            status: status || "active",
            trustedPersons: trustedPersons || [],
            inviteCode,
            members: []
        });

        res.status(201).json(trip);
    } catch (error) {
        res.status(500).json({ message: "Could not create trip" });
    }
};

const updateTrip = async (req, res) => {
    try {
        const trip = await Trip.findOne({ _id: req.params.id, userId: req.user._id });
        if (!trip) {
            return res.status(404).json({ message: "Trip not found" });
        }

        const { title, origin, destination, budget, startDate, endDate, description, status, trustedPersons } = req.body;

        if (title) trip.title = title;
        if (origin !== undefined) trip.origin = origin;
        if (destination) trip.destination = destination;
        if (budget !== undefined) trip.budget = budget;
        if (startDate !== undefined) trip.startDate = startDate;
        if (endDate !== undefined) trip.endDate = endDate;
        if (description !== undefined) trip.description = description;
        if (status) trip.status = status;
        if (trustedPersons !== undefined) trip.trustedPersons = trustedPersons;

        const updated = await trip.save();
        res.json(updated);
    } catch (error) {
        res.status(500).json({ message: "Could not update trip" });
    }
};

const deleteTrip = async (req, res) => {
    try {
        const trip = await Trip.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
        if (!trip) {
            return res.status(404).json({ message: "Trip not found" });
        }
        res.json({ message: "Trip deleted" });
    } catch (error) {
        res.status(500).json({ message: "Could not delete trip" });
    }
};

const joinTrip = async (req, res) => {
    try {
        const { inviteCode } = req.body;
        if (!inviteCode) return res.status(400).json({ message: "Invite code is required." });

        const trip = await Trip.findOne({ inviteCode: inviteCode.toUpperCase().trim() });
        if (!trip) return res.status(404).json({ message: "Invalid invite code. Trip not found." });

        if (trip.userId === req.user._id || trip.members.includes(req.user._id)) {
            return res.status(400).json({ message: "You are already a member of this trip." });
        }

        trip.members.push(req.user._id);
        await trip.save();

        res.json({ message: "Successfully joined the trip!", trip });
    } catch (error) {
        res.status(500).json({ message: "Could not join trip." });
    }
};
const { GoogleGenerativeAI } = require("@google/generative-ai");

const generateAIBudget = async (req, res) => {
    try {
        const { origin, destination, details } = req.body;
        if (!destination) {
            return res.status(400).json({ message: "Destination is required for AI budget generation." });
        }

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            return res.status(500).json({ message: "GEMINI_API_KEY is not configured in backend/.env" });
        }

        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

        const prompt = `Act as an expert travel agent. Estimate the average travel budget for a trip from ${origin || 'anywhere'} to ${destination}. The user provided these details: ${details || 'a standard trip'}. Return ONLY a raw JSON object (no markdown, no backticks, no comments) with exact keys: 'estimatedBudget' (a number in INR), 'currency' (string, e.g. "INR"), 'breakdown' (string, a short explanation).`;

        const result = await model.generateContent(prompt);
        const responseText = result.response.text().trim().replace(/```json/g, '').replace(/```/g, '');

        const parsedResponse = JSON.parse(responseText);
        res.json(parsedResponse);
    } catch (error) {
        console.error("AI Budget Error:", error);
        res.status(500).json({ message: "Failed to generate AI budget. Try again later." });
    }
};

module.exports = { getTrips, getTrip, createTrip, updateTrip, deleteTrip, generateAIBudget, joinTrip };
