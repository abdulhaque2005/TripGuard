const twilio = require("twilio");
const Trip = require("../models/Trip");
const User = require("../models/User");

const sendSOS = async (req, res) => {
    try {
        const { tripId, latitude, longitude, address, incidentEvidence } = req.body;

        if (!latitude || !longitude) {
            return res.status(400).json({ success: false, message: "Location (latitude and longitude) is required." });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found." });
        }

        let tripName = "Unknown Trip";
        let contacts = user.emergencyContacts || [];

        if (tripId) {
            const trip = await Trip.findById(tripId);
            if (!trip) {
                return res.status(404).json({ success: false, message: "Trip not found." });
            }
            if (trip.userId.toString() !== req.user._id.toString()) {
                return res.status(403).json({ success: false, message: "Not authorized for this trip." });
            }
            tripName = trip.title;
            if (trip.trustedPersons && trip.trustedPersons.length > 0) {
                contacts = trip.trustedPersons;
            }
        }

        if (contacts.length === 0) {
            return res.status(400).json({ success: false, message: "No trusted persons/emergency contacts found to send SOS." });
        }

        const accountSid = process.env.TWILIO_ACCOUNT_SID;
        const authToken = process.env.TWILIO_AUTH_TOKEN;
        const twilioPhone = process.env.TWILIO_PHONE_NUMBER;

        let latStr = latitude ? Number(latitude).toFixed(4) : "0.00";
        let lngStr = longitude ? Number(longitude).toFixed(4) : "0.00";
        let shortName = (user.name || "User").substring(0, 15);

        let smsBody = `SOS! This is ${shortName}. I'm in danger! Send help to my location NOW: maps.google.com/?q=${latStr},${lngStr}`;

        if (incidentEvidence) {
            smsBody += ` Evid saved`;
        }

        if (!accountSid || !authToken || !twilioPhone) {
            console.error("Twilio credentials missing in backend environment.");
            return res.status(500).json({ success: false, message: "SMS provider is not configured properly on the server." });
        }

        const client = twilio(accountSid, authToken);

        const smsPromises = contacts.map((contact) => {
            let cleanPhone = contact.phone.replace(/[^0-9+]/g, "");
            if (cleanPhone.length === 10 && !cleanPhone.startsWith("+")) {
                cleanPhone = "+91" + cleanPhone;
            }
            if (cleanPhone.length === 11 && cleanPhone.startsWith("0")) {
                cleanPhone = "+91" + cleanPhone.slice(1);
            }

            console.log(`[Twilio Engine] Sending SMS to normalized number: ${cleanPhone}`);

            return client.messages.create({
                body: smsBody,
                from: twilioPhone,
                to: cleanPhone
            });
        });

        const results = await Promise.allSettled(smsPromises);
        const failed = results.filter(r => r.status === 'rejected');

        if (failed.length === results.length) {
            console.error("All SMS failed:", failed[0].reason);
            return res.status(500).json({ success: false, message: "Failed to send SMS to any trusted person. " + failed[0].reason.message });
        }

        if (failed.length > 0) {
            return res.status(200).json({ success: true, message: `SOS sent, but failed for ${failed.length} contact(s).` });
        }

        return res.status(200).json({ success: true, message: "SOS SMS sent successfully" });
    } catch (error) {
        console.error("SOS Error:", error);
        return res.status(500).json({ success: false, message: "An unexpected error occurred while sending SOS." });
    }
};

module.exports = { sendSOS };
