const mongoose = require("mongoose");

const incidentSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    tripId: {
        type: String,
        default: "",
    },
    type: {
        type: String,
        enum: ["Accident", "Lost Item", "Theft", "Medical", "Travel Problem", "SOS", "Other"],
        default: "Other",
    },
    title: {
        type: String,
        required: true,
        trim: true,
    },
    description: {
        type: String,
        default: "",
    },
    latitude: {
        type: Number,
    },
    longitude: {
        type: Number,
    },
    address: {
        type: String,
        default: "",
    },
    image: {
        type: String,
        default: "",
    },
    video: {
        type: String,
        default: "",
    },
    document: {
        type: String,
        default: "",
    },
    status: {
        type: String,
        enum: ["active", "resolved", "pending"],
        default: "active",
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
    updatedAt: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model("Incident", incidentSchema);
