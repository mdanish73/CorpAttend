import React, { useState, useEffect, useCallback } from 'react';
import {
  History, Search, Download, User, Calendar, Clock,
  Trash2, Mail, LogIn, LogOut, CheckCircle2, AlertCircle, RefreshCw,
  XCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getAttendanceLogs, deleteAttendance, exportCSV, getUsers, getDepartments } from '../services/api';

const StatusBadge = ({ log }) => {
  if (!log) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-slate-500/10 text-slate-400 border-slate-500/20">
        <XCircle size={11} />
        Absent
      </span>
    );
  }

  const isIn = log.status === 'Checked In';
  return (
    <div className="flex gap-2 items-center flex-wrap">
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        isIn
          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
          : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
      }`}>
        {isIn ? <LogIn size={11} /> : <LogOut size={11} />}
        {log.status}
      </span>
      {log.is_late && (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-rose-500/10 text-rose-400 border-rose-500/20">
          Late
        </span>
      )}
      {log.is_partial && (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-orange-500/10 text-orange-400 border-orange-500/20">
          Partial
        </span>
      )}
    </div>
  );
};

const AttendanceLogs = () => {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [logs, setLogs] = useState([]);
  
  const [loading, setLoading] = useState(true);
  
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().split('T')[0];
  });
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  
  const [exporting, setExporting] = useState(null);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm), 400);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, dRes, lRes] = await Promise.all([
        getUsers(),
        getDepartments(),
        getAttendanceLogs('all', '', selectedDate)
      ]);
      setUsers(uRes || []);
      setDepartments(dRes || []);
      setLogs(lRes || []);
    } catch (err) {
      console.error('Failed to fetch attendance data', err);
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this attendance record?')) return;
    try {
      await deleteAttendance(id);
      fetchData();
    } catch { alert('Failed to delete record'); }
  };

  const showMsg = (type, text) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 4000);
  };

  const handleExport = async (range, emailAdmin = false) => {
    setExporting(range + (emailAdmin ? '-email' : ''));
    try {
      await exportCSV(range, emailAdmin);
      if (emailAdmin) showMsg('success', 'Report sent to admin email successfully!');
    } catch (err) {
      showMsg('error', err.response?.data?.detail || 'Export failed');
    } finally {
      setExporting(null);
    }
  };

  const fmtTime = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };

  // Merge users with their log for the selected date
  const filteredUsers = users.filter(u => {
    if (selectedDepartment !== 'all' && u.department_id?.toString() !== selectedDepartment) return false;
    if (debouncedSearch) {
      const q = debouncedSearch.toLowerCase();
      if (!u.full_name.toLowerCase().includes(q) && !u.employee_id.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const mergedRows = filteredUsers.map(user => {
    const log = logs.find(l => l.user_id === user.id);
    return { user, log };
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Daily Attendance</h1>
          <p className="text-slate-400 text-lg">View employee roster and attendance status for a specific day.</p>
        </div>

        {/* Export buttons */}
        <div className="flex flex-wrap gap-2">
          {['today', 'week', 'month', 'all'].map(range => (
            <button
              key={range}
              onClick={() => handleExport(range)}
              disabled={!!exporting}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-300 text-sm transition-all disabled:opacity-50"
            >
              {exporting === range ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
              Export {range.charAt(0).toUpperCase() + range.slice(1)}
            </button>
          ))}
          <button
            onClick={() => handleExport('today', true)}
            disabled={!!exporting}
            className="flex items-center gap-1.5 px-3 py-2 bg-primary-600 hover:bg-primary-700 rounded-lg text-white text-sm font-medium transition-all disabled:opacity-50"
            title="Email today's CSV to admin"
          >
            {exporting?.includes('email') ? <RefreshCw size={14} className="animate-spin" /> : <Mail size={14} />}
            Email Admin
          </button>
        </div>
      </div>

      {/* Action message */}
      <AnimatePresence>
        {msg && (
          <motion.div
            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className={`p-4 rounded-xl flex items-center gap-3 ${
              msg.type === 'success'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
            }`}
          >
            {msg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <p>{msg.text}</p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="glass p-6 overflow-hidden">
        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-4 mb-8">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              type="text" placeholder="Search by name or employee ID…"
              value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
              className="w-full bg-slate-800/50 border border-slate-700 rounded-lg pl-10 pr-4 py-2 text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
            />
          </div>

          {/* Department filter */}
          <select
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            className="bg-slate-800/50 border border-slate-700 rounded-lg px-4 py-2 text-white outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="all">All Departments</option>
            {departments.map(d => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>

          {/* Date Picker */}
          <div className="relative">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-slate-800/50 border border-slate-700 rounded-lg px-4 py-2 text-white outline-none focus:ring-2 focus:ring-primary-500 [color-scheme:dark]"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-800 text-slate-500 text-sm font-medium">
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Check-In</th>
                <th className="px-4 py-3">Check-Out</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-4 py-6" colSpan={6}>
                      <div className="h-6 bg-slate-800/50 rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : mergedRows.length > 0 ? (
                mergedRows.map(({ user, log }) => (
                  <motion.tr
                    key={user.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="hover:bg-slate-800/30 transition-colors group"
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center space-x-3">
                        <div className="w-9 h-9 rounded-full bg-primary-600/10 flex items-center justify-center text-primary-400 group-hover:bg-primary-600 group-hover:text-white transition-all">
                          <User size={16} />
                        </div>
                        <div>
                          <p className="font-semibold text-white text-sm">{user.full_name}</p>
                          <p className="text-xs text-slate-500">{user.employee_id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-slate-400 text-sm">
                      {user.department?.name || <span className="text-slate-600 italic">N/A</span>}
                    </td>
                    <td className="px-4 py-4"><StatusBadge log={log} /></td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1.5 text-emerald-400 text-sm">
                        {log?.check_in_time ? <><LogIn size={13} />{fmtTime(log.check_in_time)}</> : <span className="text-slate-600">—</span>}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1.5 text-amber-400 text-sm">
                        {log?.check_out_time ? <><LogOut size={13} />{fmtTime(log.check_out_time)}</> : <span className="text-slate-600">—</span>}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      {log ? (
                        <button
                          onClick={() => handleDelete(log.id)}
                          className="text-slate-500 hover:text-rose-400 transition-colors p-2 hover:bg-rose-500/10 rounded-lg"
                        >
                          <Trash2 size={16} />
                        </button>
                      ) : (
                        <span className="text-slate-600 text-xs">—</span>
                      )}
                    </td>
                  </motion.tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center">
                      <History size={40} className="mb-4 opacity-20" />
                      <p>No employees found for the selected criteria.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {!loading && (
          <div className="mt-4 text-xs text-slate-600 text-right">
            {mergedRows.length} employee{mergedRows.length !== 1 ? 's' : ''} listed
          </div>
        )}
      </div>
    </div>
  );
};

export default AttendanceLogs;
