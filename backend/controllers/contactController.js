const User = require("../models/User");

const getContacts = async (req, res) => {
    try {
        const user = await User.findOne({ clerkId: req.user.clerkId });
        if (!user) return res.json([]);
        res.json(user.emergencyContacts || []);
    } catch (error) {
        res.status(500).json({ message: "Could not fetch contacts" });
    }
};

const nodemailer = require("nodemailer");

const addContact = async (req, res) => {
    try {
        const { name, phone, email } = req.body;
        if (!name || !phone) return res.status(400).json({ message: "Name and phone are required" });

        const user = await User.findOne({ clerkId: req.user.clerkId });
        if (!user) return res.status(404).json({ message: "User not found in DB" });

        user.emergencyContacts.push({ name, phone, email: email || "" });
        await user.save();
        const newContact = user.emergencyContacts[user.emergencyContacts.length - 1];

        // Send Email Notification to the Trusted Contact
        if (email && process.env.EMAIL_USER) {
            try {
                const transporter = nodemailer.createTransport({
                    service: "gmail",
                    auth: {
                        user: process.env.EMAIL_USER,
                        pass: process.env.EMAIL_PASS
                    }
                });
                transporter.sendMail({
                    from: `"TripGuard" <${process.env.EMAIL_USER}>`,
                    to: email,
                    subject: `You've been added as a Trusted Contact by ${user.name}`,
                    html: `
                        <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #f3f4f6; text-align: center;">
                            <div style="max-width: 500px; margin: 0 auto; background: #fff; padding: 25px; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.1);">
                                <h1 style="color: #ef4444;">🛡️ TripGuard</h1>
                                <p style="font-size: 16px; color: #374151;">Hello <b>${name}</b>,</p>
                                <p style="font-size: 16px; color: #374151;"><b>${user.name}</b> has just added you as a trusted emergency contact on the TripGuard App.</p>
                                <p style="color: #6b7280; font-size: 14px;">If they ever trigger an SOS alert, you will receive an automatic email and SMS with their live location and incident details.</p>
                                <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 25px 0;">
                                <p style="color: #9ca3af; font-size: 12px;">This is an automated notification. You do not need to take any action right now.</p>
                            </div>
                        </div>
                    `
                }).catch(err => console.log("Failed to send welcome email:", err.message));
            } catch (err) { }
        }

        res.status(201).json(newContact);
    } catch (error) {
        res.status(500).json({ message: "Could not add contact" });
    }
};

const updateContact = async (req, res) => {
    try {
        const { name, phone, email } = req.body;
        const user = await User.findOne({ clerkId: req.user.clerkId });

        const contact = user.emergencyContacts.id(req.params.id);
        if (!contact) {
            return res.status(404).json({ message: "Contact not found" });
        }

        const oldEmail = contact.email;
        if (name) contact.name = name;
        if (phone) contact.phone = phone;
        if (email !== undefined) contact.email = email;

        await user.save();

        // If they updated the contact and gave them a new email, send a notification!
        if (email && email !== oldEmail && process.env.EMAIL_USER) {
            try {
                const transporter = nodemailer.createTransport({
                    service: "gmail",
                    auth: {
                        user: process.env.EMAIL_USER,
                        pass: process.env.EMAIL_PASS
                    }
                });
                transporter.sendMail({
                    from: `"TripGuard" <${process.env.EMAIL_USER}>`,
                    to: email,
                    subject: `You've been assigned as an Emergency Contact by ${user.name}`,
                    html: `
                        <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #f3f4f6; text-align: center;">
                            <div style="max-width: 500px; margin: 0 auto; background: #fff; padding: 25px; border-radius: 12px;">
                                <h1 style="color: #ef4444;">🛡️ TripGuard</h1>
                                <p>Hello <b>${name || contact.name}</b>,</p>
                                <p><b>${user.name}</b> has updated their emergency contact list and verified you as a Trusted Contact!</p>
                            </div>
                        </div>
                    `
                }).catch(() => { });
            } catch (err) { }
        }

        res.json(contact);
    } catch (error) {
        res.status(500).json({ message: "Could not update contact" });
    }
};

const deleteContact = async (req, res) => {
    try {
        const user = await User.findOne({ clerkId: req.user.clerkId });

        const contact = user.emergencyContacts.id(req.params.id);
        if (!contact) {
            return res.status(404).json({ message: "Contact not found" });
        }

        contact.deleteOne();
        await user.save();
        res.json({ message: "Contact deleted" });
    } catch (error) {
        res.status(500).json({ message: "Could not delete contact" });
    }
};

module.exports = { getContacts, addContact, updateContact, deleteContact };
