import express from 'express';
import { downloadPayrollSlip, finalizePayroll, getPayrollSettings, listPayrollRuns, previewPayroll, testPayrollFormula, updatePayrollSettings } from '../controllers/payrollController.js';
import { requireAuth, requireCompanyUser } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth, requireCompanyUser);

router.get('/settings', getPayrollSettings);
router.put('/settings', updatePayrollSettings);
router.post('/settings/test-formula', testPayrollFormula);
router.post('/calculate', previewPayroll);
router.post('/finalize', finalizePayroll);
router.get('/runs', listPayrollRuns);
router.get('/runs/:id/slip', downloadPayrollSlip);

export default router;
