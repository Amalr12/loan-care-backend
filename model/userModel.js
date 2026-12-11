// import mongoose
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        username: {
            type: String,
            required: true,
            trim: true
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        password: {
            type: String,
            required: true
        },
        phone: {
            type: String,
            default: ""
        },
        role: {
            type: String,
            enum: ["admin", "staff"],
            default: "staff"
        },
        status: {
            type: String,
            enum: ["active", "inactive", "blocked"],
            default: "active"
        },
        department: {
            type: String,
            default: "Call Centre"
        },
        employeeCode: {
            type: String,
            default: ""
        },
        dailyCallTarget: {
            type: Number,
            default: 100
        },
        bio: {
            type: String,
            default: ""
        },
        profile: {
            type: String,
            default: ""
        }
    },
    { timestamps: true }
);

const users = mongoose.model("users", userSchema);
module.exports = users;
