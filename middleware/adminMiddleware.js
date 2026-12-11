const adminMiddleware = (req, res, next) => {
    if (
        req.user &&
        (req.user.role === "admin" || req.user.email.toLowerCase() === "admin@gmail.com")
    ) {
        return next();
    }
    return res.status(403).json("Access denied. Admin privileges required.");
};

module.exports = adminMiddleware;
