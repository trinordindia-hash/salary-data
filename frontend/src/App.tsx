import { FormEvent, useState } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BriefcaseBusiness,
  Building2,
  CalendarRange,
  DollarSign,
  LayoutDashboard,
  LogOut,
  FileSpreadsheet,
  ShieldCheck,
} from 'lucide-react';
import api from './services/api';

type Employee = {
  _id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string;
  department: string;
  designation: string;
  baseSalary: number;
  allowances: number;
  deductions: number;
  status: 'active' | 'inactive';
};

type EmployeePage = {
  items: Employee[];
  total: number;
  page: number;
  pages: number;
};

type NewEmployeeDetails = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  baseSalary: string;
  allowances: string;
  deductions: string;
};

type ImportPreview = {
  importId: string;
  sourceFileName: string;
  period: string;
  worksheet: string;
  employees: Array<{
    employeeId: string;
    name: string;
    department: string;
    existsInCompany: boolean;
    summary: { present?: number | null; absent?: number | null; leaveTaken?: number | null };
  }>;
  records: Array<{
    employeeId: string;
    employeeName: string;
    date: string;
    status: string;
    originalStatus: string;
    lateBy?: string | null;
    earlyBy?: string | null;
    valid: boolean;
    error?: string | null;
    duration?: string | null;
    overtime?: string | null;
  }>;
  errors: Array<{ employeeId?: string; date?: string; message: string }>;
  warnings: Array<{ message: string; employeeIds?: string[] }>;
  summaryMismatches: Array<{ employeeId?: string; field: string; summary: number; daily: number }>;
  summaryTotals: { present: number; absent: number } | null;
  dailyTotals: { present: number; absent: number } | null;
  counts: {
    employeesDetected: number;
    recordsDetected: number;
    validRecords: number;
    invalidRecords: number;
    duplicateRecords: number;
    unknownEmployees: number;
    summaryMismatches: number;
  };
};

type DuplicateImport = {
  _id: string;
  status: string;
  createdAt: string;
  sourceFileName: string;
  period: string;
};

type EmployeeDetection = {
  sourceFileName: string;
  period: string;
  employees: ImportPreview['employees'];
};

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/employees', label: 'Employees', icon: BriefcaseBusiness },
  { to: '/attendance', label: 'Attendance', icon: CalendarRange },
  { to: '/payroll', label: 'Payroll', icon: DollarSign },
  { to: '/reports', label: 'Reports', icon: FileSpreadsheet },
  { to: '/settings', label: 'Settings', icon: Building2 },
];

const getApiError = (error: unknown) => {
  if (typeof error === 'object' && error && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return error instanceof Error ? error.message : 'Something went wrong.';
};

const formatCurrency = (amount: number, currency = 'INR') => {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount || 0);
  } catch {
    return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(amount || 0);
  }
};

const formatMonthForFilename = (period: string) => {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period);
  if (!match) return period;
  const [, year, month] = match;
  const monthName = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })
    .format(new Date(Date.UTC(Number(year), Number(month) - 1, 1)));
  return `${monthName}-${year}`;
};

function ProtectedLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const token = localStorage.getItem('token');

  if (!token) return <Navigate to="/login" replace state={{ from: location }} />;

  const handleLogout = () => {
    localStorage.removeItem('token');
    queryClient.clear();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-10 hidden w-72 border-r bg-white p-6 shadow-sm md:block">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white">
            <ShieldCheck size={20} />
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Payroll SaaS</p>
            <h1 className="text-xl font-bold">Company Portal</h1>
          </div>
        </div>
        <nav className="space-y-2">
          {navItems.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition ${
                location.pathname === to
                  ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <button
          onClick={handleLogout}
          className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-medium text-slate-700 hover:bg-slate-100"
        >
          <LogOut size={18} />
          Logout
        </button>
      </aside>
      <div className="md:ml-72">
        <nav className="flex gap-2 overflow-x-auto border-b bg-white px-4 py-3 md:hidden">
          {navItems.map(({ to, label }) => <Link className="whitespace-nowrap rounded-lg px-3 py-2 text-sm" key={to} to={to}>{label}</Link>)}
          <button className="whitespace-nowrap px-3 py-2 text-sm" onClick={handleLogout}>Logout</button>
        </nav>
        <main className="p-4 sm:p-8"><Outlet /></main>
      </div>
    </div>
  );
}

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState(searchParams.get('session') === 'expired' ? 'Your session expired or is no longer valid. Sign in again to continue.' : '');
  const [submitting, setSubmitting] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      if (data.user?.role !== 'user') {
        setError('This sign-in is for company accounts. Use the Admin Panel for admin access.');
        return;
      }
      localStorage.setItem('token', data.token);
      navigate((location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/', { replace: true });
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setMessage(data.message);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-xl lg:grid-cols-2">
        <div className="bg-gradient-to-br from-indigo-600 to-blue-700 p-10 text-white">
          <div className="mb-8 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20"><ShieldCheck size={20} /></div>
            <div><p className="text-xs uppercase tracking-[0.2em] text-indigo-100">Multi-company</p><h1 className="text-2xl font-bold">Payroll &amp; Attendance</h1></div>
          </div>
          <h2 className="mb-4 text-4xl font-bold">Workforce operations, together</h2>
          <p className="max-w-md text-indigo-100">Sign in to manage your company’s employees, attendance and payroll records.</p>
        </div>
        <div className="p-8 sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600">Welcome</p>
          <h2 className="mb-8 mt-2 text-3xl font-bold">{forgotMode ? 'Reset password' : 'Sign in'}</h2>
          <form onSubmit={forgotMode ? handleForgotPassword : handleLogin} className="space-y-5">
            <label className="block text-sm font-medium text-slate-700">
              Email
              <input required autoComplete="username" type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 outline-none focus:border-indigo-400" />
            </label>
            {!forgotMode && <label className="block text-sm font-medium text-slate-700">
              Password
              <input required autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 outline-none focus:border-indigo-400" />
            </label>}
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
            <button disabled={submitting} type="submit" className="w-full rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? 'Please wait…' : forgotMode ? 'Send reset link' : 'Log in'}
            </button>
          </form>
          <div className="mt-4 flex justify-between text-sm">
            <button type="button" onClick={() => { setForgotMode((mode) => !mode); setError(''); setMessage(''); }} className="text-indigo-700">{forgotMode ? 'Back to sign in' : 'Forgot password?'}</button>
            <Link to="/reset-password" className="text-slate-500">Have a reset link?</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const token = searchParams.get('token') || '';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!token) return setError('This reset link has no valid token.');
    if (password !== confirmation) return setError('Passwords do not match.');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/reset-password', { token, password });
      setMessage(data.message);
      setTimeout(() => navigate('/login', { replace: true }), 1200);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
    <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-3xl bg-white p-8 shadow-xl">
      <h1 className="text-2xl font-bold">Set a new password</h1>
      <label className="block text-sm font-medium">New password<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3" /></label>
      <label className="block text-sm font-medium">Confirm password<input required minLength={8} type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3" /></label>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
      <button disabled={submitting} className="w-full rounded-xl bg-indigo-600 px-4 py-3 font-medium text-white disabled:opacity-50">{submitting ? 'Updating…' : 'Update password'}</button>
    </form>
  </div>;
}

function PageHeader({ eyebrow, title }: { eyebrow: string; title: string }) {
  return <div className="mb-6"><p className="text-sm font-medium uppercase tracking-[0.2em] text-indigo-600">{eyebrow}</p><h1 className="mt-2 text-3xl font-bold">{title}</h1></div>;
}

function QueryMessage({ loading, error, empty }: { loading: boolean; error?: unknown; empty?: boolean }) {
  if (loading) return <p className="p-6 text-sm text-slate-500">Loading saved data…</p>;
  if (error) return <p role="alert" className="m-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">{getApiError(error)}</p>;
  if (empty) return <p className="p-8 text-center text-sm text-slate-500">No records found. Add your first record to get started.</p>;
  return null;
}

function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get('/dashboard')).data,
  });
  const { data: payrollSettings } = useQuery({
    queryKey: ['payroll-settings'],
    queryFn: async () => (await api.get('/payroll/settings')).data,
  });
  const stats = [
    { label: 'Total employees', value: data?.totalEmployees ?? 0 },
    { label: 'Active employees', value: data?.activeEmployees ?? 0 },
    { label: 'Present today', value: data?.presentToday ?? 0 },
    { label: 'Absent today', value: data?.absentToday ?? 0 },
  ];

  return (
    <div>
      <PageHeader eyebrow="Overview" title="Dashboard" />
      {isLoading || error ? <QueryMessage loading={isLoading} error={error} /> : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => <div key={stat.label} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200"><p className="text-sm text-slate-500">{stat.label}</p><p className="mt-3 text-3xl font-bold">{stat.value}</p></div>)}
          </div>
          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <h2 className="font-semibold">Latest attendance import</h2>
              {data?.latestImport ? <div className="mt-3 text-sm text-slate-600"><p>{data.latestImport.sourceFileName}</p><p>{data.latestImport.period} · {data.latestImport.status}</p></div> : <p className="mt-3 text-sm text-slate-500">No attendance imports yet.</p>}
            </div>
            <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <h2 className="font-semibold">Current payroll estimate</h2>
              <p className="mt-3 text-2xl font-bold">{formatCurrency(data?.estimatedPayroll || 0, payrollSettings?.currency || 'INR')}</p>
              <p className="mt-1 text-sm text-slate-500">{data?.currentPeriod} · {data?.payrollStatus?.replaceAll('_', ' ') || 'not calculated'}</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const emptyEmployeeForm = {
  employeeId: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  department: '',
  designation: '',
  baseSalary: '',
  allowances: '0',
  deductions: '0',
};

function EmployeesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState(emptyEmployeeForm);
  const [formError, setFormError] = useState('');
  const [formNotice, setFormNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const { data, isLoading, error } = useQuery<EmployeePage>({
    queryKey: ['employees', search, page],
    queryFn: async () => (await api.get('/employees', { params: { search, page, limit: 20 } })).data,
  });
  const { data: payrollSettings } = useQuery({
    queryKey: ['payroll-settings'],
    queryFn: async () => (await api.get('/payroll/settings')).data,
  });
  const saveEmployee = useMutation({
    mutationFn: async (payload: typeof emptyEmployeeForm) => {
      const body = {
        ...payload,
        baseSalary: Number(payload.baseSalary),
        allowances: Number(payload.allowances),
        deductions: Number(payload.deductions),
      };
      return editing
        ? api.put(`/employees/${editing._id}`, body)
        : api.post('/employees', body);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      setForm(emptyEmployeeForm);
      setEditing(null);
      setShowForm(false);
      setFormError('');
      setFormNotice(editing ? 'Employee updated successfully.' : 'Employee added successfully.');
    },
    onError: (mutationError) => setFormError(getApiError(mutationError)),
  });
  const deactivate = useMutation({
    mutationFn: (id: string) => api.delete(`/employees/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['employees'] }),
  });

  const beginEdit = (employee: Employee) => {
    setEditing(employee);
    setFormNotice('');
    setFormError('');
    setForm({
      employeeId: employee.employeeId,
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email || '',
      phone: employee.phone || '',
      department: employee.department,
      designation: employee.designation,
      baseSalary: String(employee.baseSalary),
      allowances: String(employee.allowances ?? 0),
      deductions: String(employee.deductions ?? 0),
    });
    setShowForm(true);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    setFormNotice('');
    for (const [field, label] of [['baseSalary', 'Base salary'], ['allowances', 'Allowances'], ['deductions', 'Fixed deductions']]) {
      const amount = Number(form[field as keyof typeof form]);
      if (!Number.isFinite(amount) || amount < 0) {
        setFormError(`${label} must be a non-negative amount.`);
        return;
      }
    }
    saveEmployee.mutate(form);
  };

  return (
    <div>
      <PageHeader eyebrow="People" title="Employees" />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <input aria-label="Search employees" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search by name, ID, or department" className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3" />
        <button onClick={() => { setEditing(null); setForm(emptyEmployeeForm); setFormError(''); setFormNotice(''); setShowForm(true); }} className="rounded-xl bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-700">Add employee</button>
      </div>
      {formNotice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{formNotice}</p>}
      {showForm && (
        <form onSubmit={submit} className="mb-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">{editing ? 'Edit employee' : 'Add employee'}</h2><button type="button" onClick={() => { setShowForm(false); setFormError(''); }} className="text-sm text-slate-500">Close</button></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {([
              ['employeeId', 'Employee ID'],
              ['firstName', 'First name'],
              ['lastName', 'Last name'],
              ['email', 'Email (optional)'],
              ['phone', 'Phone (optional)'],
              ['department', 'Department'],
              ['designation', 'Designation'],
              ['baseSalary', 'Base salary'],
              ['allowances', 'Allowances'],
              ['deductions', 'Fixed deductions'],
            ] as const).map(([field, label]) => (
              <label key={field} className="text-sm font-medium text-slate-700">{label}<input required={!['email', 'phone'].includes(field)} disabled={field === 'employeeId' && Boolean(editing)} type={['baseSalary', 'allowances', 'deductions'].includes(field) ? 'number' : 'text'} min={['baseSalary', 'allowances', 'deductions'].includes(field) ? '0' : undefined} step={['baseSalary', 'allowances', 'deductions'].includes(field) ? '0.01' : undefined} value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label>
            ))}
          </div>
          {formError && <p role="alert" className="mt-3 text-sm text-red-700">{formError}</p>}
          <button disabled={saveEmployee.isPending} className="mt-4 rounded-xl bg-indigo-600 px-4 py-2.5 font-medium text-white disabled:opacity-50">{saveEmployee.isPending ? 'Saving…' : 'Save employee'}</button>
        </form>
      )}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        {isLoading || error || !data?.items.length ? <QueryMessage loading={isLoading} error={error} empty={!isLoading && !error && !data?.items.length} /> : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-slate-600"><tr>{['Employee', 'Department', 'Designation', 'Base salary', 'Status', 'Actions'].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}</tr></thead>
                <tbody className="divide-y divide-slate-200">
                  {data.items.map((employee) => <tr key={employee._id}>
                    <td className="px-4 py-3"><p className="font-medium">{employee.firstName} {employee.lastName}</p><p className="text-xs text-slate-500">{employee.employeeId}</p></td>
                    <td className="px-4 py-3">{employee.department}</td>
                    <td className="px-4 py-3">{employee.designation}</td>
                    <td className="px-4 py-3">{formatCurrency(employee.baseSalary, payrollSettings?.currency || 'INR')}</td>
                    <td className="px-4 py-3 capitalize">{employee.status}</td>
                    <td className="px-4 py-3"><div className="flex gap-3"><button onClick={() => beginEdit(employee)} className="font-medium text-indigo-700">Edit</button>{employee.status === 'active' && <button disabled={deactivate.isPending} onClick={() => { if (window.confirm(`Deactivate ${employee.firstName} ${employee.lastName}?`)) deactivate.mutate(employee._id); }} className="font-medium text-red-700 disabled:opacity-50">Deactivate</button>}</div></td>
                  </tr>)}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t px-4 py-3 text-sm"><span>{data.total} employee(s)</span><div className="flex gap-2"><button disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border px-3 py-1 disabled:opacity-40">Previous</button><span className="px-2 py-1">{page} / {Math.max(data.pages, 1)}</span><button disabled={page >= data.pages} onClick={() => setPage((value) => value + 1)} className="rounded-lg border px-3 py-1 disabled:opacity-40">Next</button></div></div>
          </>
        )}
      </div>
      {deactivate.error && <p role="alert" className="mt-3 text-sm text-red-700">{getApiError(deactivate.error)}</p>}
    </div>
  );
}

function AttendancePage() {
  const queryClient = useQueryClient();
  const now = new Date();
  const [period, setPeriod] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [detection, setDetection] = useState<EmployeeDetection | null>(null);
  const [newEmployeeDetails, setNewEmployeeDetails] = useState<Record<string, NewEmployeeDetails>>({});
  const [requestError, setRequestError] = useState('');
  const [importMessage, setImportMessage] = useState('');
  const [duplicateImport, setDuplicateImport] = useState<DuplicateImport | null>(null);
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const { data: employeesData } = useQuery<EmployeePage>({
    queryKey: ['employees', 'attendance-filter'],
    queryFn: async () => (await api.get('/employees', { params: { page: 1, limit: 100, status: 'active' } })).data,
  });
  const { data, isLoading, error } = useQuery({
    queryKey: ['attendance', period, employeeFilter, departmentFilter, statusFilter],
    queryFn: async () => (await api.get('/attendance/records', { params: {
      month: period,
      page: 1,
      limit: 100,
      employee: employeeFilter || undefined,
      department: departmentFilter || undefined,
      status: statusFilter || undefined,
    } })).data,
  });
  const { data: summaryData } = useQuery({
    queryKey: ['attendance-summary', period, employeeFilter, departmentFilter],
    queryFn: async () => (await api.get('/attendance/summary', { params: {
      month: period,
      employee: employeeFilter || undefined,
      department: departmentFilter || undefined,
    } })).data,
  });
  const detectEmployees = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Choose an .xls or .xlsx file first.');
      const body = new FormData();
      body.append('file', file);
      body.append('period', period);
      return (await api.post('/attendance/import/detect', body)).data as EmployeeDetection;
    },
    onSuccess: (result) => {
      setPeriod(result.period);
      setDetection(result);
      setPreview(null);
      setRequestError('');
      setDuplicateImport(null);
      setNewEmployeeDetails(Object.fromEntries(
        result.employees.filter((employee) => !employee.existsInCompany).map((employee) => {
          const [firstName = '', ...lastNameParts] = employee.name.trim().split(/\s+/);
          return [employee.employeeId, {
            firstName,
            lastName: lastNameParts.join(' '),
            email: '',
            phone: '',
            department: employee.department || '',
            designation: '',
            baseSalary: '',
            allowances: '0',
            deductions: '0',
          }];
        })
      ));
    },
    onError: (mutationError) => {
      const responseData = typeof mutationError === 'object' && mutationError && 'response' in mutationError
        ? (mutationError as { response?: { data?: { import?: DuplicateImport; message?: string } } }).response?.data
        : undefined;
      if (responseData?.import) {
        setDuplicateImport(responseData.import);
        setRequestError('');
        return;
      }
      setRequestError(getApiError(mutationError));
    },
  });
  const previewImport = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Choose an .xls or .xlsx file first.');
      const body = new FormData();
      body.append('file', file);
      body.append('period', period);
      return (await api.post('/attendance/import/preview', body)).data as ImportPreview;
    },
    onSuccess: (result) => {
      setPeriod(result.period);
      setPreview(result);
      setDetection(null);
      setImportMessage('');
      setRequestError('');
      setDuplicateImport(null);
      setNewEmployeeDetails(Object.fromEntries(
        result.employees.filter((employee) => !employee.existsInCompany).map((employee) => {
          const [firstName = '', ...lastNameParts] = employee.name.trim().split(/\s+/);
          return [employee.employeeId, {
            firstName,
            lastName: lastNameParts.join(' '),
            email: '',
            phone: '',
            department: employee.department || '',
            designation: '',
            baseSalary: '',
            allowances: '0',
            deductions: '0',
          }];
        })
      ));
    },
    onError: (mutationError) => {
      const responseData = typeof mutationError === 'object' && mutationError && 'response' in mutationError
        ? (mutationError as { response?: { data?: { import?: DuplicateImport; message?: string } } }).response?.data
        : undefined;
      if (responseData?.import) {
        setDuplicateImport(responseData.import);
        setRequestError('');
        return;
      }
      setRequestError(getApiError(mutationError));
    },
  });
  const replaceDuplicateImport = useMutation({
    mutationFn: async () => {
      if (!duplicateImport) throw new Error('No previous attendance import is selected.');
      return api.delete(`/attendance/imports/${duplicateImport._id}`);
    },
    onSuccess: async () => {
      setDuplicateImport(null);
      setRequestError('');
      await queryClient.invalidateQueries({ queryKey: ['attendance'] });
      detectEmployees.mutate();
    },
    onError: (mutationError) => setRequestError(getApiError(mutationError)),
  });
  const saveNewEmployees = useMutation({
    mutationFn: async () => {
      if (!detection) throw new Error('Scan the workbook before saving employees.');
      const employees = detection.employees
        .filter((employee) => !employee.existsInCompany)
        .map((employee) => {
          const details = newEmployeeDetails[employee.employeeId];
          return {
            ...details,
            employeeId: employee.employeeId,
            email: details.email.trim(),
            phone: details.phone.trim(),
            department: details.department.trim() || 'Unassigned',
            designation: details.designation.trim() || 'Unassigned',
            baseSalary: Number(details.baseSalary),
            allowances: Number(details.allowances || 0),
            deductions: Number(details.deductions || 0),
          };
        });
      return api.post('/employees/bulk', { employees });
    },
    onSuccess: () => {
      setDetection(null);
      setRequestError('');
      setNewEmployeeDetails({});
      previewImport.mutate();
    },
    onError: (mutationError) => setRequestError(getApiError(mutationError)),
  });
  const confirmImport = useMutation({
    mutationFn: async () => {
      if (!preview) throw new Error('Preview an attendance file before confirming.');
      const newEmployees = preview.employees
        .filter((employee) => !employee.existsInCompany)
        .map((employee) => {
          const details = newEmployeeDetails[employee.employeeId];
          return {
            ...details,
            employeeId: employee.employeeId,
            email: details.email.trim(),
            phone: details.phone.trim(),
            department: details.department.trim() || 'Unassigned',
            designation: details.designation.trim() || 'Unassigned',
            baseSalary: Number(details.baseSalary),
            allowances: Number(details.allowances || 0),
            deductions: Number(details.deductions || 0),
          };
        });
      return api.post(`/attendance/imports/${preview.importId}/confirm`, { newEmployees });
    },
    onSuccess: async ({ data: result }) => {
      const newEmployees = result.newEmployees?.map((employee: { employeeId: string; name: string }) =>
        `${employee.name} (${employee.employeeId})`
      ) || [];
      setImportMessage(`Attendance import confirmed.${newEmployees.length ? ` New employees added: ${newEmployees.join(', ')}.` : ''}`);
      setPreview(null);
      setDetection(null);
      setFile(null);
      setNewEmployeeDetails({});
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['attendance'] }),
        queryClient.invalidateQueries({ queryKey: ['employees'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
    onError: (mutationError) => setRequestError(getApiError(mutationError)),
  });

  const downloadErrors = () => {
    if (!preview) return;
    const issues = [
      ...preview.errors,
      ...preview.records.filter((record) => !record.valid).map((record) => ({
        employeeId: record.employeeId,
        date: record.date,
        message: record.error || 'Invalid attendance record',
      })),
      ...preview.summaryMismatches.map((item) => ({
        employeeId: item.employeeId,
        date: '',
        message: `${item.field} summary (${item.summary}) does not match daily total (${item.daily}).`,
      })),
    ];
    const csv = ['Employee ID,Date,Issue', ...issues.map((item) => `"${item.employeeId || ''}","${item.date || ''}","${item.message.replace(/"/g, '""')}"`)].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `attendance-import-errors-${formatMonthForFilename(preview.period)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const missingEmployeeDetails = (employeeId: string) => {
    const details = newEmployeeDetails[employeeId];
    if (!details) return true;
    return details.firstName.trim().length < 2
      || details.lastName.trim().length < 2
      || details.baseSalary === ''
      || !Number.isFinite(Number(details.baseSalary))
      || Number(details.baseSalary) < 0
      || (details.email.trim() !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim()))
      || (details.phone.trim() !== '' && details.phone.trim().length < 8);
  };
  const updateNewEmployeeDetail = (employeeId: string, field: keyof NewEmployeeDetails, value: string) => {
    setRequestError('');
    setNewEmployeeDetails((current) => ({
      ...current,
      [employeeId]: { ...current[employeeId], [field]: value },
    }));
  };

  return (
    <div>
      <PageHeader eyebrow="Operations" title="Attendance" />
      <div className="mb-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="mb-4 text-lg font-semibold">Import attendance workbook</h2>
        <div className="grid gap-3 sm:grid-cols-[180px_1fr_auto]">
          <label className="text-sm font-medium text-slate-700">Attendance month<input type="month" disabled={replaceDuplicateImport.isPending} value={period} onChange={(event) => { setPeriod(event.target.value); setDetection(null); setPreview(null); setDuplicateImport(null); }} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 disabled:bg-slate-100" /></label>
          <label className="text-sm font-medium text-slate-700">Excel file (.xls, .xlsx)<input type="file" disabled={replaceDuplicateImport.isPending} accept=".xls,.xlsx" onChange={(event) => { setFile(event.target.files?.[0] || null); setDetection(null); setPreview(null); setDuplicateImport(null); setNewEmployeeDetails({}); setImportMessage(''); }} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-100" /></label>
          <button disabled={detectEmployees.isPending || previewImport.isPending || replaceDuplicateImport.isPending || !file} onClick={() => detectEmployees.mutate()} className="self-end rounded-xl bg-indigo-600 px-4 py-2.5 font-medium text-white disabled:opacity-50">{detectEmployees.isPending ? 'Finding employees…' : previewImport.isPending ? 'Analyzing attendance…' : 'Scan workbook'}</button>
        </div>
        {importMessage && <p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{importMessage}</p>}
        {requestError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{requestError}</p>}
        {duplicateImport && <div role="status" className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
          <p className="font-medium">This workbook was already imported for {duplicateImport.period}.</p>
          <p className="mt-1 text-sm text-slate-700">{duplicateImport.sourceFileName} · {duplicateImport.status}. Keep the existing data, or remove this import record and only the attendance rows it created, then preview the workbook again. Employee profiles and unrelated attendance will be kept.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => setDuplicateImport(null)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium">Keep existing data</button>
            <button disabled={replaceDuplicateImport.isPending} onClick={() => {
              if (window.confirm(`Remove attendance rows from this import for ${duplicateImport.period} and preview the workbook again? Employee profiles and unrelated attendance will be kept.`)) {
                replaceDuplicateImport.mutate();
              }
            }} className="rounded-lg bg-amber-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-50">{replaceDuplicateImport.isPending ? 'Replacing…' : 'Replace previous import'}</button>
          </div>
        </div>}
        {detection && <div className="mt-5 rounded-xl border border-slate-200 p-4">
          <h3 className="font-semibold">Workbook scan · {detection.period}</h3>
          <p className="mt-1 text-sm text-slate-600">{detection.sourceFileName} · {detection.employees.length} employee(s) detected. Save new employee profiles before analyzing attendance records.</p>
          <div className="mt-3 divide-y rounded-lg border">
            {detection.employees.map((employee) => <p key={employee.employeeId} className="flex flex-wrap justify-between gap-2 px-3 py-2 text-sm">
              <span>{employee.name || 'Name not found'} · {employee.employeeId}</span>
              <span className={employee.existsInCompany ? 'text-emerald-700' : 'text-amber-700'}>{employee.existsInCompany ? 'Already in company' : 'New employee'}</span>
            </p>)}
          </div>
          {detection.employees.some((employee) => !employee.existsInCompany) && <div className="mt-4 space-y-4">
            <h4 className="font-medium">Enter details for each new employee</h4>
            <p className="text-sm text-slate-600">First name, last name, and base salary are required. Email, phone, department, and designation are optional; blank department or designation is saved as “Unassigned.”</p>
            {detection.employees.filter((employee) => !employee.existsInCompany).map((employee) => {
              const details = newEmployeeDetails[employee.employeeId];
              const fields: Array<[keyof NewEmployeeDetails, string, string]> = [
                ['firstName', 'First name (required)', 'text'],
                ['lastName', 'Last name (required)', 'text'],
                ['email', 'Email (optional)', 'email'],
                ['phone', 'Phone (optional)', 'tel'],
                ['department', 'Department (optional)', 'text'],
                ['designation', 'Designation (optional)', 'text'],
                ['baseSalary', 'Base salary (required)', 'number'],
                ['allowances', 'Allowances', 'number'],
                ['deductions', 'Deductions', 'number'],
              ];
              return <div key={employee.employeeId} className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                <p className="mb-3 font-medium">{employee.name || 'Name not found'} · {employee.employeeId}</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {fields.map(([field, label, type]) => <label key={field} className="text-sm font-medium text-slate-700">{label}
                    <input type={type} min={type === 'number' ? '0' : undefined} step={type === 'number' ? '0.01' : undefined}
                      value={details?.[field] ?? ''} onChange={(event) => updateNewEmployeeDetail(employee.employeeId, field, event.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2" />
                  </label>)}
                </div>
              </div>;
            })}
          </div>}
          <div className="mt-4 flex flex-wrap gap-3">
            <button disabled={detectEmployees.isPending || previewImport.isPending || saveNewEmployees.isPending || (detection.employees.some((employee) => !employee.existsInCompany) && detection.employees.some((employee) => !employee.existsInCompany && missingEmployeeDetails(employee.employeeId)))} onClick={() => {
              if (detection.employees.some((employee) => !employee.existsInCompany)) saveNewEmployees.mutate();
              else previewImport.mutate();
            }} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
              {saveNewEmployees.isPending ? 'Saving employees…' : previewImport.isPending ? 'Analyzing…' : detection.employees.some((employee) => !employee.existsInCompany) ? 'Save all & analyze workbook' : 'Analyze workbook'}
            </button>
            <button disabled={saveNewEmployees.isPending || previewImport.isPending} onClick={() => { setDetection(null); setNewEmployeeDetails({}); }} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium disabled:opacity-50">Cancel scan</button>
          </div>
          {detection.employees.some((employee) => !employee.existsInCompany && missingEmployeeDetails(employee.employeeId)) && <p className="mt-2 text-sm text-amber-800">Complete first name, last name, and base salary for each new employee to continue.</p>}
        </div>}
        {preview && (
          <div className="mt-5 border-t pt-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Employees detected', preview.counts.employeesDetected],
                ['Attendance records', preview.counts.recordsDetected],
                ['Valid records', preview.counts.validRecords],
                ['Records with errors', preview.counts.invalidRecords],
                ['Duplicates', preview.counts.duplicateRecords],
                ['New employees', preview.counts.unknownEmployees],
                ['Summary mismatches', preview.counts.summaryMismatches],
              ].map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-xl font-semibold">{value}</p></div>)}
            </div>
            {preview.counts.unknownEmployees > 0 && <div className="mt-4 space-y-4">
              <h3 className="font-semibold">New employees — enter each employee’s details</h3>
              <p className="text-sm text-slate-600">First name, last name, and base salary are required. Email, phone, department, and designation are optional; blank department or designation is saved as “Unassigned.”</p>
              {preview.employees.filter((employee) => !employee.existsInCompany).map((employee) => {
                const details = newEmployeeDetails[employee.employeeId];
                const fields: Array<[keyof NewEmployeeDetails, string, string]> = [
                  ['firstName', 'First name (required)', 'text'],
                  ['lastName', 'Last name (required)', 'text'],
                  ['email', 'Email (optional)', 'email'],
                  ['phone', 'Phone (optional)', 'tel'],
                  ['department', 'Department (optional)', 'text'],
                  ['designation', 'Designation (optional)', 'text'],
                  ['baseSalary', 'Base salary (required)', 'number'],
                  ['allowances', 'Allowances', 'number'],
                  ['deductions', 'Deductions', 'number'],
                ];
                return <div key={employee.employeeId} className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                  <p className="mb-3 font-medium">{employee.name || 'Name not found'} · {employee.employeeId} <span className="text-sm text-amber-800">New employee</span></p>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {fields.map(([field, label, type]) => <label key={field} className="text-sm font-medium text-slate-700">{label}
                      <input type={type} min={type === 'number' ? '0' : undefined} step={type === 'number' ? '0.01' : undefined}
                        value={details?.[field] ?? ''} onChange={(event) => updateNewEmployeeDetail(employee.employeeId, field, event.target.value)}
                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2" />
                    </label>)}
                  </div>
                </div>;
              })}
            </div>}
            {preview.summaryTotals && preview.dailyTotals && <div className="mt-4 overflow-x-auto rounded-xl border">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50"><tr>{['Employee ID', 'Employee', 'Present', 'Absent', 'Company match'].map((name) => <th key={name} className="px-3 py-2">{name}</th>)}</tr></thead>
                <tbody className="divide-y">{preview.employees.map((employee) => <tr key={employee.employeeId}>
                  <td className="px-3 py-2 font-medium">{employee.employeeId}</td>
                  <td className="px-3 py-2">{employee.name || 'Name not found'}</td>
                  <td className="px-3 py-2">{employee.summary.present ?? '—'}</td>
                  <td className="px-3 py-2">{employee.summary.absent ?? '—'}</td>
                  <td className={`px-3 py-2 ${employee.existsInCompany ? 'text-emerald-700' : 'text-amber-700'}`}>{employee.existsInCompany ? 'Matched' : 'New employee — details required'}</td>
                </tr>)}</tbody>
                <tfoot className="border-t bg-slate-50 font-semibold"><tr><td className="px-3 py-2" colSpan={2}>Workbook summary / daily total</td><td className="px-3 py-2">{preview.summaryTotals.present} / {preview.dailyTotals.present}</td><td className="px-3 py-2">{preview.summaryTotals.absent} / {preview.dailyTotals.absent}</td><td className="px-3 py-2">{preview.summaryMismatches.length ? 'Mismatch' : 'Match'}</td></tr></tfoot>
              </table>
            </div>}
            {preview.summaryMismatches.length > 0 && <p className="mt-3 text-sm text-amber-700">Daily attendance does not match one or more workbook summaries.</p>}
            {preview.records.length === 0 ? <p className="mt-4 text-sm text-slate-500">No date-wise attendance entries were detected.</p> : (
              <div className="mt-4 max-h-80 overflow-auto rounded-xl border">
                <table className="min-w-full text-left text-sm">
                  <thead className="sticky top-0 bg-slate-50"><tr>{['Employee', 'Date', 'Original status', 'Payroll status', 'Duration', 'Overtime', 'Validation'].map((name) => <th key={name} className="px-3 py-2">{name}</th>)}</tr></thead>
                  <tbody className="divide-y">{preview.records.slice(0, 500).map((record, index) => <tr key={`${record.employeeId}:${record.date}:${index}`}><td className="px-3 py-2">{record.employeeName || record.employeeId}<span className="ml-1 text-xs text-slate-500">{record.employeeId}</span></td><td className="px-3 py-2">{record.date}</td><td className="px-3 py-2">{record.originalStatus || '—'}</td><td className="px-3 py-2">{record.status}</td><td className="px-3 py-2">{record.duration || '—'}</td><td className="px-3 py-2">{record.overtime || '—'}</td><td className={`px-3 py-2 ${record.valid ? 'text-emerald-700' : 'text-red-700'}`}>{record.valid ? 'Valid' : record.error}</td></tr>)}</tbody>
                </table>
                {preview.records.length > 500 && <p className="p-2 text-xs text-slate-500">Showing the first 500 rows in preview; all detected rows will be validated.</p>}
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-3">
              <button onClick={downloadErrors} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium">Download error report</button>
              <button disabled={confirmImport.isPending || preview.counts.validRecords === 0 || preview.employees.some((employee) => !employee.existsInCompany && missingEmployeeDetails(employee.employeeId))} onClick={() => confirmImport.mutate()} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{confirmImport.isPending ? 'Saving…' : 'Confirm valid records'}</button>
              <button onClick={() => { setPreview(null); setRequestError(''); }} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium">Discard preview</button>
            </div>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className="flex flex-wrap items-end gap-3 border-b px-5 py-4">
          <div className="mr-auto"><h2 className="font-semibold">Saved attendance · {period}</h2><p className="text-sm text-slate-500">{data?.total || 0} matching record(s)</p></div>
          <label className="text-xs font-medium text-slate-600">Employee<select value={employeeFilter} onChange={(event) => setEmployeeFilter(event.target.value)} className="mt-1 block rounded-lg border px-2 py-2 text-sm"><option value="">All employees</option>{employeesData?.items.map((employee) => <option key={employee._id} value={employee._id}>{employee.employeeId} · {employee.firstName} {employee.lastName}</option>)}</select></label>
          <label className="text-xs font-medium text-slate-600">Department<select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)} className="mt-1 block rounded-lg border px-2 py-2 text-sm"><option value="">All departments</option>{[...new Set(employeesData?.items.map((employee) => employee.department).filter(Boolean) || [])].map((department) => <option key={department} value={department}>{department}</option>)}</select></label>
          <label className="text-xs font-medium text-slate-600">Status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="mt-1 block rounded-lg border px-2 py-2 text-sm"><option value="">All statuses</option>{['present', 'absent', 'leave', 'paid_leave', 'weekly_off', 'holiday'].map((status) => <option key={status} value={status}>{status.replace('_', ' ')}</option>)}</select></label>
        </div>
        {!!summaryData?.items?.length && <div className="overflow-x-auto border-b"><table className="min-w-full text-left text-xs"><thead className="bg-indigo-50 text-indigo-900"><tr>{['Employee summary', 'Present', 'Absent', 'Paid leave', 'Unpaid leave', 'Weekly off', 'Hours', 'Overtime (min)', 'Late (min)', 'Early (min)'].map((name) => <th key={name} className="px-3 py-2">{name}</th>)}</tr></thead><tbody className="divide-y">{summaryData.items.map((row: any) => <tr key={row._id}><td className="px-3 py-2">{row.employeeName}<span className="ml-1 text-slate-500">{row.employeeId}</span></td><td className="px-3 py-2">{row.presentDays}</td><td className="px-3 py-2">{row.absentDays}</td><td className="px-3 py-2">{row.paidLeaveDays}</td><td className="px-3 py-2">{row.unpaidLeaveDays}</td><td className="px-3 py-2">{row.weeklyOffs}</td><td className="px-3 py-2">{Number(row.totalHours || 0).toFixed(2)}</td><td className="px-3 py-2">{row.overtimeMinutes}</td><td className="px-3 py-2">{row.lateMinutes}</td><td className="px-3 py-2">{row.earlyMinutes}</td></tr>)}</tbody></table></div>}
        {isLoading || error || !data?.items?.length ? <QueryMessage loading={isLoading} error={error} empty={!isLoading && !error && !data?.items?.length} /> : (
          <div className="overflow-x-auto"><table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600"><tr>{['Employee ID', 'Employee', 'Department', 'Date', 'Status', 'Duration', 'Overtime'].map((name) => <th key={name} className="px-4 py-3">{name}</th>)}</tr></thead>
            <tbody className="divide-y">{data.items.map((record: any) => <tr key={record._id}><td className="px-4 py-3">{record.employeeId}</td><td className="px-4 py-3">{record.employeeName}</td><td className="px-4 py-3">{record.department}</td><td className="px-4 py-3">{String(record.date).slice(0, 10)}</td><td className="px-4 py-3 capitalize">{record.status}</td><td className="px-4 py-3">{record.duration || '—'}</td><td className="px-4 py-3">{record.overtime || '—'}</td></tr>)}</tbody>
          </table></div>
        )}
      </div>
    </div>
  );
}

function PayrollPage() {
  const queryClient = useQueryClient();
  const { data: payrollSettings } = useQuery({
    queryKey: ['payroll-settings'],
    queryFn: async () => (await api.get('/payroll/settings')).data,
  });
  const now = new Date();
  const [period, setPeriod] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
  const [actionError, setActionError] = useState('');
  const [preview, setPreview] = useState<any>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ['payroll-runs'],
    queryFn: async () => (await api.get('/payroll/runs')).data,
  });
  const calculate = useMutation({
    mutationFn: async () => (await api.post('/payroll/calculate', { payPeriod: period })).data,
    onSuccess: (result) => { setPreview(result); setActionError(''); },
    onError: (requestError) => setActionError(getApiError(requestError)),
  });
  const finalize = useMutation({
    mutationFn: () => api.post('/payroll/finalize', { payPeriod: period }),
    onSuccess: async () => {
      setPreview(null);
      setActionError('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['payroll-runs'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
    onError: (requestError) => setActionError(getApiError(requestError)),
  });
  const downloadPayroll = async () => {
    try {
      const { data: fileData } = await api.get('/reports/payroll/export', {
        params: { period },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(fileData);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `payroll-report-${formatMonthForFilename(period)}.xlsx`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      setActionError(getApiError(requestError));
    }
  };
  const downloadSlip = async (run: any) => {
    try {
      const { data: fileData } = await api.get(`/payroll/runs/${run._id}/slip`, { responseType: 'blob' });
      const url = URL.createObjectURL(fileData);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `salary-slip-${formatMonthForFilename(run.payPeriod)}-${run.employee?.employeeId || run._id}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      setActionError(getApiError(requestError));
    }
  };
  return (
    <div>
      <PageHeader eyebrow="Compensation" title="Payroll processing" />
      <div className="mb-5 flex flex-wrap items-end gap-3 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <label className="text-sm font-medium">Payroll period<input type="month" value={period} onChange={(event) => { setPeriod(event.target.value); setPreview(null); }} className="mt-1 block rounded-lg border border-slate-200 px-3 py-2" /></label>
        <button disabled={calculate.isPending || finalize.isPending} onClick={() => calculate.mutate()} className="rounded-xl bg-indigo-600 px-4 py-2.5 font-medium text-white disabled:opacity-50">{calculate.isPending ? 'Calculating…' : 'Preview payroll'}</button>
        <button disabled={calculate.isPending || finalize.isPending} onClick={downloadPayroll} className="rounded-xl border border-slate-300 px-4 py-2.5 font-medium disabled:opacity-50">Export payroll</button>
      </div>
      {actionError && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{actionError}</p>}
      {preview && <div className="mb-6 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4"><div><h2 className="font-semibold">Payroll preview · {preview.payPeriod}</h2><p className="text-sm text-slate-500">{preview.employeeCount} employees · Based on saved salary, attendance, and company settings</p></div><button disabled={finalize.isPending} onClick={() => { if (window.confirm(`Finalize payroll for ${period}? This creates immutable payroll records.`)) finalize.mutate(); }} className="rounded-xl bg-emerald-600 px-4 py-2.5 font-medium text-white disabled:opacity-50">{finalize.isPending ? 'Finalizing…' : 'Finalize payroll'}</button></div>
        <p className="border-b bg-slate-50 px-5 py-3 text-xs text-slate-600">Unpaid days are reflected in base earnings when the formula uses salary proration; otherwise they appear as absence deductions. Deductions above gross pay are shown as unapplied, and net pay cannot fall below zero.</p>
        <div className="overflow-x-auto"><table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600"><tr>{['Employee', 'Present', 'Absent', 'Paid days', 'Unpaid days', 'Base earnings', 'Allowances', 'Overtime pay', 'Absence deducted', 'Fixed deductions', 'Tax deducted', 'Gross', 'Deductions applied', 'Unapplied deductions', 'Net pay'].map((name) => <th key={name} className="px-3 py-3">{name}</th>)}</tr></thead>
          <tbody className="divide-y">{preview.calculations.map((item: any) => {
            const currency = preview.settings?.currency || payrollSettings?.currency || 'INR';
            const absenceUnapplied = item.breakdown.absenceDeduction - item.breakdown.appliedAbsenceDeduction;
            const fixedUnapplied = item.breakdown.fixedDeductions - item.breakdown.appliedFixedDeductions;
            const taxUnapplied = item.breakdown.tax - item.breakdown.appliedTax;
            return <tr key={item.employee.id}>
              <td className="px-3 py-3"><p className="font-medium">{item.employee.name}</p><p className="text-xs text-slate-500">{item.employee.employeeId}</p></td>
              <td className="px-3 py-3">{item.breakdown.presentDays}</td><td className="px-3 py-3">{item.breakdown.absentDays}</td>
              <td className="px-3 py-3">{item.breakdown.paidDays}</td><td className="px-3 py-3">{item.breakdown.unpaidDays}</td>
              <td className="px-3 py-3">{formatCurrency(item.breakdown.baseEarnings, currency)}</td>
              <td className="px-3 py-3">{formatCurrency(item.breakdown.allowances, currency)}</td>
              <td className="px-3 py-3">{formatCurrency(item.breakdown.overtimePayment, currency)}</td>
              <td className="px-3 py-3">{formatCurrency(item.breakdown.appliedAbsenceDeduction, currency)}{absenceUnapplied > 0 && <p className="text-xs text-amber-700">{formatCurrency(absenceUnapplied, currency)} unapplied</p>}</td>
              <td className="px-3 py-3">{formatCurrency(item.breakdown.appliedFixedDeductions, currency)}{fixedUnapplied > 0 && <p className="text-xs text-amber-700">{formatCurrency(fixedUnapplied, currency)} unapplied</p>}</td>
              <td className="px-3 py-3">{formatCurrency(item.breakdown.appliedTax, currency)}{taxUnapplied > 0 && <p className="text-xs text-amber-700">{formatCurrency(taxUnapplied, currency)} unapplied</p>}</td>
              <td className="px-3 py-3">{formatCurrency(item.grossSalary, currency)}</td>
              <td className="px-3 py-3">{formatCurrency(item.deductions, currency)}</td>
              <td className="px-3 py-3">{formatCurrency(item.breakdown.unappliedDeductions, currency)}</td>
              <td className="px-3 py-3 font-semibold">{formatCurrency(item.netSalary, currency)}</td>
            </tr>;
          })}</tbody>
        </table></div>
      </div>}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        {isLoading || error || !data?.length ? <QueryMessage loading={isLoading} error={error} empty={!isLoading && !error && !data?.length} /> : (
          <div className="overflow-x-auto"><table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600"><tr>{['Employee', 'Period', 'Gross', 'Deductions', 'Net pay', 'Status', 'Slip'].map((name) => <th key={name} className="px-4 py-3">{name}</th>)}</tr></thead>
            <tbody className="divide-y">{data.map((run: any) => <tr key={run._id}><td className="px-4 py-3">{run.employee ? `${run.employee.firstName} ${run.employee.lastName}` : 'Employee no longer available'}</td><td className="px-4 py-3">{run.payPeriod}</td><td className="px-4 py-3">{formatCurrency(run.grossSalary, run.settingsSnapshot?.currency || payrollSettings?.currency || 'INR')}</td><td className="px-4 py-3">{formatCurrency(run.deductions, run.settingsSnapshot?.currency || payrollSettings?.currency || 'INR')}</td><td className="px-4 py-3 font-medium">{formatCurrency(run.netSalary, run.settingsSnapshot?.currency || payrollSettings?.currency || 'INR')}</td><td className="px-4 py-3 capitalize">{run.status}</td><td className="px-4 py-3"><button onClick={() => downloadSlip(run)} className="font-medium text-indigo-700 hover:underline">Download</button></td></tr>)}</tbody>
          </table></div>
        )}
      </div>
    </div>
  );
}

function SettingsPage() {
  const queryClient = useQueryClient();
  const [settingsMessage, setSettingsMessage] = useState('');
  const [formulaResult, setFormulaResult] = useState<number | null>(null);
  const { data: company, isLoading: companyLoading, error: companyError } = useQuery({
    queryKey: ['company-profile'],
    queryFn: async () => (await api.get('/company/profile')).data,
  });
  const { data: settings, isLoading: settingsLoading, error: settingsError } = useQuery({
    queryKey: ['payroll-settings'],
    queryFn: async () => (await api.get('/payroll/settings')).data,
  });
  const saveSettings = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.put('/payroll/settings', body),
    onSuccess: async () => {
      setSettingsMessage('Payroll settings saved.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['payroll-settings'] }),
        queryClient.invalidateQueries({ queryKey: ['company-profile'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
    onError: (saveError) => setSettingsMessage(getApiError(saveError)),
  });
  const saveCompany = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.put('/company/profile', body),
    onSuccess: async () => {
      setSettingsMessage('Company profile saved.');
      await queryClient.invalidateQueries({ queryKey: ['company-profile'] });
    },
    onError: (saveError) => setSettingsMessage(getApiError(saveError)),
  });
  const testFormula = useMutation({
    mutationFn: async (formula: string) => (await api.post('/payroll/settings/test-formula', {
      formula,
      variables: {
        basicSalary: 3000,
        salaryProration: 3000,
        monthlySalary: 3000,
        allowances: 500,
        overtimePayment: 0,
        presentDays: 30,
        absentDays: 0,
        paidLeaveDays: 0,
        unpaidLeaveDays: 0,
        weeklyOffDays: 0,
        paidDays: 30,
        unpaidDays: 0,
        overtimeHours: 0,
      },
    })).data.result,
    onSuccess: (result: number) => { setFormulaResult(result); setSettingsMessage('Formula tested successfully with the displayed sample variables.'); },
    onError: (testError) => { setFormulaResult(null); setSettingsMessage(getApiError(testError)); },
  });

  const handleSettingsSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    saveSettings.mutate({
      payCycle: String(formData.get('payCycle')),
      currency: String(formData.get('currency')),
      salaryBasis: String(formData.get('salaryBasis')),
      salaryDivisor: Number(formData.get('salaryDivisor')),
      standardHours: Number(formData.get('standardHours')),
      overtimeMultiplier: Number(formData.get('overtimeMultiplier')),
      overtimeHourlyRate: Number(formData.get('overtimeHourlyRate')),
      taxRate: Number(formData.get('taxRate')) / 100,
      paidWeeklyOffs: formData.get('paidWeeklyOffs') === 'on',
      paidLeaveDays: Number(formData.get('paidLeaveDays')),
      formula: String(formData.get('formula')),
    });
  };

  const handleCompanySubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    saveCompany.mutate({
      companyName: String(formData.get('companyName')),
      companyEmail: String(formData.get('companyEmail')),
      companyPhone: String(formData.get('companyPhone')),
      companyAddress: String(formData.get('companyAddress')),
      contactPerson: String(formData.get('contactPerson')),
    });
  };
  return (
    <div>
      <PageHeader eyebrow="Preferences" title="Company settings" />
      {settingsMessage && <p role="status" className={`mb-4 rounded-xl p-3 text-sm ${settingsMessage.toLowerCase().includes('saved') || settingsMessage.toLowerCase().includes('successfully') ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{settingsMessage}</p>}
      {(companyLoading || settingsLoading || companyError || settingsError) && <QueryMessage loading={companyLoading || settingsLoading} error={companyError || settingsError} />}
      {!companyLoading && !companyError && company && <div key={company.updatedAt} className="mb-5 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="mb-4 text-lg font-semibold">Company profile</h2>
        <form onSubmit={handleCompanySubmit} className="grid gap-3 sm:grid-cols-2">
          {([
            ['companyName', 'Company name'],
            ['companyEmail', 'Contact email'],
            ['companyPhone', 'Phone'],
            ['companyAddress', 'Address'],
            ['contactPerson', 'Contact person'],
          ] as const).map(([field, label]) => <label key={field} className="text-sm font-medium">{label}<input required name={field} type={field === 'companyEmail' ? 'email' : 'text'} defaultValue={company[field]} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label>)}
          <div className="sm:col-span-2"><button disabled={saveCompany.isPending} className="rounded-xl border border-slate-300 px-4 py-2.5 font-medium disabled:opacity-50">{saveCompany.isPending ? 'Saving…' : 'Save company profile'}</button></div>
        </form>
      </div>}
      {!settingsLoading && !settingsError && settings && <div key={settings.updatedAt} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="mb-4 text-lg font-semibold">Payroll configuration</h2>
        <form onSubmit={handleSettingsSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-medium">Salary frequency<select name="payCycle" defaultValue={settings.payCycle || 'monthly'} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2"><option value="monthly">Monthly</option><option value="weekly">Weekly</option><option value="biweekly">Biweekly</option></select></label>
          <label className="text-sm font-medium">Currency<select name="currency" defaultValue={settings.currency || 'INR'} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2"><option value="INR">INR (₹)</option><option value="USD">USD ($)</option><option value="EUR">EUR (€)</option><option value="GBP">GBP (£)</option></select></label>
          <label className="text-sm font-medium">Salary basis<select name="salaryBasis" defaultValue={settings.salaryBasis || 'fixed_days'} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2"><option value="fixed_days">Fixed divisor</option><option value="calendar_days">Calendar days</option></select></label>
          <label className="text-sm font-medium">Salary divisor<input required name="salaryDivisor" type="number" min="1" max="366" defaultValue={settings.salaryDivisor || 30} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2" /></label>
          <label className="text-sm font-medium">Standard hours per day<input required name="standardHours" type="number" min="1" max="24" step="0.25" defaultValue={settings.standardHours || 8} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2" /></label>
          <label className="text-sm font-medium">Overtime multiplier<input required name="overtimeMultiplier" type="number" min="0" max="10" step="0.1" defaultValue={settings.overtimeMultiplier || 1.5} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2" /></label>
          <label className="text-sm font-medium">Overtime hourly rate (0 = derive)<input required name="overtimeHourlyRate" type="number" min="0" step="0.01" defaultValue={settings.overtimeHourlyRate || 0} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2" /></label>
          <label className="text-sm font-medium">Tax rate (%)<input required name="taxRate" type="number" min="0" max="100" step="0.01" defaultValue={Number(settings.taxRate || 0) * 100} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2" /></label>
          <label className="text-sm font-medium">Paid leave days<input required name="paidLeaveDays" type="number" min="0" max="366" defaultValue={settings.paidLeaveDays || 0} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2" /></label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm"><input name="paidWeeklyOffs" type="checkbox" defaultChecked={settings.paidWeeklyOffs !== false} />Pay weekly offs</label>
          <label className="text-sm font-medium sm:col-span-2 lg:col-span-3">Payroll formula <span className="font-normal text-slate-500">(numeric variables: basicSalary, salaryProration, monthlySalary, allowances, overtimePayment, presentDays, absentDays, paidLeaveDays, unpaidLeaveDays, weeklyOffDays, paidDays, unpaidDays, overtimeHours)</span><textarea required name="formula" maxLength={500} defaultValue={settings.formula} rows={2} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" /></label>
          <div className="flex flex-wrap gap-3 sm:col-span-2 lg:col-span-3"><button disabled={saveSettings.isPending || testFormula.isPending} className="rounded-xl bg-indigo-600 px-4 py-2.5 font-medium text-white disabled:opacity-50">{saveSettings.isPending ? 'Saving…' : 'Save payroll settings'}</button><button type="button" disabled={testFormula.isPending || saveSettings.isPending} onClick={(event) => { const form = event.currentTarget.form; const formula = new FormData(form || undefined).get('formula'); if (typeof formula === 'string') testFormula.mutate(formula); }} className="rounded-xl border border-slate-300 px-4 py-2.5 font-medium disabled:opacity-50">{testFormula.isPending ? 'Testing…' : 'Test formula'}</button>{formulaResult !== null && <span className="self-center text-sm text-slate-600">Sample result: {formatCurrency(formulaResult, settings.currency || 'INR')}</span>}</div>
        </form>
      </div>}
    </div>
  );
}

function ReportsPage() {
  const now = new Date();
  const [period, setPeriod] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState('');

  const download = async (path: string, name: string) => {
    setError('');
    setDownloading(name);
    try {
      const { data } = await api.get(path, { params: path.includes('employees') ? {} : { period }, responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${name}${name === 'employees' ? '' : `-${formatMonthForFilename(period)}`}.xlsx`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setDownloading('');
    }
  };

  return <div>
    <PageHeader eyebrow="Exports" title="Reports" />
    <div className="mb-5 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <label className="text-sm font-medium">Report month<input type="month" value={period} onChange={(event) => setPeriod(event.target.value)} className="mt-1 block rounded-lg border border-slate-200 px-3 py-2" /></label>
    </div>
    {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div className="grid gap-4 md:grid-cols-3">
      {[
        ['Attendance report', '/reports/attendance/export', 'attendance-report'],
        ['Payroll report', '/reports/payroll/export', 'payroll-report'],
        ['Employee list', '/reports/employees/export', 'employees'],
      ].map(([label, path, name]) => <div key={path} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200"><h2 className="font-semibold">{label}</h2><p className="mt-2 text-sm text-slate-500">Export saved company data as an Excel workbook.</p><button disabled={Boolean(downloading)} onClick={() => download(path, name)} className="mt-4 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium disabled:opacity-50">{downloading === name ? 'Preparing…' : 'Download Excel'}</button></div>)}
    </div>
  </div>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/employees" element={<EmployeesPage />} />
        <Route path="/attendance" element={<AttendancePage />} />
        <Route path="/payroll" element={<PayrollPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
