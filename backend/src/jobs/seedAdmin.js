import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';

dotenv.config();

const run = async () => {
  const mongoUri = process.env.MONGO_URI;
  const adminEmail = process.env.DEFAULT_ADMIN_EMAIL;
  const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD;
  const resetPassword = process.argv.includes('--reset-password');

  try {
    if (!adminEmail || !adminPassword || adminPassword.length < 12) {
      throw new Error('Set DEFAULT_ADMIN_EMAIL and a DEFAULT_ADMIN_PASSWORD of at least 12 characters.');
    }
    if (/example\.com$/i.test(adminEmail) || /replace|placeholder/i.test(adminPassword)) {
      throw new Error('Use a real admin email and replace the example password before seeding.');
    }
    if (!mongoUri) throw new Error('Set MONGO_URI before seeding the administrator.');
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      throw new Error('Set JWT_SECRET to a random value of at least 32 characters.');
    }
    await mongoose.connect(mongoUri);
    const existing = await User.findOne({ email: adminEmail.trim().toLowerCase() });

    if (existing) {
      if (existing.role !== 'admin') {
        throw new Error('The configured email belongs to a company user, not an administrator.');
      }
      if (resetPassword) {
        existing.password = await bcrypt.hash(adminPassword, 10);
        existing.passwordResetTokenHash = null;
        existing.passwordResetExpiresAt = null;
        await existing.save();
        console.log('Admin password reset successfully.');
        return process.exit(0);
      }
      console.log('Admin already exists.');
      return process.exit(0);
    }
    if (resetPassword) {
      throw new Error('No administrator exists with DEFAULT_ADMIN_EMAIL. Verify the configured email before resetting.');
    }

    const password = await bcrypt.hash(adminPassword, 10);
    await User.create({
      email: adminEmail.trim().toLowerCase(),
      password,
      role: 'admin',
      status: 'active',
    });

    console.log(`Admin created successfully: ${adminEmail}`);
    process.exit(0);
  } catch (error) {
    console.error('Failed to seed admin account:', error.message);
    process.exit(1);
  }
};

run();
