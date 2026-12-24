import express from 'express';
import { createEmployee, createEmployees, deleteEmployee, getEmployee, listEmployees, updateEmployee } from '../controllers/employeeController.js';
import { requireAuth, requireCompanyUser } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth, requireCompanyUser);

router.get('/', listEmployees);
router.post('/', createEmployee);
router.post('/bulk', createEmployees);
router.get('/:id', getEmployee);
router.put('/:id', updateEmployee);
router.delete('/:id', deleteEmployee);

export default router;
