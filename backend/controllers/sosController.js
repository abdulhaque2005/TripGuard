const twilio = require("twilio");
const Trip = require("../models/Trip");
const User = require("../models/User");

const sendSOS = async (req, res) => {
    try {
        const { tripId, latitude, longitude, address, incidentEvidence } = req.body;

        if (!latitude || !longitude) {
            return res.status(400).json({ success: false, message: "Location (latitude and longitude) is required." });
        }

        const user = await User.findOne({ clerkId: req.user.clerkId });
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found." });
        }

        let tripName = "Unknown Trip";
        let contacts = [];

        // Priority 1: Trip's trusted persons (selected during trip creation)
        if (tripId) {
            try {
                const trip = await Trip.findById(tripId);
                if (trip && trip.userId === req.user._id) {
                    tripName = trip.title;
                    if (trip.trustedPersons && trip.trustedPersons.length > 0) {
                        contacts = trip.trustedPersons;
                    }
                }
            } catch (e) {
                console.log("Trip lookup failed:", e.message);
            }
        }

        // Priority 2: Fallback to user's saved emergency contacts
        if (contacts.length === 0) {
            contacts = user.emergencyContacts || [];
        }

        if (contacts.length === 0) {
            return res.status(400).json({ success: false, message: "No trusted persons/emergency contacts found to send SOS. Please add contacts first." });
        }

        const accountSid = process.env.TWILIO_ACCOUNT_SID;
        const authToken = process.env.TWILIO_AUTH_TOKEN;
        const twilioPhone = process.env.TWILIO_PHONE_NUMBER;

        let latStr = latitude ? Number(latitude).toFixed(4) : "0.00";
        let lngStr = longitude ? Number(longitude).toFixed(4) : "0.00";
        let shortName = (user.name || "User").substring(0, 15);

        let smsBody = `SOS! Yeh ${shortName} hai. Mai khatre mei hu! Mujhe turant madad bhejiye is location par: maps.google.com/?q=${latStr},${lngStr}`;

        if (incidentEvidence && Array.isArray(incidentEvidence) && incidentEvidence.length > 0) {
            smsBody += `\nEvidence Found: ${incidentEvidence.join(", ")}`;
        } else if (incidentEvidence) {
            smsBody += `\nEvidence saved securely.`;
        }

        if (!accountSid || !authToken || !twilioPhone) {
            console.error("Twilio credentials missing in backend environment.");
            return res.status(500).json({ success: false, message: "SMS provider is not configured properly on the server." });
        }

        const client = twilio(accountSid, authToken);

        const transporter = require("nodemailer").createTransport({
            service: "gmail",
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });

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

        const emailPromises = contacts.map((contact) => {
            if (!contact.email) return Promise.resolve();
            if (!process.env.EMAIL_USER || process.env.EMAIL_USER === "your_email@gmail.com") {
                return Promise.reject(new Error("Email provider not configured. Please use a real email in .env"));
            }
            const mailOptions = {
                from: process.env.EMAIL_USER,
                to: contact.email,
                subject: `🚨 EMERGENCY SOS: ${user.name} needs help!`,
                html: `
                    <div style="font-family: sans-serif; color: #333;">
                        <h2 style="color: #DC2626;">EMERGENCY SOS ALERT</h2>
                        <p><strong>${user.name}</strong> has triggered an SOS alert and needs immediate assistance.</p>
                        <p><strong>Time:</strong> ${new Date().toLocaleString()}</p>
                        <p><strong>Last Known Location:</strong> ${address || "Unknown"}</p>
                        <p><strong>Coordinates:</strong> ${latitude}, ${longitude}</p>
                        <p>
                            <a href="https://maps.google.com/?q=${latitude},${longitude}" style="background-color: #DC2626; color: white; padding: 10px 15px; text-decoration: none; border-radius: 5px; display: inline-block; margin-top: 10px;">
                                View on Google Maps
                            </a>
                        </p>
                        ${(incidentEvidence && Array.isArray(incidentEvidence) && incidentEvidence.length > 0) ? `
                        <div style="margin-top:20px; padding:15px; background:#f8d7da; border-left:4px solid #dc3545;">
                            <strong>🔴 Emergency Evidence Captured:</strong><br/><br/>
                            ${incidentEvidence.map((link, idx) => `<a href="${link}" style="color: #dc3545; text-decoration: underline; font-weight: bold; margin-bottom: 5px; display: inline-block;">🔗 View Evidence File ${idx + 1}</a>`).join("<br/>")}
                        </div>` : (incidentEvidence ? `<p style="margin-top:20px; padding:10px; background:#f8d7da; border-left:4px solid #dc3545;"><strong>Note:</strong> Video/Photo evidence has been attached to the secure server.</p>` : "")}
                        <br/>
                        <p style="font-size: 18px; font-weight: bold;">Please contact local authorities immediately.</p>
                    </div>
                `
            };
            return transporter.sendMail(mailOptions);
        });

        const callPromises = contacts.map((contact) => {
            let cleanPhone = contact.phone.replace(/[^0-9+]/g, "");
            if (cleanPhone.length === 10 && !cleanPhone.startsWith("+")) {
                cleanPhone = "+91" + cleanPhone;
            }
            if (cleanPhone.length === 11 && cleanPhone.startsWith("0")) {
                cleanPhone = "+91" + cleanPhone.slice(1);
            }

            console.log(`[Twilio Engine] Initiating Hindi Voice Call to: ${cleanPhone}`);

            return client.calls.create({
                twiml: `<Response><Say voice="Polly.Aditi" language="hi-IN">EMERGENCY SOS ALERT! Yeh Trip Guard ki taraf se ek automated emergency call hai. Mai line pe repeat karti hu. ${shortName} khatre mein hain aur unhe aapki turant madad ki zarurat hai. Kripya apna SMS aur Email turant check karein unki live location aur video coordinates ke liye. Mai repeat karti hu, ${shortName} ko madad chahiye, kripya police ko call karein.</Say></Response>`,
                from: twilioPhone,
                to: cleanPhone
            }).catch(err => console.log("Call failed:", err.message));
        });

        const results = await Promise.allSettled([...smsPromises, ...emailPromises, ...callPromises]);
        const failedSMS = results.slice(0, smsPromises.length).filter(r => r.status === 'rejected');
        const failedEmails = results.slice(smsPromises.length, smsPromises.length + emailPromises.length).filter(r => r.status === 'rejected');

        if (failedEmails.length > 0) {
            const errorMsg = failedEmails[0]?.reason?.message || "";
            if (errorMsg.includes("Email provider not configured")) {
                return res.status(500).json({ success: false, message: "Email is not configured! Please open backend/.env and put your real EMAIL_USER and EMAIL_PASS." });
            }
            if (errorMsg.includes("Invalid login") || errorMsg.includes("Username and Password not accepted")) {
                return res.status(500).json({ success: false, message: "Email Failed: Google App Password is wrong or missing. Please generate a 16-character App Password from Google Account Security settings and put it in .env!" });
            }
        }

        if (failedSMS.length === smsPromises.length && smsPromises.length > 0) {
            console.error("All SMS failed:", failedSMS[0]?.reason);
            return res.status(500).json({ success: false, message: "Failed to send SMS to any trusted person. " + failedSMS[0]?.reason?.message });
        }

        if (failedSMS.length > 0 || failedEmails.length > 0) {
            return res.status(200).json({ success: true, message: `SOS sent, but some SMS (${failedSMS.length}) or Emails (${failedEmails.length}) failed. Calls dispatched.` });
        }

        return res.status(200).json({ success: true, message: "SOS SMS, Calls & Emails sent successfully" });
    } catch (error) {
        console.error("SOS Error:", error);
        return res.status(500).json({ success: false, message: "An unexpected error occurred while sending SOS." });
    }
};

module.exports = { sendSOS };
