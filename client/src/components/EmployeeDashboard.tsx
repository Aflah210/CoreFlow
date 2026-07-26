import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  Play,
  Square,
  Calendar,
  ClipboardList,
  Megaphone,
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle,
  User,
  X
} from 'lucide-react';

interface AttendanceRecord {
  checkIn: string;
  checkOut?: string;
  workingHours: number;
  status: 'present' | 'late' | 'absent' | 'half-day';
}

interface LeaveRequest {
  _id: string;
  type: 'annual' | 'sick' | 'casual' | 'unpaid';
  startDate: string;
  endDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
}

interface TaskRecord {
  _id: string;
  title: string;
  description: string;
  project: string;
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in-progress' | 'completed';
  dueDate: string;
}

interface AnnouncementRecord {
  _id: string;
  title: string;
  content: string;
  createdBy: {
    name: string;
    role: string;
  };
  createdAt: string;
}

export default function EmployeeDashboard() {
  const queryClient = useQueryClient();
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [elapsedTime, setElapsedTime] = useState('00:00:00');

  // Leave Form State
  const [leaveType, setLeaveType] = useState<'annual' | 'sick' | 'casual' | 'unpaid'>('annual');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Queries
  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: ['employeeStats'],
    queryFn: async () => {
      const res = await api.get('/dashboard/stats');
      return res.data.data;
    },
  });

  const { data: attendanceStatus, isLoading: attendanceLoading } = useQuery({
    queryKey: ['attendanceStatus'],
    queryFn: async () => {
      const res = await api.get('/attendance/status');
      return res.data.data as { checkedIn: boolean; checkedOut: boolean; record: AttendanceRecord | null };
    },
  });

  const { data: leavesList, isLoading: leavesLoading } = useQuery({
    queryKey: ['employeeLeaves'],
    queryFn: async () => {
      const res = await api.get('/leaves');
      return res.data.data.leaves as LeaveRequest[];
    },
  });

  const { data: tasksList, isLoading: tasksLoading } = useQuery({
    queryKey: ['employeeTasks'],
    queryFn: async () => {
      const res = await api.get('/tasks');
      return res.data.data.tasks as TaskRecord[];
    },
  });

  const { data: announcementsList } = useQuery({
    queryKey: ['announcements'],
    queryFn: async () => {
      const res = await api.get('/announcements');
      return res.data.data.announcements as AnnouncementRecord[];
    },
  });

  // Mutations
  const checkInMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/attendance/check-in');
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendanceStatus'] });
      queryClient.invalidateQueries({ queryKey: ['employeeStats'] });
    },
  });

  const checkOutMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/attendance/check-out');
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendanceStatus'] });
      queryClient.invalidateQueries({ queryKey: ['employeeStats'] });
    },
  });

  const applyLeaveMutation = useMutation({
    mutationFn: async (payload: {
      type: string;
      startDate: string;
      endDate: string;
      reason: string;
    }) => {
      const res = await api.post('/leaves', payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeeLeaves'] });
      queryClient.invalidateQueries({ queryKey: ['employeeStats'] });
      setIsLeaveModalOpen(false);
      setLeaveReason('');
      setLeaveStart('');
      setLeaveEnd('');
      setFormError(null);
    },
    onError: (err: unknown) => {
      const error = err as { response?: { data?: { message?: string } } };
      setFormError(error.response?.data?.message || 'Failed to submit leave request');
    },
  });

  const updateTaskStatusMutation = useMutation({
    mutationFn: async (payload: { id: string; status: string }) => {
      const res = await api.patch(`/tasks/${payload.id}/status`, { status: payload.status });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeeTasks'] });
      queryClient.invalidateQueries({ queryKey: ['employeeStats'] });
    },
  });

  // Real-time Clock Timer
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (attendanceStatus?.checkedIn && !attendanceStatus?.checkedOut && attendanceStatus?.record?.checkIn) {
      const checkInTime = new Date(attendanceStatus.record.checkIn).getTime();

      const updateTimer = () => {
        const diff = Date.now() - checkInTime;
        const secs = Math.floor((diff / 1000) % 60);
        const mins = Math.floor((diff / (1000 * 60)) % 60);
        const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);

        const hStr = String(hours).padStart(2, '0');
        const mStr = String(mins).padStart(2, '0');
        const sStr = String(secs).padStart(2, '0');
        setElapsedTime(`${hStr}:${mStr}:${sStr}`);
      };

      updateTimer();
      timer = setInterval(updateTimer, 1000);
    } else {
      setTimeout(() => {
        setElapsedTime('00:00:00');
      }, 0);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [attendanceStatus]);

  const handleSubmitLeave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveStart || !leaveEnd || !leaveReason) {
      setFormError('Please fill out all fields');
      return;
    }
    applyLeaveMutation.mutate({
      type: leaveType,
      startDate: leaveStart,
      endDate: leaveEnd,
      reason: leaveReason,
    });
  };

  const getPriorityColor = (p: 'low' | 'medium' | 'high') => {
    switch (p) {
      case 'high':
        return 'text-rose-600 bg-rose-50 dark:bg-rose-950/20 border-rose-100 dark:border-rose-900/30';
      case 'medium':
        return 'text-amber-600 bg-amber-50 dark:bg-amber-950/20 border-amber-100 dark:border-amber-900/30';
      default:
        return 'text-slate-600 bg-slate-50 dark:bg-slate-800 border-slate-200/40 dark:border-slate-700/40';
    }
  };

  return (
    <div className="space-y-10">
      {/* Overview Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Clock In Panel */}
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-4 mb-4">
            <div className="flex items-center gap-2.5">
              <Clock className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">Attendance Desk</h3>
            </div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Shift Tracker</span>
          </div>

          <div className="py-2 text-center">
            <div className="text-3xl font-mono font-bold tracking-tight text-slate-950 dark:text-white">
              {elapsedTime}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Elapsed Working Hours Today</p>
          </div>

          <div className="mt-6 flex gap-3">
            {!attendanceStatus?.checkedIn ? (
              <button
                onClick={() => checkInMutation.mutate()}
                disabled={checkInMutation.isPending || attendanceLoading}
                className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-indigo-600/10 disabled:opacity-50"
              >
                {checkInMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                Clock In
              </button>
            ) : !attendanceStatus?.checkedOut ? (
              <button
                onClick={() => checkOutMutation.mutate()}
                disabled={checkOutMutation.isPending || attendanceLoading}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-rose-600/10 disabled:opacity-50"
              >
                {checkOutMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Square className="w-3.5 h-3.5 fill-current" />
                )}
                Clock Out
              </button>
            ) : (
              <div className="w-full text-center py-2.5 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5">
                <CheckCircle className="w-4 h-4" />
                Shift Log Completed
              </div>
            )}
          </div>
        </div>

        {/* Leaves Widget */}
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-4 mb-4">
            <div className="flex items-center gap-2.5">
              <Calendar className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">Time Off Balance</h3>
            </div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Leaves</span>
          </div>

          <div className="py-2 flex justify-around text-center">
            <div>
              <div className="text-2xl font-bold text-slate-950 dark:text-white">
                {statsLoading ? '...' : statsData?.totalLeaves || 0}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Applied Requests</p>
            </div>
            <div className="border-r border-slate-100 dark:border-slate-850"></div>
            <div>
              <div className="text-2xl font-bold text-slate-950 dark:text-white">18</div>
              <p className="text-[10px] text-slate-400 mt-0.5">Annual Quota</p>
            </div>
          </div>

          <button
            onClick={() => setIsLeaveModalOpen(true)}
            className="mt-6 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-350 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            Request Leave
          </button>
        </div>

        {/* Tasks Stats Widget */}
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-4 mb-4">
            <div className="flex items-center gap-2.5">
              <ClipboardList className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">Task Tracker</h3>
            </div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Assigned</span>
          </div>

          <div className="py-2 flex justify-around text-center">
            <div>
              <div className="text-2xl font-bold text-slate-950 dark:text-white">
                {statsLoading ? '...' : statsData?.assignedTasksCount || 0}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Assigned Tasks</p>
            </div>
            <div className="border-r border-slate-100 dark:border-slate-850"></div>
            <div>
              <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {statsLoading ? '...' : statsData?.completedTasksCount || 0}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Completed</p>
            </div>
          </div>

          <div className="mt-6 text-center text-[10px] text-slate-400 py-2">
            Finish tasks to improve completion status
          </div>
        </div>
      </div>

      {/* Main Board Grid (Tasks & Announcements) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Tasks Section */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-6">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4.5 h-4.5 text-indigo-650" />
                <h2 className="font-bold text-slate-905 text-sm">Assigned Tasks ({tasksList?.length || 0})</h2>
              </div>
            </div>

            {tasksLoading ? (
              <div className="py-8 flex flex-col items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mb-2" />
                <p className="text-xs text-slate-400">Loading task matrix...</p>
              </div>
            ) : !tasksList || tasksList.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No tasks assigned to your desk.
              </div>
            ) : (
              <div className="space-y-4">
                {tasksList.map((task) => (
                  <div
                    key={task._id}
                    className="p-5 rounded-xl border border-slate-200/60 dark:border-slate-800/80 bg-white dark:bg-slate-900/50 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">{task.title}</h4>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border capitalize ${getPriorityColor(task.priority)}`}>
                          {task.priority}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-lg">
                        {task.description}
                      </p>
                      <div className="flex items-center gap-3 text-[10px] text-slate-400 pt-1 font-medium">
                        <span>Project: <strong className="text-slate-500 dark:text-slate-350">{task.project}</strong></span>
                        <span>•</span>
                        <span>Due: {new Date(task.dueDate).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <div className="relative flex-shrink-0">
                      <select
                        value={task.status}
                        onChange={(e) => updateTaskStatusMutation.mutate({ id: task._id, status: e.target.value })}
                        className={`w-36 py-1.5 px-3 rounded-lg border text-xs font-semibold tracking-wide transition-all bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 outline-none cursor-pointer focus:border-indigo-650`}
                      >
                        <option value="todo">Todo</option>
                        <option value="in-progress">In Progress</option>
                        <option value="completed">Completed</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Timeoff Request History */}
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-6">
              <div className="flex items-center gap-2">
                <Calendar className="w-4.5 h-4.5 text-indigo-650" />
                <h2 className="font-bold text-slate-905 text-sm">Your Leave Applications ({leavesList?.length || 0})</h2>
              </div>
            </div>

            {leavesLoading ? (
              <div className="py-8 flex flex-col items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mb-2" />
                <p className="text-xs text-slate-400">Loading leave requests...</p>
              </div>
            ) : !leavesList || leavesList.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                No leave requests filed yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Duration</th>
                      <th className="py-2.5 px-3">Reason</th>
                      <th className="py-2.5 px-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {leavesList.map((leave) => (
                      <tr key={leave._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/25 transition-colors">
                        <td className="py-3 px-3 capitalize font-semibold text-slate-800 dark:text-slate-100">
                          {leave.type}
                        </td>
                        <td className="py-3 px-3 text-slate-500">
                          {new Date(leave.startDate).toLocaleDateString()} - {new Date(leave.endDate).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-3 text-slate-500 max-w-xs truncate" title={leave.reason}>
                          {leave.reason}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold capitalize ${
                            leave.status === 'approved'
                              ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20'
                              : leave.status === 'rejected'
                              ? 'text-rose-650 bg-rose-50 dark:bg-rose-950/20'
                              : 'text-amber-650 bg-amber-50 dark:bg-amber-950/20'
                          }`}>
                            {leave.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Announcements Side Panel */}
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 h-fit">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-4 mb-6">
            <Megaphone className="w-4.5 h-4.5 text-indigo-600" />
            <h2 className="font-bold text-sm">Announcements Board</h2>
          </div>

          {!announcementsList || announcementsList.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              No new announcements posted.
            </div>
          ) : (
            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
              {announcementsList.map((ann) => (
                <div
                  key={ann._id}
                  className="p-4 rounded-xl border border-slate-200/50 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/20 space-y-2"
                >
                  <div className="flex justify-between items-start gap-2">
                    <h4 className="font-bold text-xs text-slate-800 dark:text-slate-100 leading-tight">{ann.title}</h4>
                    <span className="text-[9px] text-slate-400 font-medium whitespace-nowrap">
                      {new Date(ann.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed whitespace-pre-line">
                    {ann.content}
                  </p>
                  <div className="flex items-center gap-1 text-[9px] text-slate-450 border-t border-slate-100 dark:border-slate-850 pt-2 mt-1">
                    <User className="w-3 h-3 text-slate-400" />
                    <span>Posted by {ann.createdBy?.name || 'Admin'} ({ann.createdBy?.role})</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Leave Application Drawer/Modal */}
      <AnimatePresence>
        {isLeaveModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsLeaveModalOpen(false)}
              className="fixed inset-0 bg-black z-50 cursor-pointer"
            />

            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="fixed inset-y-0 right-0 max-w-md w-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-8 shadow-2xl z-50 flex flex-col justify-between overflow-y-auto"
            >
              <div>
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-6">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-indigo-650" />
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white">Apply for Time Off</h3>
                  </div>
                  <button
                    onClick={() => setIsLeaveModalOpen(false)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer text-slate-400 hover:text-slate-500"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {formError && (
                  <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-450 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmitLeave} className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                      Leave Type
                    </label>
                    <select
                      value={leaveType}
                      onChange={(e) => setLeaveType(e.target.value as 'annual' | 'sick' | 'casual' | 'unpaid')}
                      className="w-full py-2 px-3 rounded-xl border text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-600"
                    >
                      <option value="annual">Annual Leave</option>
                      <option value="sick">Sick Leave</option>
                      <option value="casual">Casual Leave</option>
                      <option value="unpaid">Unpaid Leave</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={leaveStart}
                      onChange={(e) => setLeaveStart(e.target.value)}
                      className="w-full py-2 px-3 rounded-xl border text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={leaveEnd}
                      onChange={(e) => setLeaveEnd(e.target.value)}
                      className="w-full py-2 px-3 rounded-xl border text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                      Reason
                    </label>
                    <textarea
                      value={leaveReason}
                      onChange={(e) => setLeaveReason(e.target.value)}
                      placeholder="Please explain the reason for leave"
                      rows={4}
                      className="w-full py-2 px-3 rounded-xl border text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-600 resize-none"
                    />
                  </div>
                </form>
              </div>

              <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-800 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsLeaveModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-sm transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmitLeave}
                  disabled={applyLeaveMutation.isPending}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                >
                  {applyLeaveMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  Submit Request
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
