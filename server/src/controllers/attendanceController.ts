import { Response, NextFunction } from 'express';
import Attendance from '../models/Attendance';
import { AuthRequest } from '../middleware/authMiddleware';

// Get today's date string in YYYY-MM-DD format (local/system timezone)
const getTodayDateString = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// @desc    Clock In
// @route   POST /api/attendance/check-in
// @access  Private
export const checkIn = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?.id;
    const dateStr = getTodayDateString();

    // Check if already checked in today
    const existingRecord = await Attendance.findOne({ user: userId, date: dateStr });
    if (existingRecord) {
      res.status(400).json({ status: 'error', message: 'You have already checked in today' });
      return;
    }

    const now = new Date();
    const checkInHour = now.getHours();
    const checkInMinute = now.getMinutes();

    // Check if late (after 09:30 AM)
    let status: 'present' | 'late' = 'present';
    if (checkInHour > 9 || (checkInHour === 9 && checkInMinute > 30)) {
      status = 'late';
    }

    const record = await Attendance.create({
      user: userId,
      date: dateStr,
      checkIn: now,
      status,
      workingHours: 0,
    });

    res.status(201).json({
      status: 'success',
      message: status === 'late' ? 'Checked in successfully (Late)' : 'Checked in successfully',
      data: { record },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Clock Out
// @route   POST /api/attendance/check-out
// @access  Private
export const checkOut = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?.id;
    const dateStr = getTodayDateString();

    const record = await Attendance.findOne({ user: userId, date: dateStr });
    if (!record) {
      res.status(400).json({ status: 'error', message: 'No check-in record found for today. Please check in first.' });
      return;
    }

    if (record.checkOut) {
      res.status(400).json({ status: 'error', message: 'You have already checked out today' });
      return;
    }

    const now = new Date();
    const durationMs = now.getTime() - record.checkIn.getTime();
    const hours = parseFloat((durationMs / (1000 * 60 * 60)).toFixed(2));

    record.checkOut = now;
    record.workingHours = hours;

    await record.save();

    res.status(200).json({
      status: 'success',
      message: 'Checked out successfully',
      data: { record },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get today's clock in/out status
// @route   GET /api/attendance/status
// @access  Private
export const getTodayStatus = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?.id;
    const dateStr = getTodayDateString();

    const record = await Attendance.findOne({ user: userId, date: dateStr });

    res.status(200).json({
      status: 'success',
      data: {
        checkedIn: !!record,
        checkedOut: !!record?.checkOut,
        record: record || null,
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get all attendance logs (Admin only)
// @route   GET /api/attendance
// @access  Private (Required scope: attendance.manage)
export const getAllAttendance = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const records = await Attendance.find()
      .populate('user', 'name email role')
      .sort({ createdAt: -1 });

    res.status(200).json({
      status: 'success',
      results: records.length,
      data: { records },
    });
  } catch (err) {
    next(err);
  }
};
