const mongoose = require("mongoose");

const callLogSchema = new mongoose.Schema(
    {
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
        employeeName: {
            type: String,
            default: ""
        },
        leadName: {
            type: String,
            default: ""
        },
        leadPhone: {
            type: String,
            default: ""
        },
        callStatus: {
            type: String,
            enum: [
                "Connected - Interested",
                "Connected - Not Interested",
                "Follow-Up Requested",
                "No Answer",
                "Busy",
                "Switched Off",
                "Wrong Number",
                "Callback Scheduled"
            ],
            required: true
        },
        interestStatus: {
            type: String,
            enum: ["Pending", "Interested", "Not Interested"],
            default: "Pending"
        },
        remarks: {
            type: String,
            default: ""
        },
        durationSeconds: {
            type: Number,
            default: 0
        },
        schemeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "loanSchemes",
            default: null
        },
        schemeName: {
            type: String,
            default: ""
        },
        nextFollowUpDate: {
            type: Date,
            default: null
        },
        callDateStr: {
            type: String,
            required: true
        }
    },
    { timestamps: true }
);

const callLogs = mongoose.model("callLogs", callLogSchema);
module.exports = callLogs;
