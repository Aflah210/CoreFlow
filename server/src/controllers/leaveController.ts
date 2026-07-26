import { Response, NextFunction } from 'express';
import Leave from '../models/Leave';
import { AuthRequest } from '../middleware/authMiddleware';

// @desc    Apply for Leave
// @route   POST /api/leaves
// @access  Private (Required scope: leave.apply)
export const applyLeave = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { type, startDate, endDate, reason } = req.body;

    if (!type || !startDate || !endDate || !reason) {
      res.status(400).json({ status: 'error', message: 'All fields are required' });
      return;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      res.status(400).json({ status: 'error', message: 'Invalid start or end date' });
      return;
    }

    if (end < start) {
      res.status(400).json({ status: 'error', message: 'End date cannot be prior to start date' });
      return;
    }

    const newLeave = await Leave.create({
      user: req.user?.id,
      type,
      startDate: start,
      endDate: end,
      reason,
      status: 'pending',
    });

    res.status(201).json({
      status: 'success',
      message: 'Leave application submitted successfully',
      data: { leave: newLeave },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get Leaves (Employee views self, Admin views all)
// @route   GET /api/leaves
// @access  Private
export const getLeaves = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const canApprove = req.user?.permissions.includes('leave.approve');
    let leaves;

    if (canApprove) {
      // Admin sees all leaves
      leaves = await Leave.find()
        .populate('user', 'name email role')
        .sort({ createdAt: -1 });
    } else {
      // Employee sees only their leaves
      leaves = await Leave.find({ user: req.user?.id })
        .populate('user', 'name email')
        .sort({ createdAt: -1 });
    }

    res.status(200).json({
      status: 'success',
      results: leaves.length,
      data: { leaves },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Approve or Reject Leave request
// @route   PATCH /api/leaves/:id/status
// @access  Private (Required scope: leave.approve)
export const updateLeaveStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { status } = req.body;
    const leaveId = req.params.id;

    if (!status || !['approved', 'rejected'].includes(status)) {
      res.status(400).json({ status: 'error', message: 'Valid status (approved or rejected) is required' });
      return;
    }

    const leave = await Leave.findById(leaveId);
    if (!leave) {
      res.status(404).json({ status: 'error', message: 'Leave request not found' });
      return;
    }

    if (leave.status !== 'pending') {
      res.status(400).json({ status: 'error', message: `Leave request has already been ${leave.status}` });
      return;
    }

    leave.status = status;
    leave.approvedBy = req.user?.id;
    await leave.save();

    res.status(200).json({
      status: 'success',
      message: `Leave request ${status} successfully`,
      data: { leave },
    });
  } catch (err) {
    next(err);
  }
};
