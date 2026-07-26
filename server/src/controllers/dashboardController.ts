import { Response, NextFunction } from 'express';
import User from '../models/User';
import Attendance from '../models/Attendance';
import Leave from '../models/Leave';
import Task from '../models/Task';
import { AuthRequest } from '../middleware/authMiddleware';

const getTodayDateString = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// @desc    Get dashboard metrics and numbers based on active role
// @route   GET /api/dashboard/stats
// @access  Private
export const getDashboardStats = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const role = req.user?.role;
    const userId = req.user?.id;
    const dateStr = getTodayDateString();

    if (role === 'admin') {
      // 1. Total Employees
      const totalEmployees = await User.countDocuments({ role: 'employee' });

      // 2. Present Today
      const presentToday = await Attendance.countDocuments({ date: dateStr });

      // 3. Pending Leave Applications
      const pendingLeaves = await Leave.countDocuments({ status: 'pending' });

      // 4. Tasks Stats
      const totalTasks = await Task.countDocuments();
      const completedTasks = await Task.countDocuments({ status: 'completed' });

      res.status(200).json({
        status: 'success',
        data: {
          totalEmployees,
          presentToday,
          pendingLeaves,
          totalTasks,
          completedTasks,
        },
      });
    } else {
      // Employee Dashboard stats
      // 1. Today's Attendance Record
      const todayAttendance = await Attendance.findOne({ user: userId, date: dateStr });

      // 2. Active leaves count
      const totalLeaves = await Leave.countDocuments({ user: userId });

      // 3. Task counts
      const assignedTasksCount = await Task.countDocuments({ assignedTo: userId });
      const completedTasksCount = await Task.countDocuments({ assignedTo: userId, status: 'completed' });

      res.status(200).json({
        status: 'success',
        data: {
          todayAttendance: todayAttendance || null,
          totalLeaves,
          assignedTasksCount,
          completedTasksCount,
        },
      });
    }
  } catch (err) {
    next(err);
  }
};
