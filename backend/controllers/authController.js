const User = require("../models/User");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const JWT_SECRET = process.env.JWT_SECRET || "tripguard_super_secret_key_2026";

// ─── REGISTER (MANUAL) ─────────────────────────────────────────────────────────
const registerUser = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: "Please provide name, email, and password." });
        }

        const trimmedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        // Email validation regex
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(normalizedEmail)) {
            return res.status(400).json({ message: "Please provide a valid email address." });
        }

        if (password.length < 6) {
            return res.status(400).json({ message: "Password must be at least 6 characters long." });
        }

        // Check if user already exists
        const existingUser = await User.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res.status(400).json({ message: "An account with this email already exists. Please log in." });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Generate a unique clerkId for consistency with existing schema and controllers
        const localId = "local_" + new mongoose.Types.ObjectId().toString();
        const uniqueCode = Math.random().toString(36).substring(2, 10).toUpperCase();

        const defaultAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(trimmedName)}&background=ef4444&color=fff&size=200&bold=true`;

        const newUser = await User.create({
            clerkId: localId,
            name: trimmedName,
            email: normalizedEmail,
            password: hashedPassword,
            avatar: defaultAvatar,
            uniqueCode,
        });

        // Generate JWT
        const token = jwt.sign(
            {
                userId: newUser._id.toString(),
                clerkId: newUser.clerkId,
                email: newUser.email,
            },
            JWT_SECRET,
            { expiresIn: "30d" }
        );

        return res.status(201).json({
            message: "Account created successfully!",
            token,
            user: {
                _id: newUser.clerkId,
                mongoId: newUser._id,
                name: newUser.name,
                email: newUser.email,
                avatar: newUser.avatar,
                uniqueCode: newUser.uniqueCode,
            },
        });
    } catch (error) {
        console.error("Register Error:", error);
        return res.status(500).json({ message: error.message || "Server error during registration." });
    }
};

// ─── LOGIN (MANUAL) ────────────────────────────────────────────────────────────
const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "Please provide both email and password." });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const user = await User.findOne({ email: normalizedEmail });
        if (!user) {
            return res.status(401).json({ message: "Invalid email or password." });
        }

        // If user registered with Google (no password set)
        if (!user.password) {
            return res.status(400).json({
                message: "This account was signed up via Google. Please use 'Continue with Google' to sign in.",
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: "Invalid email or password." });
        }

        // Ensure unique code exists
        if (!user.uniqueCode) {
            user.uniqueCode = Math.random().toString(36).substring(2, 10).toUpperCase();
            await user.save();
        }

        const token = jwt.sign(
            {
                userId: user._id.toString(),
                clerkId: user.clerkId,
                email: user.email,
            },
            JWT_SECRET,
            { expiresIn: "30d" }
        );

        return res.json({
            message: "Login successful!",
            token,
            user: {
                _id: user.clerkId || user._id.toString(),
                mongoId: user._id,
                name: user.name,
                email: user.email,
                avatar: user.avatar,
                uniqueCode: user.uniqueCode,
            },
        });
    } catch (error) {
        console.error("Login Error:", error);
        return res.status(500).json({ message: error.message || "Server error during login." });
    }
};

// ─── GET ME ───────────────────────────────────────────────────────────────────
const getMe = async (req, res) => {
    try {
        const query = req.user.mongoId
            ? { _id: req.user.mongoId }
            : { clerkId: req.user.clerkId };

        const user = await User.findOne(query).select("-password");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        return res.json({
            _id: user.clerkId || user._id.toString(),
            mongoId: user._id,
            name: user.name,
            email: user.email,
            avatar: user.avatar,
            uniqueCode: user.uniqueCode,
            emergencyContacts: user.emergencyContacts || [],
            tripRequests: user.tripRequests || [],
            documents: user.documents || [],
        });
    } catch (error) {
        console.error("GetMe Error:", error);
        return res.status(500).json({ message: "Server error" });
    }
};

const getProfile = async (req, res) => {
    try {
        const query = req.user.mongoId
            ? { _id: req.user.mongoId }
            : { clerkId: req.user.clerkId };

        const user = await User.findOne(query).select("-password");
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

        const query = req.user.mongoId
            ? { _id: req.user.mongoId }
            : { clerkId: req.user.clerkId };

        const user = await User.findOne(query);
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
        const query = req.user.mongoId
            ? { _id: req.user.mongoId }
            : { clerkId: req.user.clerkId };

        const user = await User.findOne(query);
        if (!user) return res.status(404).json({ message: "User not found" });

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

const uploadDocument = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: "No document uploaded" });
        }

        const query = req.user.mongoId
            ? { _id: req.user.mongoId }
            : { clerkId: req.user.clerkId };

        const user = await User.findOne(query);
        if (!user) return res.status(404).json({ message: "User not found" });

        const newDoc = {
            type: req.body.type || "Other",
            uri: `/uploads/${req.file.filename}`,
            name: req.file.originalname,
            mimeType: req.file.mimetype,
            date: new Date().toLocaleDateString()
        };

        user.documents.push(newDoc);
        await user.save();

        res.json({ message: "Document uploaded successfully", document: newDoc });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error" });
    }
};

const deleteDocument = async (req, res) => {
    try {
        const { docId } = req.params;
        const query = req.user.mongoId
            ? { _id: req.user.mongoId }
            : { clerkId: req.user.clerkId };

        const user = await User.findOne(query);
        if (!user) return res.status(404).json({ message: "User not found" });

        user.documents = user.documents.filter(doc => doc._id.toString() !== docId);
        await user.save();

        res.json({ message: "Document deleted successfully" });
    } catch (error) {
        res.status(500).json({ message: "Server error" });
    }
};

const updateProfile = async (req, res) => {
    try {
        const { name } = req.body;
        if (!name || !name.trim()) {
            return res.status(400).json({ message: "Name cannot be empty." });
        }

        const trimmedName = name.trim();
        const query = req.user.mongoId
            ? { _id: req.user.mongoId }
            : { clerkId: req.user.clerkId };

        let user = await User.findOne(query);
        if (!user && req.user.clerkId) {
            user = await User.create({
                clerkId: req.user.clerkId,
                name: trimmedName,
                email: req.user.email || "",
                uniqueCode: Math.random().toString(36).substring(2, 10).toUpperCase(),
            });
        } else if (user) {
            user.name = trimmedName;
            await user.save();
        }

        return res.json({
            message: "Profile updated successfully!",
            user: {
                _id: user?.clerkId || user?._id?.toString(),
                name: user?.name,
                email: user?.email,
                avatar: user?.avatar,
            }
        });
    } catch (error) {
        console.error("UpdateProfile Error:", error);
        return res.status(500).json({ message: error.message || "Server error updating profile" });
    }
};

module.exports = {
    registerUser,
    loginUser,
    getMe,
    getProfile,
    updateProfile,
    uploadAvatar,
    sendTripRequest,
    acceptTripRequest,
    uploadDocument,
    deleteDocument
};
