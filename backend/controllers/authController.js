const User = require("../models/User");

const getProfile = async (req, res) => {
    try {
        const user = await User.findOne({ clerkId: req.user.clerkId });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        res.json(user);
    } catch (error) {
        res.status(500).json({ message: "Server error" });
    }
};

const uploadAvatar = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: "No image uploaded" });
        }

        const user = await User.findOne({ clerkId: req.user.clerkId });
        if (!user) return res.status(404).json({ message: "User not found" });

        user.avatar = `/uploads/${req.file.filename}`;
        await user.save();

        res.json({ avatar: user.avatar, message: "Avatar uploaded successfully" });
    } catch (error) {
        res.status(500).json({ message: "Server error" });
    }
};

const sendTripRequest = async (req, res) => {
    try {
        const { targetUniqueCode, tripId, tripTitle } = req.body;
        if (!targetUniqueCode || !tripId) return res.status(400).json({ message: "Missing required fields" });

        const targetUser = await User.findOne({ uniqueCode: targetUniqueCode.toUpperCase() });
        if (!targetUser) return res.status(404).json({ message: "User not found with this code" });

        if (targetUser.clerkId === req.user.clerkId) return res.status(400).json({ message: "Cannot invite yourself" });

        const alreadyInvited = targetUser.tripRequests.some(r => r.tripId === tripId);
        if (alreadyInvited) return res.status(400).json({ message: "Already invited this user" });

        targetUser.tripRequests.push({ tripId, tripTitle: tripTitle || "Unknown Trip", inviterName: req.user.name });
        await targetUser.save();

        res.json({ message: "Trip request sent successfully!" });
    } catch (error) {
        res.status(500).json({ message: "Server error sending request" });
    }
};

const acceptTripRequest = async (req, res) => {
    try {
        const { tripId } = req.body;
        const user = await User.findOne({ clerkId: req.user.clerkId });

        user.tripRequests = user.tripRequests.filter(r => r.tripId !== tripId);
        await user.save();

        const Trip = require("../models/Trip");
        const trip = await Trip.findById(tripId);
        if (trip && !trip.members.includes(user.clerkId)) {
            trip.members.push(user.clerkId);
            await trip.save();
        }

        res.json({ message: "Trip request accepted!", tripRequests: user.tripRequests });
    } catch (error) {
        res.status(500).json({ message: "Server error accepting request" });
    }
};

module.exports = { getProfile, uploadAvatar, sendTripRequest, acceptTripRequest };
