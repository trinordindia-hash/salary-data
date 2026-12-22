import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import User from '../models/User.js';
import Company from '../models/Company.js';
import { adminRegistrationSchema, loginSchema, resetPasswordSchema } from '../validators/auth.js';
import { isLoopbackAddress } from '../services/auth/isLoopbackAddress.js';
import { getResetOrigin } from '../config/cors.js';

const createToken = (user) => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured.');
  return jwt.sign(
    { sub: user._id.toString(), email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

export const registerAdmin = async (req, res) => {
  if (process.env.NODE_ENV === 'production' || process.env.ADMIN_REGISTRATION_MODE !== 'development') {
    return res.status(403).json({ message: 'Admin registration is disabled.' });
  }
  if (!isLoopbackAddress(req.socket.remoteAddress)) {
    return res.status(403).json({ message: 'Admin registration is only available from this machine.' });
  }

  const parsed = adminRegistrationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Enter a valid email and a password of at least 12 characters.' });
  }

  try {
    const email = parsed.data.email.toLowerCase();
    const existing = await User.exists({ email });
    if (existing) return res.status(409).json({ message: 'An account with this email already exists.' });

    const password = await bcrypt.hash(parsed.data.password, 12);
    await User.create({ email, password, role: 'admin', status: 'active' });
    return res.status(201).json({ message: 'Admin account created. You can now sign in.' });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    console.error('Admin registration failed:', error.message);
    return res.status(500).json({ message: 'Admin registration failed.' });
  }
};

export const login = async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid login credentials.', errors: parsed.error.flatten() });
    }

    const { email, password } = parsed.data;
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (user.status !== 'active') {
      return res.status(403).json({ message: 'Your account is inactive. Please contact support.' });
    }
    if (user.role === 'user') {
      const company = await Company.findById(user.company).select('accountStatus');
      if (!company || company.accountStatus !== 'active') {
        return res.status(403).json({ message: 'Company account is inactive. Please contact support.' });
      }
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = createToken(user);
    return res.json({
      token,
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        status: user.status,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: 'Login failed.', error: error.message });
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }

    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM, CLIENT_APP_URL, ADMIN_APP_URL } = process.env;
    const clientOrigin = getResetOrigin(CLIENT_APP_URL, process.env);
    const adminOrigin = getResetOrigin(ADMIN_APP_URL, process.env);
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !EMAIL_FROM || !clientOrigin || !adminOrigin) {
      return res.status(503).json({ message: 'Password reset email is not configured. Contact the system administrator.' });
    }

    const user = await User.findOne({ email });
    if (user) {
      const resetToken = crypto.randomBytes(32).toString('hex');
      user.passwordResetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
      user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();

      const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT),
        secure: Number(SMTP_PORT) === 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS },
      });
      const resetUrl = new URL('/reset-password', user.role === 'admin' ? adminOrigin : clientOrigin);
      resetUrl.searchParams.set('token', resetToken);

      try {
        await transporter.sendMail({
          from: EMAIL_FROM,
          to: user.email,
          subject: 'Reset your payroll account password',
          text: `Use this link within one hour to reset your password: ${resetUrl}`,
          html: `<p>Use this link within one hour to reset your password:</p><p><a href="${resetUrl}">Reset password</a></p>`,
        });
      } catch (mailError) {
        user.passwordResetTokenHash = null;
        user.passwordResetExpiresAt = null;
        await user.save();
        console.error('Password reset email failed:', mailError.message);
        return res.status(502).json({ message: 'Could not deliver the password reset email. Try again later.' });
      }
    }

    return res.json({ message: 'If an account exists for that email, a password reset link has been sent.' });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to generate reset token.', error: error.message });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const token = req.query.token || req.body.token;
    const parsed = resetPasswordSchema.safeParse(req.body);

    if (!parsed.success || !token) {
      return res.status(400).json({ message: 'Invalid reset request.' });
    }

    const tokenHash = crypto.createHash('sha256').update(String(token)).digest('hex');
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    });
    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired password reset token.' });
    }

    user.password = await bcrypt.hash(parsed.data.password, 10);
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    await user.save();

    return res.json({ message: 'Password reset successful.' });
  } catch (error) {
    return res.status(500).json({ message: 'Password reset failed.', error: error.message });
  }
};
