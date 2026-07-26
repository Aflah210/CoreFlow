import { Router } from 'express';
import { createAnnouncement, getAnnouncements } from '../controllers/announcementController';
import protect, { requirePermission } from '../middleware/authMiddleware';

const router = Router();

// Apply protect middleware globally to all announcement routes
router.use(protect);

router.post('/', requirePermission('employees.update'), createAnnouncement);
router.get('/', getAnnouncements);

export default router;
