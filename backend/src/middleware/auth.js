import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Company from '../models/Company.js';

export const requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Authentication required.' });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({ message: 'Authentication is not configured.' });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }

  try {
    const user = await User.findById(payload.sub).select('-password');

    if (!user || user.status !== 'active') {
      return res.status(401).json({ message: 'User not found.' });
    }

    if (user.role === 'user') {
      const company = await Company.findById(user.company).select('accountStatus');
      if (!company || company.accountStatus !== 'active') {
        return res.status(403).json({ message: 'Company account is inactive.' });
      }
    }

    req.user = user;
    return next();
  } catch (error) {
    console.error('Authentication account lookup failed:', error.message);
    return res.status(500).json({ message: 'Unable to verify your account right now.' });
  }
};

export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required.' });
  }
  next();
};

export const requireCompanyUser = (req, res, next) => {
  if (!req.user || req.user.role !== 'user') {
    return res.status(403).json({ message: 'Company user access required.' });
  }
  next();
};
