import React, { useState, useRef, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import { Camera, UserPlus, CheckCircle2, AlertCircle, RefreshCw, Building2, Phone } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { registerUser, getDepartments, createDepartment } from '../services/api';

const Registration = () => {
  const [formData, setFormData] = useState({
    employee_id: '',
    full_name: '',
    department_id: '',
    mobile_number: '',
  });
  const [departments, setDepartments] = useState([]);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptShiftStart, setNewDeptShiftStart] = useState('09:00');
  const [newDeptShiftEnd, setNewDeptShiftEnd] = useState('17:00');
  const [showNewDept, setShowNewDept] = useState(false);
  const [imgSrc, setImgSrc] = useState(null);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState(null);
  const webcamRef = useRef(null);

  useEffect(() => {
    getDepartments().then(setDepartments).catch(console.error);
  }, []);

  const handleAddDept = async () => {
    if (!newDeptName.trim()) return;
    try {
      const dept = await createDepartment(newDeptName.trim(), newDeptShiftStart, newDeptShiftEnd);
      setDepartments(prev => [...prev, dept]);
      setFormData(f => ({ ...f, department_id: dept.id }));
      setNewDeptName('');
      setShowNewDept(false);
    } catch {
      setError('Department already exists or failed to create.');
    }
  };

  const capture = useCallback(() => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (imageSrc) { setImgSrc(imageSrc); setStatus('captured'); }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!imgSrc) { setError('Please capture a photo first'); return; }

    setStatus('submitting');
    setError(null);
    try {
      const res = await fetch(imgSrc);
      const blob = await res.blob();
      const file = new File([blob], 'face.jpg', { type: 'image/jpeg' });

      const data = new FormData();
      data.append('employee_id', formData.employee_id);
      data.append('full_name', formData.full_name);
      if (formData.department_id) data.append('department_id', formData.department_id);
      if (formData.mobile_number) data.append('mobile_number', formData.mobile_number);
      data.append('file', file);

      await registerUser(data);
      setStatus('success');
      setFormData({ employee_id: '', full_name: '', department_id: '', mobile_number: '' });
      setImgSrc(null);
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration failed. Please try again.');
      setStatus('error');
    }
  };

  const inputClass = "w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all outline-none";

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Employee Registration</h1>
        <p className="text-slate-400 text-lg">Register a new corporate employee with face recognition.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Form */}
        <div className="glass p-8 space-y-6">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-8 h-8 bg-primary-600/20 rounded-lg flex items-center justify-center">
              <UserPlus className="text-primary-500" size={18} />
            </div>
            <h2 className="text-xl font-semibold">Employee Information</h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Employee ID */}
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">Employee ID *</label>
              <input
                type="text" required value={formData.employee_id}
                onChange={e => setFormData({ ...formData, employee_id: e.target.value })}
                className={inputClass} placeholder="e.g. EMP-101"
              />
            </div>

            {/* Full Name */}
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">Full Name *</label>
              <input
                type="text" required value={formData.full_name}
                onChange={e => setFormData({ ...formData, full_name: e.target.value })}
                className={inputClass} placeholder="John Doe"
              />
            </div>

            {/* Department */}
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">
                <Building2 size={13} className="inline mr-1" />Department
              </label>
              <div className="flex gap-2">
                <select
                  value={formData.department_id}
                  onChange={e => setFormData({ ...formData, department_id: e.target.value })}
                  className={`${inputClass} flex-1`}
                >
                  <option value="">Select department…</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowNewDept(v => !v)}
                  className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-slate-300 text-sm transition-all"
                >
                  + New
                </button>
              </div>
              <AnimatePresence>
                {showNewDept && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }} className="mt-2 space-y-2">
                    <input
                      type="text" value={newDeptName}
                      onChange={e => setNewDeptName(e.target.value)}
                      placeholder="Department name"
                      className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-primary-500"
                    />
                    <div className="flex gap-2">
                      <input
                        type="time" value={newDeptShiftStart}
                        onChange={e => setNewDeptShiftStart(e.target.value)}
                        className="flex-1 bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-primary-500"
                        title="Shift Start Time"
                      />
                      <input
                        type="time" value={newDeptShiftEnd}
                        onChange={e => setNewDeptShiftEnd(e.target.value)}
                        className="flex-1 bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-primary-500"
                        title="Shift End Time"
                      />
                      <button type="button" onClick={handleAddDept}
                        className="px-4 py-2 bg-primary-600 hover:bg-primary-700 rounded-lg text-white text-sm transition-all">
                        Add
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Mobile Number */}
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">
                <Phone size={13} className="inline mr-1" />Mobile Number
                <span className="text-slate-600 text-xs ml-1">(for WhatsApp notifications)</span>
              </label>
              <input
                type="tel" value={formData.mobile_number}
                onChange={e => setFormData({ ...formData, mobile_number: e.target.value })}
                className={inputClass} placeholder="+923001234567"
              />
            </div>

            <button
              type="submit" disabled={status === 'submitting'}
              className="w-full bg-primary-600 hover:bg-primary-700 text-white font-semibold py-3 rounded-lg shadow-lg shadow-primary-900/20 transition-all flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {status === 'submitting' ? <RefreshCw className="animate-spin" size={20} /> : <CheckCircle2 size={20} />}
              <span>{status === 'submitting' ? 'Registering…' : 'Register Employee'}</span>
            </button>
          </form>

          <AnimatePresence>
            {status === 'success' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-400 flex items-center space-x-3">
                <CheckCircle2 size={18} />
                <p>Employee registered successfully!</p>
              </motion.div>
            )}
            {error && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-lg text-rose-400 flex items-center space-x-3">
                <AlertCircle size={18} />
                <p>{error}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Camera */}
        <div className="glass p-8 flex flex-col items-center justify-center space-y-6">
          <div className="flex items-center space-x-3 self-start mb-2">
            <div className="w-8 h-8 bg-primary-600/20 rounded-lg flex items-center justify-center">
              <Camera className="text-primary-500" size={18} />
            </div>
            <h2 className="text-xl font-semibold">Face Capture</h2>
          </div>

          <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-slate-800 border-2 border-slate-700">
            {imgSrc ? (
              <img src={imgSrc} alt="captured" className="w-full h-full object-cover" />
            ) : (
              <Webcam
                audio={false} ref={webcamRef} screenshotFormat="image/jpeg"
                className="w-full h-full object-cover"
                onUserMediaError={() => setError('Camera access denied. Please allow camera permissions.')}
              />
            )}
            <div className="absolute inset-0 border-[30px] border-black/20 pointer-events-none">
              <div className="w-full h-full border-2 border-dashed border-white/30 rounded-3xl" />
            </div>
          </div>

          <div className="flex space-x-4 w-full">
            <button onClick={() => { setImgSrc(null); setStatus('idle'); }}
              className="flex-1 px-4 py-3 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 transition-all flex items-center justify-center space-x-2">
              <RefreshCw size={18} /><span>Retake</span>
            </button>
            <button onClick={capture} disabled={!!imgSrc}
              className="flex-[2] bg-white text-slate-900 font-bold py-3 rounded-lg shadow-xl hover:bg-slate-200 transition-all flex items-center justify-center space-x-2 disabled:opacity-50">
              <Camera size={20} /><span>Capture Face</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Registration;
