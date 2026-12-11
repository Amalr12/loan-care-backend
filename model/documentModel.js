const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema(
    {
        leadId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "leads",
            required: true
        },
        applicationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "loanApplications",
            default: null
        },
        uploadedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "users",
            required: true
        },
        docType: {
            type: String,
            required: true,
            trim: true
        },
        fileName: {
            type: String,
            required: true
        },
        filePath: {
            type: String,
            required: true
        },
        fileSize: {
            type: Number,
            default: 0
        },
        verificationStatus: {
            type: String,
            enum: ["Pending", "Verified", "Rejected"],
            default: "Pending"
        },
        verificationRemarks: {
            type: String,
            default: ""
        },
        verifiedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "users",
            default: null
        },
        verifiedAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

const customerDocuments = mongoose.model("customerDocuments", documentSchema);
module.exports = customerDocuments;
