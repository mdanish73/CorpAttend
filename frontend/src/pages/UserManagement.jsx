import React, { useState, useEffect } from 'react';
import { Users, Search, Edit, Trash2, User, Check, X, AlertCircle, Building2, Phone } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getUsers, updateUser, deleteUser, getDepartments } from '../services/api';

const UserManagement = () => {
  const [users, setUsers]           = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId]   = useState(null);
  const [editForm, setEditForm]     = useState({ full_name: '', department_id: '', mobile_number: '' });
  const [message, setMessage]       = useState(null);

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    try {
      const [u, d] = await Promise.all([getUsers(), getDepartments()]);
      setUsers(u);
      setDepartments(d);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (user) => {
    setEditingId(user.id);
    setEditForm({
      full_name:     user.full_name,
      department_id: user.department_id ?? '',
      mobile_number: user.mobile_number ?? ''
    });
  };

  const handleUpdate = async (id) => {
    try {
      await updateUser(id, editForm);
      setEditingId(null);
      setMessage({ type: 'success', text: 'Employee updated successfully' });
      fetchAll();
    } catch {
      setMessage({ type: 'error', text: 'Failed to update employee' });
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this employee and all their records?')) return;
    try {
      await deleteUser(id);
      setMessage({ type: 'success', text: 'Employee deleted' });
      fetchAll();
    } catch {
      setMessage({ type: 'error', text: 'Delete failed' });
    }
  };

  const deptName = (id) => departments.find(d => d.id === id)?.name ?? '—';

  const filtered = users.filter(u =>
    u.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.employee_id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const inputClass = "bg-slate-800 border border-slate-600 rounded px-2 py-1 text-sm text-white outline-none focus:ring-1 focus:ring-primary-500";

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Employee Management</h1>
        <p className="text-slate-400 text-lg">Manage all registered corporate employees.</p>
      </div>

      <AnimatePresence>
        {message && (
          <motion.div
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className={`p-4 rounded-xl flex items-center space-x-3 ${
              message.type === 'success'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
            }`}
          >
            {message.type === 'success' ? <Check size={20} /> : <AlertCircle size={20} />}
            <p className="font-medium">{message.text}</p>
            <button onClick={() => setMessage(null)} className="ml-auto opacity-50 hover:opacity-100">
              <X size={18} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="glass p-6">
        <div className="relative mb-8 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
          <input
            type="text" placeholder="Search employees…"
            value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
            className="w-full bg-slate-800/50 border border-slate-700 rounded-lg pl-10 pr-4 py-2.5 text-white outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-slate-500 text-sm border-b border-slate-800">
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-4 py-6" colSpan={5}>
                      <div className="h-5 bg-slate-800/50 rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : filtered.map(user => (
                <tr key={user.id} className="hover:bg-slate-800/30 group">
                  {/* Name & ID */}
                  <td className="px-4 py-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-9 h-9 rounded-full bg-primary-600/10 flex items-center justify-center text-primary-400">
                        <User size={16} />
                      </div>
                      {editingId === user.id ? (
                        <input
                          type="text" value={editForm.full_name}
                          onChange={e => setEditForm({ ...editForm, full_name: e.target.value })}
                          className={inputClass}
                        />
                      ) : (
                        <div>
                          <p className="font-semibold text-white text-sm">{user.full_name}</p>
                          <p className="text-xs text-slate-500">{user.employee_id}</p>
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Department */}
                  <td className="px-4 py-4">
                    {editingId === user.id ? (
                      <select
                        value={editForm.department_id}
                        onChange={e => setEditForm({ ...editForm, department_id: e.target.value })}
                        className={inputClass}
                      >
                        <option value="">No department</option>
                        {departments.map(d => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    ) : (
                      <div className="flex items-center gap-1.5 text-slate-400 text-sm">
                        <Building2 size={13} />
                        <span>{user.department?.name ?? '—'}</span>
                      </div>
                    )}
                  </td>

                  {/* Mobile */}
                  <td className="px-4 py-4">
                    {editingId === user.id ? (
                      <input
                        type="tel" value={editForm.mobile_number}
                        onChange={e => setEditForm({ ...editForm, mobile_number: e.target.value })}
                        placeholder="+923001234567"
                        className={`${inputClass} w-36`}
                      />
                    ) : (
                      <div className="flex items-center gap-1.5 text-slate-400 text-sm">
                        {user.mobile_number
                          ? <><Phone size={13} />{user.mobile_number}</>
                          : <span className="text-slate-600 italic">None</span>}
                      </div>
                    )}
                  </td>

                  {/* Joined */}
                  <td className="px-4 py-4 text-slate-500 text-sm">
                    {new Date(user.created_at).toLocaleDateString()}
                  </td>

                  {/* Actions */}
                  <td className="px-4 py-4">
                    <div className="flex items-center space-x-2">
                      {editingId === user.id ? (
                        <>
                          <button onClick={() => handleUpdate(user.id)}
                            className="p-2 text-emerald-400 hover:bg-emerald-500/10 rounded-lg">
                            <Check size={18} />
                          </button>
                          <button onClick={() => setEditingId(null)}
                            className="p-2 text-slate-400 hover:bg-slate-500/10 rounded-lg">
                            <X size={18} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => startEdit(user)}
                            className="p-2 text-slate-400 hover:text-primary-400 hover:bg-primary-500/10 rounded-lg transition-all">
                            <Edit size={18} />
                          </button>
                          <button onClick={() => handleDelete(user.id)}
                            className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all">
                            <Trash2 size={18} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                    No employees found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default UserManagement;
