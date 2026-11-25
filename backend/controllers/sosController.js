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

                const mailAttachments = [];
                const videoLinks = [];

                if (incidentEvidence && Array.isArray(incidentEvidence)) {
                    incidentEvidence.forEach((url, i) => {
                        const isVideo = url.includes('/video/') || url.endsWith('.mp4') || url.endsWith('.mov');
                        if (isVideo) {
                            videoLinks.push(url);
                        } else {
                            mailAttachments.push({
                                filename: `Evidence_Photo_${i + 1}.jpg`,
                                path: url
                            });
                        }
                    });
                }

                // Generate HTML for video links
                let videoHtml = "";
                if (videoLinks.length > 0) {
                    videoHtml = videoLinks.map((url, index) =>
                        `<li><a href="${url}" target="_blank" style="color: #ef4444; font-weight: bold;">🎥 View Secret Video Evidence ${index + 1}</a></li>`
                    ).join("");
                    videoHtml = `<div style="margin-top: 15px; padding: 15px; background: #fee2e2; border-radius: 8px;"><h4>🔗 Secret Video Evidence Uploaded</h4><ul>${videoHtml}</ul></div>`;
                }

                return transporter.sendMail({
                    from: `"${userName} via TripGuard" <${process.env.EMAIL_USER}>`,
                    to: contact.email,
                    subject: `🚨 Emergency SOS Location Alert: ${userName}`,
                    text: `Hello,\n\n${userName} has shared their live location with you.\n\n📍 Location: https://maps.google.com/?q=${latStr},${lngStr}\nTime: ${currentTimeStr}\nAddress: ${address || "GPS Location"}\n\nPhotos are attached. Videos are in HTML format.`,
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
                                
                                <h3 style="border-bottom: 2px solid #e5e7eb; padding-bottom: 10px;">📸 Attached Evidence</h3>
                                <p>Photos have been safely attached directly to this email.</p>
                                ${videoHtml}
                            </div>
                        </div>
                    `,
                    attachments: mailAttachments
                }).then(() => console.log(`Emails physically dispatched to: ${contact.email} with ${mailAttachments.length} attachments.`))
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
