const Trip = require("../models/Trip");
const User = require("../models/User");

const getTrips = async (req, res) => {
    try {
        const trips = await Trip.find({ $or: [{ userId: req.user._id }, { members: req.user._id }] }).lean().sort({ createdAt: -1 });

        // Attach member profile data to each trip
        const populatedTrips = await Promise.all(trips.map(async (trip) => {
            const memberDetails = await User.find({ clerkId: { $in: [trip.userId, ...(trip.members || [])] } }, 'name avatar clerkId');
            return { ...trip, memberDetails };
        }));

        res.json(populatedTrips);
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

        if (trip.userId.toString() === req.user._id.toString() || trip.members.some(memberId => memberId.toString() === req.user._id.toString())) {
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
        const { origin, destination, details, days } = req.body;
        const tripDays = days || 1;

        if (!destination) {
            return res.status(400).json({ message: "Destination is required." });
        }

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            return res.status(500).json({ message: "API key is missing." });
        }

        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({
            model: "gemini-2.5-flash",
            generationConfig: { responseMimeType: "application/json" }
        });

        const prompt = `
            Act as a budget travel expert. Calculate the absolute bare minimum, real-world cost for a ${tripDays}-day backpacker trip from ${origin || 'current location'} to ${destination}.
            Important Context:
            - Keep in mind it's a ${tripDays}-day trip. Calculate daily food and accommodation costs and multiply by exactly ${tripDays}.
            - Allow budget for extremely cheap buses or sleeper trains.
            - User travel details/notes: ${details || 'budget travel'}.

            Return exactly a JSON object with these keys:
            - "estimatedBudget": A number representing the total calculated rounded cost in INR.
            - "currency": "INR"
            - "breakdown": A beautifully formatted description string that MUST include the word "APPROXIMATE ESTIMATE" at the top. Use "\\n" for line breaks to show the math clearly. Example:
            APPROXIMATE ESTIMATE:\\nTransport (Bus/Train): ₹X \\nHostels (${tripDays} days): ₹Y \\nFood & Misc (${tripDays} days): ₹Z \\nTotal: ₹XYZ
        `;

        const result = await model.generateContent(prompt);
        const parsedResponse = JSON.parse(result.response.text());

        return res.json(parsedResponse);

    } catch (error) {
        console.error("AI Budget Error:", error.message);
        const days = req.body.days || 1;
        const lowestPossible = 1500 + (days * 1200); // base transport + daily average
        return res.json({
            estimatedBudget: lowestPossible,
            currency: "INR",
            breakdown: `🤖 APPROXIMATE ESTIMATE:\nMinimum ₹${lowestPossible} for a ${days}-day budget backpacker trip to ${req.body.destination}. \nIncludes sleeper train and cheap daily stays.`
        });
    }
};

module.exports = { getTrips, getTrip, createTrip, updateTrip, deleteTrip, generateAIBudget, joinTrip };
