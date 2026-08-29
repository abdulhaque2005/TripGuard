const User = require("../models/User");

// Get profile (from MongoDB - for contacts and avatar)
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

// Upload avatar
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

module.exports = { getProfile, uploadAvatar };
