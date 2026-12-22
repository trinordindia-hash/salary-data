import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import Company from '../models/Company.js';
import User from '../models/User.js';
import { companySchema } from '../validators/company.js';

export const getDashboardStats = async (req, res) => {
  try {
    const [totalCompanies, activeCompanies, inactiveCompanies, totalUsers] = await Promise.all([
      Company.countDocuments(),
      Company.countDocuments({ accountStatus: 'active' }),
      Company.countDocuments({ accountStatus: 'inactive' }),
      User.countDocuments({ role: 'user' }),
    ]);

    const recentCompanies = await Company.find().sort({ createdAt: -1 }).limit(5).lean();
    const recentActivity = await User.find().select('-password -passwordResetTokenHash -passwordResetExpiresAt').sort({ updatedAt: -1 }).limit(5).lean();

    return res.json({
      totalCompanies,
      activeCompanies,
      inactiveCompanies,
      totalUsers,
      recentCompanies,
      recentActivity,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load dashboard data.', error: error.message });
  }
};

export const getCompanyUsers = async (req, res) => {
  try {
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 10, 1), 100);
    const search = String(req.query.search || '').trim();

    const query = search
      ? {
          $or: (() => {
            const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            return [
              { companyName: { $regex: escaped, $options: 'i' } },
              { contactPerson: { $regex: escaped, $options: 'i' } },
              { loginEmail: { $regex: escaped, $options: 'i' } },
            ];
          })(),
        }
      : {};

    const [items, total] = await Promise.all([
      Company.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Company.countDocuments(query),
    ]);

    return res.json({ items, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load companies.', error: error.message });
  }
};

export const createCompanyUser = async (req, res) => {
  let createdCompany;
  try {
    const parsed = companySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid company payload.', errors: parsed.error.flatten() });
    }

    const payload = parsed.data;
    const existingCompany = await Company.findOne({
      $or: [
        { loginEmail: payload.loginEmail.toLowerCase() },
        { companyEmail: payload.companyEmail.toLowerCase() },
        { companyName: { $regex: `^${payload.companyName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
      ],
    });
    if (existingCompany) {
      return res.status(409).json({ message: 'A company with this login email, email, or name already exists.' });
    }

    const existingUser = await User.findOne({ email: payload.loginEmail.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ message: 'A user account with this email already exists.' });
    }

    const companyId = `CMP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const company = await Company.create({
      companyId,
      companyName: payload.companyName,
      companyEmail: payload.companyEmail,
      companyPhone: payload.companyPhone,
      companyAddress: payload.companyAddress,
      contactPerson: payload.contactPerson,
      loginEmail: payload.loginEmail,
      accountStatus: payload.accountStatus,
      createdBy: req.user?._id || 'admin',
    });
    createdCompany = company;

    const hash = await bcrypt.hash(payload.initialPassword, 10);
    const user = await User.create({
      email: payload.loginEmail,
      password: hash,
      role: 'user',
      company: company._id,
      status: payload.accountStatus,
    });

    return res.status(201).json({
      message: 'Company and user account created successfully.',
      company,
      user: { id: user._id, email: user.email, role: user.role },
    });
  } catch (error) {
    if (createdCompany) await Company.deleteOne({ _id: createdCompany._id });
    if (error.code === 11000) return res.status(409).json({ message: 'A company or user with these details already exists.' });
    return res.status(500).json({ message: 'Failed to create company account.', error: error.message });
  }
};

export const getCompanyById = async (req, res) => {
  try {
    const company = await Company.findById(req.params.id).lean();
    if (!company) {
      return res.status(404).json({ message: 'Company not found.' });
    }
    return res.json(company);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch company.', error: error.message });
  }
};

export const updateCompany = async (req, res) => {
  try {
    const allowed = ['companyName', 'companyEmail', 'companyPhone', 'companyAddress', 'contactPerson'];
    const update = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
    if (!Object.keys(update).length) return res.status(400).json({ message: 'No editable company fields were provided.' });
    const company = await Company.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true });
    if (!company) {
      return res.status(404).json({ message: 'Company not found.' });
    }
    return res.json(company);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'Company email or login email is already in use.' });
    return res.status(500).json({ message: 'Failed to update company.', error: error.message });
  }
};

export const toggleCompanyStatus = async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ message: 'Company not found.' });
    }

    company.accountStatus = company.accountStatus === 'active' ? 'inactive' : 'active';
    await company.save();

    const user = await User.findOne({ company: company._id });
    if (user) {
      user.status = company.accountStatus;
      await user.save();
    }

    return res.json({ message: 'Company status updated.', company });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update status.', error: error.message });
  }
};
