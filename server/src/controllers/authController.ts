import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../utils/validation';
import sendEmail from '../utils/email';
import { AuthRequest } from '../middleware/authMiddleware';

// Utility: Generate Access Token
const generateAccessToken = (userId: string): string => {
  return jwt.sign(
    { id: userId },
    process.env.JWT_SECRET || 'super_secret_access_token_key_12345',
    { expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any }
  );
};

// Utility: Generate Refresh Token
const generateRefreshToken = (userId: string): string => {
  return jwt.sign(
    { id: userId },
    process.env.JWT_REFRESH_SECRET || 'super_secret_refresh_token_key_67890',
    { expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as any }
  );
};

// Standard Admin Permissions (All scopes)
const ADMIN_PERMISSIONS = [
  'employees.read',
  'employees.create',
  'employees.update',
  'employees.delete',
  'attendance.manage',
  'attendance.self',
  'leave.apply',
  'leave.approve',
  'projects.manage',
  'tasks.update',
  'reports.export',
];

// Standard Employee Permissions
const EMPLOYEE_PERMISSIONS = [
  'attendance.self',
  'leave.apply',
  'tasks.update',
];

// Cookie Options for Refresh Token
const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
});

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public (Normally protected in production, open for MVP bootstraps)
export const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    // Validate request body
    const validatedData = registerSchema.parse(req.body);

    const { name, email, password } = validatedData;

    // Check if email already exists
    const emailExists = await User.findOne({ email });
    if (emailExists) {
      res.status(400).json({ status: 'error', message: 'Email address already registered' });
      return;
    }

    // Check if this is the first user in the database
    const userCount = await User.countDocuments();
    const assignedRole = userCount === 0 ? 'admin' : 'employee'; // Force employee for subsequent signups
    const assignedPermissions = assignedRole === 'admin' ? ADMIN_PERMISSIONS : EMPLOYEE_PERMISSIONS;
    const assignedStatus = assignedRole === 'admin' ? 'active' : 'inactive'; // Inactive until Admin gives access

    // Create user
    const newUser = await User.create({
      name,
      email,
      password,
      role: assignedRole,
      permissions: assignedPermissions,
      status: assignedStatus,
    });

    res.status(201).json({
      status: 'success',
      message: 'User registered successfully',
      data: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        permissions: newUser.permissions,
      },
    });
  } catch (err: any) {
    if (err.name === 'ZodError') {
      res.status(400).json({
        status: 'error',
        message: 'Validation error',
        errors: err.errors.map((e: any) => ({ field: e.path.join('.'), message: e.message })),
      });
      return;
    }
    next(err);
  }
};

// @desc    Login user, retrieve profile and tokens
// @route   POST /api/auth/login
// @access  Public
export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    // Validate request body
    const validatedData = loginSchema.parse(req.body);
    const { email, password } = validatedData;

    // Fetch user, explicitly select password
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      res.status(401).json({ status: 'error', message: 'Invalid email or password' });
      return;
    }

    // Check if account is active
    if (user.status === 'inactive') {
      res.status(403).json({
        status: 'error',
        message: 'Your account is deactivated. Please contact an administrator.',
      });
      return;
    }

    // Compare passwords
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      res.status(401).json({ status: 'error', message: 'Invalid email or password' });
      return;
    }

    // Generate tokens
    const accessToken = generateAccessToken(user._id.toString());
    const refreshToken = generateRefreshToken(user._id.toString());

    // Save refresh token to user document
    user.refreshToken = refreshToken;
    await user.save();

    // Set refresh token in HTTP-only cookie
    res.cookie('refreshToken', refreshToken, getCookieOptions());

    res.status(200).json({
      status: 'success',
      message: 'Logged in successfully',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          permissions: user.permissions,
        },
        token: accessToken,
      },
    });
  } catch (err: any) {
    if (err.name === 'ZodError') {
      res.status(400).json({
        status: 'error',
        message: 'Validation error',
        errors: err.errors.map((e: any) => ({ field: e.path.join('.'), message: e.message })),
      });
      return;
    }
    next(err);
  }
};

// @desc    Logout user, revoke refresh token
// @route   POST /api/auth/logout
// @access  Private
export const logout = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;

    if (user) {
      // Clear refresh token from database
      await User.findByIdAndUpdate(user.id, { $unset: { refreshToken: 1 } });
    }

    // Clear refresh token cookie
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
    });

    res.status(200).json({
      status: 'success',
      message: 'Logged out successfully',
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Refresh access token using rotate-refresh method
// @route   POST /api/auth/refresh
// @access  Public
export const refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const token = req.cookies.refreshToken;

    if (!token) {
      res.status(401).json({ status: 'error', message: 'Session expired, login required' });
      return;
    }

    // Verify token signature
    let decoded: any;
    try {
      decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET || 'super_secret_refresh_token_key_67890');
    } catch {
      res.status(401).json({ status: 'error', message: 'Invalid refresh token, login required' });
      return;
    }

    // Retrieve user and select refreshToken
    const user = await User.findById(decoded.id).select('+refreshToken');
    if (!user || user.refreshToken !== token) {
      res.status(401).json({ status: 'error', message: 'Session invalid or hijacked, login required' });
      return;
    }

    if (user.status === 'inactive') {
      res.status(403).json({ status: 'error', message: 'Account deactivated' });
      return;
    }

    // Generate new Access and Refresh token pair (token rotation)
    const newAccessToken = generateAccessToken(user._id.toString());
    const newRefreshToken = generateRefreshToken(user._id.toString());

    // Update refresh token in database
    user.refreshToken = newRefreshToken;
    await user.save();

    // Set new refresh token cookie
    res.cookie('refreshToken', newRefreshToken, getCookieOptions());

    res.status(200).json({
      status: 'success',
      data: {
        token: newAccessToken,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          permissions: user.permissions,
        }
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Forgot Password - request reset token link
// @route   POST /api/auth/forgot-password
// @access  Public
export const forgotPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validatedData = forgotPasswordSchema.parse(req.body);
    const { email } = validatedData;

    const user = await User.findOne({ email });

    // For safety against account enumeration, reply success even if user not found
    if (!user) {
      res.status(200).json({
        status: 'success',
        message: 'If the email matches an active account, a recovery message has been sent.',
      });
      return;
    }

    // Generate unique random crypto token
    const resetToken = crypto.randomBytes(20).toString('hex');

    // Hash token and set expiry (1 hour)
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpire = new Date(Date.now() + 60 * 60 * 1000); // 1 Hour

    await user.save();

    // Construct reset link URL
    const resetUrl = `${req.protocol}://${req.get('host') || 'localhost:5174'}/reset-password/${resetToken}`;

    const emailHtml = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; rounded-lg">
        <h2 style="color: #4f46e5; margin-bottom: 20px">Reset Your CoreFlow Password</h2>
        <p>You requested a password reset for your account. Please click the button below to establish a new password:</p>
        <div style="text-align: center; margin: 30px 0">
          <a href="${resetUrl}" style="background-color: #4f46e5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold">Reset Password</a>
        </div>
        <p style="color: #64748b; font-size: 14px">This link will expire in 1 hour. If you did not request this reset, please ignore this email.</p>
      </div>
    `;

    try {
      await sendEmail({
        email: user.email,
        subject: 'CoreFlow Password Reset Request',
        message: `Reset your password by following this link: ${resetUrl}`,
        html: emailHtml,
      });

      res.status(200).json({
        status: 'success',
        message: 'If the email matches an active account, a recovery message has been sent.',
      });
    } catch (emailErr: any) {
      console.error('Password reset email failed:', emailErr.message);
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save();

      res.status(500).json({
        status: 'error',
        message: 'Email could not be sent. Please try again later.',
      });
    }
  } catch (err: any) {
    if (err.name === 'ZodError') {
      res.status(400).json({
        status: 'error',
        message: 'Validation error',
        errors: err.errors.map((e: any) => ({ field: e.path.join('.'), message: e.message })),
      });
      return;
    }
    next(err);
  }
};

// @desc    Reset Password with token
// @route   POST /api/auth/reset-password/:token
// @access  Public
export const resetPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validatedData = resetPasswordSchema.parse(req.body);
    const { password } = validatedData;
    const { token } = req.params;

    if (!token || typeof token !== 'string') {
      res.status(400).json({
        status: 'error',
        message: 'Password reset token is invalid or has expired',
      });
      return;
    }

    // Hash params token to match database record
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    // Find user with active token expiry
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: new Date() },
    });

    if (!user) {
      res.status(400).json({
        status: 'error',
        message: 'Password reset token is invalid or has expired',
      });
      return;
    }

    // Set new password (bcrypt pre-save hook handles hashing)
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    // Invalidate existing sessions
    user.refreshToken = undefined;

    await user.save();

    res.status(200).json({
      status: 'success',
      message: 'Password reset successful. You can now login with your new credentials.',
    });
  } catch (err: any) {
    if (err.name === 'ZodError') {
      res.status(400).json({
        status: 'error',
        message: 'Validation error',
        errors: err.errors.map((e: any) => ({ field: e.path.join('.'), message: e.message })),
      });
      return;
    }
    next(err);
  }
};
