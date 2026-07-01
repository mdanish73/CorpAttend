import React, { useState, useEffect } from 'react';
import { LayoutDashboard, Users, UserCheck, LogOut, Clock, Camera, UserPlus, ArrowRight, TrendingUp, Building2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { getAttendanceLogs, getUsers, getDepartments } from '../services/api';

const StatCard = ({ title, value, icon: Icon, color, trend }) => {
  const palette = {
    primary: { bg: 'bg-primary-600/10', iconBg: 'bg-primary-600/20', iconText: 'text-primary-400' },
    indigo:  { bg: 'bg-indigo-600/10',  iconBg: 'bg-indigo-600/20',  iconText: 'text-indigo-400'  },
    emerald: { bg: 'bg-emerald-600/10', iconBg: 'bg-emerald-600/20', iconText: 'text-emerald-400' },
    amber:   { bg: 'bg-amber-600/10',   iconBg: 'bg-amber-600/20',   iconText: 'text-amber-400'   },
  };
  const t = palette[color] || palette.primary;

  return (
    <div className="glass p-6 relative overflow-hidden group">
      <div className={`absolute top-0 right-0 w-32 h-32 -mr-8 -mt-8 ${t.bg} rounded-full blur-3xl transition-all duration-500`} />
      <div className="flex items-start justify-between relative z-10">
        <div>
          <p className="text-slate-400 text-sm font-medium mb-1">{title}</p>
          <h3 className="text-3xl font-bold text-white">{value}</h3>
          {trend && (
            <div className="flex items-center mt-2 space-x-1 text-xs font-medium text-emerald-400">
              <TrendingUp size={12} /><span>{trend}</span>
            </div>
          )}
        </div>
        <div className={`w-12 h-12 ${t.iconBg} rounded-2xl flex items-center justify-center ${t.iconText} shadow-lg`}>
          <Icon size={24} />
        </div>
      </div>
    </div>
  );
};

const Dashboard = () => {
  const [logs, setLogs]       = useState([]);
  const [stats, setStats]     = useState({ totalEmployees: 0, departments: 0, checkedIn: 0, checkedOut: 0 });

  useEffect(() => {
    const fetch = async () => {
      try {
        const [allLogs, users, depts] = await Promise.all([
          getAttendanceLogs('today'),
          getUsers(),
          getDepartments()
        ]);
        const safe = Array.isArray(allLogs) ? allLogs : [];
        setLogs(safe.slice(0, 6));
        setStats({
          totalEmployees: Array.isArray(users) ? users.length : 0,
          departments:    Array.isArray(depts) ? depts.length : 0,
          checkedIn:      safe.filter(l => l.status === 'Checked In').length,
          checkedOut:     safe.filter(l => l.status === 'Checked Out').length,
        });
      } catch (err) {
        console.error(err);
      }
    };
    fetch();
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Dashboard</h1>
        <p className="text-slate-400 text-lg">Corporate attendance overview for today.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Total Employees"   value={stats.totalEmployees} icon={Users}         color="primary" />
        <StatCard title="Departments"       value={stats.departments}    icon={Building2}      color="indigo"  />
        <StatCard title="Checked In Today"  value={stats.checkedIn}      icon={UserCheck}      color="emerald" trend="Live count" />
        <StatCard title="Checked Out Today" value={stats.checkedOut}     icon={LogOut}         color="amber"   />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Activity */}
        <div className="lg:col-span-2 glass p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-white flex items-center space-x-2">
              <Clock className="text-primary-500" size={20} />
              <span>Today's Activity</span>
            </h2>
            <Link to="/logs" className="text-sm text-primary-400 hover:text-primary-300 flex items-center space-x-1">
              <span>View All</span><ArrowRight size={14} />
            </Link>
          </div>

          <div className="space-y-3">
            {logs.length > 0 ? logs.map(log => (
              <div key={log.id} className="flex items-center justify-between p-4 rounded-xl bg-slate-800/40 border border-slate-700/50 hover:bg-slate-800/60 transition-all">
                <div className="flex items-center space-x-4">
                  <div className="w-10 h-10 rounded-full bg-primary-600/10 flex items-center justify-center text-primary-400">
                    <Users size={16} />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">{log.user.full_name}</p>
                    <p className="text-xs text-slate-500">
                      {log.user.department?.name ?? 'No dept'} &bull; {log.user.employee_id}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-medium px-2 py-1 rounded-md border ${
                    log.status === 'Checked In'
                      ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                      : 'text-amber-400 bg-amber-500/10 border-amber-500/20'
                  }`}>
                    {log.status}
                  </span>
                  {log.check_in_time && (
                    <span className="text-xs text-slate-500">
                      {new Date(log.check_in_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>
              </div>
            )) : (
              <div className="text-center py-12 text-slate-500">
                No attendance activity yet today.
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="space-y-6">
          <div className="glass p-6">
            <h2 className="text-xl font-bold text-white mb-6">Quick Actions</h2>
            <div className="space-y-3">
              <Link to="/recognize"
                className="w-full flex items-center justify-between p-4 rounded-xl bg-primary-600 hover:bg-primary-700 text-white transition-all group">
                <div className="flex items-center space-x-3">
                  <Camera size={20} /><span className="font-semibold">Start Recognition</span>
                </div>
                <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link to="/register"
                className="w-full flex items-center justify-between p-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition-all group">
                <div className="flex items-center space-x-3">
                  <UserPlus size={20} /><span className="font-semibold">Register Employee</span>
                </div>
                <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link to="/logs"
                className="w-full flex items-center justify-between p-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition-all group">
                <div className="flex items-center space-x-3">
                  <LayoutDashboard size={20} /><span className="font-semibold">Attendance Logs</span>
                </div>
                <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>

          <div className="glass p-5 border-l-4 border-l-primary-500">
            <h3 className="font-bold text-white mb-2 flex items-center space-x-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>System Health</span>
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Face model: VGG-Face active. WhatsApp notifications scheduled at 19:00 daily.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
