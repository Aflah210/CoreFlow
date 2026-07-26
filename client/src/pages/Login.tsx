import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { setCredentials } from '../store/slices/authSlice';
import api from '../services/api';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Loader2, KeyRound } from 'lucide-react';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  // Redirect target after login
  const from = (location.state as { from?: { pathname?: string } })?.from?.pathname || '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const [loginType, setLoginType] = useState<'employee' | 'admin'>('employee');

  const onSubmit = async (values: LoginFormValues) => {
    setIsLoading(true);
    setServerError(null);

    try {
      const response = await api.post('/auth/login', values);
      const { token, user } = response.data.data;

      if (loginType === 'admin' && user.role !== 'admin') {
        setServerError('Access Denied: This account does not possess Admin privileges.');
        setIsLoading(false);
        return;
      }

      if (loginType === 'employee' && user.role !== 'employee') {
        setServerError('Access Denied: Please use the Admin Login tab to access this account.');
        setIsLoading(false);
        return;
      }

      // Dispatch to Redux store
      dispatch(setCredentials({ token, user }));

      // Navigate to destination
      navigate(from, { replace: true });
    } catch (err: unknown) {
      console.error('Login error:', err);
      const error = err as { response?: { data?: { message?: string } } };
      setServerError(
        error.response?.data?.message || 'Failed to authenticate. Please check your credentials.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 transition-colors duration-300">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-xl shadow-slate-100/50 dark:shadow-none"
      >
        {/* Brand Logo */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-indigo-600/20 mb-3">
            CF
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-955 dark:text-white">
            Welcome back
          </h2>
          <p className="text-slate-550 dark:text-slate-400 text-sm mt-1 text-center">
            {loginType === 'admin'
              ? 'Sign in to access admin control center settings'
              : 'Sign in to access your workspace desk tasks'}
          </p>
        </div>

        {/* Segmented Controller Toggle */}
        <div className="flex bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl mb-6 border border-slate-200/40 dark:border-slate-700/40">
          <button
            type="button"
            onClick={() => {
              setLoginType('employee');
              setServerError(null);
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold tracking-wide transition-all cursor-pointer ${
              loginType === 'employee'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm border border-slate-200/50 dark:border-slate-850'
                : 'text-slate-550 dark:text-slate-400 hover:text-slate-700'
            }`}
          >
            Employee Login
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginType('admin');
              setServerError(null);
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold tracking-wide transition-all cursor-pointer ${
              loginType === 'admin'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm border border-slate-200/50 dark:border-slate-850'
                : 'text-slate-550 dark:text-slate-455 hover:text-slate-700'
            }`}
          >
            Admin Login
          </button>
        </div>

        {/* Server Errors */}
        {serverError && (
          <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 text-sm leading-relaxed">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {/* Email field */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              {...register('email')}
              placeholder="name@company.com"
              className={`w-full px-4 py-3 rounded-xl border bg-transparent text-sm transition-all focus:outline-none focus:ring-2 ${
                errors.email
                  ? 'border-rose-500 focus:ring-rose-200'
                  : 'border-slate-200 dark:border-slate-800 focus:border-indigo-500 focus:ring-indigo-100 dark:focus:ring-indigo-950'
              }`}
            />
            {errors.email && (
              <p className="text-xs text-rose-500 mt-1">{errors.email.message}</p>
            )}
          </div>

          {/* Password field */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Forgot?
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                {...register('password')}
                placeholder="••••••••"
                className={`w-full px-4 py-3 rounded-xl border bg-transparent text-sm transition-all focus:outline-none focus:ring-2 pr-10 ${
                  errors.password
                    ? 'border-rose-500 focus:ring-rose-200'
                    : 'border-slate-200 dark:border-slate-800 focus:border-indigo-500 focus:ring-indigo-100 dark:focus:ring-indigo-950'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-rose-500 mt-1">{errors.password.message}</p>
            )}
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition-all focus:ring-2 focus:ring-indigo-200 disabled:opacity-50 shadow-md shadow-indigo-600/10 cursor-pointer"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <KeyRound className="w-4 h-4" /> Sign In
              </>
            )}
          </button>
        </form>

        {/* Footer Link */}
        <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800/80 text-center text-xs text-slate-500 dark:text-slate-400">
          {loginType === 'employee' ? (
            <>
              Need a workspace account?{' '}
              <Link to="/register" className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
                Register Employee Profile
              </Link>
            </>
          ) : (
            <>
              First user on the startup instance?{' '}
              <Link to="/register" className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
                Register Admin Account
              </Link>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
