import Employee from '../models/Employee.js';
import { employeeSchema, employeeUpdateSchema } from '../validators/employee.js';

export const listEmployees = async (req, res) => {
  try {
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 100);
    const search = String(req.query.search || '').trim();
    const filter = { company: req.user.company, isDeleted: { $ne: true } };

    if (req.query.status === 'active' || req.query.status === 'inactive') {
      filter.status = req.query.status;
    }
    if (req.query.department) filter.department = String(req.query.department);
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { employeeId: { $regex: escaped, $options: 'i' } },
        { firstName: { $regex: escaped, $options: 'i' } },
        { lastName: { $regex: escaped, $options: 'i' } },
        { department: { $regex: escaped, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      Employee.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Employee.countDocuments(filter),
    ]);
    return res.json({ items, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load employees.', error: error.message });
  }
};

export const createEmployee = async (req, res) => {
  try {
    const parsed = employeeSchema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => `${issue.path.join('.') || 'employee'}: ${issue.message}`).join(' ');
      return res.status(400).json({ message: `Invalid employee data. ${details}`, errors: parsed.error.flatten() });
    }

    const employee = await Employee.create({
      ...parsed.data,
      company: req.user.company,
    });

    return res.status(201).json(employee);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An employee with this ID already exists in your company.' });
    }
    return res.status(500).json({ message: 'Failed to create employee.', error: error.message });
  }
};

export const createEmployees = async (req, res) => {
  const createdEmployeeIds = [];
  try {
    if (!Array.isArray(req.body?.employees) || req.body.employees.length === 0) {
      return res.status(400).json({ message: 'Provide at least one employee to save.' });
    }

    const employees = [];
    for (const [index, employee] of req.body.employees.entries()) {
      const parsed = employeeSchema.safeParse({
        ...employee,
        department: typeof employee?.department === 'string' && employee.department.trim() || 'Unassigned',
        designation: typeof employee?.designation === 'string' && employee.designation.trim() || 'Unassigned',
      });
      if (!parsed.success) {
        return res.status(400).json({
          message: `Invalid employee details for entry ${index + 1}.`,
          errors: parsed.error.flatten(),
        });
      }
      employees.push(parsed.data);
    }

    const employeeIds = employees.map((employee) => employee.employeeId);
    if (new Set(employeeIds).size !== employeeIds.length) {
      return res.status(400).json({ message: 'Each employee must have a unique employee ID.' });
    }

    const existingEmployees = await Employee.find({
      company: req.user.company,
      employeeId: { $in: employeeIds },
      isDeleted: { $ne: true },
    }).select('employeeId');
    const existingEmployeeIds = new Set(existingEmployees.map((employee) => employee.employeeId));
    const employeesToCreate = employees.filter((employee) => !existingEmployeeIds.has(employee.employeeId));

    for (const employee of employeesToCreate) {
      const created = await Employee.create({ ...employee, company: req.user.company });
      createdEmployeeIds.push(created._id);
    }

    return res.status(201).json({
      message: 'Employees saved.',
      count: createdEmployeeIds.length,
      alreadyExists: existingEmployees.map((employee) => employee.employeeId),
    });
  } catch (error) {
    if (createdEmployeeIds.length) {
      try {
        await Employee.deleteMany({ _id: { $in: createdEmployeeIds }, company: req.user.company });
      } catch (cleanupError) {
        return res.status(500).json({
          message: 'Saving employees failed and newly created profiles could not be rolled back.',
          error: error.message,
          cleanupError: cleanupError.message,
        });
      }
    }
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An employee with this ID already exists in your company.' });
    }
    return res.status(500).json({ message: 'Failed to save employees.', error: error.message });
  }
};

export const getEmployee = async (req, res) => {
  try {
    const employee = await Employee.findOne({
      _id: req.params.id,
      company: req.user.company,
      isDeleted: { $ne: true },
    }).lean();
    if (!employee) return res.status(404).json({ message: 'Employee not found.' });
    return res.json(employee);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load employee.', error: error.message });
  }
};

export const updateEmployee = async (req, res) => {
  try {
    const parsed = employeeUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => `${issue.path.join('.') || 'employee'}: ${issue.message}`).join(' ');
      return res.status(400).json({ message: `Invalid employee data. ${details}`, errors: parsed.error.flatten() });
    }
    if (Object.keys(parsed.data).length === 0) {
      return res.status(400).json({ message: 'At least one employee field is required.' });
    }

    const employee = await Employee.findOneAndUpdate(
      { _id: req.params.id, company: req.user.company, isDeleted: { $ne: true } },
      { $set: parsed.data },
      { new: true, runValidators: true }
    );

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found.' });
    }

    return res.json(employee);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An employee with this ID already exists in your company.' });
    }
    return res.status(500).json({ message: 'Failed to update employee.', error: error.message });
  }
};

export const deleteEmployee = async (req, res) => {
  try {
    const employee = await Employee.findOneAndUpdate(
      { _id: req.params.id, company: req.user.company, isDeleted: { $ne: true } },
      { $set: { status: 'inactive' } },
      { new: true }
    );
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found.' });
    }
    return res.json({ message: 'Employee deactivated successfully.', employee });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete employee.', error: error.message });
  }
};
