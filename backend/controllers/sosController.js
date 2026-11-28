const twilio = require("twilio");
const Trip = require("../models/Trip");
const User = require("../models/User");

const sendSOS = async (req, res) => {
    try {
        const {
            tripId,
            latitude,
            longitude,
            address,
            incidentEvidence,
            contacts: frontendContacts,
            deliveryPhase = "complete"
        } = req.body;

        if (!["complete", "alert", "evidence"].includes(deliveryPhase)) {
            return res.status(400).json({ success: false, message: "Invalid SOS delivery phase." });
        }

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

        const phoneContacts = validContacts.filter(contact => contact.phone);
        const hasEmailConfig = Boolean(
            process.env.EMAIL_USER
            && process.env.EMAIL_PASS
            && process.env.EMAIL_USER !== "your_email@gmail.com"
        );
        const emailContacts = validContacts.filter(contact => contact.email);
        const deliveryWarnings = [];
        if (!hasEmailConfig) {
            deliveryWarnings.push("Email was skipped because the server email configuration is missing.");
        } else if (emailContacts.length === 0) {
            deliveryWarnings.push("Email was skipped because no emergency contact has an email address.");
        } else if (emailContacts.length < validContacts.length) {
            deliveryWarnings.push("Some emergency contacts do not have an email address.");
        }

        const isEvidencePhase = deliveryPhase === "evidence";
        const isAlertPhase = deliveryPhase === "alert";
        const smsPromises = !isEvidencePhase && twilioClient ? phoneContacts.map((contact) => {
            const cleanPhone = formatPhone(contact.phone);
            return twilioClient.messages.create({
                body: smsBody,
                from: twilioPhone,
                to: cleanPhone
            }).then(msg => console.log("SMS Sent:", msg.sid));
        }) : [];

        // English Styled HTML Email Format
        const emailPromises = (hasEmailConfig ? emailContacts : []).map((contact) => {

            const transporter = require("nodemailer").createTransport({
                service: "gmail",
                auth: {
                    user: process.env.EMAIL_USER,
                    pass: process.env.EMAIL_PASS
                }
            });

            const evidenceLinks = [];

            if (incidentEvidence && Array.isArray(incidentEvidence)) {
                incidentEvidence.forEach((url) => {
                    if (typeof url === "string" && url.startsWith("http")) {
                        evidenceLinks.push({
                            url,
                            type: url.includes("/video/") || /\.(mp4|mov)(\?|$)/i.test(url) ? "Video" : "Photo",
                        });
                    }
                });
            }

            const evidenceHtml = evidenceLinks.map((item, index) =>
                `<li><a href="${item.url}" target="_blank" rel="noopener" style="color: #ef4444; font-weight: bold;">View ${item.type} Evidence ${index + 1}</a></li>`
            ).join("");
            const evidenceText = evidenceLinks.map((item, index) =>
                `${item.type} evidence ${index + 1}: ${item.url}`
            ).join("\n");
            const evidenceNotice = isAlertPhase
                ? "Evidence is being uploaded and will arrive in a separate follow-up email."
                : evidenceLinks.length
                    ? "Evidence is uploaded to Cloudinary. Open the links below."
                    : "No evidence files were uploaded.";

            return transporter.sendMail({
                from: `"${userName} via TripGuard" <${process.env.EMAIL_USER}>`,
                to: contact.email,
                subject: isEvidencePhase
                    ? `📎 SOS Evidence Follow-up: ${userName}`
                    : `🚨 Emergency SOS Location Alert: ${userName}`,
                text: `Hello,\n\n${userName} has shared their live location with you.\n\n📍 Location: https://maps.google.com/?q=${latStr},${lngStr}\nTime: ${currentTimeStr}\nAddress: ${address || "GPS Location"}\n\n${evidenceNotice}${evidenceText ? `\n${evidenceText}` : ""}`,
                html: `
                        <div style="font-family: 'Arial', sans-serif; background-color: #f3f4f6; color: #111827; padding: 25px;">
                            <div style="background-color: #ffffff; border-radius: 8px; overflow: hidden; padding: 25px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                                <h1 style="color: #ef4444; margin-top: 0;">🚨 SOS EMERGENCY DISPATCH</h1>
                                <p style="font-size: 16px;"><strong>${userName}</strong> has triggered an emergency protocol and requires your immediate attention.</p>
                                
                                <div style="background-color: #fadddd; padding: 15px; border-left: 5px solid #ef4444; margin-bottom: 25px;">
                                    <p style="margin: 5px 0;"><strong>🕒 Time:</strong> ${currentTimeStr}</p>
                                    <p style="margin: 5px 0;"><strong>📍 Address:</strong> ${address || "GPS Address Tracked"}</p>
                                </div>
                                
                                <a href="https://maps.google.com/?q=${latStr},${lngStr}" style="background-color: #ef4444; color: #fff; padding: 12px 25px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block; margin-bottom: 25px;">Open Live GPS Map</a>
                                
                                <h3 style="border-bottom: 2px solid #e5e7eb; padding-bottom: 10px;">📸 Evidence</h3>
                                <p>${evidenceNotice}</p>
                                ${evidenceLinks.length ? `<ul>${evidenceHtml}</ul>` : ""}
                            </div>
                        </div>
                    `,
            }).then(() => console.log(`SOS email dispatched to: ${contact.email}; ${evidenceLinks.length} evidence link(s).`));
        });

        const callPromises = !isEvidencePhase && twilioClient ? phoneContacts.map((contact) => {
            const cleanPhone = formatPhone(contact.phone);
            return twilioClient.calls.create({
                twiml: `<Response><Say voice="Polly.Aditi" language="hi-IN">नमस्ते। यह एक इमरजेंसी अलर्ट है। ${userName} इस समय खतरे में हैं और उन्हें आपकी तुरंत सहायता की ज़रूरत है। कृपया अपना फोन चेक करें और उनकी लाइव लोकेशन देखें। धन्यवाद।</Say></Response>`,
                to: cleanPhone,
                from: twilioPhone
            }).then(call => console.log("Call Started:", call.sid));
        }) : [];

        const dispatchTasks = [
            ...smsPromises.map(promise => ({ channel: "SMS", promise })),
            ...emailPromises.map(promise => ({ channel: "Email", promise })),
            ...callPromises.map(promise => ({ channel: "Call", promise })),
        ];
        if (dispatchTasks.length === 0) {
            return res.status(503).json({
                success: false,
                message: "No emergency contact or notification channel is configured for this SOS.",
                warnings: deliveryWarnings
            });
        }

        let timeoutId;
        const dispatchResults = await Promise.race([
            Promise.allSettled(dispatchTasks.map(task => task.promise)),
            new Promise((resolve) => {
                timeoutId = setTimeout(() => resolve(null), 15000);
            })
        ]);
        clearTimeout(timeoutId);

        if (!dispatchResults) {
            return res.status(504).json({
                success: false,
                message: "SOS delivery is taking longer than expected and could not be confirmed. Use direct call or SMS if urgent.",
                warnings: deliveryWarnings
            });
        }

        const failedResults = dispatchResults
            .map((result, index) => ({ ...result, channel: dispatchTasks[index].channel }))
            .filter(result => result.status === "rejected");
        failedResults.forEach(result => {
            console.error(`${result.channel} delivery failed:`, result.reason?.message || result.reason);
            deliveryWarnings.push(`${result.channel} delivery failed. Check the server logs for details.`);
        });
        const sentCount = dispatchResults.length - failedResults.length;
        if (sentCount === 0) {
            return res.status(502).json({
                success: false,
                message: "SOS notifications could not be delivered. Check the server's SMS/email configuration and contact details.",
                warnings: deliveryWarnings
            });
        }

        console.log(`SOS dispatch completed: ${sentCount} delivered, ${failedResults.length} failed.`);
        return res.status(200).json({
            success: true,
            message: failedResults.length > 0
                ? `SOS partially delivered: ${sentCount} notification(s) sent, ${failedResults.length} failed.`
                : `SOS delivered through ${sentCount} notification channel(s).`,
            sentCount,
            failedCount: failedResults.length,
            warnings: deliveryWarnings
        });
    } catch (error) {
        console.error("SOS Error:", error);
        return res.status(500).json({ success: false, message: `Server error sending SOS: ${error.message}` });
    }
};

module.exports = { sendSOS };
