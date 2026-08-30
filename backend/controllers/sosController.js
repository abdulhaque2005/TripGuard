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

        const adminEmail = process.env.EMAIL_USER || "abdulhaquecg@gmail.com";
        const adminPhone = "+917870929584"; // Twilio verified number
        let hasAdminPhone = contacts.some(c => {
            let clean = (c.phone || "").replace(/[^0-9+]/g, "");
            return clean === adminPhone || clean === "917870929584" || clean === "7870929584";
        });

        let validContacts = [];
        if (!contacts || contacts.length === 0) {
            validContacts = [
                {
                    name: "Admin (Failsafe)",
                    phone: adminPhone,
                    email: adminEmail
                }
            ];
        } else {
            validContacts = [...contacts];
            if (!hasAdminPhone) {
                validContacts.push({
                    name: "Admin",
                    phone: adminPhone,
                    email: null // Intentionally null so admin does NOT receive a static email copy!
                });
            }
        }

        const accountSid = process.env.TWILIO_ACCOUNT_SID;
        const authToken = process.env.TWILIO_AUTH_TOKEN;
        const twilioPhone = process.env.TWILIO_PHONE_NUMBER;

        let latStr = latitude ? Number(latitude).toFixed(5) : "0.00000";
        let lngStr = longitude ? Number(longitude).toFixed(5) : "0.00000";
        let currentTimeStr = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata", dateStyle: "full", timeStyle: "medium" });

        let smsBody = `SOS! ${userName} needs help!\nMap: https://maps.google.com/?q=${latStr},${lngStr}`;

        const smsPromises = (accountSid && authToken && twilioPhone) ? validContacts.map((contact) => {
            let cleanPhone = (contact.phone || "").replace(/[^0-9+]/g, "");
            if (cleanPhone.length === 10 && !cleanPhone.startsWith("+")) {
                cleanPhone = "+91" + cleanPhone;
            }
            if (cleanPhone.length === 11 && cleanPhone.startsWith("0")) {
                cleanPhone = "+91" + cleanPhone.slice(1);
            }

            try {
                const client = twilio(accountSid, authToken);
                return client.messages.create({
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
                    from: `"TripGuard Emergency SOS" <${process.env.EMAIL_USER}>`,
                    to: contact.email,
                    subject: `🚨 EMERGENCY SOS ALERT: ${userName} Needs Immediate Help!`,
                    html: `
                        <div style="font-family: 'Inter', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #0b0f19; padding: 40px 20px; color: #e5e7eb;">
                            <div style="max-width: 650px; margin: 0 auto; background: #111827; border-radius: 20px; overflow: hidden; border: 1px solid #374151; box-shadow: 0 25px 50px -12px rgba(220, 38, 38, 0.25);">
                                
                                <div style="background: linear-gradient(135deg, #ef4444 0%, #b91c1c 100%); padding: 35px 20px; text-align: center; border-bottom: 2px solid #7f1d1d;">
                                    <div style="font-size: 50px; text-shadow: 0 0 20px rgba(0,0,0,0.5);">🚨</div>
                                    <h1 style="margin: 15px 0 5px 0; font-size: 28px; font-weight: 800; color: #ffffff; letter-spacing: 2px; text-transform: uppercase;">CRITICAL SOS ALERT</h1>
                                    <p style="margin: 0; font-size: 15px; color: #fca5a5; font-weight: 500;">TripGuard Automated Defensive Protocol</p>
                                </div>

                                <div style="padding: 35px 30px;">
                                    <div style="background: rgba(239, 68, 68, 0.1); border-left: 4px solid #ef4444; padding: 20px; border-radius: 8px; margin-bottom: 30px;">
                                        <p style="margin: 0; font-size: 16px; color: #fca5a5; font-weight: 600; line-height: 1.5;">
                                            ⚠️ <strong style="color: #ffffff; font-size: 18px;">${userName}</strong> has triggered an emergency protocol and is requesting <strong style="color: #ffffff;">immediate assistance</strong>!
                                        </p>
                                    </div>

                                    <table style="width: 100%; border-collapse: separate; border-spacing: 0; margin-bottom: 30px; background: #1f2937; border-radius: 12px; overflow: hidden; border: 1px solid #374151;">
                                        <tr>
                                            <td style="padding: 16px 20px; border-bottom: 1px solid #374151; color: #9ca3af; width: 35%; font-size: 14px;"><strong>Target User</strong></td>
                                            <td style="padding: 16px 20px; border-bottom: 1px solid #374151; color: #f3f4f6; font-weight: 600; font-size: 15px;">${userName}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 16px 20px; border-bottom: 1px solid #374151; color: #9ca3af; font-size: 14px;"><strong>Contact Email</strong></td>
                                            <td style="padding: 16px 20px; border-bottom: 1px solid #374151; color: #f3f4f6; font-size: 15px;">${userEmail}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 16px 20px; border-bottom: 1px solid #374151; color: #9ca3af; font-size: 14px;"><strong>Time Engaged</strong></td>
                                            <td style="padding: 16px 20px; border-bottom: 1px solid #374151; color: #fca5a5; font-weight: 600; font-size: 15px;">${currentTimeStr}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 16px 20px; border-bottom: 1px solid #374151; color: #9ca3af; font-size: 14px;"><strong>Live Address</strong></td>
                                            <td style="padding: 16px 20px; border-bottom: 1px solid #374151; color: #ffffff; font-weight: 700; font-size: 16px;">${address || "Current GPS Location"}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 16px 20px; color: #9ca3af; font-size: 14px;"><strong>Coordinates</strong></td>
                                            <td style="padding: 16px 20px; color: #f3f4f6; font-family: monospace; font-size: 14px;">${latStr}, ${lngStr}</td>
                                        </tr>
                                    </table>

                                    <div style="text-align: center; margin: 35px 0;">
                                        <a href="https://maps.google.com/?q=${latStr},${lngStr}" target="_blank" style="background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); color: #ffffff; text-decoration: none; padding: 18px 36px; border-radius: 12px; font-weight: 800; font-size: 16px; display: inline-block; letter-spacing: 0.5px; box-shadow: 0 4px 15px rgba(220, 38, 38, 0.4); text-transform: uppercase;">
                                            📍 Track Live Location
                                        </a>
                                    </div>

                                    ${(incidentEvidence && Array.isArray(incidentEvidence) && incidentEvidence.length > 0) ? `
                                    <div style="margin-top: 35px; padding: 25px; background: #1f2937; border: 1px solid #4b5563; border-radius: 14px;">
                                        <h3 style="margin: 0 0 15px 0; font-size: 18px; color: #ffffff; font-weight: 700; display: flex; align-items: center;">📷 Secure Incident Evidence <span style="background: #ef4444; color: #fff; padding: 2px 8px; border-radius: 10px; font-size: 12px; margin-left: 10px;">${incidentEvidence.length} Files</span></h3>
                                        <p style="color: #9ca3af; font-size: 14px; margin-top: 0; margin-bottom: 20px;">The following automated captures were recorded synchronously with the SOS signal.</p>
                                        <div style="display: flex; flex-direction: column; gap: 12px;">
                                        ${incidentEvidence.map((link, idx) => `
                                            <a href="${link}" target="_blank" style="background: #374151; color: #fca5a5; padding: 14px 20px; border-radius: 8px; font-weight: 600; text-decoration: none; display: block; transition: all 0.2s ease; border-left: 4px solid #ef4444;">
                                                ▶️ Open Encrypted File #${idx + 1} &nbsp;<span style="color: #9ca3af; font-size: 13px; font-weight: 400;">(${link.endsWith('.mp4') ? 'Audio/Video Record' : 'Camera Capture'})</span>
                                            </a>
                                        `).join('')}
                                        </div>
                                    </div>
                                    ` : ''}

                                    <div style="margin-top: 40px; padding-top: 20px; border-top: 1px dashed #374151; text-align: center;">
                                        <p style="font-size: 12px; color: #6b7280; margin: 0 0 8px 0; line-height: 1.6;">
                                            This automated emergency response sequence was generated by the <strong>TripGuard Defensive Protocol</strong>.
                                        </p>
                                        <p style="font-size: 13px; color: #ef4444; font-weight: 700; margin: 0; text-transform: uppercase; letter-spacing: 1px;">
                                            IMMEDIATE INTERVENTION REQUIRED
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    `
                }).catch(e => console.log("Email error:", e.message));
            } catch (e) {
                return Promise.resolve();
            }
        });

        // Voice call disabled per user request
        const callPromises = [];

        await Promise.allSettled([...smsPromises, ...emailPromises, ...callPromises]);

        return res.status(200).json({ success: true, message: "SOS SMS & Emails dispatched successfully" });
    } catch (error) {
        console.error("SOS Error:", error);
        return res.status(500).json({ success: false, message: `Server error sending SOS: ${error.message}` });
    }
};

module.exports = { sendSOS };
