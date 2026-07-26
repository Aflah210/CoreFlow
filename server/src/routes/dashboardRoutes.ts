import { Router } from 'express';
import { getDashboardStats } from '../controllers/dashboardController';
import protect from '../middleware/authMiddleware';

const router = Router();

// Apply protect middleware globally to all dashboard routes
router.use(protect);

router.get('/stats', getDashboardStats);

export default router;
