import { Response, NextFunction } from 'express';
import Task from '../models/Task';
import User from '../models/User';
import { AuthRequest } from '../middleware/authMiddleware';

// @desc    Create a new Task
// @route   POST /api/tasks
// @access  Private (Required scope: projects.manage)
export const createTask = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, description, assignedTo, project, priority, dueDate } = req.body;

    if (!title || !description || !assignedTo || !dueDate) {
      res.status(400).json({ status: 'error', message: 'Title, description, assignedTo, and dueDate are required' });
      return;
    }

    // Verify target employee exists
    const employee = await User.findById(assignedTo);
    if (!employee) {
      res.status(404).json({ status: 'error', message: 'Assigned employee not found' });
      return;
    }

    const task = await Task.create({
      title,
      description,
      assignedTo,
      project: project || 'General',
      priority: priority || 'medium',
      status: 'todo',
      dueDate: new Date(dueDate),
    });

    res.status(201).json({
      status: 'success',
      message: 'Task created and delegated successfully',
      data: { task },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get Tasks (Admin views all, Employee views assigned)
// @route   GET /api/tasks
// @access  Private
export const getTasks = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const isAdmin = req.user?.permissions.includes('projects.manage');
    let tasks;

    if (isAdmin) {
      tasks = await Task.find()
        .populate('assignedTo', 'name email role')
        .sort({ createdAt: -1 });
    } else {
      tasks = await Task.find({ assignedTo: req.user?.id })
        .populate('assignedTo', 'name email')
        .sort({ createdAt: -1 });
    }

    res.status(200).json({
      status: 'success',
      results: tasks.length,
      data: { tasks },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update Task Status
// @route   PATCH /api/tasks/:id/status
// @access  Private (Required scope: tasks.update)
export const updateTaskStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { status } = req.body;
    const taskId = req.params.id;

    if (!status || !['todo', 'in-progress', 'completed'].includes(status)) {
      res.status(400).json({ status: 'error', message: 'Valid status (todo, in-progress, or completed) is required' });
      return;
    }

    const task = await Task.findById(taskId);
    if (!task) {
      res.status(404).json({ status: 'error', message: 'Task not found' });
      return;
    }

    const isAdmin = req.user?.permissions.includes('projects.manage');
    const isAssigned = task.assignedTo.toString() === req.user?.id;

    // Check if user is authorized to update this task
    if (!isAdmin && !isAssigned) {
      res.status(403).json({
        status: 'error',
        message: 'Forbidden: You cannot modify tasks that are not assigned to you.',
      });
      return;
    }

    task.status = status;
    await task.save();

    res.status(200).json({
      status: 'success',
      message: 'Task status updated successfully',
      data: { task },
    });
  } catch (err) {
    next(err);
  }
};
