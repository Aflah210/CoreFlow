import { useState, useEffect } from 'react';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { store } from './store';
import { motion } from 'framer-motion';
import { Shield, Users, Calendar, CheckSquare, Sun, Moon, ArrowRight, Activity, Terminal } from 'lucide-react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function WelcomeScreen() {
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

      {/* Main Hero */}
      <main className="max-w-7xl mx-auto px-6 py-12 flex flex-col items-center">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center max-w-2xl mt-8"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-100 dark:border-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-xs font-medium mb-6">
            <Shield className="w-3.5 h-3.5" />
            Phase 1 Setup: Active & Ready
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 dark:from-white dark:via-indigo-200 dark:to-white mb-6">
            Operations management, engineered for startups.
          </h1>
          <p className="text-base text-slate-500 dark:text-slate-400 leading-relaxed mb-8">
            Welcome to the CoreFlow boilerplate setup. The frontend foundation (React, TypeScript, Vite, Tailwind, Redux, Axios, Framer Motion) and server connections have been successfully configured.
          </p>
        </motion.div>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 w-full mt-8">
          {[
            {
              title: 'Employee Registry',
              desc: 'Structured employee lifecycle monitoring and permission-based scopes.',
              icon: Users,
              color: 'text-blue-500',
              bg: 'bg-blue-50 dark:bg-blue-950/20 border-blue-100/50 dark:border-blue-900/10'
            },
            {
              title: 'Attendance Records',
              desc: 'Seamless check-in, check-out status, and working hours analytics.',
              icon: Activity,
              color: 'text-emerald-500',
              bg: 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-100/50 dark:border-emerald-900/10'
            },
            {
              title: 'Leave Approvals',
              desc: 'Structured employee time-off and leave balance management.',
              icon: Calendar,
              color: 'text-amber-500',
              bg: 'bg-amber-50 dark:bg-amber-950/20 border-amber-100/50 dark:border-amber-900/10'
            },
            {
              title: 'Task & Projects',
              desc: 'Collaborative task execution maps, states, and performance stats.',
              icon: CheckSquare,
              color: 'text-purple-500',
              bg: 'bg-purple-50 dark:bg-purple-950/20 border-purple-100/50 dark:border-purple-900/10'
            }
          ].map((card, idx) => (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: idx * 0.1 }}
              className={`p-6 rounded-2xl border ${card.bg} flex flex-col justify-between`}
            >
              <div>
                <div className={`w-10 h-10 rounded-xl bg-white dark:bg-slate-900 shadow-sm border border-slate-200/50 dark:border-slate-800 flex items-center justify-center mb-4 ${card.color}`}>
                  <card.icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-1">{card.title}</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">{card.desc}</p>
              </div>
              <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 cursor-pointer group">
                Review Status <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
              </div>
            </motion.div>
          ))}
        </div>

        {/* System Diagnostics Output Console */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="w-full mt-12 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
            <Terminal className="w-4 h-4 text-indigo-600" />
            <h2 className="font-semibold text-sm">System Diagnostics & Integration Matrix</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-slate-500 dark:text-slate-400">
            <div>
              <span className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">State Management</span>
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                Redux Toolkit Initialized
              </span>
            </div>
            <div>
              <span className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Data Query Engine</span>
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                TanStack Query Initialized
              </span>
            </div>
            <div>
              <span className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Server Interface</span>
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                Axios Configured
              </span>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <WelcomeScreen />
      </QueryClientProvider>
    </Provider>
  );
}
