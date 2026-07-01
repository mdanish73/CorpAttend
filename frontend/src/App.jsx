import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, UserPlus, Camera, History, Users, Building2 } from 'lucide-react';
import Dashboard      from './pages/Dashboard';
import Registration   from './pages/Registration';
import Recognition    from './pages/Recognition';
import AttendanceLogs from './pages/AttendanceLogs';
import UserManagement from './pages/UserManagement';

const NavLink = ({ to, icon: Icon, children }) => {
  const location = useLocation();
  const isActive = location.pathname === to;
  return (
    <Link
      to={to}
      className={`flex items-center space-x-2 px-4 py-3 rounded-lg transition-all duration-200 ${
        isActive
          ? 'bg-primary-600 text-white shadow-lg shadow-primary-900/20'
          : 'text-slate-400 hover:bg-slate-800 hover:text-white'
      }`}
    >
      <Icon size={20} />
      <span className="font-medium">{children}</span>
    </Link>
  );
};

function App() {
  return (
    <Router>
      <div className="flex min-h-screen bg-slate-950 text-slate-100">
        {/* Sidebar */}
        <aside className="w-64 border-r border-slate-800 bg-slate-900/50 backdrop-blur-xl p-6 hidden md:flex flex-col">
          <div className="flex items-center space-x-3 mb-10 px-2">
            <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center shadow-lg shadow-primary-900/20">
              <Building2 className="text-white" size={22} />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight leading-none">CorpAttend</h1>
              <p className="text-xs text-slate-500">Corporate HR System</p>
            </div>
          </div>

          <nav className="space-y-2 flex-1">
            <NavLink to="/"         icon={LayoutDashboard}>Dashboard</NavLink>
            <NavLink to="/recognize" icon={Camera}>Live Screening</NavLink>
            <NavLink to="/register"  icon={UserPlus}>Registration</NavLink>
            <NavLink to="/logs"      icon={History}>Attendance Logs</NavLink>
            <NavLink to="/users"     icon={Users}>Manage Employees</NavLink>
          </nav>

          <div className="mt-auto">
            <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-full bg-primary-600/20 flex items-center justify-center text-primary-400">
                  <Users size={18} />
                </div>
                <div>
                  <p className="text-sm font-medium">HR Admin</p>
                  <p className="text-xs text-slate-400">Administrator</p>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto">
          <header className="h-16 border-b border-slate-800 bg-slate-900/30 backdrop-blur-md flex items-center justify-between px-8 sticky top-0 z-10">
            <h2 className="text-lg font-semibold text-slate-300">Corporate Attendance System</h2>
            <div className="flex items-center space-x-4">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse mr-1.5" />
                System Online
              </span>
            </div>
          </header>

          <div className="p-8 max-w-7xl mx-auto">
            <Routes>
              <Route path="/"          element={<Dashboard />} />
              <Route path="/register"  element={<Registration />} />
              <Route path="/recognize" element={<Recognition />} />
              <Route path="/logs"      element={<AttendanceLogs />} />
              <Route path="/users"     element={<UserManagement />} />
            </Routes>
          </div>
        </main>
      </div>
    </Router>
  );
}

export default App;
