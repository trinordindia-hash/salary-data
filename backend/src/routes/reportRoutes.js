import express from 'express';
import { exportAttendanceReport, exportEmployeeReport, exportPayrollReport } from '../controllers/reportController.js';
import { requireAuth, requireCompanyUser } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth, requireCompanyUser);
router.get('/attendance/export', exportAttendanceReport);
router.get('/payroll/export', exportPayrollReport);
router.get('/employees/export', exportEmployeeReport);

export default router;
