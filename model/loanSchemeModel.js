const mongoose = require("mongoose");

const loanSchemeSchema = new mongoose.Schema(
    {
        bankId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "banks",
            required: true
        },
        bankName: {
            type: String,
            default: ""
        },
        schemeName: {
            type: String,
            required: true,
            trim: true
        },
        loanType: {
            type: String,
            enum: [
                "Personal Loan",
                "Home Loan",
                "Business Loan",
                "Car Loan",
                "Education Loan",
                "Gold Loan",
                "Loan Against Property"
            ],
            default: "Personal Loan"
        },
        interestRate: {
            type: Number,
            required: true
        },
        processingFee: {
            type: String,
            default: "1%"
        },
        minAmount: {
            type: Number,
            default: 50000
        },
        maxAmount: {
            type: Number,
            default: 5000000
        },
        maxTenureMonths: {
            type: Number,
            default: 60
        },
        requiredDocs: {
            type: [String],
            default: ["PAN Card", "Aadhaar Card", "Bank Statement", "Salary Slip"]
        },
        description: {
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

const loanSchemes = mongoose.model("loanSchemes", loanSchemeSchema);
module.exports = loanSchemes;
