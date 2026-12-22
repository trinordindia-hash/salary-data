import express from 'express';
import { createCompanyUser, getCompanyById, getCompanyUsers, getDashboardStats, toggleCompanyStatus, updateCompany } from '../controllers/adminController.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth, requireAdmin);

router.get('/dashboard', getDashboardStats);
router.get('/companies', getCompanyUsers);
router.post('/companies', createCompanyUser);
router.get('/companies/:id', getCompanyById);
router.patch('/companies/:id', updateCompany);
router.patch('/companies/:id/status', toggleCompanyStatus);

export default router;
