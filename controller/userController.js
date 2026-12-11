const jwt = require("jsonwebtoken");
const users = require("../model/userModel");

const JWT_SECRET = process.env.secretKey || "loancare_secret_key_2026";

// register
exports.registerController = async (req, res) => {
    const { username, password, email, phone, department } = req.body;

    try {
        const normalizedEmail = (email || "").trim().toLowerCase();
        const existingUser = await users.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res.status(406).json("User Already Exists");
        }

        const isAdminEmail = normalizedEmail === "admin@gmail.com";
        const newUser = new users({
            username,
            email: normalizedEmail,
            password,
            phone: phone || "",
            department: department || (isAdminEmail ? "Management" : "Call Centre"),
            role: isAdminEmail ? "admin" : "staff",
            status: "active",
            dailyCallTarget: 100
        });

        await newUser.save();
        res.status(200).json(newUser);
    } catch (error) {
        res.status(500).json(error);
    }
};

// login
exports.loginController = async (req, res) => {
    const { password, email } = req.body;

    try {
        const normalizedEmail = (email || "").trim().toLowerCase();
        const existingUser = await users.findOne({ email: normalizedEmail });
        if (!existingUser) {
            return res.status(403).json("User does not exist. Please Register");
        }

        if (existingUser.password !== password) {
            return res.status(406).json("Incorrect Credentials");
        }

        if (existingUser.status === "blocked" || existingUser.status === "inactive") {
            return res.status(403).json("Your account is inactive or blocked. Please contact Admin.");
        }

        // Ensure admin@gmail.com always has admin role
        if (normalizedEmail === "admin@gmail.com" && existingUser.role !== "admin") {
            existingUser.role = "admin";
            await existingUser.save();
        }

        const token = jwt.sign(
            { userMail: existingUser.email, userId: existingUser._id, role: existingUser.role },
            JWT_SECRET
        );
        res.status(200).json({ existingUser, token });
    } catch (error) {
        res.status(500).json(error);
    }
};

// Admin: get all employees
exports.getAllEmployeesController = async (req, res) => {
    try {
        const employees = await users.find().select("-password").sort({ createdAt: -1 });
        res.status(200).json(employees);
    } catch (error) {
        res.status(500).json(error);
    }
};

// Admin: create employee
exports.createEmployeeController = async (req, res) => {
    const { username, email, password, phone, role, department, employeeCode, dailyCallTarget, status } = req.body;
    try {
        const normalizedEmail = (email || "").trim().toLowerCase();
        if (!username || !normalizedEmail || !password) {
            return res.status(400).json("Name, email, and password are required.");
        }
        const exists = await users.findOne({ email: normalizedEmail });
        if (exists) {
            return res.status(406).json("Employee with this email already exists.");
        }

        const newEmp = new users({
            username,
            email: normalizedEmail,
            password,
            phone: phone || "",
            role: role || "staff",
            department: department || "Call Centre",
            employeeCode: employeeCode || `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
            dailyCallTarget: Number(dailyCallTarget) || 100,
            status: status || "active"
        });
        await newEmp.save();
        res.status(200).json(newEmp);
    } catch (error) {
        res.status(500).json(error);
    }
};

// Admin: update employee / access control / daily target
exports.updateEmployeeController = async (req, res) => {
    const { id } = req.params;
    const { username, phone, role, status, department, employeeCode, dailyCallTarget, password } = req.body;
    try {
        const updateData = {};
        if (username !== undefined) updateData.username = username;
        if (phone !== undefined) updateData.phone = phone;
        if (role !== undefined) updateData.role = role;
        if (status !== undefined) updateData.status = status;
        if (department !== undefined) updateData.department = department;
        if (employeeCode !== undefined) updateData.employeeCode = employeeCode;
        if (dailyCallTarget !== undefined) updateData.dailyCallTarget = Number(dailyCallTarget) || 100;
        if (password) updateData.password = password;

        const updated = await users.findByIdAndUpdate(id, updateData, { new: true }).select("-password");
        if (!updated) {
            return res.status(404).json("Employee not found");
        }
        res.status(200).json(updated);
    } catch (error) {
        res.status(500).json(error);
    }
};

// Admin: delete employee
exports.deleteEmployeeController = async (req, res) => {
    const { id } = req.params;
    try {
        const deleted = await users.findByIdAndDelete(id);
        if (!deleted) {
            return res.status(404).json("Employee not found");
        }
        res.status(200).json({ message: "Employee deleted successfully" });
    } catch (error) {
        res.status(500).json(error);
    }
};
