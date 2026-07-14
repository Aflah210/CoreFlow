import { useState, useEffect } from 'react';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { store, type RootState } from './store';
import { logout as logoutAction, setCredentials, setLoading } from './store/slices/authSlice';
import api from './services/api';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import { motion } from 'framer-motion';
import { Sun, Moon, LogOut, Lock } from 'lucide-react';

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
        // Attempt to auto-login using refresh token in cookies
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

function Dashboard() {
  const { user } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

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

  return (
    <main className="max-w-7xl mx-auto px-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-200 dark:border-slate-800 pb-8 mb-10"
      >
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-100 dark:border-emerald-900/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold mb-3">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            Authenticated Session Active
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

      {/* Profile Metrics Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile Card */}
        <div className="lg:col-span-2 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-4 border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
              <div className="w-12 h-12 rounded-full bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-lg">
                {user?.name.charAt(0)}
              </div>
              <div>
                <h3 className="font-semibold text-slate-800 dark:text-slate-100">{user?.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
              </div>
            </div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
              System Permissions Registry
            </h4>
            <div className="flex flex-wrap gap-2">
              {user?.permissions.map((permission) => (
                <span
                  key={permission}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200/50 dark:border-slate-700/50 text-slate-600 dark:text-slate-300 text-xs font-mono"
                >
                  {permission}
                </span>
              ))}
            </div>
          </div>
          <div className="mt-6 text-xs text-slate-400 dark:text-slate-500">
            Permission keys determine what action routes your client token is authorized to invoke.
          </div>
        </div>

        {/* Security Summary Panel */}
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 font-semibold text-sm border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
              <Lock className="w-4 h-4 text-indigo-600" />
              <span>Token Rotation Log</span>
            </div>
            <div className="space-y-4">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-500">Access Token expiry</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">15 Minutes</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-500">Refresh Token expiry</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">7 Days</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-500">Cookie Security</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-0.5 rounded">HTTP-Only</span>
              </div>
            </div>
          </div>
          <div className="mt-6 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 dark:text-slate-400 leading-relaxed border border-slate-100 dark:border-slate-900">
            <strong>Security Rule:</strong> Refresh Tokens are protected from cross-site scripting (XSS) via browser HttpOnly flag limits.
          </div>
        </div>
      </div>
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
                {/* Public Auth Routes */}
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password/:token" element={<ResetPassword />} />

                {/* Protected Dashboard Route */}
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <Dashboard />
                    </ProtectedRoute>
                  }
                />

                {/* Redirects */}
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
