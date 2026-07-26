import { Router } from 'express';
import { createTask, getTasks, updateTaskStatus } from '../controllers/taskController';
import protect, { requirePermission } from '../middleware/authMiddleware';

const router = Router();

// Apply protect middleware globally to all task routes
router.use(protect);

router.post('/', requirePermission('projects.manage'), createTask);
router.get('/', getTasks);
router.patch('/:id/status', requirePermission('tasks.update'), updateTaskStatus);

export default router;
