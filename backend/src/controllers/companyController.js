import Company from '../models/Company.js';
import User from '../models/User.js';
import { z } from 'zod';

const companyProfileSchema = z.object({
  companyName: z.string().min(2).max(150).optional(),
  companyEmail: z.string().trim().email().optional(),
  companyPhone: z.string().min(8).max(30).optional(),
  companyAddress: z.string().min(5).max(500).optional(),
  contactPerson: z.string().min(2).max(150).optional(),
}).strict();

export const getCompanyProfile = async (req, res) => {
  try {
    const company = await Company.findById(req.user.company).lean();
    if (!company) {
      return res.status(404).json({ message: 'Company profile not found.' });
    }
    return res.json(company);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load company profile.', error: error.message });
  }
};

export const updateCompanyProfile = async (req, res) => {
  try {
    const parsed = companyProfileSchema.safeParse(req.body);
    if (!parsed.success || !Object.keys(parsed.data || {}).length) {
      return res.status(400).json({ message: 'Provide valid company profile fields.', errors: parsed.error?.flatten() });
    }
    const company = await Company.findByIdAndUpdate(
      req.user.company,
      { $set: parsed.data },
      { new: true, runValidators: true }
    );
    if (!company) {
      return res.status(404).json({ message: 'Company profile not found.' });
    }
    return res.json(company);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update company profile.', error: error.message });
  }
};

export const getUserAccount = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    return res.json(user);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load account data.', error: error.message });
  }
};
