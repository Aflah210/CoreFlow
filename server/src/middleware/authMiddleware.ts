import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import User, { IUser } from '../models/User';

export interface AuthRequest extends Request {
  user?: IUser;
}

interface JwtPayload {
  id: string;
}

export const protect = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  let token: string | undefined;

  // Check for Bearer token in headers
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    res.status(401).json({
      status: 'error',
      message: 'Not authorized, token missing',
    });
    return;
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'super_secret_access_token_key_12345') as JwtPayload;

    // Fetch user from DB
    const user = await User.findById(decoded.id);

    if (!user) {
      res.status(401).json({
        status: 'error',
        message: 'Not authorized, user no longer exists',
      });
      return;
    }

    if (user.status === 'inactive') {
      res.status(403).json({
        status: 'error',
        message: 'Your account is deactivated. Please contact an admin.',
      });
      return;
    }

    // Attach user to request
    req.user = user;
    next();
  } catch (err: any) {
    console.error('JWT verification error:', err.message);
    res.status(401).json({
      status: 'error',
      message: 'Not authorized, token invalid or expired',
    });
  }
};

export const requirePermission = (permission: string) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        status: 'error',
        message: 'Not authorized, login required',
      });
      return;
    }

    if (!req.user.permissions.includes(permission)) {
      res.status(403).json({
        status: 'error',
        message: `Forbidden: Insufficient permissions. Required scope: ${permission}`,
      });
      return;
    }

    next();
  };
};

export default protect;
