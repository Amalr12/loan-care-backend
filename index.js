// 10 import dotenv module
require("dotenv").config(); // to load environment

// 1. import express
const express = require("express");
const path = require("path");
const fs = require("fs");

// 5. import cors
const cors = require("cors");

// 8. import routes
const routes = require("./router");

// 11 import connection
require("./connection");

// Ensure uploads directory exists (use /tmp on Vercel serverless)
const uploadDir = process.env.VERCEL
    ? path.join("/tmp", "uploads")
    : path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// 2. create server
const loanServer = express();

// 6. use cors to connect with frontend
loanServer.use(cors());

// 7. parse the json data - middleware
loanServer.use(express.json({ limit: "50mb" }));
loanServer.use(express.urlencoded({ extended: true, limit: "50mb" }));

// export uploads statically
loanServer.use("/uploads", express.static(uploadDir));

// 9. tell server to use router
loanServer.use(routes);

// Global error handler for Multer and unexpected errors
loanServer.use((err, req, res, next) => {
    if (err) {
        console.error("Server Global Error Handler:", err.message || err);
        return res.status(400).json({
            success: false,
            message: err.message || "An unexpected error occurred."
        });
    }
    next();
});

// 3. set port
const PORT = process.env.PORT || 5000;

// 4. tell server to listen the port (skip on Vercel serverless)
if (!process.env.VERCEL) {
    loanServer.listen(PORT, () => {
        console.log(`Server Running Successfully at port Number : ${PORT}`);
    });
}

module.exports = loanServer;
