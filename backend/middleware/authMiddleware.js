const { verifyToken, createClerkClient } = require("@clerk/express");
const User = require("../models/User");

const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });

const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
        token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
        return res.status(401).json({ message: "Not authorized, no token" });
    }

    try {
        const payload = await verifyToken(token, {
            secretKey: process.env.CLERK_SECRET_KEY,
        });

        const userId = payload.sub;

        if (!userId) {
            return res.status(401).json({ message: "Not authorized, invalid token" });
        }

        const clerkUser = await clerk.users.getUser(userId);

        const name = `${clerkUser.firstName || ""} ${clerkUser.lastName || ""}`.trim() || "User";
        const email = clerkUser.emailAddresses?.[0]?.emailAddress || `${userId}@tripguard.app`;

        let dbUser = await User.findOne({ clerkId: userId });
        if (!dbUser) {
            try {
                dbUser = await User.create({
                    clerkId: userId,
                    name,
                    email,
                    avatar: clerkUser.imageUrl || "",
                    uniqueCode: Math.random().toString(36).substring(2, 10).toUpperCase()
                });
            } catch (createErr) {
                console.error("User creation failed:", createErr);
                // Attempt to fallback if email already exists
                dbUser = await User.findOne({ email });
                if (dbUser) {
                    dbUser.clerkId = userId;
                    if (!dbUser.uniqueCode) {
                        dbUser.uniqueCode = Math.random().toString(36).substring(2, 10).toUpperCase();
                    }
                    await dbUser.save();
                } else {
                    dbUser = { _id: userId, name, email, avatar: "", uniqueCode: "" };
                }
            }
        } else if (!dbUser.uniqueCode) {
            dbUser.uniqueCode = Math.random().toString(36).substring(2, 10).toUpperCase();
            await dbUser.save();
        }

        req.user = {
            _id: userId,
            mongoId: dbUser._id,
            clerkId: userId,
            name: dbUser.name,
            email: dbUser.email,
            avatar: dbUser.avatar,
            uniqueCode: dbUser.uniqueCode,
        };

        next();
    } catch (error) {
        console.error("Auth middleware error:", error.message);
        return res.status(401).json({ message: "Not authorized, invalid token" });
    }
};

module.exports = protect;
