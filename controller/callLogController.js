const callLogs = require("../model/callLogModel");
const leads = require("../model/leadModel");

const getTodayDateStr = () => new Date().toISOString().slice(0, 10);

// Staff/Admin: log a call & update lead status + optional follow-up
exports.logCallController = async (req, res) => {
    try {
        const {
            leadId,
            callStatus,
            remarks,
            durationSeconds,
            schemeId,
            schemeName,
            nextFollowUpDate,
            followUpNote,
            notInterestedReason
        } = req.body;

        const lead = await leads.findById(leadId);
        if (!lead) return res.status(404).json("Lead not found");

        const isAdmin = req.user.role === "admin" || req.user.email === "admin@gmail.com";
        if (!isAdmin && String(lead.assignedTo) !== String(req.userId)) {
            return res.status(403).json("You can only log calls for leads assigned to you.");
        }

        // Derive interest & lead status
        let interestStatus = lead.interestStatus;
        let nextLeadStatus = "Called";

        if (callStatus === "Connected - Interested") {
            interestStatus = "Interested";
            nextLeadStatus = "Interested";
        } else if (callStatus === "Connected - Not Interested") {
            interestStatus = "Not Interested";
            nextLeadStatus = "Not Interested";
        } else if (callStatus === "Follow-Up Requested" || callStatus === "Callback Scheduled") {
            nextLeadStatus = "Follow-Up";
        } else if (callStatus === "No Answer" || callStatus === "Busy" || callStatus === "Switched Off") {
            nextLeadStatus = "No Answer";
        }

        // Preserve advanced statuses if already in pipeline
        if (["Documents Pending", "Application Submitted", "Approved", "Disbursed"].includes(lead.status)) {
            nextLeadStatus = lead.status;
        }

        const newCallLog = new callLogs({
            leadId: lead._id,
            employeeId: req.userId,
            employeeName: req.user.username,
            leadName: lead.name,
            leadPhone: lead.phone,
            callStatus,
            interestStatus,
            remarks: remarks || "",
            durationSeconds: Number(durationSeconds) || 0,
            schemeId: schemeId || null,
            schemeName: schemeName || "",
            nextFollowUpDate: nextFollowUpDate ? new Date(nextFollowUpDate) : null,
            callDateStr: getTodayDateStr()
        });

        await newCallLog.save();

        lead.status = nextLeadStatus;
        lead.interestStatus = interestStatus;
        lead.lastCallAt = new Date();
        lead.lastRemark = remarks || callStatus;
        lead.totalCalls = (lead.totalCalls || 0) + 1;

        if (notInterestedReason) {
            lead.notInterestedReason = notInterestedReason;
        }
        if (schemeId) {
            lead.pitchedSchemeId = schemeId;
            lead.pitchedSchemeName = schemeName || "";
        }
        if (nextFollowUpDate) {
            lead.nextFollowUpDate = new Date(nextFollowUpDate);
            lead.followUpNote = followUpNote || remarks || "";
            lead.followUpCompleted = false;
        } else if (lead.nextFollowUpDate && !lead.followUpCompleted) {
            lead.followUpCompleted = true;
        }

        await lead.save();

        res.status(200).json({ callLog: newCallLog, lead });
    } catch (error) {
        res.status(500).json(error);
    }
};

// Get call logs (Admin sees all / filtered; Staff sees own)
exports.getCallLogsController = async (req, res) => {
    try {
        const isAdmin = req.user.role === "admin" || req.user.email === "admin@gmail.com";
        const { employeeId, dateStr, leadId } = req.query;

        const filter = {};
        if (!isAdmin) {
            filter.employeeId = req.userId;
        } else if (employeeId) {
            filter.employeeId = employeeId;
        }

        if (dateStr) {
            filter.callDateStr = dateStr;
        }
        if (leadId) {
            filter.leadId = leadId;
        }

        const logs = await callLogs
            .find(filter)
            .populate("leadId", "name phone city loanType status")
            .populate("employeeId", "username email employeeCode")
            .sort({ createdAt: -1 })
            .limit(250);

        res.status(200).json(logs);
    } catch (error) {
        res.status(500).json(error);
    }
};

// Get scheduled follow-ups
exports.getFollowUpsController = async (req, res) => {
    try {
        const isAdmin = req.user.role === "admin" || req.user.email === "admin@gmail.com";
        const filter = {
            nextFollowUpDate: { $ne: null }
        };
        if (!isAdmin) {
            filter.assignedTo = req.userId;
        }

        const followUps = await leads
            .find(filter)
            .populate("assignedTo", "username email employeeCode")
            .sort({ followUpCompleted: 1, nextFollowUpDate: 1 });

        res.status(200).json(followUps);
    } catch (error) {
        res.status(500).json(error);
    }
};

// Mark follow-up completed
exports.completeFollowUpController = async (req, res) => {
    try {
        const { id } = req.params;
        const lead = await leads.findById(id);
        if (!lead) return res.status(404).json("Lead not found");

        lead.followUpCompleted = true;
        await lead.save();
        res.status(200).json(lead);
    } catch (error) {
        res.status(500).json(error);
    }
};
