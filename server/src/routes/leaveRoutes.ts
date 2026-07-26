import { Router } from 'express';
import { applyLeave, getLeaves, updateLeaveStatus } from '../controllers/leaveController';
import protect, { requirePermission } from '../middleware/authMiddleware';

const router = Router();

// Apply protect middleware globally to all leave routes
router.use(protect);

router.post('/', requirePermission('leave.apply'), applyLeave);
router.get('/', getLeaves);
router.patch('/:id/status', requirePermission('leave.approve'), updateLeaveStatus);

export default router;
