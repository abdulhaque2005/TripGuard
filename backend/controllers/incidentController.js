const Incident = require("../models/Incident");

const getIncidents = async (req, res) => {
    try {
        const incidents = await Incident.find({ userId: req.user._id }).sort({ createdAt: -1 });
        res.json(incidents);
    } catch (error) {
        res.status(500).json({ message: "Could not fetch incidents" });
    }
};

const getIncident = async (req, res) => {
    try {
        const incident = await Incident.findOne({ _id: req.params.id, userId: req.user._id });
        if (!incident) {
            return res.status(404).json({ message: "Incident not found" });
        }
        res.json(incident);
    } catch (error) {
        res.status(500).json({ message: "Could not fetch incident" });
    }
};

const createIncident = async (req, res) => {
    try {
        const { type, title, description, latitude, longitude, address, tripId, image, status } = req.body;

        if (!title) {
            return res.status(400).json({ message: "Title is required" });
        }

        const incident = await Incident.create({
            userId: req.user._id,
            tripId: tripId || "",
            type: type || "Other",
            title,
            description: description || "",
            latitude: latitude || null,
            longitude: longitude || null,
            address: address || "",
            image: image || "",
            status: status || "active",
        });

        res.status(201).json(incident);
    } catch (error) {
        res.status(500).json({ message: "Could not create incident" });
    }
};

const updateIncident = async (req, res) => {
    try {
        const incident = await Incident.findOne({ _id: req.params.id, userId: req.user._id });
        if (!incident) {
            return res.status(404).json({ message: "Incident not found" });
        }

        const fields = ["type", "title", "description", "latitude", "longitude", "address", "image", "video", "document", "status"];

        fields.forEach((field) => {
            if (req.body[field] !== undefined) {
                incident[field] = req.body[field];
            }
        });

        incident.updatedAt = Date.now();
        const updated = await incident.save();
        res.json(updated);
    } catch (error) {
        res.status(500).json({ message: "Could not update incident" });
    }
};

const deleteIncident = async (req, res) => {
    try {
        const incident = await Incident.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
        if (!incident) {
            return res.status(404).json({ message: "Incident not found" });
        }
        res.json({ message: "Incident deleted" });
    } catch (error) {
        res.status(500).json({ message: "Could not delete incident" });
    }
};

const uploadMedia = async (req, res) => {
    try {
        const incident = await Incident.findOne({ _id: req.params.id, userId: req.user._id });
        if (!incident) {
            return res.status(404).json({ message: "Incident not found" });
        }

        if (!req.file) {
            return res.status(400).json({ message: "No file uploaded" });
        }

        incident.image = req.file.path;
        incident.updatedAt = Date.now();
        const updated = await incident.save();
        res.json(updated);
    } catch (error) {
        res.status(500).json({ message: "Could not upload media" });
    }
};

const uploadStandaloneMedia = async (req, res) => {
    try {
        if (!req.file) {
            console.error("Cloudinary Error: No file parameter in request. Check Multer constraints.");
            return res.status(400).json({ message: "No file uploaded" });
        }
        console.log("Success! Cloudinary stored file at:", req.file.path);
        res.json({ url: req.file.path });
    } catch (error) {
        console.error("Cloudinary Raw Upload Error Stack:", error, error.message);
        res.status(500).json({ message: "Could not upload media" });
    }
};

module.exports = { getIncidents, getIncident, createIncident, updateIncident, deleteIncident, uploadMedia, uploadStandaloneMedia };
