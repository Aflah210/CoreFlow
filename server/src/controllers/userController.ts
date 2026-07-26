import { Request, Response, NextFunction } from 'express';
import User from '../models/User';
import { AuthRequest } from '../middleware/authMiddleware';

// @desc    Get all users (employees and admins)
// @route   GET /api/users
// @access  Private (Required scope: employees.read)
export const getUsers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const users = await User.find({}, '_id name email role status permissions createdAt');
    res.status(200).json({
      status: 'success',
      results: users.length,
      data: {
        users,
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update user role, custom permissions, or account status
// @route   PATCH /api/users/:id/permissions
// @access  Private (Required scope: employees.update)
export const updateUserPermissions = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const targetUserId = req.params.id;
    const { role, permissions, status } = req.body;

    const user = await User.findById(targetUserId);
    if (!user) {
      res.status(404).json({ status: 'error', message: 'User not found' });
      return;
    }

    // 1. Prevent Admin self-demotion or self-deactivation
    if (req.user && req.user.id === targetUserId) {
      if (role && role !== 'admin') {
        res.status(400).json({
          status: 'error',
          message: 'Security constraint: You cannot demote yourself from the Admin role.',
        });
        return;
      }
      if (status && status !== 'active') {
        res.status(400).json({
          status: 'error',
          message: 'Security constraint: You cannot deactivate your own Admin account.',
        });
        return;
      }
    }

    // 2. Prevent demoting/deactivating the LAST active Admin
    if (user.role === 'admin') {
      const willDemoteOrDeactivate = (role && role !== 'admin') || (status && status !== 'active');
      
      if (willDemoteOrDeactivate) {
        const activeAdminsCount = await User.countDocuments({
          role: 'admin',
          status: 'active',
          _id: { $ne: targetUserId },
        });

        if (activeAdminsCount === 0) {
          res.status(400).json({
            status: 'error',
            message: 'Security constraint: Cannot demote or deactivate the last remaining active Admin.',
          });
          return;
        }
      }
    }

    // Apply updates
    if (role) {
      user.role = role;
    }
    if (permissions && Array.isArray(permissions)) {
      user.permissions = permissions;
    }
    if (status) {
      user.status = status;
    }

    await user.save();

    res.status(200).json({
      status: 'success',
      message: 'User permissions and configuration updated successfully',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
          permissions: user.permissions,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};
