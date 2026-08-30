const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    clerkId: {
        type: String,
        required: true,
        unique: true,
    },
    name: {
        type: String,
        required: true,
        trim: true,
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
    },
    avatar: {
        type: String,
        default: "",
    },
    emergencyContacts: [
        {
            name: String,
            phone: String,
            email: String,
        },
    ],
    uniqueCode: {
        type: String,
        unique: true,
        sparse: true,
    },
    tripRequests: [{
        tripId: String,
        tripTitle: String,
        inviterName: String
    }],
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model("User", userSchema);
