const mongoose = require("mongoose");

const tripSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true,
    },
    title: {
        type: String,
        required: true,
        trim: true,
    },
    origin: {
        type: String,
        trim: true,
    },
    destination: {
        type: String,
        required: true,
        trim: true,
    },
    budget: {
        type: Number,
        default: 0,
    },
    startDate: {
        type: Date,
    },
    endDate: {
        type: Date,
    },
    description: {
        type: String,
        default: "",
    },
    trustedPersons: [{
        name: String,
        phone: String,
        email: String,
    }],
    inviteCode: {
        type: String,
        unique: true,
        sparse: true
    },
    members: [{
        type: String,
    }],
    status: {
        type: String,
        enum: ["active", "completed", "planned"],
        default: "active",
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model("Trip", tripSchema);
