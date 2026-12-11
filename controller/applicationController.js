const loanApplications = require("../model/loanApplicationModel");
const leads = require("../model/leadModel");
const loanSchemes = require("../model/loanSchemeModel");

// Create loan application (Staff or Admin)
exports.createApplicationController = async (req, res) => {
    try {
        const { leadId, bankId, schemeId, requestedAmount, tenureMonths, remarks, bankReferenceNo } = req.body;

        if (!leadId || !bankId || !schemeId || !requestedAmount) {
            return res.status(400).json("Lead, Bank, Loan Scheme, and Requested Amount are required.");
        }

        const lead = await leads.findById(leadId);
        if (!lead) return res.status(404).json("Customer lead not found.");

        const scheme = await loanSchemes.findById(schemeId);
        if (!scheme) return res.status(404).json("Loan scheme not found.");

        const appNum = `LN-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

        const newApp = new loanApplications({
            applicationNumber: appNum,
            leadId,
            employeeId: lead.assignedTo || req.userId,
            bankId,
            schemeId,
            requestedAmount: Number(requestedAmount),
            tenureMonths: Number(tenureMonths) || scheme.maxTenureMonths || 36,
            interestRate: scheme.interestRate || 0,
            stage: "Document Collection",
            bankReferenceNo: bankReferenceNo || "",
            remarks: remarks || "",
            followUps: remarks
                ? [{ note: remarks, addedBy: req.user.username, role: req.user.role }]
                : []
        });

        await newApp.save();

        lead.status = "Application Submitted";
        lead.interestStatus = "Interested";
        lead.pitchedSchemeId = scheme._id;
        lead.pitchedSchemeName = scheme.schemeName;
        await lead.save();

        const populated = await loanApplications
            .findById(newApp._id)
            .populate("leadId", "name phone email city")
            .populate("employeeId", "username email employeeCode")
            .populate("bankId", "name code")
            .populate("schemeId", "schemeName loanType interestRate");

        res.status(200).json(populated);
    } catch (error) {
        res.status(500).json(error);
    }
};

// Get loan applications (Admin sees all; Staff sees own)
exports.getApplicationsController = async (req, res) => {
    try {
        const isAdmin = req.user.role === "admin" || req.user.email === "admin@gmail.com";
        const { stage, bankId } = req.query;

        const filter = {};
        if (!isAdmin) {
            filter.employeeId = req.userId;
        }
        if (stage && stage !== "All") {
            filter.stage = stage;
        }
        if (bankId) {
            filter.bankId = bankId;
        }

        const apps = await loanApplications
            .find(filter)
            .populate("leadId", "name phone email city loanType")
            .populate("employeeId", "username email employeeCode")
            .populate("bankId", "name code contactPerson contactPhone")
            .populate("schemeId", "schemeName loanType interestRate processingFee")
            .sort({ createdAt: -1 });

        res.status(200).json(apps);
    } catch (error) {
        res.status(500).json(error);
    }
};

// Admin: update loan application stage, approval, disbursement & closure
exports.updateApplicationStageController = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            stage,
            sanctionedAmount,
            tenureMonths,
            interestRate,
            bankReferenceNo,
            disbursementDate,
            disbursementRef,
            closureReason,
            remarks
        } = req.body;

        const app = await loanApplications.findById(id);
        if (!app) return res.status(404).json("Loan application not found.");

        if (stage) app.stage = stage;
        if (sanctionedAmount !== undefined) app.sanctionedAmount = Number(sanctionedAmount) || 0;
        if (tenureMonths !== undefined) app.tenureMonths = Number(tenureMonths) || app.tenureMonths;
        if (interestRate !== undefined) app.interestRate = Number(interestRate) || app.interestRate;
        if (bankReferenceNo !== undefined) app.bankReferenceNo = bankReferenceNo;
        if (disbursementDate) app.disbursementDate = new Date(disbursementDate);
        if (disbursementRef !== undefined) app.disbursementRef = disbursementRef;
        if (closureReason !== undefined) app.closureReason = closureReason;
        if (remarks !== undefined) app.remarks = remarks;

        if (stage) {
            app.followUps.push({
                note: `Stage updated to "${stage}"${remarks ? ` - ${remarks}` : ""}`,
                addedBy: req.user.username,
                role: req.user.role
            });
        }

        await app.save();

        // Sync lead status for terminal / milestone stages
        const leadStageMap = {
            Approved: "Approved",
            Disbursed: "Disbursed",
            Closed: "Closed",
            Rejected: "Closed"
        };
        if (stage && leadStageMap[stage]) {
            await leads.findByIdAndUpdate(app.leadId, { status: leadStageMap[stage] });
        }

        const populated = await loanApplications
            .findById(app._id)
            .populate("leadId", "name phone email city")
            .populate("employeeId", "username email employeeCode")
            .populate("bankId", "name code")
            .populate("schemeId", "schemeName loanType interestRate");

        res.status(200).json(populated);
    } catch (error) {
        res.status(500).json(error);
    }
};

// Staff/Admin: add application follow-up note
exports.addApplicationFollowUpController = async (req, res) => {
    try {
        const { id } = req.params;
        const { note, nextFollowUpDate } = req.body;
        if (!note) return res.status(400).json("Follow-up note is required.");

        const app = await loanApplications.findById(id);
        if (!app) return res.status(404).json("Loan application not found.");

        app.followUps.push({
            note,
            addedBy: req.user.username,
            role: req.user.role,
            nextFollowUpDate: nextFollowUpDate ? new Date(nextFollowUpDate) : null
        });
        await app.save();

        const populated = await loanApplications
            .findById(app._id)
            .populate("leadId", "name phone email city")
            .populate("employeeId", "username email employeeCode")
            .populate("bankId", "name code")
            .populate("schemeId", "schemeName loanType interestRate");

        res.status(200).json(populated);
    } catch (error) {
        res.status(500).json(error);
    }
};
