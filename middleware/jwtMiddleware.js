const jwt = require("jsonwebtoken");
const users = require("../model/userModel");

const JWT_SECRET = process.env.secretKey || "loancare_secret_key_2026";

const jwtMiddleware = async (req, res, next) => {
    try {
        const authHeader =
            req.headers["authorization"] ||
            req.headers["Authorization"] ||
            req.headers["token"] ||
            req.headers["x-access-token"] ||
            req.query?.token;

        let token = null;
        if (authHeader) {
            token = authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : authHeader;
            if (token) {
                token = token.replace(/^["']|["']$/g, "").trim();
            }
        }

        if (!token || token === "null" || token === "undefined") {
            return res.status(401).json("Authorization header missing. Please login.");
        }

        const jwtResponse = jwt.verify(token, JWT_SECRET);
        req.payload = jwtResponse.userMail || jwtResponse.userId;

        const existingUser = await users.findOne({
            $or: [
                { email: req.payload },
                { email: (req.payload || "").toLowerCase() }
            ]
        });

        if (!existingUser) {
            return res.status(401).json("User account not found. Please login again.");
        }

        if (existingUser.status === "blocked" || existingUser.status === "inactive") {
            return res.status(403).json("Account is disabled or blocked. Contact Admin.");
        }

        req.userId = existingUser._id;
        req.user = existingUser;
        next();
    } catch (error) {
        console.error("JWT verification error:", error.message || error);
        return res.status(401).json("Authorization failed. Please login again.");
    }
};

module.exports = jwtMiddleware;
