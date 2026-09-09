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
                const profileImage = user.avatar && user.avatar.startsWith("http")
                    ? user.avatar
                    : `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=ef4444&color=fff&size=100&bold=true`;

                const transporter = nodemailer.createTransport({
                    service: "gmail",
                    auth: {
                        user: process.env.EMAIL_USER,
                        pass: process.env.EMAIL_PASS
                    }
                });
                transporter.sendMail({
                    from: `"TripGuard Activity" <${process.env.EMAIL_USER}>`,
                    to: email,
                    subject: `You've been added as a Trusted Contact for ${user.name}`,
                    html: `
                        <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #f9fafb; text-align: center;">
                            <div style="max-width: 500px; margin: 0 auto; background: #ffffff; padding: 30px; border-radius: 16px; box-shadow: 0 4px 15px rgba(0,0,0,0.05); border: 1px solid #f3f4f6;">
                                <h1 style="color: #ef4444; margin-top: 0; font-size: 24px; letter-spacing: 1px;">🛡️ TripGuard</h1>
                                
                                <div style="margin: 25px 0;">
                                    <img src="${profileImage}" alt="${user.name}" style="width: 80px; height: 80px; border-radius: 50%; border: 3px solid #fca5a5; display: inline-block;" />
                                    <h3 style="color: #1f2937; margin: 10px 0 5px 0; font-size: 20px;">${user.name}</h3>
                                    <p style="color: #6b7280; font-size: 14px; margin: 0;">${user.email}</p>
                                </div>

                                <p style="font-size: 16px; color: #374151; text-align: left;">Hello <b>${name}</b>,</p>
                                <p style="font-size: 15px; color: #374151; text-align: left; line-height: 1.5;">You have been officially added as a <b>Trusted Emergency Contact</b> for <b>${user.name}</b> on the TripGuard App.</p>
                                
                                <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 15px; margin: 20px 0; text-align: left; border-radius: 4px;">
                                    <p style="color: #991b1b; font-size: 14px; margin: 0; line-height: 1.5;">If ${user.name} ever triggers an SOS alert, you will instantly receive an email and SMS containing their <b>live GPS location</b> and any automatically captured evidence.</p>
                                </div>

                                <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 30px 0;">
                                <p style="color: #9ca3af; font-size: 12px; margin: 0;">This is an automated security notification from TripGuard.</p>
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
                const profileImage = user.avatar && user.avatar.startsWith("http")
                    ? user.avatar
                    : `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=ef4444&color=fff&size=100&bold=true`;

                const transporter = nodemailer.createTransport({
                    service: "gmail",
                    auth: {
                        user: process.env.EMAIL_USER,
                        pass: process.env.EMAIL_PASS
                    }
                });
                transporter.sendMail({
                    from: `"TripGuard Activity" <${process.env.EMAIL_USER}>`,
                    to: email,
                    subject: `You've been assigned as an Emergency Contact by ${user.name}`,
                    html: `
                        <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #f9fafb; text-align: center;">
                            <div style="max-width: 500px; margin: 0 auto; background: #ffffff; padding: 30px; border-radius: 16px; border: 1px solid #f3f4f6;">
                                <h1 style="color: #ef4444; margin-top: 0; font-size: 24px;">🛡️ TripGuard</h1>
                                
                                <div style="margin: 25px 0;">
                                    <img src="${profileImage}" alt="${user.name}" style="width: 80px; height: 80px; border-radius: 50%; border: 3px solid #fca5a5; display: inline-block;" />
                                    <h3 style="color: #1f2937; margin: 10px 0 5px 0; font-size: 20px;">${user.name}</h3>
                                    <p style="color: #6b7280; font-size: 14px; margin: 0;">${user.email}</p>
                                </div>

                                <p style="font-size: 16px; color: #374151; text-align: left;">Hello <b>${name || contact.name}</b>,</p>
                                <p style="font-size: 15px; color: #374151; text-align: left; line-height: 1.5;"><b>${user.name}</b> has updated their emergency contact list and officially verified you as a Trusted Contact!</p>
                                <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 30px 0;">
                                <p style="color: #9ca3af; font-size: 12px; margin: 0;">This is an automated notification from TripGuard.</p>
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
