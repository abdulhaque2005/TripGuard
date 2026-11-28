const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
dotenv.config();

const path = require("path");
const fs = require("fs");
const connectDB = require("./config/db");
const errorHandler = require("./middleware/errorMiddleware");

const authRoutes = require("./routes/authRoutes");
const tripRoutes = require("./routes/tripRoutes");
const incidentRoutes = require("./routes/incidentRoutes");
const contactRoutes = require("./routes/contactRoutes");
const sosRoutes = require("./routes/sosRoutes");
const app = express();

connectDB();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir);
}
app.use("/uploads", express.static(uploadsDir));

app.use("/api/auth", authRoutes);
app.use("/api/trips", tripRoutes);
app.use("/api/incidents", incidentRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/sos", sosRoutes);

app.get("/", (req, res) => {
    res.json({ message: "TripGuard API is running" });
});

app.use(errorHandler);

const PORT = process.env.PORT || 5001;
app.listen(PORT, "0.0.0.0", () => {
    console.log(`TripGuard Server running on http://0.0.0.0:${PORT} (port ${PORT})`);
});
