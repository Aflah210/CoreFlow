import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Calendar,
  ClipboardList,
  Megaphone,
  Loader2,
  AlertCircle,
  Check,
  X,
  PlusCircle,
  Clock
} from 'lucide-react';

interface StatsResponse {
  totalEmployees: number;
  presentToday: number;
  pendingLeaves: number;
  totalTasks: number;
  completedTasks: number;
}

interface UserProfile {
  _id: string;
  name: string;
  email: string;
  role: 'admin' | 'employee';
  status: 'active' | 'inactive';
}

interface LeaveRequest {
  _id: string;
  user: {
    _id: string;
    name: string;
    email: string;
  };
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
  assignedTo: {
    name: string;
  };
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

export default function AdminDashboard() {
  const queryClient = useQueryClient();
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isAnnouncementModalOpen, setIsAnnouncementModalOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Task form state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [taskProject, setTaskProject] = useState('General');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [taskDue, setTaskDue] = useState('');

  // Announcement form state
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');

  // Queries
  const { data: stats, isLoading: statsLoading } = useQuery<StatsResponse>({
    queryKey: ['adminStats'],
    queryFn: async () => {
      const res = await api.get('/dashboard/stats');
      return res.data.data;
    },
  });

  const { data: employees } = useQuery<UserProfile[]>({
    queryKey: ['employeesList'],
    queryFn: async () => {
      const res = await api.get('/users');
      return res.data.data.users.filter((u: UserProfile) => u.role === 'employee');
    },
  });

  const { data: leaves, isLoading: leavesLoading } = useQuery<LeaveRequest[]>({
    queryKey: ['adminLeaves'],
    queryFn: async () => {
      const res = await api.get('/leaves');
      return res.data.data.leaves;
    },
  });

  const { data: tasks, isLoading: tasksLoading } = useQuery<TaskRecord[]>({
    queryKey: ['adminTasks'],
    queryFn: async () => {
      const res = await api.get('/tasks');
      return res.data.data.tasks;
    },
  });

  const { data: announcements } = useQuery<AnnouncementRecord[]>({
    queryKey: ['adminAnnouncements'],
    queryFn: async () => {
      const res = await api.get('/announcements');
      return res.data.data.announcements;
    },
  });

  // Mutations
  const createTaskMutation = useMutation({
    mutationFn: async (payload: {
      title: string;
      description: string;
      assignedTo: string;
      project: string;
      priority: string;
      dueDate: string;
    }) => {
      const res = await api.post('/tasks', payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminTasks'] });
      queryClient.invalidateQueries({ queryKey: ['adminStats'] });
      setIsTaskModalOpen(false);
      setTaskTitle('');
      setTaskDesc('');
      setTaskAssignee('');
      setTaskProject('General');
      setTaskPriority('medium');
      setTaskDue('');
      setActionError(null);
    },
    onError: (err: unknown) => {
      const error = err as { response?: { data?: { message?: string } } };
      setActionError(error.response?.data?.message || 'Failed to create task');
    },
  });

  const createAnnouncementMutation = useMutation({
    mutationFn: async (payload: { title: string; content: string }) => {
      const res = await api.post('/announcements', payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminAnnouncements'] });
      setIsAnnouncementModalOpen(false);
      setAnnTitle('');
      setAnnContent('');
      setActionError(null);
    },
    onError: (err: unknown) => {
      const error = err as { response?: { data?: { message?: string } } };
      setActionError(error.response?.data?.message || 'Failed to post announcement');
    },
  });

  const leaveActionMutation = useMutation({
    mutationFn: async (payload: { id: string; status: 'approved' | 'rejected' }) => {
      const res = await api.patch(`/leaves/${payload.id}/status`, { status: payload.status });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminLeaves'] });
      queryClient.invalidateQueries({ queryKey: ['adminStats'] });
    },
  });

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle || !taskDesc || !taskAssignee || !taskDue) {
      setActionError('Please fill out all task details');
      return;
    }
    createTaskMutation.mutate({
      title: taskTitle,
      description: taskDesc,
      assignedTo: taskAssignee,
      project: taskProject,
      priority: taskPriority,
      dueDate: taskDue,
    });
  };

  const handleCreateAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle || !annContent) {
      setActionError('Title and content are required');
      return;
    }
    createAnnouncementMutation.mutate({
      title: annTitle,
      content: annContent,
    });
  };

  const pendingLeaves = leaves?.filter((l) => l.status === 'pending') || [];
  const completionRate = stats && stats.totalTasks > 0
    ? Math.round((stats.completedTasks / stats.totalTasks) * 100)
    : 0;

  return (
    <div className="space-y-10">
      {/* Admin Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Employees */}
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Headcount</span>
            <div className="text-3xl font-bold text-slate-955 dark:text-white mt-1">
              {statsLoading ? '...' : stats?.totalEmployees || 0}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Registered staff</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-650 dark:text-indigo-400 flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
        </div>

        {/* Present Today */}
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Attendance</span>
            <div className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {statsLoading ? '...' : stats?.presentToday || 0}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Clocked-in staff today</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        {/* Pending Leaves */}
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Leaves Desk</span>
            <div className="text-3xl font-bold text-amber-600 dark:text-amber-400 mt-1">
              {statsLoading ? '...' : stats?.pendingLeaves || 0}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Awaiting approval status</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/20 text-amber-650 dark:text-amber-400 flex items-center justify-center">
            <Calendar className="w-6 h-6" />
          </div>
        </div>

        {/* Task Completion Rate */}
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Task Velocity</span>
            <div className="text-3xl font-bold text-slate-955 dark:text-white mt-1">
              {statsLoading ? '...' : `${completionRate}%`}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">
              {stats?.completedTasks || 0} of {stats?.totalTasks || 0} tasks finished
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center justify-center">
            <ClipboardList className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Quick Actions Panel */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-3 mb-5">
          Workspace Operations Control
        </h3>
        <div className="flex flex-wrap gap-4">
          <button
            onClick={() => setIsTaskModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-650 hover:bg-indigo-700 text-white font-semibold text-xs cursor-pointer shadow-md transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            Delegate New Task
          </button>
          <button
            onClick={() => setIsAnnouncementModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-xs cursor-pointer transition-colors"
          >
            <Megaphone className="w-4 h-4 text-indigo-600" />
            Post Announcement
          </button>
        </div>
      </div>

      {/* Leaves & Task Listings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Pending Leave Requests */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-4 mb-6">
              <Calendar className="w-4.5 h-4.5 text-indigo-650" />
              <h3 className="font-bold text-sm text-slate-905">Leaves Pending Approval ({pendingLeaves.length})</h3>
            </div>

            {leavesLoading ? (
              <div className="py-8 flex flex-col items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mb-2" />
                <p className="text-xs text-slate-400">Loading leave ledger...</p>
              </div>
            ) : pendingLeaves.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                No leave requests awaiting approval.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                      <th className="py-2.5 px-3">Employee</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Duration</th>
                      <th className="py-2.5 px-3">Reason</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {pendingLeaves.map((leave) => (
                      <tr key={leave._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/25 transition-colors">
                        <td className="py-3 px-3 font-semibold text-slate-800 dark:text-slate-100">
                          {leave.user?.name || 'Unknown Staff'}
                        </td>
                        <td className="py-3 px-3 capitalize text-slate-550">{leave.type}</td>
                        <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                          {new Date(leave.startDate).toLocaleDateString()} - {new Date(leave.endDate).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-3 text-slate-500 max-w-xs truncate" title={leave.reason}>
                          {leave.reason}
                        </td>
                        <td className="py-3 px-3 text-right flex justify-end gap-2">
                          <button
                            onClick={() => leaveActionMutation.mutate({ id: leave._id, status: 'approved' })}
                            disabled={leaveActionMutation.isPending}
                            className="p-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-650 hover:bg-emerald-100 transition-colors cursor-pointer border border-emerald-100/20"
                            title="Approve"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => leaveActionMutation.mutate({ id: leave._id, status: 'rejected' })}
                            disabled={leaveActionMutation.isPending}
                            className="p-1 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-650 hover:bg-rose-100 transition-colors cursor-pointer border border-rose-100/20"
                            title="Reject"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Active System Tasks */}
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-4 mb-6">
              <ClipboardList className="w-4.5 h-4.5 text-indigo-650" />
              <h3 className="font-bold text-sm text-slate-905 font-sans">Delegated Tasks ({tasks?.length || 0})</h3>
            </div>

            {tasksLoading ? (
              <div className="py-8 flex flex-col items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mb-2" />
                <p className="text-xs text-slate-400">Loading task matrix...</p>
              </div>
            ) : !tasks || tasks.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                No system tasks created yet.
              </div>
            ) : (
              <div className="space-y-3">
                {tasks.map((task) => (
                  <div
                    key={task._id}
                    className="p-4 rounded-xl border border-slate-200/50 dark:border-slate-800/80 bg-white dark:bg-slate-900/50 flex items-center justify-between gap-4 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{task.title}</div>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">{task.description}</p>
                      <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-1 font-medium">
                        <span>Assigned: <strong>{task.assignedTo?.name || 'Staff'}</strong></span>
                        <span>•</span>
                        <span>Due: {new Date(task.dueDate).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div>
                      <span className={`inline-flex px-2 py-0.5 rounded font-bold capitalize text-[10px] ${
                        task.status === 'completed'
                          ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20'
                          : task.status === 'in-progress'
                          ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/20'
                          : 'text-slate-500 bg-slate-100 dark:bg-slate-800'
                      }`}>
                        {task.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Company Announcements list */}
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 h-fit">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-4 mb-6">
            <Megaphone className="w-4.5 h-4.5 text-indigo-600" />
            <h3 className="font-bold text-sm">System Announcements</h3>
          </div>

          {!announcements || announcements.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              No announcements published.
            </div>
          ) : (
            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
              {announcements.map((ann) => (
                <div
                  key={ann._id}
                  className="p-4 rounded-xl border border-slate-200/50 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/20 space-y-2 text-xs"
                >
                  <div className="flex justify-between items-start gap-2">
                    <h4 className="font-bold text-slate-800 dark:text-slate-100 leading-tight">{ann.title}</h4>
                    <span className="text-[9px] text-slate-400 whitespace-nowrap">
                      {new Date(ann.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 leading-relaxed whitespace-pre-line">
                    {ann.content}
                  </p>
                  <div className="text-[9px] text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-850 mt-1">
                    Posted by: {ann.createdBy?.name || 'Admin'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Delegate Task Drawer / Modal */}
      <AnimatePresence>
        {isTaskModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsTaskModalOpen(false)}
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
                    <ClipboardList className="w-5 h-5 text-indigo-650" />
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white">Delegate System Task</h3>
                  </div>
                  <button
                    onClick={() => setIsTaskModalOpen(false)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer text-slate-400"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {actionError && (
                  <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-455 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{actionError}</span>
                  </div>
                )}

                <form onSubmit={handleCreateTask} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      Task Title
                    </label>
                    <input
                      type="text"
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      placeholder="e.g. Complete quarterly audit logs"
                      className="w-full py-2 px-3 rounded-xl border text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      Description
                    </label>
                    <textarea
                      value={taskDesc}
                      onChange={(e) => setTaskDesc(e.target.value)}
                      placeholder="List details of requirements and guidelines..."
                      rows={3}
                      className="w-full py-2 px-3 rounded-xl border text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-600 resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      Assign Employee
                    </label>
                    <select
                      value={taskAssignee}
                      onChange={(e) => setTaskAssignee(e.target.value)}
                      className="w-full py-2 px-3 rounded-xl border text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-600"
                    >
                      <option value="">Select staff member...</option>
                      {employees?.map((emp) => (
                        <option key={emp._id} value={emp._id}>
                          {emp.name} ({emp.email})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      Project Group
                    </label>
                    <input
                      type="text"
                      value={taskProject}
                      onChange={(e) => setTaskProject(e.target.value)}
                      placeholder="e.g. Audit Logs, CoreFlow MVP"
                      className="w-full py-2 px-3 rounded-xl border text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      Priority Level
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['low', 'medium', 'high'] as const).map((pri) => (
                        <button
                          key={pri}
                          type="button"
                          onClick={() => setTaskPriority(pri)}
                          className={`py-2 px-3 rounded-xl border text-xs font-semibold capitalize transition-all cursor-pointer ${
                            taskPriority === pri
                              ? pri === 'high'
                                ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400'
                                : pri === 'medium'
                                ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/20 text-amber-650 dark:text-amber-400'
                                : 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          {pri}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={taskDue}
                      onChange={(e) => setTaskDue(e.target.value)}
                      className="w-full py-2 px-3 rounded-xl border text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-600"
                    />
                  </div>
                </form>
              </div>

              <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-800 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsTaskModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-sm transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateTask}
                  disabled={createTaskMutation.isPending}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                >
                  {createTaskMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  Delegate Task
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Post Announcement Drawer / Modal */}
      <AnimatePresence>
        {isAnnouncementModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAnnouncementModalOpen(false)}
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
                    <Megaphone className="w-5 h-5 text-indigo-650" />
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white">Publish Announcement</h3>
                  </div>
                  <button
                    onClick={() => setIsAnnouncementModalOpen(false)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer text-slate-400"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {actionError && (
                  <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-455 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{actionError}</span>
                  </div>
                )}

                <form onSubmit={handleCreateAnnouncement} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      Announcement Title
                    </label>
                    <input
                      type="text"
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="e.g. Holiday Announcement: Independence Day Office Status"
                      className="w-full py-2 px-3 rounded-xl border text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      Body Content
                    </label>
                    <textarea
                      value={annContent}
                      onChange={(e) => setAnnContent(e.target.value)}
                      placeholder="Post company reminders, holidays schedules, or policies update announcements..."
                      rows={5}
                      className="w-full py-2 px-3 rounded-xl border text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-600 resize-none"
                    />
                  </div>
                </form>
              </div>

              <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-800 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsAnnouncementModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-sm transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateAnnouncement}
                  disabled={createAnnouncementMutation.isPending}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                >
                  {createAnnouncementMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  Publish Post
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
