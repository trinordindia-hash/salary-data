import express from 'express';
import multer from 'multer';
import { confirmAttendanceImport, deleteAttendanceImport, detectAttendanceEmployees, listAttendanceImports, previewAttendanceImport } from '../controllers/attendanceImportController.js';
import { correctAttendance, createManualAttendance, getAttendanceSummary, listAttendance } from '../controllers/attendanceController.js';
import { requireAuth, requireCompanyUser } from '../middleware/auth.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    const extension = file.originalname.toLowerCase().split('.').pop();
    if (!['xls', 'xlsx'].includes(extension)) {
      return callback(new Error('Only .xls and .xlsx attendance files are supported.'));
    }
    return callback(null, true);
  },
});

router.use(requireAuth, requireCompanyUser);

router.get('/', listAttendance);
router.post('/manual', createManualAttendance);
router.get('/records', listAttendance);
router.get('/summary', getAttendanceSummary);
router.get('/imports', listAttendanceImports);
router.post('/import/detect', upload.single('file'), detectAttendanceEmployees);
router.post('/import/preview', upload.single('file'), previewAttendanceImport);
router.post('/imports/:id/confirm', confirmAttendanceImport);
router.delete('/imports/:id', deleteAttendanceImport);
router.patch('/records/:id', correctAttendance);

export default router;
