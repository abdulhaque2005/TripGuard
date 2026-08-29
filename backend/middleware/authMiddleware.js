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
        // Verify the Clerk session token
        const payload = await verifyToken(token, {
            secretKey: process.env.CLERK_SECRET_KEY,
        });

        const userId = payload.sub;

        if (!userId) {
            return res.status(401).json({ message: "Not authorized, invalid token" });
        }

        // Get the full user from Clerk
        const clerkUser = await clerk.users.getUser(userId);

        const name = `${clerkUser.firstName || ""} ${clerkUser.lastName || ""}`.trim() || "User";
        const email = clerkUser.emailAddresses?.[0]?.emailAddress || "";

        // Find or create the user in MongoDB (for contacts, avatar, etc.)
        let dbUser = await User.findOne({ clerkId: userId });
        if (!dbUser) {
            dbUser = await User.create({
                clerkId: userId,
                name,
                email,
                avatar: clerkUser.imageUrl || "",
            });
        }

        // Build req.user combining Clerk + MongoDB data
        req.user = {
            _id: userId,          // Clerk ID used as userId across trips/incidents
            mongoId: dbUser._id,  // MongoDB ObjectId for User model queries
            clerkId: userId,
            name: dbUser.name,
            email: dbUser.email,
            avatar: dbUser.avatar,
        };

        next();
    } catch (error) {
        console.error("Auth middleware error:", error.message);
        return res.status(401).json({ message: "Not authorized, invalid token" });
    }
};

module.exports = protect;
