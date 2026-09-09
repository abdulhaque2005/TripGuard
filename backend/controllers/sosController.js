const twilio = require("twilio");
const Trip = require("../models/Trip");
const User = require("../models/User");

const sendSOS = async (req, res) => {
    try {
        const { tripId, latitude, longitude, address, incidentEvidence, contacts: frontendContacts } = req.body;

        if (!latitude || !longitude) {
            return res.status(400).json({ success: false, message: "Location (latitude and longitude) is required." });
        }

        const clerkId = req.user?.clerkId || req.user?._id || "user_" + Date.now();
        const userEmail = req.user?.email || `${clerkId}@tripguard.app`;
        const userName = req.user?.name || "User";

        let user = null;
        if (clerkId) {
            user = await User.findOne({ clerkId });
        }
        if (!user && req.user?.email) {
            user = await User.findOne({ email: req.user.email });
        }
        if (!user) {
            try {
                user = await User.create({
                    clerkId,
                    name: userName,
                    email: userEmail,
                    emergencyContacts: []
                });
            } catch (e) {
                user = {
                    name: userName,
                    email: userEmail,
                    emergencyContacts: []
                };
            }
        }

        let contacts = [];
        if (frontendContacts && frontendContacts.length > 0) {
            contacts = frontendContacts;
        } else {
            let tripTitle = "Standalone Emergency Alert";
            if (tripId) {
                try {
                    const trip = await Trip.findById(tripId);
                    if (trip) {
                        if (trip.title) tripTitle = trip.title;
                        if (trip.trustedPersons && trip.trustedPersons.length > 0) {
                            contacts = trip.trustedPersons;
                        }
                    }
                } catch (e) {
                    console.log("Trip lookup failed:", e.message);
                }
            }

            if (!contacts || contacts.length === 0) {
                contacts = user.emergencyContacts || [];
            }
        }

        let validContacts = contacts || [];

        const accountSid = process.env.TWILIO_ACCOUNT_SID;
        const authToken = process.env.TWILIO_AUTH_TOKEN;
        const twilioPhone = process.env.TWILIO_PHONE_NUMBER;

        let latStr = latitude ? Number(latitude).toFixed(5) : "0.00000";
        let lngStr = longitude ? Number(longitude).toFixed(5) : "0.00000";
        let currentTimeStr = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata", dateStyle: "full", timeStyle: "medium" });

        let smsBody = `SOS EMERGENCY!\n${userName} is in danger & needs IMMEDIATE help!\nTime: ${currentTimeStr}\nMap: https://maps.google.com/?q=${latStr},${lngStr}`;

        const twilioClient = (accountSid && authToken && twilioPhone) ? twilio(accountSid, authToken) : null;

        const formatPhone = (phone) => {
            let cleanPhone = (phone || "").replace(/[^0-9+]/g, "");
            if (cleanPhone.length === 10 && !cleanPhone.startsWith("+")) {
                return "+91" + cleanPhone;
            } else if (cleanPhone.length === 11 && cleanPhone.startsWith("0")) {
                return "+91" + cleanPhone.slice(1);
            } else if (cleanPhone.length === 12 && cleanPhone.startsWith("91")) {
                return "+" + cleanPhone;
            }
            return cleanPhone;
        };

        const smsPromises = twilioClient ? validContacts.map((contact) => {
            const cleanPhone = formatPhone(contact.phone);
            try {
                return twilioClient.messages.create({
                    body: smsBody,
                    from: twilioPhone,
                    to: cleanPhone
                }).then(msg => console.log("SMS Sent:", msg.sid)).catch(err => console.log("SMS send warning:", err.message));
            } catch (err) {
                console.log("Twilio client warning:", err.message);
                return Promise.resolve();
            }
        }) : [];

        // English Styled HTML Email Format
        const emailPromises = validContacts.map((contact) => {
            if (!contact.email || !process.env.EMAIL_USER || process.env.EMAIL_USER === "your_email@gmail.com") {
                return Promise.resolve();
            }

            try {
                const transporter = require("nodemailer").createTransport({
                    service: "gmail",
                    auth: {
                        user: process.env.EMAIL_USER,
                        pass: process.env.EMAIL_PASS
                    }
                });

                return transporter.sendMail({
                    from: `"${userName}" <${process.env.EMAIL_USER}>`,
                    to: contact.email,
                    subject: `Update from ${userName}: Emergency Location`,
                    text: `Hello,\n\n${userName} has shared their live location and status with you.\n\n📍 Location: https://maps.google.com/?q=${latStr},${lngStr}\nTime: ${currentTimeStr}\nAddress: ${address || "GPS Location"}\n\n${(incidentEvidence && incidentEvidence.length > 0) ? "Attached Evidence:\n" + incidentEvidence.map((url, i) => `File ${i + 1}: ${url}`).join('\n') : ''}\n\nSent safely via TripGuard.`,
                    html: `
                        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; line-height: 1.6; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
                            <div style="background-color: #f7f9fc; padding: 20px; border-bottom: 1px solid #e0e0e0;">
                                <h2 style="margin: 0; color: #1a365d; font-size: 20px;">Location Update</h2>
                                <p style="margin: 5px 0 0 0; color: #4a5568; font-size: 14px;">From ${userName}</p>
                            </div>
                            
                            <div style="padding: 24px;">
                                <p style="margin-top: 0;">Hello, <br/><br/><strong>${userName}</strong> has securely shared their location and current status with you via the TripGuard App.</p>
                                
                                <div style="background-color: #f0fdf4; border-left: 4px solid #22c55e; padding: 15px; margin: 20px 0; border-radius: 4px;">
                                    <strong>📍 Current Position:</strong> <br/>
                                    ${address || "Live GPS Location"} <br/>
                                    <span style="color: #718096; font-size: 12px;">${latStr}, ${lngStr}</span>
                                </div>

                                <a href="https://maps.google.com/?q=${latStr},${lngStr}" style="display: inline-block; background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; margin-bottom: 20px;">Open in Google Maps</a>
                                
                                <p style="color: #4a5568; font-size: 14px; margin-bottom: 0;"><strong>Timestamp:</strong> ${currentTimeStr}</p>
                                
                                ${(incidentEvidence && Array.isArray(incidentEvidence) && incidentEvidence.length > 0) ? `
                                <div style="margin-top: 25px; border-top: 1px solid #e2e8f0; padding-top: 20px;">
                                    <h4 style="margin: 0 0 10px 0; color: #2d3748;">Attached Context & Media</h4>
                                    <p style="margin: 0 0 15px 0; font-size: 13px; color: #718096;">TripGuard securely captured ${incidentEvidence.length} media file(s) (Photos/Videos) during this alert:</p>
                                    ${incidentEvidence.map((url, i) => `
                                        <a href="${url}" target="_blank" style="display: block; background-color: #eff6ff; padding: 12px 15px; margin-bottom: 8px; border: 1px solid #bfdbfe; border-radius: 4px; text-decoration: none; color: #2563eb; font-weight: 500;">
                                            &#128279; View Secure Media File ${i + 1}
                                        </a>
                                    `).join('')}
                                </div>
                                ` : ''}
                            </div>
                            
                            <div style="background-color: #f8fafc; padding: 15px; text-align: center; border-top: 1px solid #e0e0e0;">
                                <p style="margin: 0; font-size: 12px; color: #94a3b8;">This is a system-generated notification. Please review the shared location.</p>
                            </div>
                        </div>
                    `
                }).then(() => console.log("Email Sent Successfully to:", contact.email))
                    .catch(e => console.log("Email error:", e.message));
            } catch (e) {
                return Promise.resolve();
            }
        });

        const callPromises = twilioClient ? validContacts.map((contact) => {
            const cleanPhone = formatPhone(contact.phone);
            try {
                return twilioClient.calls.create({
                    twiml: `<Response><Say voice="Polly.Aditi" language="hi-IN">नमस्ते। यह एक इमरजेंसी अलर्ट है। ${userName} इस समय खतरे में हैं और उन्हें आपकी तुरंत सहायता की ज़रूरत है। कृपया अपना फोन चेक करें और उनकी लाइव लोकेशन देखें। धन्यवाद।</Say></Response>`,
                    to: cleanPhone,
                    from: twilioPhone
                }).then(call => console.log("Call Started:", call.sid)).catch(err => console.log("Call error:", err.message));
            } catch (err) {
                console.log("Twilio call setup error:", err.message);
                return Promise.resolve();
            }
        }) : [];

        // Await all dispatch promises so serverless functions don't terminate them mid-flight.
        // We use a 15-second max race condition to ensure it never hangs the backend entirely.
        const dispatchPromise = Promise.allSettled([...smsPromises, ...emailPromises, ...callPromises]);
        const timeoutBackup = new Promise((resolve) => setTimeout(resolve, 15000));
        await Promise.race([dispatchPromise, timeoutBackup]);

        console.log("All SOS channels processed.");

        // Respond to the client
        return res.status(200).json({ success: true, message: "SOS SMS & Emails dispatched successfully" });
    } catch (error) {
        console.error("SOS Error:", error);
        return res.status(500).json({ success: false, message: `Server error sending SOS: ${error.message}` });
    }
};

module.exports = { sendSOS };
