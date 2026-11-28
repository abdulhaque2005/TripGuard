const jwt = require("jsonwebtoken");
const { verifyToken, createClerkClient } = require("@clerk/express");
const User = require("../models/User");

const JWT_SECRET = process.env.JWT_SECRET || "tripguard_super_secret_key_2026";
let clerk = null;
if (process.env.CLERK_SECRET_KEY) {
    clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
}

const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
        token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
        return res.status(401).json({ message: "Not authorized, no token provided" });
    }

    // 1. First, check if it's our custom manual JWT token
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        if (decoded && (decoded.userId || decoded.clerkId)) {
            const query = decoded.userId
                ? { _id: decoded.userId }
                : { clerkId: decoded.clerkId };

            const dbUser = await User.findOne(query);
            if (dbUser) {
                req.user = {
                    _id: dbUser.clerkId || dbUser._id.toString(),
                    mongoId: dbUser._id,
                    clerkId: dbUser.clerkId || dbUser._id.toString(),
                    name: dbUser.name,
                    email: dbUser.email,
                    avatar: dbUser.avatar,
                    uniqueCode: dbUser.uniqueCode,
                };
                return next();
            }
        }
    } catch (jwtErr) {
        // Not a valid custom JWT token; fall through to Clerk verification
    }

    // 2. Fall back to Clerk verification (for Google OAuth via Clerk)
    try {
        if (!process.env.CLERK_SECRET_KEY) {
            return res.status(401).json({ message: "Not authorized, invalid token" });
        }

        const payload = await verifyToken(token, {
            secretKey: process.env.CLERK_SECRET_KEY,
        });

        const userId = payload?.sub;
        if (!userId) {
            return res.status(401).json({ message: "Not authorized, invalid token" });
        }

        let clerkUser = null;
        if (clerk) {
            try {
                clerkUser = await clerk.users.getUser(userId);
            } catch (err) {
                console.error("Clerk fetch user error:", err.message);
            }
        }

        const name = clerkUser
            ? `${clerkUser.firstName || ""} ${clerkUser.lastName || ""}`.trim() || "User"
            : "User";
        const email = clerkUser?.emailAddresses?.[0]?.emailAddress || `${userId}@tripguard.app`;

        let dbUser = await User.findOne({ clerkId: userId });
        if (!dbUser) {
            try {
                dbUser = await User.create({
                    clerkId: userId,
                    name,
                    email,
                    avatar: clerkUser?.imageUrl || "",
                    uniqueCode: Math.random().toString(36).substring(2, 10).toUpperCase(),
                });
            } catch (createErr) {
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

        return next();
    } catch (clerkErr) {
        console.error("Auth middleware error:", clerkErr.message);
        return res.status(401).json({ message: "Not authorized, invalid token" });
    }
};

module.exports = protect;
