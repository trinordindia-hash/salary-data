import express from 'express';
import { getCompanyDashboard } from '../controllers/dashboardController.js';
import { requireAuth, requireCompanyUser } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth, requireCompanyUser);
router.get('/', getCompanyDashboard);

export default router;
