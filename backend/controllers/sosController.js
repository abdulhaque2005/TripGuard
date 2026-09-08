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
                        <!DOCTYPE html>
                        <html>
                        <head>
                        <meta name="viewport" content="width=device-width, initial-scale=1.0">
                        <style>
                            @media only screen and (max-width: 600px) {
                                .container { width: 100% !important; border-radius: 0 !important; }
                                .padding-wrap { padding: 15px !important; }
                                .header h1 { font-size: 24px !important; }
                            }
                        </style>
                        </head>
                        <body style="margin: 0; padding: 0; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #f3f4f6; color: #1f2937;">
                            <div style="width: 100%; table-layout: fixed; background-color: #f3f4f6; padding: 20px 0;">
                                <div class="container" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.1);">
                                    
                                    <!-- Header -->
                                    <div class="header" style="background-color: #dc2626; padding: 30px 20px; text-align: center;">
                                        <div style="font-size: 48px; margin-bottom: 10px;">🚨</div>
                                        <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase;">SOS Emergency</h1>
                                        <p style="color: #fca5a5; margin: 5px 0 0 0; font-size: 16px; font-weight: 500;">Immediate Action Required</p>
                                    </div>

                                    <!-- Body content -->
                                    <div class="padding-wrap" style="padding: 30px;">
                                        
                                        <div style="background-color: #fef2f2; border-left: 5px solid #ef4444; padding: 20px; border-radius: 6px; margin-bottom: 25px;">
                                            <p style="color: #991b1b; margin: 0; font-size: 18px; line-height: 1.5;">
                                                <strong style="color: #7f1d1d; font-size: 20px;">${userName}</strong> has triggered an emergency protocol and listed you as a trusted contact. They need your help right now.
                                            </p>
                                        </div>

                                        <!-- Details Table -->
                                        <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin-bottom: 30px; background-color: #f9fafb; border-radius: 8px; border: 1px solid #e5e7eb;">
                                            <tr>
                                                <td style="padding: 15px; border-bottom: 1px solid #e5e7eb; color: #6b7280; font-size: 14px; width: 35%;"><strong>User</strong></td>
                                                <td style="padding: 15px; border-bottom: 1px solid #e5e7eb; color: #111827; font-size: 16px; font-weight: 600;">${userName}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 15px; border-bottom: 1px solid #e5e7eb; color: #6b7280; font-size: 14px;"><strong>Time</strong></td>
                                                <td style="padding: 15px; border-bottom: 1px solid #e5e7eb; color: #dc2626; font-size: 16px; font-weight: 600;">${currentTimeStr}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 15px; border-bottom: 1px solid #e5e7eb; color: #6b7280; font-size: 14px;"><strong>Location</strong></td>
                                                <td style="padding: 15px; border-bottom: 1px solid #e5e7eb; color: #111827; font-size: 16px; font-weight: 700;">${address || "Current GPS Location"}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 15px; color: #6b7280; font-size: 14px;"><strong>GPS</strong></td>
                                                <td style="padding: 15px; color: #374151; font-size: 14px; font-family: monospace;">${latStr}, ${lngStr}</td>
                                            </tr>
                                        </table>

                                        <!-- Map Action -->
                                        <div style="text-align: center; margin-bottom: 40px;">
                                            <a href="https://maps.google.com/?q=${latStr},${lngStr}" target="_blank" style="background-color: #ef4444; color: #ffffff; text-decoration: none; padding: 16px 32px; border-radius: 50px; font-weight: bold; font-size: 18px; display: inline-block; box-shadow: 0 4px 6px rgba(220, 38, 38, 0.3);">
                                                View Live Location on Map
                                            </a>
                                        </div>

                                        <!-- Dynamic Evidence -->
                                        ${(incidentEvidence && Array.isArray(incidentEvidence) && incidentEvidence.length > 0) ? `
                                        <div style="background-color: #f3f4f6; padding: 25px; border-radius: 12px; border: 1px solid #e5e7eb;">
                                            <h3 style="margin: 0 0 15px 0; color: #1f2937; font-size: 18px;">📷 Secured Evidence Attached</h3>
                                            <p style="margin: 0 0 15px 0; color: #4b5563; font-size: 14px; line-height: 1.5;">The app automatically captured the following evidence during the SOS trigger.</p>
                                            
                                            <div style="display: flex; flex-direction: column; gap: 10px;">
                                            ${incidentEvidence.map((link, idx) => `
                                                <a href="${link}" target="_blank" style="background-color: #ffffff; color: #dc2626; padding: 12px 20px; border-radius: 6px; font-weight: 600; text-decoration: none; display: block; border: 1px solid #fca5a5;">
                                                    ▶ Open File #${idx + 1} <span style="color: #6b7280; font-size: 13px; font-weight: normal;">(${link.endsWith('.mp4') ? 'Video' : 'Photo'})</span>
                                                </a>
                                            `).join('')}
                                            </div>
                                        </div>
                                        ` : ''}

                                        <!-- Footer -->
                                        <div style="margin-top: 40px; padding-top: 20px; border-top: 2px dashed #e5e7eb; text-align: center;">
                                            <p style="color: #6b7280; font-size: 13px; margin: 0 0 10px 0; line-height: 1.5;">This alert was automatically generated by TripGuard.</p>
                                            <p style="color: #dc2626; font-size: 14px; font-weight: bold; margin: 0; text-transform: uppercase;">Please take immediate action.</p>
                                        </div>

                                    </div>
                                </div>
                            </div>
                        </body>
                        </html>
                    `
                }).then(() => console.log("Email Sent Successfully to:", contact.email))
                    .catch(e => console.log("Email error:", e.message));
            } catch (e) {
                return Promise.resolve();
            }
        });

        const callPromises = (accountSid && authToken && twilioPhone) ? validContacts.map((contact) => {
            let cleanPhone = (contact.phone || "").replace(/[^0-9+]/g, "");
            if (cleanPhone.length === 10 && !cleanPhone.startsWith("+")) {
                cleanPhone = "+91" + cleanPhone;
            }
            if (cleanPhone.length === 11 && cleanPhone.startsWith("0")) {
                cleanPhone = "+91" + cleanPhone.slice(1);
            }

            try {
                const client = twilio(accountSid, authToken);
                return client.calls.create({
                    twiml: `<Response><Say voice="Polly.Aditi" language="hi-IN">नमस्ते। यह एक इमरजेंसी अलर्ट है। ${userName} इस समय खतरे में हैं और उन्हें आपकी तुरंत सहायता की ज़रूरत है। कृपया अपना फोन चेक करें और उनकी लाइव लोकेशन देखें। धन्यवाद।</Say></Response>`,
                    to: cleanPhone,
                    from: twilioPhone
                }).then(call => console.log("Call Started:", call.sid)).catch(err => console.log("Call error:", err.message));
            } catch (err) {
                console.log("Twilio call setup error:", err.message);
                return Promise.resolve();
            }
        }) : [];

        // Fire and forget all dispatch promises asynchronously.
        // We do not await them because third-party APIs (like Nodemailer SMTP) can hang
        // and cause the TCP connection to drop, resulting in Network Errors on the app.
        Promise.allSettled([...smsPromises, ...emailPromises, ...callPromises])
            .then(() => console.log("All SOS channels processed."))
            .catch((e) => console.log("SOS channels unexpected error:", e));

        // Immediately respond so the victim's app updates to Success instantly.
        return res.status(200).json({ success: true, message: "SOS SMS & Emails dispatched successfully" });
    } catch (error) {
        console.error("SOS Error:", error);
        return res.status(500).json({ success: false, message: `Server error sending SOS: ${error.message}` });
    }
};

module.exports = { sendSOS };
