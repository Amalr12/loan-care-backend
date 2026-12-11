const mongoose = require("mongoose");

const bankSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        code: {
            type: String,
            default: "",
            trim: true
        },
        contactPerson: {
            type: String,
            default: ""
        },
        contactPhone: {
            type: String,
            default: ""
        },
        contactEmail: {
            type: String,
            default: ""
        },
        branch: {
            type: String,
            default: ""
        },
        status: {
            type: String,
            enum: ["active", "inactive"],
            default: "active"
        }
    },
    { timestamps: true }
);

const banks = mongoose.model("banks", bankSchema);
module.exports = banks;
