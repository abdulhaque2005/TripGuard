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

const addContact = async (req, res) => {
    try {
        const { name, phone, email } = req.body;
        if (!name || !phone) return res.status(400).json({ message: "Name and phone are required" });

        const user = await User.findOne({ clerkId: req.user.clerkId });
        if (!user) return res.status(404).json({ message: "User not found in DB" });

        user.emergencyContacts.push({ name, phone, email: email || "" });
        await user.save();
        const newContact = user.emergencyContacts[user.emergencyContacts.length - 1];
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

        if (name) contact.name = name;
        if (phone) contact.phone = phone;
        if (email !== undefined) contact.email = email;

        await user.save();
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
