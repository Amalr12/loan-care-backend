const express = require("express");
const routes = new express.Router();

const jwtMiddleware = require("./middleware/jwtMiddleware");
const adminMiddleware = require("./middleware/adminMiddleware");
const multerConfig = require("./middleware/multerMiddleware");

const userController = require("./controller/userController");
const leadController = require("./controller/leadController");
const callLogController = require("./controller/callLogController");
const documentController = require("./controller/documentController");
const bankController = require("./controller/bankController");
const applicationController = require("./controller/applicationController");
const analyticsController = require("./controller/analyticsController");

// Auth routes
routes.post("/register", userController.registerController);
routes.post("/login", userController.loginController);

// Employee management & access control (Admin)
routes.get("/admin/employees", jwtMiddleware, adminMiddleware, userController.getAllEmployeesController);
routes.post("/admin/employees", jwtMiddleware, adminMiddleware, userController.createEmployeeController);
routes.put("/admin/employees/:id", jwtMiddleware, adminMiddleware, userController.updateEmployeeController);
routes.delete("/admin/employees/:id", jwtMiddleware, adminMiddleware, userController.deleteEmployeeController);

// Leads & bulk upload & distribution
routes.get("/leads", jwtMiddleware, leadController.getLeadsController);
routes.post("/leads", jwtMiddleware, adminMiddleware, leadController.addLeadController);
routes.post("/leads/bulk", jwtMiddleware, adminMiddleware, multerConfig.single("file"), leadController.bulkUploadLeadsController);
routes.post("/leads/distribute", jwtMiddleware, adminMiddleware, leadController.distributeLeadsController);
routes.put("/leads/:id", jwtMiddleware, leadController.updateLeadController);
routes.delete("/leads/:id", jwtMiddleware, adminMiddleware, leadController.deleteLeadController);

// Call logs & follow-ups
routes.post("/calls", jwtMiddleware, callLogController.logCallController);
routes.get("/calls", jwtMiddleware, callLogController.getCallLogsController);
routes.get("/followups", jwtMiddleware, callLogController.getFollowUpsController);
routes.put("/followups/:id/complete", jwtMiddleware, callLogController.completeFollowUpController);

// Customer documents & verification
routes.post("/documents", jwtMiddleware, multerConfig.single("file"), documentController.uploadDocumentController);
routes.get("/documents", jwtMiddleware, documentController.getDocumentsController);
routes.put("/documents/:id/verify", jwtMiddleware, adminMiddleware, documentController.verifyDocumentController);
routes.delete("/documents/:id", jwtMiddleware, documentController.deleteDocumentController);

// Banks & loan schemes
routes.get("/banks", jwtMiddleware, bankController.getBanksController);
routes.post("/banks", jwtMiddleware, adminMiddleware, bankController.addBankController);
routes.put("/banks/:id", jwtMiddleware, adminMiddleware, bankController.updateBankController);
routes.delete("/banks/:id", jwtMiddleware, adminMiddleware, bankController.deleteBankController);

routes.get("/schemes", jwtMiddleware, bankController.getSchemesController);
routes.post("/schemes", jwtMiddleware, adminMiddleware, bankController.addSchemeController);
routes.put("/schemes/:id", jwtMiddleware, adminMiddleware, bankController.updateSchemeController);
routes.delete("/schemes/:id", jwtMiddleware, adminMiddleware, bankController.deleteSchemeController);

// Loan applications, tracking, approval & closure
routes.post("/applications", jwtMiddleware, applicationController.createApplicationController);
routes.get("/applications", jwtMiddleware, applicationController.getApplicationsController);
routes.put("/applications/:id/stage", jwtMiddleware, adminMiddleware, applicationController.updateApplicationStageController);
routes.post("/applications/:id/followups", jwtMiddleware, applicationController.addApplicationFollowUpController);

// Analytics, reports & demo seed
routes.get("/admin/analytics", jwtMiddleware, adminMiddleware, analyticsController.getAdminAnalyticsController);
routes.get("/staff/performance", jwtMiddleware, analyticsController.getStaffPerformanceController);
routes.post("/admin/seed-demo", jwtMiddleware, adminMiddleware, analyticsController.seedDemoDataController);

module.exports = routes;
