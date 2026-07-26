import { useState, useEffect } from 'react';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { QueryClient, QueryClientProvider, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { store, type RootState } from './store';
import { logout as logoutAction, setCredentials, setLoading } from './store/slices/authSlice';
import api from './services/api';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import usePermission from './hooks/usePermission';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sun,
  Moon,
  LogOut,
  Lock,
  Users,
  Settings,
  ShieldCheck,
  UserCheck,
  AlertCircle,
  Check,
  Loader2,
  X
} from 'lucide-react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function ThemeWrapper({ children }: { children: React.ReactNode }) {
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  return (
    <div className="min-h-screen transition-colors duration-300 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200">
      {/* Header */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md">
        <div className="flex h-16 items-center justify-between px-6 max-w-7xl mx-auto">
          <div className="flex items-center gap-2 font-semibold tracking-tight text-lg">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold shadow-md shadow-indigo-600/20">
              CF
            </div>
            <span>CoreFlow</span>
          </div>
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors border border-slate-200 dark:border-slate-700"
            aria-label="Toggle Dark Mode"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>
        </div>
      </header>
      {children}
    </div>
  );
}

function Bootstrapper({ children }: { children: React.ReactNode }) {
  const dispatch = useDispatch();
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const attemptAutoRefresh = async () => {
      dispatch(setLoading(true));
      try {
        const response = await api.post('/auth/refresh');
        const { token, user } = response.data.data;
        dispatch(setCredentials({ token, user }));
      } catch {
        console.log('No existing session found.');
      } finally {
        dispatch(setLoading(false));
        setBooting(false);
      }
    };
    attemptAutoRefresh();
  }, [dispatch]);

  if (booting) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="w-10 h-10 rounded-full border-4 border-slate-200 dark:border-slate-800 border-t-indigo-600 animate-spin mb-4"></div>
        <p className="text-slate-500 dark:text-slate-400 text-sm font-medium animate-pulse">Initializing CoreFlow Secure Core...</p>
      </div>
    );
  }

  return <>{children}</>;
}

// Available standard application permissions for editing
const ALL_AVAILABLE_PERMISSIONS = [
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

interface UserProfile {
  _id: string;
  name: string;
  email: string;
  role: 'admin' | 'employee';
  status: 'active' | 'inactive';
  permissions: string[];
}

function Dashboard() {
  const { user } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [loggingOut, setLoggingOut] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [selectedRole, setSelectedRole] = useState<'admin' | 'employee'>('employee');
  const [selectedStatus, setSelectedStatus] = useState<'active' | 'inactive'>('active');
  const [actionError, setActionError] = useState<string | null>(null);

  // Permission checks
  const canReadEmployees = usePermission('employees.read');
  const canUpdateEmployees = usePermission('employees.update');

  // Query: Get Users list
  const { data: usersData, isLoading: usersLoading, error: usersError } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await api.get('/users');
      return response.data.data.users as UserProfile[];
    },
    enabled: canReadEmployees,
  });

  // Mutation: Update User Permissions
  const updatePermissionsMutation = useMutation({
    mutationFn: async (updatedData: {
      role: 'admin' | 'employee';
      permissions: string[];
      status: 'active' | 'inactive';
    }) => {
      if (!editingUser) return;
      const response = await api.patch(`/users/${editingUser._id}/permissions`, updatedData);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setEditingUser(null);
      setActionError(null);
    },
    onError: (err: unknown) => {
      const error = err as { response?: { data?: { message?: string } } };
      setActionError(error.response?.data?.message || 'Failed to update user authorization details');
    },
  });

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await api.post('/auth/logout');
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      dispatch(logoutAction());
      setLoggingOut(false);
      navigate('/login');
    }
  };

  const startEditing = (target: UserProfile) => {
    setEditingUser(target);
    setSelectedPermissions(target.permissions);
    setSelectedRole(target.role);
    setSelectedStatus(target.status);
    setActionError(null);
  };

  const handlePermissionToggle = (permission: string) => {
    if (selectedPermissions.includes(permission)) {
      setSelectedPermissions(selectedPermissions.filter((p) => p !== permission));
    } else {
      setSelectedPermissions([...selectedPermissions, permission]);
    }
  };

  const handleSavePermissions = () => {
    if (!editingUser) return;
    updatePermissionsMutation.mutate({
      role: selectedRole,
      status: selectedStatus,
      permissions: selectedPermissions,
    });
  };

  return (
    <main className="max-w-7xl mx-auto px-6 py-12">
      {/* Header Banner */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-200 dark:border-slate-800 pb-8 mb-10"
      >
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-100 dark:border-emerald-900/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold mb-3">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            Role-Based Authorization Engaged
          </div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
            Welcome, {user?.name}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Startup Management Portal • Role: <span className="font-semibold capitalize text-indigo-600 dark:text-indigo-400">{user?.role}</span>
          </p>
        </div>

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/20 hover:text-rose-600 hover:border-rose-100 dark:hover:border-rose-900/30 font-semibold text-sm transition-all disabled:opacity-50 cursor-pointer shadow-sm"
        >
          <LogOut className="w-4 h-4" />
          {loggingOut ? 'Signing out...' : 'Sign Out'}
        </button>
      </motion.div>

      {/* Permissions Summary Widget */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
        <div className="lg:col-span-2 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800/80 pb-4 mb-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">Your Authorization Identity</h3>
                <p className="text-xs text-slate-400">Assigned capability tokens</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {user?.permissions.map((p) => (
                <span
                  key={p}
                  className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/40 dark:border-slate-700/40 text-slate-600 dark:text-slate-300 text-xs font-mono"
                >
                  {p}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 font-semibold text-sm border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
              <Lock className="w-4 h-4 text-indigo-600" />
              <span>Permission Guard Rules</span>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Employee Directory Access</span>
                <span className={`px-2 py-0.5 rounded font-medium ${canReadEmployees ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20' : 'text-slate-400 bg-slate-100 dark:bg-slate-800'}`}>
                  {canReadEmployees ? 'Allowed' : 'Restricted'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Modify Roles/Permissions</span>
                <span className={`px-2 py-0.5 rounded font-medium ${canUpdateEmployees ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20' : 'text-slate-400 bg-slate-100 dark:bg-slate-800'}`}>
                  {canUpdateEmployees ? 'Allowed' : 'Restricted'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Directory Access Block (Admin-Only Feature Area) */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-4 mb-6">
          <Users className="w-4 h-4 text-indigo-600" />
          <h2 className="font-semibold text-sm">Security Matrix: User Roles & System Scopes</h2>
        </div>

        {!canReadEmployees ? (
          <div className="py-12 px-6 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center mb-4">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-1">Directory Access Restricted</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm">
              Your account lacks the <code className="bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-xs">employees.read</code> scope required to view other user profiles.
            </p>
          </div>
        ) : usersLoading ? (
          <div className="py-12 flex flex-col items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mb-2" />
            <p className="text-slate-500 text-xs">Loading employee registry...</p>
          </div>
        ) : usersError ? (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>Failed to query database. Contact system administrator.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-bold uppercase text-slate-400 tracking-wider">
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Scope Keys Count</th>
                  {canUpdateEmployees && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {usersData?.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                    <td className="py-4 px-4">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{u.name}</div>
                      <div className="text-xs text-slate-400">{u.email}</div>
                    </td>
                    <td className="py-4 px-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold capitalize ${u.role === 'admin' ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/30' : 'text-slate-600 bg-slate-100 dark:bg-slate-800'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold ${u.status === 'active' ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20' : 'text-rose-600 bg-rose-50 dark:bg-rose-950/20'}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${u.status === 'active' ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                        {u.status}
                      </span>
                    </td>
                    <td className="py-4 px-4 font-mono text-xs">
                      {u.permissions.length} keys active
                    </td>
                    {canUpdateEmployees && (
                      <td className="py-4 px-4 text-right">
                        <button
                          onClick={() => startEditing(u)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 border border-slate-200 dark:border-slate-800 hover:border-indigo-100 dark:hover:border-indigo-900 px-3 py-1.5 rounded-lg transition-all cursor-pointer bg-white dark:bg-slate-900"
                        >
                          <Settings className="w-3.5 h-3.5" />
                          Manage
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Permission slide-out overlay drawer */}
      <AnimatePresence>
        {editingUser && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingUser(null)}
              className="fixed inset-0 bg-black z-50 cursor-pointer"
            />
            {/* Drawer */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="fixed inset-y-0 right-0 max-w-lg w-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-8 shadow-2xl z-50 flex flex-col justify-between overflow-y-auto"
            >
              <div>
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-6">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-indigo-600" />
                    <h3 className="font-bold text-lg">Manage Capabilities</h3>
                  </div>
                  <button
                    onClick={() => setEditingUser(null)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5 text-slate-400" />
                  </button>
                </div>

                <div className="mb-4">
                  <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{editingUser.name}</h4>
                  <p className="text-xs text-slate-400">{editingUser.email}</p>
                </div>

                {actionError && (
                  <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{actionError}</span>
                  </div>
                )}

                <div className="space-y-6">
                  {/* System Role */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                      Access Role
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      {(['admin', 'employee'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setSelectedRole(r)}
                          className={`py-2 px-3 rounded-xl border text-sm font-medium capitalize transition-all cursor-pointer ${
                            selectedRole === r
                              ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 shadow-sm'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Status Toggle */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                      Profile Status
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      {(['active', 'inactive'] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSelectedStatus(s)}
                          className={`py-2 px-3 rounded-xl border text-sm font-medium capitalize transition-all cursor-pointer ${
                            selectedStatus === s
                              ? s === 'active'
                                ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400'
                                : 'border-rose-600 bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* System Permissions list */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                      Granular Capability Permissions
                    </label>
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1 border border-slate-100 dark:border-slate-800/50 rounded-xl p-3">
                      {ALL_AVAILABLE_PERMISSIONS.map((perm) => {
                        const checked = selectedPermissions.includes(perm);
                        return (
                          <div
                            key={perm}
                            onClick={() => handlePermissionToggle(perm)}
                            className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer text-xs transition-colors"
                          >
                            <span className="font-mono text-slate-600 dark:text-slate-300">{perm}</span>
                            <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${checked ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300'}`}>
                              {checked && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-800 flex gap-3">
                <button
                  onClick={() => setEditingUser(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-sm transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSavePermissions}
                  disabled={updatePermissionsMutation.isPending}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                >
                  {updatePermissionsMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </main>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ThemeWrapper>
            <Bootstrapper>
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password/:token" element={<ResetPassword />} />
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <Dashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Bootstrapper>
          </ThemeWrapper>
        </BrowserRouter>
      </QueryClientProvider>
    </Provider>
  );
}
