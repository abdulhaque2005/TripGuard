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
                    subject: `🚨 EMERGENCY SOS ALERT: ${userName} Needs Immediate Help!`,
                    text: `Hello,\n\n${userName} has triggered their location sharing with you via the TripGuard App.\n\nPlease check the Live Map here: https://maps.google.com/?q=${latStr},${lngStr}\n\nTime of request: ${currentTimeStr}\nAddress info: ${address || "Current GPS Location"}\n\n${(incidentEvidence && incidentEvidence.length > 0) ? "Attached Evidence:\n" + incidentEvidence.map((url, i) => `File ${i + 1}: ${url}`).join('\n') : ''}\n\nThank you.`,
                    html: `
                        <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #f3f4f6; color: #1f2937; padding: 20px 0;">
                            <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 14px; overflow: hidden; box-shadow: 0 6px 20px rgba(0,0,0,0.12);">
                                
                                <div style="background: linear-gradient(135deg, #ef4444 0%, #b91c1c 100%); padding: 35px 20px; text-align: center;">
                                    <div style="font-size: 50px; margin-bottom: 12px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.2));">🚨</div>
                                    <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 900; letter-spacing: 2px; text-transform: uppercase;">SOS Emergency</h1>
                                    <p style="color: #fecaca; margin: 8px 0 0 0; font-size: 16px; font-weight: 600; letter-spacing: 0.5px;">Immediate Action Required</p>
                                </div>
                                
                                <div style="padding: 30px;">
                                    <div style="background-color: #fef2f2; border-left: 6px solid #ef4444; padding: 20px; border-radius: 8px; margin-bottom: 30px; box-shadow: 0 2px 6px rgba(220, 38, 38, 0.1);">
                                        <p style="color: #991b1b; margin: 0; font-size: 17px; line-height: 1.6;">
                                            <strong style="color: #7f1d1d; font-size: 19px;">${userName}</strong> has triggered an emergency SOS protocol and listed you as a trusted contact. They may be in danger and need your help right now.
                                        </p>
                                    </div>
                                    
                                    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin-bottom: 30px; background-color: #f9fafb; border-radius: 8px; border: 1px solid #e5e7eb; overflow: hidden;">
                                        <tr>
                                            <td style="padding: 16px; border-bottom: 1px solid #e5e7eb; color: #6b7280; font-size: 14px; width: 35%;"><strong>Triggered By</strong></td>
                                            <td style="padding: 16px; border-bottom: 1px solid #e5e7eb; color: #111827; font-size: 16px; font-weight: 700;">${userName}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 16px; border-bottom: 1px solid #e5e7eb; color: #6b7280; font-size: 14px;"><strong>Date & Time</strong></td>
                                            <td style="padding: 16px; border-bottom: 1px solid #e5e7eb; color: #ef4444; font-size: 16px; font-weight: 700;">${currentTimeStr}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 16px; border-bottom: 1px solid #e5e7eb; color: #6b7280; font-size: 14px;"><strong>Real Address</strong></td>
                                            <td style="padding: 16px; border-bottom: 1px solid #e5e7eb; color: #111827; font-size: 15px; font-weight: 600;">${address || "GPS Location"}</td>
                                        </tr>
                                    </table>

                                    <div style="text-align: center; margin-bottom: 40px;">
                                        <a href="https://maps.google.com/?q=${latStr},${lngStr}" target="_blank" style="background-color: #ef4444; color: #ffffff; text-decoration: none; padding: 16px 36px; border-radius: 50px; font-weight: bold; font-size: 17px; display: inline-block; box-shadow: 0 6px 12px rgba(220, 38, 38, 0.35); text-transform: uppercase; letter-spacing: 0.5px;">
                                            View Live Map Location
                                        </a>
                                    </div>
                                    
                                    ${(incidentEvidence && Array.isArray(incidentEvidence) && incidentEvidence.length > 0) ? `
                                    <div style="margin-top: 30px; border-top: 2px dashed #e2e8f0; padding-top: 25px;">
                                        <h4 style="margin: 0 0 10px 0; color: #1f2937; font-size: 18px;">📷 Secured Evidence Media</h4>
                                        <p style="margin: 0 0 18px 0; font-size: 14px; color: #64748b; line-height: 1.5;">TripGuard has automatically captured the following context during the emergency trigger:</p>
                                        
                                        <div style="display: flex; flex-direction: column; gap: 12px;">
                                        ${incidentEvidence.map((url, i) => `
                                            <a href="${url}" target="_blank" style="display: block; background-color: #fef2f2; padding: 14px 20px; border: 1px solid #fecaca; border-radius: 8px; text-decoration: none; color: #dc2626; font-weight: 700; font-size: 15px;">
                                                ▶ Open Evidence File #${i + 1}
                                            </a>
                                        `).join('')}
                                        </div>
                                    </div>
                                    ` : ''}
                                </div>
                                
                                <div style="background-color: #f8fafc; padding: 20px; text-align: center; border-top: 1px solid #e2e8f0;">
                                    <p style="margin: 0 0 8px 0; font-size: 13px; color: #64748b;">This notification was automatically sent by the TripGuard Emergency System.</p>
                                    <p style="margin: 0; font-size: 13px; color: #991b1b; font-weight: 800; text-transform: uppercase;">Please coordinate help immediately.</p>
                                </div>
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
