const fs = require("fs");
const leads = require("../model/leadModel");
const users = require("../model/userModel");

// Helper to parse simple CSV text safely (handles quoted commas)
const parseCSVText = (csvText) => {
    const lines = csvText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
    if (lines.length < 2) return [];

    const splitCSVLine = (line) => {
        const result = [];
        let current = "";
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === '"') {
                inQuotes = !inQuotes;
            } else if (ch === "," && !inQuotes) {
                result.push(current.trim());
                current = "";
            } else {
                current += ch;
            }
        }
        result.push(current.trim());
        return result;
    };

    const headers = splitCSVLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, ""));
    const parsedRows = [];

    for (let i = 1; i < lines.length; i++) {
        const cols = splitCSVLine(lines[i]);
        const row = {};
        headers.forEach((header, idx) => {
            row[header] = cols[idx] || "";
        });

        const name = row.name || row.customername || row.fullname || "";
        const phone = row.phone || row.mobile || row.phonenumber || row.contact || "";
        if (!name || !phone) continue;

        parsedRows.push({
            name,
            phone,
            email: row.email || "",
            city: row.city || row.location || "",
            loanType: row.loantype || row.loan || "Personal Loan",
            requestedAmount: Number(row.requestedamount || row.amount || row.loanamount || 0) || 0,
            monthlyIncome: Number(row.monthlyincome || row.income || 0) || 0,
            employmentType: row.employmenttype || row.employment || "Salaried",
            source: row.source || "Bulk Upload"
        });
    }

    return parsedRows;
};

// Admin: add single lead
exports.addLeadController = async (req, res) => {
    try {
        const {
            name,
            phone,
            email,
            city,
            loanType,
            requestedAmount,
            monthlyIncome,
            employmentType,
            source,
            assignedTo
        } = req.body;

        if (!name || !phone) {
            return res.status(400).json("Customer name and phone number are required.");
        }

        const newLead = new leads({
            name,
            phone,
            email: email || "",
            city: city || "",
            loanType: loanType || "Personal Loan",
            requestedAmount: Number(requestedAmount) || 0,
            monthlyIncome: Number(monthlyIncome) || 0,
            employmentType: employmentType || "Salaried",
            source: source || "Manual",
            assignedTo: assignedTo || null,
            assignedDate: assignedTo ? new Date() : null
        });

        await newLead.save();
        const populated = await leads.findById(newLead._id).populate("assignedTo", "username email employeeCode");
        res.status(200).json(populated);
    } catch (error) {
        res.status(500).json(error);
    }
};

// Admin: bulk upload leads (JSON array, CSV text, or uploaded CSV file)
exports.bulkUploadLeadsController = async (req, res) => {
    try {
        let leadList = [];

        if (req.file) {
            const fileContent = fs.readFileSync(req.file.path, "utf8");
            leadList = parseCSVText(fileContent);
            fs.unlink(req.file.path, () => {});
        } else if (req.body.csvText) {
            leadList = parseCSVText(req.body.csvText);
        } else if (Array.isArray(req.body.leads)) {
            leadList = req.body.leads
                .filter((item) => item.name && item.phone)
                .map((item) => ({
                    name: item.name,
                    phone: String(item.phone),
                    email: item.email || "",
                    city: item.city || "",
                    loanType: item.loanType || "Personal Loan",
                    requestedAmount: Number(item.requestedAmount) || 0,
                    monthlyIncome: Number(item.monthlyIncome) || 0,
                    employmentType: item.employmentType || "Salaried",
                    source: item.source || "Bulk Upload"
                }));
        }

        if (leadList.length === 0) {
            return res.status(400).json("No valid leads found. Ensure Name and Phone columns are present.");
        }

        const inserted = await leads.insertMany(leadList);
        res.status(200).json({
            message: `${inserted.length} leads uploaded successfully`,
            count: inserted.length,
            leads: inserted
        });
    } catch (error) {
        res.status(500).json(error);
    }
};

// Admin or Staff: get leads (filtered by role)
exports.getLeadsController = async (req, res) => {
    try {
        const isAdmin = req.user.role === "admin" || req.user.email === "admin@gmail.com";
        const { status, interestStatus, assignedTo, search, unassignedOnly } = req.query;

        const filter = {};
        if (!isAdmin) {
            filter.assignedTo = req.userId;
        } else {
            if (unassignedOnly === "true") {
                filter.assignedTo = null;
            } else if (assignedTo) {
                filter.assignedTo = assignedTo;
            }
        }

        if (status && status !== "All") {
            filter.status = status;
        }
        if (interestStatus && interestStatus !== "All") {
            filter.interestStatus = interestStatus;
        }
        if (search) {
            const regex = new RegExp(search, "i");
            filter.$or = [{ name: regex }, { phone: regex }, { city: regex }, { email: regex }];
        }

        const result = await leads
            .find(filter)
            .populate("assignedTo", "username email employeeCode dailyCallTarget")
            .populate("pitchedSchemeId", "schemeName bankName interestRate")
            .sort({ createdAt: -1 });

        res.status(200).json(result);
    } catch (error) {
        res.status(500).json(error);
    }
};

// Admin or assigned Staff: update lead
exports.updateLeadController = async (req, res) => {
    try {
        const { id } = req.params;
        const lead = await leads.findById(id);
        if (!lead) return res.status(404).json("Lead not found");

        const isAdmin = req.user.role === "admin" || req.user.email === "admin@gmail.com";
        if (!isAdmin && String(lead.assignedTo) !== String(req.userId)) {
            return res.status(403).json("You can only update leads assigned to you.");
        }

        const updated = await leads
            .findByIdAndUpdate(id, req.body, { new: true })
            .populate("assignedTo", "username email employeeCode");
        res.status(200).json(updated);
    } catch (error) {
        res.status(500).json(error);
    }
};

// Admin: delete lead
exports.deleteLeadController = async (req, res) => {
    try {
        const { id } = req.params;
        const deleted = await leads.findByIdAndDelete(id);
        if (!deleted) return res.status(404).json("Lead not found");
        res.status(200).json({ message: "Lead deleted successfully" });
    } catch (error) {
        res.status(500).json(error);
    }
};

// Admin: distribute leads among employees (manual or morning auto-distribute)
exports.distributeLeadsController = async (req, res) => {
    try {
        const { mode, leadIds, employeeId, employeeIds, leadsPerEmployee } = req.body;

        if (mode === "manual") {
            if (!employeeId || !Array.isArray(leadIds) || leadIds.length === 0) {
                return res.status(400).json("Select at least one lead and an employee.");
            }
            const result = await leads.updateMany(
                { _id: { $in: leadIds } },
                { assignedTo: employeeId, assignedDate: new Date() }
            );
            return res.status(200).json({
                message: `${result.modifiedCount} leads assigned successfully.`,
                modifiedCount: result.modifiedCount
            });
        }

        // Auto distribute unassigned leads evenly (or up to leadsPerEmployee) across active staff
        let staffQuery = { role: "staff", status: "active" };
        if (Array.isArray(employeeIds) && employeeIds.length > 0) {
            staffQuery._id = { $in: employeeIds };
        }
        const activeStaff = await users.find(staffQuery).sort({ username: 1 });
        if (activeStaff.length === 0) {
            return res.status(400).json("No active staff employees available for lead distribution.");
        }

        const targetLeadsQuery =
            Array.isArray(leadIds) && leadIds.length > 0
                ? { _id: { $in: leadIds } }
                : { assignedTo: null };

        const unassignedLeads = await leads.find(targetLeadsQuery).sort({ createdAt: 1 });
        if (unassignedLeads.length === 0) {
            return res.status(400).json("No unassigned leads available to distribute.");
        }

        const capPerEmployee = Number(leadsPerEmployee) || 0;
        const assignedCounts = {};
        activeStaff.forEach((emp) => {
            assignedCounts[String(emp._id)] = 0;
        });

        let empIndex = 0;
        let totalAssigned = 0;
        const bulkOps = [];

        for (const lead of unassignedLeads) {
            let attempts = 0;
            while (attempts < activeStaff.length) {
                const candidate = activeStaff[empIndex % activeStaff.length];
                const candidateId = String(candidate._id);
                empIndex++;
                attempts++;

                if (capPerEmployee > 0 && assignedCounts[candidateId] >= capPerEmployee) {
                    continue;
                }

                assignedCounts[candidateId]++;
                totalAssigned++;
                bulkOps.push({
                    updateOne: {
                        filter: { _id: lead._id },
                        update: { assignedTo: candidate._id, assignedDate: new Date() }
                    }
                });
                break;
            }
        }

        if (bulkOps.length > 0) {
            await leads.bulkWrite(bulkOps);
        }

        res.status(200).json({
            message: `${totalAssigned} leads distributed across ${activeStaff.length} employees.`,
            totalAssigned,
            employeeCount: activeStaff.length
        });
    } catch (error) {
        res.status(500).json(error);
    }
};
