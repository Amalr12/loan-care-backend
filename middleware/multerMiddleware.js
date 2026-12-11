const multer = require("multer");
const path = require("path");
const fs = require("fs");

const uploadDir = process.env.VERCEL
    ? path.join("/tmp", "uploads")
    : path.join(__dirname, "../uploads");
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, uploadDir);
    },
    filename: (req, file, callback) => {
        const cleanName = file.originalname.replace(/\s+/g, "_");
        callback(null, `${Date.now()}-${cleanName}`);
    }
});

const fileFilter = (req, file, callback) => {
    const allowedExt = [".pdf", ".png", ".jpg", ".jpeg", ".webp", ".doc", ".docx", ".csv"];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExt.includes(ext)) {
        callback(null, true);
    } else {
        callback(new Error("Only PDF, JPG, PNG, WEBP, DOC, DOCX, or CSV files are allowed"), false);
    }
};

const multerConfig = multer({
    storage,
    fileFilter,
    limits: { fileSize: 10 * 1024 * 1024 }
});

module.exports = multerConfig;
