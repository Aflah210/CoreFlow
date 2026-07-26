import { Router } from 'express';
import {
  checkIn,
  checkOut,
  getTodayStatus,
  getAllAttendance,
} from '../controllers/attendanceController';
import protect, { requirePermission } from '../middleware/authMiddleware';

const router = Router();

// Apply protect middleware globally to all attendance routes
router.use(protect);

router.post('/check-in', checkIn);
router.post('/check-out', checkOut);
router.get('/status', getTodayStatus);
router.get('/', requirePermission('attendance.manage'), getAllAttendance);

export default router;
