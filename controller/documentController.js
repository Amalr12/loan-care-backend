const customerDocuments = require("../model/documentModel");
const leads = require("../model/leadModel");

// Staff/Admin: upload customer document
exports.uploadDocumentController = async (req, res) => {
    try {
        const { leadId, applicationId, docType } = req.body;
        if (!leadId || !docType) {
            return res.status(400).json("Customer lead and document type are required.");
        }
        if (!req.file) {
            return res.status(400).json("Please select a file to upload.");
        }

        const lead = await leads.findById(leadId);
        if (!lead) return res.status(404).json("Lead not found");

        const newDoc = new customerDocuments({
            leadId,
            applicationId: applicationId || null,
            uploadedBy: req.userId,
            docType,
            fileName: req.file.originalname,
            filePath: `/uploads/${req.file.filename}`,
            fileSize: req.file.size || 0,
            verificationStatus: "Pending"
        });

        await newDoc.save();

        // Update lead status if still Interested/New
        if (["New", "Called", "Interested", "Follow-Up"].includes(lead.status)) {
            lead.status = "Documents Pending";
            await lead.save();
        }

        const populated = await customerDocuments
            .findById(newDoc._id)
            .populate("leadId", "name phone email loanType")
            .populate("uploadedBy", "username email");

        res.status(200).json(populated);
    } catch (error) {
        res.status(500).json(error);
    }
};

// Admin or Staff: list documents
exports.getDocumentsController = async (req, res) => {
    try {
        const isAdmin = req.user.role === "admin" || req.user.email === "admin@gmail.com";
        const { leadId, verificationStatus } = req.query;

        const filter = {};
        if (leadId) filter.leadId = leadId;
        if (verificationStatus && verificationStatus !== "All") {
            filter.verificationStatus = verificationStatus;
        }

        if (!isAdmin) {
            const myLeads = await leads.find({ assignedTo: req.userId }).select("_id");
            const myLeadIds = myLeads.map((l) => l._id);
            filter.$or = [{ uploadedBy: req.userId }, { leadId: { $in: myLeadIds } }];
        }

        const docs = await customerDocuments
            .find(filter)
            .populate("leadId", "name phone email city loanType")
            .populate("uploadedBy", "username email")
            .populate("verifiedBy", "username email")
            .sort({ createdAt: -1 });

        res.status(200).json(docs);
    } catch (error) {
        res.status(500).json(error);
    }
};

// Admin: verify or reject document
exports.verifyDocumentController = async (req, res) => {
    try {
        const { id } = req.params;
        const { verificationStatus, verificationRemarks } = req.body;

        if (!["Verified", "Rejected", "Pending"].includes(verificationStatus)) {
            return res.status(400).json("Invalid verification status.");
        }

        const updated = await customerDocuments
            .findByIdAndUpdate(
                id,
                {
                    verificationStatus,
                    verificationRemarks: verificationRemarks || "",
                    verifiedBy: req.userId,
                    verifiedAt: new Date()
                },
                { new: true }
            )
            .populate("leadId", "name phone email loanType")
            .populate("uploadedBy", "username email")
            .populate("verifiedBy", "username email");

        if (!updated) return res.status(404).json("Document not found");
        res.status(200).json(updated);
    } catch (error) {
        res.status(500).json(error);
    }
};

// Delete document
exports.deleteDocumentController = async (req, res) => {
    try {
        const { id } = req.params;
        const deleted = await customerDocuments.findByIdAndDelete(id);
        if (!deleted) return res.status(404).json("Document not found");
        res.status(200).json({ message: "Document deleted successfully" });
    } catch (error) {
        res.status(500).json(error);
    }
};
