import { FormEvent, useState } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, LayoutDashboard, LogOut, ShieldCheck } from 'lucide-react';
import api from './services/api';

type Company = {
  _id: string;
  companyName: string;
  companyEmail: string;
  companyPhone: string;
  companyAddress: string;
  contactPerson: string;
  loginEmail: string;
  accountStatus: 'active' | 'inactive';
  createdAt: string;
};

type CompanyForm = {
  companyName: string;
  companyEmail: string;
  companyPhone: string;
  companyAddress: string;
  contactPerson: string;
  loginEmail: string;
  initialPassword: string;
};

const blankCompany: CompanyForm = {
  companyName: '',
  companyEmail: '',
  companyPhone: '',
  companyAddress: '',
  contactPerson: '',
  loginEmail: '',
  initialPassword: '',
};

const getApiError = (error: unknown) => {
  if (typeof error === 'object' && error && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return error instanceof Error ? error.message : 'Something went wrong.';
};

function ProtectedLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  if (!localStorage.getItem('admin-token')) return <Navigate to="/login" replace state={{ from: location }} />;

  const logout = () => {
    localStorage.removeItem('admin-token');
    queryClient.clear();
    navigate('/login', { replace: true });
  };
  const links = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/companies', label: 'Companies', icon: Building2 },
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <aside className="fixed inset-y-0 left-0 hidden w-72 border-r bg-slate-900 p-6 text-slate-100 md:block">
        <div className="mb-8 flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600"><ShieldCheck size={20} /></div><div><p className="text-xs uppercase tracking-[0.2em] text-slate-400">Admin</p><h1 className="text-xl font-bold">Payroll Admin</h1></div></div>
        <nav className="space-y-2">{links.map(({ to, label, icon: Icon }) => <Link key={to} to={to} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium ${location.pathname === to ? 'bg-indigo-500/20 text-white' : 'text-slate-300 hover:bg-slate-800'}`}><Icon size={18} />{label}</Link>)}</nav>
        <button onClick={logout} className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-slate-200 hover:bg-slate-700"><LogOut size={18} />Logout</button>
      </aside>
      <div className="md:ml-72">
        <nav className="flex gap-2 border-b bg-slate-900 px-4 py-3 text-white md:hidden"><Link to="/">Dashboard</Link><Link to="/companies">Companies</Link><button className="ml-auto" onClick={logout}>Logout</button></nav>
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
  const [registerMode, setRegisterMode] = useState(false);
  const [confirmation, setConfirmation] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      if (data.user?.role !== 'admin') {
        setError('This sign-in is for administrators only.');
        return;
      }
      localStorage.setItem('admin-token', data.token);
      navigate((location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/', { replace: true });
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const forgotPassword = async (event: FormEvent<HTMLFormElement>) => {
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

  const registerAdmin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (password !== confirmation) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/register-admin', { email, password });
      setMessage(data.message);
      setRegisterMode(false);
      setForgotMode(false);
      setConfirmation('');
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const clearLoginMode = (mode: 'login' | 'register' | 'forgot') => {
    setRegisterMode(mode === 'register');
    setForgotMode(mode === 'forgot');
    setError('');
    setMessage('');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl ring-1 ring-slate-200">
        <div className="mb-8 flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white"><ShieldCheck size={20} /></div><div><p className="text-xs uppercase tracking-[0.2em] text-slate-500">Secure access</p><h1 className="text-2xl font-bold">Admin login</h1></div></div>
        <h2 className="mb-5 text-lg font-semibold">{registerMode ? 'Create admin account' : forgotMode ? 'Request a password reset' : 'Sign in'}</h2>
        <form onSubmit={registerMode ? registerAdmin : forgotMode ? forgotPassword : submit} className="space-y-5">
          <label className="block text-sm font-medium">Email<input required type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3" /></label>
          {!forgotMode && <label className="block text-sm font-medium">Password<input required minLength={registerMode ? 12 : 6} maxLength={128} type="password" autoComplete={registerMode ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3" /></label>}
          {registerMode && <>
            <label className="block text-sm font-medium">Confirm password<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3" /></label>
          </>}
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
          <button disabled={submitting} className="w-full rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{submitting ? 'Please wait…' : registerMode ? 'Create admin account' : forgotMode ? 'Send reset link' : 'Log in'}</button>
        </form>
        <div className="mt-4 flex flex-wrap justify-between gap-3 text-sm">
          <button type="button" onClick={() => clearLoginMode(forgotMode ? 'login' : 'forgot')} className="text-indigo-700">{forgotMode ? 'Back to sign in' : 'Forgot password?'}</button>
          {import.meta.env.DEV && <button type="button" onClick={() => clearLoginMode(registerMode ? 'login' : 'register')} className="text-indigo-700">{registerMode ? 'Back to sign in' : 'Register admin'}</button>}
          {!registerMode && <Link to="/reset-password" className="text-slate-500">Have a reset link?</Link>}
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

function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => (await api.get('/admin/dashboard')).data,
  });
  return (
    <div>
      <div className="mb-6"><p className="text-sm uppercase tracking-[0.2em] text-indigo-500">Operations</p><h1 className="mt-2 text-3xl font-bold">Admin dashboard</h1></div>
      {isLoading ? <p className="p-4 text-slate-500">Loading account data…</p> : error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{getApiError(error)}</p> : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ['Total companies', data.totalCompanies],
              ['Active companies', data.activeCompanies],
              ['Inactive companies', data.inactiveCompanies],
              ['Total users', data.totalUsers],
            ].map(([label, value]) => <div key={label} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200"><p className="text-sm text-slate-500">{label}</p><p className="mt-3 text-3xl font-bold">{value}</p></div>)}
          </div>
          <div className="mt-6 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
            <h2 className="border-b px-5 py-4 font-semibold">Recent company registrations</h2>
            {data.recentCompanies.length ? <div className="divide-y">{data.recentCompanies.map((company: Company) => <div key={company._id} className="flex flex-wrap justify-between gap-2 px-5 py-4"><span className="font-medium">{company.companyName}</span><span className="text-sm text-slate-500">{new Date(company.createdAt).toLocaleDateString()} · {company.accountStatus}</span></div>)}</div> : <p className="p-6 text-sm text-slate-500">No companies registered yet.</p>}
          </div>
        </>
      )}
    </div>
  );
}

function CompaniesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<CompanyForm>(blankCompany);
  const [editing, setEditing] = useState<Company | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const { data, isLoading, error } = useQuery({
    queryKey: ['companies', search, page],
    queryFn: async () => (await api.get('/admin/companies', { params: { search, page, limit: 10 } })).data,
  });
  const save = useMutation({
    mutationFn: async (payload: CompanyForm) => {
      if (editing) {
        const { loginEmail, initialPassword, ...editable } = payload;
        void loginEmail;
        void initialPassword;
        return api.patch(`/admin/companies/${editing._id}`, editable);
      }
      return api.post('/admin/companies', { ...payload, accountStatus: 'active' });
    },
    onSuccess: async () => {
      setShowForm(false);
      setEditing(null);
      setForm(blankCompany);
      setErrorMessage('');
      setSuccessMessage(editing ? 'Company details updated.' : 'Company account created.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['companies'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] }),
      ]);
    },
    onError: (saveError) => setErrorMessage(getApiError(saveError)),
  });
  const toggleStatus = useMutation({
    mutationFn: (id: string) => api.patch(`/admin/companies/${id}/status`),
    onSuccess: async () => {
      setErrorMessage('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['companies'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] }),
      ]);
    },
    onError: (statusError) => setErrorMessage(getApiError(statusError)),
  });
  const sendPasswordReset = useMutation({
    mutationFn: (email: string) => api.post('/auth/forgot-password', { email }),
    onSuccess: () => {
      setErrorMessage('');
      setSuccessMessage('Password reset instructions were sent if the account is eligible.');
    },
    onError: (resetError) => setErrorMessage(getApiError(resetError)),
  });

  const startCreate = () => {
    setEditing(null);
    setForm(blankCompany);
    setShowForm(true);
    setErrorMessage('');
    setSuccessMessage('');
  };
  const startEdit = (company: Company) => {
    setEditing(company);
    setForm({
      companyName: company.companyName,
      companyEmail: company.companyEmail,
      companyPhone: company.companyPhone,
      companyAddress: company.companyAddress,
      contactPerson: company.contactPerson,
      loginEmail: company.loginEmail,
      initialPassword: '',
    });
    setShowForm(true);
    setErrorMessage('');
    setSuccessMessage('');
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    save.mutate(form);
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm uppercase tracking-[0.2em] text-indigo-500">Management</p><h1 className="mt-2 text-3xl font-bold">Companies</h1></div><button onClick={startCreate} className="rounded-xl bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-700">Create company</button></div>
      {successMessage && <p role="status" className="mb-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{successMessage}</p>}
      {errorMessage && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>}
      {showForm && <form onSubmit={submit} className="mb-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="mb-4 flex justify-between"><h2 className="text-lg font-semibold">{editing ? 'Edit company' : 'Create company account'}</h2><button type="button" onClick={() => setShowForm(false)} className="text-sm text-slate-500">Close</button></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {([
            ['companyName', 'Company name'],
            ['companyEmail', 'Company email'],
            ['companyPhone', 'Company phone'],
            ['companyAddress', 'Company address'],
            ['contactPerson', 'Contact person'],
            ['loginEmail', 'Login email'],
            ...(!editing ? [['initialPassword', 'Initial password (12+ characters)'] as const] : []),
          ] as const).map(([field, label]) => <label key={field} className="text-sm font-medium">{label}<input required={!editing || field !== 'initialPassword'} minLength={field === 'initialPassword' ? 12 : undefined} disabled={field === 'loginEmail' && Boolean(editing)} type={field === 'companyEmail' || field === 'loginEmail' ? 'email' : field === 'initialPassword' ? 'password' : 'text'} value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label>)}
        </div>
        <button disabled={save.isPending} className="mt-4 rounded-xl bg-indigo-600 px-4 py-2.5 font-medium text-white disabled:opacity-50">{save.isPending ? 'Saving…' : editing ? 'Save changes' : 'Create account'}</button>
      </form>}
      <div className="mb-3"><input aria-label="Search companies" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search company, contact, or login email" className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 sm:max-w-md" /></div>
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        {isLoading ? <p className="p-6 text-slate-500">Loading companies…</p> : error ? <p role="alert" className="p-6 text-red-700">{getApiError(error)}</p> : !data.items.length ? <p className="p-8 text-center text-slate-500">No companies found.</p> : (
          <>
            <div className="overflow-x-auto"><table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600"><tr>{['Company', 'Contact', 'Login email', 'Registered', 'Status', 'Actions'].map((name) => <th key={name} className="px-4 py-3">{name}</th>)}</tr></thead>
              <tbody className="divide-y">{data.items.map((company: Company) => <tr key={company._id}>
                <td className="px-4 py-3"><p className="font-medium">{company.companyName}</p><p className="text-xs text-slate-500">{company.companyEmail}</p></td>
                <td className="px-4 py-3">{company.contactPerson}</td><td className="px-4 py-3">{company.loginEmail}</td>
                <td className="px-4 py-3">{new Date(company.createdAt).toLocaleDateString()}</td><td className="px-4 py-3 capitalize">{company.accountStatus}</td>
                <td className="px-4 py-3"><div className="flex flex-wrap gap-3"><button onClick={() => startEdit(company)} className="font-medium text-indigo-700">Edit</button><button disabled={toggleStatus.isPending} onClick={() => { if (window.confirm(`${company.accountStatus === 'active' ? 'Deactivate' : 'Activate'} ${company.companyName}?`)) toggleStatus.mutate(company._id); }} className="font-medium text-slate-700 disabled:opacity-50">{company.accountStatus === 'active' ? 'Deactivate' : 'Activate'}</button><button disabled={sendPasswordReset.isPending} onClick={() => { if (window.confirm(`Send a password reset link to ${company.loginEmail}?`)) sendPasswordReset.mutate(company.loginEmail); }} className="font-medium text-slate-700 disabled:opacity-50">Send reset link</button></div></td>
              </tr>)}</tbody>
            </table></div>
            <div className="flex items-center justify-between border-t px-4 py-3 text-sm"><span>{data.total} company account(s)</span><div className="flex gap-2"><button disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border px-3 py-1 disabled:opacity-40">Previous</button><span className="px-2 py-1">{page} / {Math.max(data.pages, 1)}</span><button disabled={page >= data.pages} onClick={() => setPage((value) => value + 1)} className="rounded-lg border px-3 py-1 disabled:opacity-40">Next</button></div></div>
          </>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return <Routes><Route path="/login" element={<LoginPage />} /><Route path="/reset-password" element={<ResetPasswordPage />} /><Route element={<ProtectedLayout />}><Route path="/" element={<DashboardPage />} /><Route path="/companies" element={<CompaniesPage />} /><Route path="*" element={<Navigate to="/" replace />} /></Route></Routes>;
}
