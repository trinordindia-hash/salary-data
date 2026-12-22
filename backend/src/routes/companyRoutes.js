import express from 'express';
import { getCompanyProfile, getUserAccount, updateCompanyProfile } from '../controllers/companyController.js';
import { requireAuth, requireCompanyUser } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth, requireCompanyUser);

router.get('/profile', getCompanyProfile);
router.put('/profile', updateCompanyProfile);
router.get('/me', getUserAccount);

export default router;
