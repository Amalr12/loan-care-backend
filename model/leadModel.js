const mongoose = require("mongoose");

const leadSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        phone: {
            type: String,
            required: true,
            trim: true
        },
        email: {
            type: String,
            default: "",
            trim: true
        },
        city: {
            type: String,
            default: "",
            trim: true
        },
        loanType: {
            type: String,
            default: "Personal Loan"
        },
        requestedAmount: {
            type: Number,
            default: 0
        },
        monthlyIncome: {
            type: Number,
            default: 0
        },
        employmentType: {
            type: String,
            default: "Salaried"
        },
        source: {
            type: String,
            default: "Manual"
        },
        assignedTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "users",
            default: null
        },
        assignedDate: {
            type: Date,
            default: null
        },
        status: {
            type: String,
            enum: [
                "New",
                "Called",
                "Interested",
                "Not Interested",
                "Follow-Up",
                "No Answer",
                "Documents Pending",
                "Application Submitted",
                "Approved",
                "Disbursed",
                "Closed"
            ],
            default: "New"
        },
        interestStatus: {
            type: String,
            enum: ["Pending", "Interested", "Not Interested"],
            default: "Pending"
        },
        notInterestedReason: {
            type: String,
            default: ""
        },
        lastCallAt: {
            type: Date,
            default: null
        },
        lastRemark: {
            type: String,
            default: ""
        },
        nextFollowUpDate: {
            type: Date,
            default: null
        },
        followUpNote: {
            type: String,
            default: ""
        },
        followUpCompleted: {
            type: Boolean,
            default: false
        },
        totalCalls: {
            type: Number,
            default: 0
        },
        pitchedSchemeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "loanSchemes",
            default: null
        },
        pitchedSchemeName: {
            type: String,
            default: ""
        }
    },
    { timestamps: true }
);

const leads = mongoose.model("leads", leadSchema);
module.exports = leads;
