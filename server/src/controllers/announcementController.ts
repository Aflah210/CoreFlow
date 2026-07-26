import { Request, Response, NextFunction } from 'express';
import Announcement from '../models/Announcement';
import { AuthRequest } from '../middleware/authMiddleware';

// @desc    Create a new Announcement
// @route   POST /api/announcements
// @access  Private (Required scope: employees.update)
export const createAnnouncement = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { title, content } = req.body;

    if (!title || !content) {
      res.status(400).json({ status: 'error', message: 'Title and content are required' });
      return;
    }

    const announcement = await Announcement.create({
      title,
      content,
      createdBy: req.user?.id,
    });

    res.status(201).json({
      status: 'success',
      message: 'Announcement posted successfully',
      data: { announcement },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get all Announcements
// @route   GET /api/announcements
// @access  Private
export const getAnnouncements = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const announcements = await Announcement.find()
      .populate('createdBy', 'name email role')
      .sort({ createdAt: -1 });

    res.status(200).json({
      status: 'success',
      results: announcements.length,
      data: { announcements },
    });
  } catch (err) {
    next(err);
  }
};
