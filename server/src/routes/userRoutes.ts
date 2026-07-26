import { Router } from 'express';
import { getUsers, updateUserPermissions } from '../controllers/userController';
import protect, { requirePermission } from '../middleware/authMiddleware';

const router = Router();

// Apply protect middleware globally to all user routes
router.use(protect);

router.get('/', requirePermission('employees.read'), getUsers);
router.patch('/:id/permissions', requirePermission('employees.update'), updateUserPermissions);

export default router;
