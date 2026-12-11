const banks = require("../model/bankModel");
const loanSchemes = require("../model/loanSchemeModel");

// Banks CRUD
exports.addBankController = async (req, res) => {
    try {
        const { name, code, contactPerson, contactPhone, contactEmail, branch, status } = req.body;
        if (!name) return res.status(400).json("Bank name is required.");

        const newBank = new banks({
            name,
            code: code || "",
            contactPerson: contactPerson || "",
            contactPhone: contactPhone || "",
            contactEmail: contactEmail || "",
            branch: branch || "",
            status: status || "active"
        });
        await newBank.save();
        res.status(200).json(newBank);
    } catch (error) {
        res.status(500).json(error);
    }
};

exports.getBanksController = async (req, res) => {
    try {
        const allBanks = await banks.find().sort({ name: 1 });
        res.status(200).json(allBanks);
    } catch (error) {
        res.status(500).json(error);
    }
};

exports.updateBankController = async (req, res) => {
    try {
        const { id } = req.params;
        const updated = await banks.findByIdAndUpdate(id, req.body, { new: true });
        if (!updated) return res.status(404).json("Bank not found");
        res.status(200).json(updated);
    } catch (error) {
        res.status(500).json(error);
    }
};

exports.deleteBankController = async (req, res) => {
    try {
        const { id } = req.params;
        const deleted = await banks.findByIdAndDelete(id);
        if (!deleted) return res.status(404).json("Bank not found");
        await loanSchemes.deleteMany({ bankId: id });
        res.status(200).json({ message: "Bank and its schemes deleted" });
    } catch (error) {
        res.status(500).json(error);
    }
};

// Loan Schemes CRUD
exports.addSchemeController = async (req, res) => {
    try {
        const {
            bankId,
            schemeName,
            loanType,
            interestRate,
            processingFee,
            minAmount,
            maxAmount,
            maxTenureMonths,
            requiredDocs,
            description,
            status
        } = req.body;

        if (!bankId || !schemeName || interestRate === undefined) {
            return res.status(400).json("Bank, scheme name, and interest rate are required.");
        }

        const bank = await banks.findById(bankId);
        if (!bank) return res.status(404).json("Selected bank not found.");

        const newScheme = new loanSchemes({
            bankId,
            bankName: bank.name,
            schemeName,
            loanType: loanType || "Personal Loan",
            interestRate: Number(interestRate),
            processingFee: processingFee || "1%",
            minAmount: Number(minAmount) || 50000,
            maxAmount: Number(maxAmount) || 5000000,
            maxTenureMonths: Number(maxTenureMonths) || 60,
            requiredDocs: Array.isArray(requiredDocs)
                ? requiredDocs
                : typeof requiredDocs === "string" && requiredDocs.trim()
                ? requiredDocs.split(",").map((d) => d.trim())
                : ["PAN Card", "Aadhaar Card", "Bank Statement", "Salary Slip"],
            description: description || "",
            status: status || "active"
        });

        await newScheme.save();
        const populated = await loanSchemes.findById(newScheme._id).populate("bankId", "name code branch");
        res.status(200).json(populated);
    } catch (error) {
        res.status(500).json(error);
    }
};

exports.getSchemesController = async (req, res) => {
    try {
        const { activeOnly } = req.query;
        const filter = activeOnly === "true" ? { status: "active" } : {};
        const schemes = await loanSchemes
            .find(filter)
            .populate("bankId", "name code contactPerson contactPhone branch status")
            .sort({ createdAt: -1 });
        res.status(200).json(schemes);
    } catch (error) {
        res.status(500).json(error);
    }
};

exports.updateSchemeController = async (req, res) => {
    try {
        const { id } = req.params;
        const payload = { ...req.body };
        if (payload.bankId) {
            const bank = await banks.findById(payload.bankId);
            if (bank) payload.bankName = bank.name;
        }
        if (typeof payload.requiredDocs === "string") {
            payload.requiredDocs = payload.requiredDocs
                .split(",")
                .map((d) => d.trim())
                .filter(Boolean);
        }

        const updated = await loanSchemes
            .findByIdAndUpdate(id, payload, { new: true })
            .populate("bankId", "name code branch");
        if (!updated) return res.status(404).json("Loan scheme not found");
        res.status(200).json(updated);
    } catch (error) {
        res.status(500).json(error);
    }
};

exports.deleteSchemeController = async (req, res) => {
    try {
        const { id } = req.params;
        const deleted = await loanSchemes.findByIdAndDelete(id);
        if (!deleted) return res.status(404).json("Loan scheme not found");
        res.status(200).json({ message: "Loan scheme deleted" });
    } catch (error) {
        res.status(500).json(error);
    }
};
