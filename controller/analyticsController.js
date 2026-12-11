const users = require("../model/userModel");
const leads = require("../model/leadModel");
const callLogs = require("../model/callLogModel");
const customerDocuments = require("../model/documentModel");
const banks = require("../model/bankModel");
const loanSchemes = require("../model/loanSchemeModel");
const loanApplications = require("../model/loanApplicationModel");

const getDateStr = (offsetDays = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
};

// Admin: full dashboard, target tracking, & analytics
exports.getAdminAnalyticsController = async (req, res) => {
    try {
        const selectedDate = req.query.date || getDateStr(0);

        const [
            allStaff,
            allLeads,
            dateCalls,
            allCallsCount,
            allDocs,
            allApps,
            allBanks,
            allSchemes
        ] = await Promise.all([
            users.find({ role: "staff" }).select("-password").sort({ username: 1 }),
            leads.find().lean(),
            callLogs.find({ callDateStr: selectedDate }).lean(),
            callLogs.countDocuments(),
            customerDocuments.find().lean(),
            loanApplications
                .find()
                .populate("bankId", "name")
                .populate("schemeId", "schemeName loanType")
                .lean(),
            banks.find().lean(),
            loanSchemes.find().lean()
        ]);

        const totalLeads = allLeads.length;
        const assignedLeads = allLeads.filter((l) => l.assignedTo).length;
        const unassignedLeads = totalLeads - assignedLeads;
        const interestedLeads = allLeads.filter((l) => l.interestStatus === "Interested").length;
        const notInterestedLeads = allLeads.filter((l) => l.interestStatus === "Not Interested").length;
        const pendingFollowUps = allLeads.filter((l) => l.nextFollowUpDate && !l.followUpCompleted).length;

        const pendingDocs = allDocs.filter((d) => d.verificationStatus === "Pending").length;
        const verifiedDocs = allDocs.filter((d) => d.verificationStatus === "Verified").length;
        const rejectedDocs = allDocs.filter((d) => d.verificationStatus === "Rejected").length;

        const approvedApps = allApps.filter((a) => a.stage === "Approved").length;
        const disbursedApps = allApps.filter((a) => a.stage === "Disbursed");
        const disbursedAmount = disbursedApps.reduce(
            (sum, app) => sum + (Number(app.sanctionedAmount) || Number(app.requestedAmount) || 0),
            0
        );

        const activeStaff = allStaff.filter((s) => s.status === "active");
        const totalDailyTarget = activeStaff.reduce((sum, s) => sum + (Number(s.dailyCallTarget) || 100), 0);

        // Employee-wise performance breakdown for selectedDate
        const employeePerformance = allStaff.map((emp) => {
            const empIdStr = String(emp._id);
            const empCallsToday = dateCalls.filter((c) => String(c.employeeId) === empIdStr);
            const empLeads = allLeads.filter((l) => String(l.assignedTo) === empIdStr);
            const empApps = allApps.filter((a) => String(a.employeeId) === empIdStr);
            const empDisbursed = empApps.filter((a) => a.stage === "Disbursed");
            const target = Number(emp.dailyCallTarget) || 100;

            return {
                _id: emp._id,
                username: emp.username,
                email: emp.email,
                employeeCode: emp.employeeCode,
                status: emp.status,
                department: emp.department,
                dailyCallTarget: target,
                callsToday: empCallsToday.length,
                targetPercent: Math.min(100, Math.round((empCallsToday.length / target) * 100)),
                interestedToday: empCallsToday.filter((c) => c.callStatus === "Connected - Interested").length,
                assignedLeadsCount: empLeads.length,
                totalInterestedLeads: empLeads.filter((l) => l.interestStatus === "Interested").length,
                applicationsCount: empApps.length,
                disbursedCount: empDisbursed.length,
                disbursedVolume: empDisbursed.reduce(
                    (sum, a) => sum + (Number(a.sanctionedAmount) || Number(a.requestedAmount) || 0),
                    0
                )
            };
        });

        // Bank performance breakdown
        const bankPerformance = allBanks.map((bank) => {
            const bankIdStr = String(bank._id);
            const bankApps = allApps.filter((a) => String(a.bankId?._id || a.bankId) === bankIdStr);
            const bankDisbursed = bankApps.filter((a) => a.stage === "Disbursed");
            return {
                _id: bank._id,
                name: bank.name,
                code: bank.code,
                schemesCount: allSchemes.filter((s) => String(s.bankId) === bankIdStr).length,
                applicationsCount: bankApps.length,
                approvedCount: bankApps.filter((a) => ["Approved", "Disbursed"].includes(a.stage)).length,
                disbursedCount: bankDisbursed.length,
                disbursedAmount: bankDisbursed.reduce(
                    (sum, a) => sum + (Number(a.sanctionedAmount) || Number(a.requestedAmount) || 0),
                    0
                )
            };
        });

        // 7-day call trend
        const last7Days = [];
        for (let i = 6; i >= 0; i--) {
            const dStr = getDateStr(-i);
            const count = await callLogs.countDocuments({ callDateStr: dStr });
            last7Days.push({ date: dStr, calls: count });
        }

        res.status(200).json({
            selectedDate,
            summary: {
                totalEmployees: allStaff.length,
                activeEmployees: activeStaff.length,
                totalLeads,
                assignedLeads,
                unassignedLeads,
                interestedLeads,
                notInterestedLeads,
                pendingFollowUps,
                callsToday: dateCalls.length,
                totalDailyTarget,
                allTimeCalls: allCallsCount,
                pendingDocs,
                verifiedDocs,
                rejectedDocs,
                totalApplications: allApps.length,
                approvedApps,
                disbursedCount: disbursedApps.length,
                disbursedAmount,
                totalBanks: allBanks.length,
                totalSchemes: allSchemes.length
            },
            employeePerformance,
            bankPerformance,
            last7Days
        });
    } catch (error) {
        res.status(500).json(error);
    }
};

// Staff: personal performance & daily target summary
exports.getStaffPerformanceController = async (req, res) => {
    try {
        const todayStr = getDateStr(0);
        const empId = req.userId;

        const [myLeads, todayCalls, allMyCalls, myDocs, myApps] = await Promise.all([
            leads.find({ assignedTo: empId }).lean(),
            callLogs.find({ employeeId: empId, callDateStr: todayStr }).lean(),
            callLogs.find({ employeeId: empId }).lean(),
            customerDocuments.find({ uploadedBy: empId }).lean(),
            loanApplications.find({ employeeId: empId }).lean()
        ]);

        const dailyTarget = Number(req.user.dailyCallTarget) || 100;
        const callsCompletedToday = todayCalls.length;
        const remainingCalls = Math.max(0, dailyTarget - callsCompletedToday);

        const last7Days = [];
        for (let i = 6; i >= 0; i--) {
            const dStr = getDateStr(-i);
            const dayCalls = allMyCalls.filter((c) => c.callDateStr === dStr);
            last7Days.push({
                date: dStr,
                calls: dayCalls.length,
                interested: dayCalls.filter((c) => c.callStatus === "Connected - Interested").length
            });
        }

        const disbursedApps = myApps.filter((a) => a.stage === "Disbursed");
        const disbursedAmount = disbursedApps.reduce(
            (sum, a) => sum + (Number(a.sanctionedAmount) || Number(a.requestedAmount) || 0),
            0
        );

        res.status(200).json({
            dailyTarget,
            callsCompletedToday,
            remainingCalls,
            targetPercent: Math.min(100, Math.round((callsCompletedToday / dailyTarget) * 100)),
            totalLeadsAssigned: myLeads.length,
            newLeads: myLeads.filter((l) => l.status === "New").length,
            interestedLeads: myLeads.filter((l) => l.interestStatus === "Interested").length,
            notInterestedLeads: myLeads.filter((l) => l.interestStatus === "Not Interested").length,
            followUpsPending: myLeads.filter((l) => l.nextFollowUpDate && !l.followUpCompleted).length,
            totalCallsAllTime: allMyCalls.length,
            docsUploaded: myDocs.length,
            docsVerified: myDocs.filter((d) => d.verificationStatus === "Verified").length,
            docsRejected: myDocs.filter((d) => d.verificationStatus === "Rejected").length,
            docsPending: myDocs.filter((d) => d.verificationStatus === "Pending").length,
            applicationsCount: myApps.length,
            approvedCount: myApps.filter((a) => a.stage === "Approved").length,
            disbursedCount: disbursedApps.length,
            disbursedAmount,
            last7Days
        });
    } catch (error) {
        res.status(500).json(error);
    }
};

// Admin: seed sample CRM data (20 employees, 5 banks, 8 schemes, 60 leads)
exports.seedDemoDataController = async (req, res) => {
    try {
        const existingBanks = await banks.countDocuments();
        const existingStaff = await users.countDocuments({ role: "staff" });

        let createdStaffCount = 0;
        if (existingStaff < 5) {
            const staffNames = [
                "Aarav Sharma", "Priya Nair", "Rahul Verma", "Sneha Patel", "Vikram Singh",
                "Ananya Iyer", "Karan Mehta", "Divya Krishnan", "Rohan Das", "Meera Joshi",
                "Arjun Reddy", "Kavya Menon", "Siddharth Rao", "Neha Kapoor", "Aditya Gupta",
                "Pooja Kulkarni", "Nikhil Bose", "Ritu Agarwal", "Manish Tiwari", "Swati Deshmukh"
            ];

            for (let i = 0; i < staffNames.length; i++) {
                const email = `staff${i + 1}@loancare.com`;
                const exists = await users.findOne({ email });
                if (!exists) {
                    await users.create({
                        username: staffNames[i],
                        email,
                        password: "staff123",
                        phone: `9800000${String(100 + i)}`,
                        role: "staff",
                        status: "active",
                        department: i % 2 === 0 ? "Retail Loans" : "Business & Home Loans",
                        employeeCode: `EMP-${101 + i}`,
                        dailyCallTarget: 100
                    });
                    createdStaffCount++;
                }
            }
        }

        let createdBanksCount = 0;
        let createdSchemesCount = 0;
        if (existingBanks === 0) {
            const bankSeed = [
                { name: "HDFC Bank", code: "HDFC", contactPerson: "Rajesh Khanna", contactPhone: "9820112233", branch: "MG Road" },
                { name: "ICICI Bank", code: "ICICI", contactPerson: "Sunita Rao", contactPhone: "9820445566", branch: "Bandra West" },
                { name: "State Bank of India", code: "SBI", contactPerson: "Anil Kumar", contactPhone: "9820778899", branch: "Nariman Point" },
                { name: "Axis Bank", code: "AXIS", contactPerson: "Deepa Shah", contactPhone: "9820990011", branch: "Koramangala" },
                { name: "Kotak Mahindra Bank", code: "KOTAK", contactPerson: "Vivek Malhotra", contactPhone: "9820334455", branch: "Indiranagar" }
            ];

            const insertedBanks = await banks.insertMany(bankSeed);
            createdBanksCount = insertedBanks.length;

            const schemeSeed = [
                { bankId: insertedBanks[0]._id, bankName: "HDFC Bank", schemeName: "HDFC Xpress Personal Loan", loanType: "Personal Loan", interestRate: 10.75, processingFee: "1.5%", minAmount: 100000, maxAmount: 4000000, maxTenureMonths: 60 },
                { bankId: insertedBanks[0]._id, bankName: "HDFC Bank", schemeName: "HDFC Reach Home Loan", loanType: "Home Loan", interestRate: 8.65, processingFee: "0.5%", minAmount: 500000, maxAmount: 25000000, maxTenureMonths: 240 },
                { bankId: insertedBanks[1]._id, bankName: "ICICI Bank", schemeName: "ICICI Instant Personal Loan", loanType: "Personal Loan", interestRate: 10.85, processingFee: "1.25%", minAmount: 50000, maxAmount: 3500000, maxTenureMonths: 60 },
                { bankId: insertedBanks[1]._id, bankName: "ICICI Bank", schemeName: "ICICI SME Business Growth", loanType: "Business Loan", interestRate: 13.5, processingFee: "2%", minAmount: 300000, maxAmount: 10000000, maxTenureMonths: 48 },
                { bankId: insertedBanks[2]._id, bankName: "State Bank of India", schemeName: "SBI Regular Home Loan", loanType: "Home Loan", interestRate: 8.4, processingFee: "0.35%", minAmount: 500000, maxAmount: 30000000, maxTenureMonths: 360 },
                { bankId: insertedBanks[2]._id, bankName: "State Bank of India", schemeName: "SBI Scholar Education Loan", loanType: "Education Loan", interestRate: 8.15, processingFee: "0%", minAmount: 100000, maxAmount: 7500000, maxTenureMonths: 180 },
                { bankId: insertedBanks[3]._id, bankName: "Axis Bank", schemeName: "Axis Drive Auto Loan", loanType: "Car Loan", interestRate: 9.1, processingFee: "1%", minAmount: 150000, maxAmount: 5000000, maxTenureMonths: 84 },
                { bankId: insertedBanks[4]._id, bankName: "Kotak Mahindra Bank", schemeName: "Kotak Business Power Loan", loanType: "Business Loan", interestRate: 14.0, processingFee: "1.75%", minAmount: 200000, maxAmount: 7500000, maxTenureMonths: 48 }
            ];
            const insertedSchemes = await loanSchemes.insertMany(schemeSeed);
            createdSchemesCount = insertedSchemes.length;
        }

        let createdLeadsCount = 0;
        const existingLeads = await leads.countDocuments();
        if (existingLeads < 10) {
            const cities = ["Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Kochi", "Ahmedabad"];
            const loanTypes = ["Personal Loan", "Home Loan", "Business Loan", "Car Loan", "Education Loan"];
            const firstNames = ["Suresh", "Ramesh", "Kavita", "Anjali", "Prakash", "Nandini", "Deepak", "Lakshmi", "Harish", "Snehal"];
            const lastNames = ["Kumar", "Nair", "Patil", "Sharma", "Verma", "Reddy", "Jain", "Iyer", "Desai", "Menon"];

            const demoLeads = [];
            for (let i = 0; i < 40; i++) {
                demoLeads.push({
                    name: `${firstNames[i % firstNames.length]} ${lastNames[(i * 3) % lastNames.length]}`,
                    phone: `97${String(10000000 + i * 137)}`,
                    email: `customer${i + 1}@example.com`,
                    city: cities[i % cities.length],
                    loanType: loanTypes[i % loanTypes.length],
                    requestedAmount: (i % 5 + 2) * 250000,
                    monthlyIncome: (i % 4 + 3) * 20000,
                    employmentType: i % 3 === 0 ? "Self-Employed" : "Salaried",
                    source: "Demo Seed"
                });
            }
            await leads.insertMany(demoLeads);
            createdLeadsCount = demoLeads.length;
        }

        res.status(200).json({
            message: `Demo data ready: +${createdStaffCount} staff, +${createdBanksCount} banks, +${createdSchemesCount} schemes, +${createdLeadsCount} unassigned leads.`
        });
    } catch (error) {
        res.status(500).json(error);
    }
};
