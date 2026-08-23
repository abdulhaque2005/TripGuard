const Trip = require("../models/Trip");

const getTrips = async (req, res) => {
    try {
        const trips = await Trip.find({ userId: req.user._id }).sort({ createdAt: -1 });
        res.json(trips);
    } catch (error) {
        res.status(500).json({ message: "Could not fetch trips" });
    }
};

const getTrip = async (req, res) => {
    try {
        const trip = await Trip.findOne({ _id: req.params.id, userId: req.user._id });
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
        const { title, destination, startDate, endDate, description, status } = req.body;

        if (!title || !destination) {
            return res.status(400).json({ message: "Title and destination are required" });
        }

        const trip = await Trip.create({
            userId: req.user._id,
            title,
            destination,
            startDate: startDate || null,
            endDate: endDate || null,
            description: description || "",
            status: status || "active",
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

        const { title, destination, startDate, endDate, description, status } = req.body;

        if (title) trip.title = title;
        if (destination) trip.destination = destination;
        if (startDate !== undefined) trip.startDate = startDate;
        if (endDate !== undefined) trip.endDate = endDate;
        if (description !== undefined) trip.description = description;
        if (status) trip.status = status;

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

module.exports = { getTrips, getTrip, createTrip, updateTrip, deleteTrip };
