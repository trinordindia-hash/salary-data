import express from 'express';
import { forgotPassword, login, registerAdmin, resetPassword } from '../controllers/authController.js';

const router = express.Router();

router.post('/login', login);
router.post('/register-admin', registerAdmin);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

export default router;
