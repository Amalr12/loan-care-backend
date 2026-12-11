const mongoose = require("mongoose");

const followUpNoteSchema = new mongoose.Schema({
    note: { type: String, required: true },
    addedBy: { type: String, default: "" },
    role: { type: String, default: "staff" },
    nextFollowUpDate: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now }
});

const loanApplicationSchema = new mongoose.Schema(
    {
        applicationNumber: {
            type: String,
            required: true,
            unique: true
        },
        leadId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "leads",
            required: true
        },
        employeeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "users",
            required: true
        },
        bankId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "banks",
            required: true
        },
        schemeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "loanSchemes",
            required: true
        },
        requestedAmount: {
            type: Number,
            required: true
        },
        sanctionedAmount: {
            type: Number,
            default: 0
        },
        tenureMonths: {
            type: Number,
            default: 36
        },
        interestRate: {
            type: Number,
            default: 0
        },
        stage: {
            type: String,
            enum: [
                "Document Collection",
                "Bank Submitted",
                "Under Review",
                "Credit Check",
                "Approved",
                "Disbursed",
                "Rejected",
                "Closed"
            ],
            default: "Document Collection"
        },
        bankReferenceNo: {
            type: String,
            default: ""
        },
        disbursementDate: {
            type: Date,
            default: null
        },
        disbursementRef: {
            type: String,
            default: ""
        },
        closureReason: {
            type: String,
            default: ""
        },
        remarks: {
            type: String,
            default: ""
        },
        followUps: {
            type: [followUpNoteSchema],
            default: []
        }
    },
    { timestamps: true }
);

const loanApplications = mongoose.model("loanApplications", loanApplicationSchema);
module.exports = loanApplications;
