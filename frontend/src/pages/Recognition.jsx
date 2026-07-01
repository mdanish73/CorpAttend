import React, { useState, useRef, useEffect, useCallback } from 'react';
import Webcam from 'react-webcam';
import {
  Camera, CheckCircle2, User, Clock, ShieldCheck,
  AlertCircle, RefreshCw, LogIn, LogOut, Building2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { recognizeFace, checkIn, checkOut } from '../services/api';

const StatusBadge = ({ status }) => {
  if (!status) return null;
  const isIn = status === 'Checked In';
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
      isIn
        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
        : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
    }`}>
      <span className={`w-1.5 h-1.5 rounded-full ${isIn ? 'bg-emerald-400' : 'bg-amber-400'} animate-pulse`} />
      {status}
    </span>
  );
};

const Recognition = () => {
  const [recognizing, setRecognizing] = useState(false);
  const [result, setResult] = useState(null);   // { recognized, user, confidence, attendance_status }
  const [actionMsg, setActionMsg] = useState(null); // { type: success|error, text }
  const [actionLoading, setActionLoading] = useState(null); // 'in' | 'out' | null
  const [error, setError] = useState(null);
  const webcamRef = useRef(null);

  const captureAndRecognize = useCallback(async () => {
    if (recognizing || !webcamRef.current) return;
    const imageSrc = webcamRef.current.getScreenshot();
    if (!imageSrc) return;

    setRecognizing(true);
    try {
      const res = await fetch(imageSrc);
      const blob = await res.blob();
      const file = new File([blob], 'recognition.jpg', { type: 'image/jpeg' });
      const data = await recognizeFace(file);

      if (data.recognized) {
        setResult(data);
        setError(null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setRecognizing(false);
    }
  }, [recognizing]);

  useEffect(() => {
    const interval = setInterval(captureAndRecognize, 2000);
    return () => clearInterval(interval);
  }, [captureAndRecognize]);

  const showMsg = (type, text) => {
    setActionMsg({ type, text });
    setTimeout(() => setActionMsg(null), 4000);
  };

  const handleCheckIn = async () => {
    if (!result?.user) return;
    setActionLoading('in');
    try {
      const resp = await checkIn(result.user.id);
      setResult(prev => ({ ...prev, attendance_status: 'Checked In' }));
      showMsg('success', resp.message);
    } catch (err) {
      showMsg('error', err.response?.data?.detail || 'Check-in failed');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCheckOut = async () => {
    if (!result?.user) return;
    setActionLoading('out');
    try {
      const resp = await checkOut(result.user.id);
      setResult(prev => ({ ...prev, attendance_status: 'Checked Out' }));
      showMsg('success', resp.message);
    } catch (err) {
      showMsg('error', err.response?.data?.detail || 'Check-out failed');
    } finally {
      setActionLoading(null);
    }
  };

  const canCheckIn  = result?.recognized && result?.attendance_status !== 'Checked In';
  const canCheckOut = result?.recognized && result?.attendance_status === 'Checked In';

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Live Recognition</h1>
          <p className="text-slate-400 text-lg">Scanning for registered employees in real-time.</p>
        </div>
        <div className="flex items-center space-x-2 text-primary-400 bg-primary-400/10 px-4 py-2 rounded-full border border-primary-400/20">
          <RefreshCw className={`w-4 h-4 ${recognizing ? 'animate-spin' : ''}`} />
          <span className="text-sm font-medium">{recognizing ? 'Scanning…' : 'Live Monitoring'}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Camera */}
        <div className="lg:col-span-2">
          <div className="relative w-full aspect-video rounded-3xl overflow-hidden bg-slate-900 border-2 border-slate-800 shadow-2xl">
            <Webcam
              audio={false} ref={webcamRef} screenshotFormat="image/jpeg"
              className="w-full h-full object-cover grayscale-[20%]"
              onUserMediaError={() => setError('Camera access denied.')}
            />

            <AnimatePresence>
              {result?.recognized && (
                <motion.div
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="absolute inset-0 border-4 border-emerald-500 rounded-3xl flex items-end justify-center pb-6 bg-emerald-500/5 pointer-events-none"
                >
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                    className="bg-emerald-600 text-white px-5 py-2 rounded-full font-bold flex items-center space-x-2 shadow-2xl"
                  >
                    <CheckCircle2 size={18} />
                    <span>{result.user.full_name}</span>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {!result?.recognized && (
              <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <motion.div
                  animate={{ top: ['0%', '100%', '0%'] }}
                  transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
                  className="absolute left-0 right-0 h-0.5 bg-primary-500 shadow-[0_0_15px_rgba(14,165,233,0.8)]"
                />
              </div>
            )}
          </div>

          {error && (
            <div className="mt-4 p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 flex items-center space-x-3">
              <AlertCircle size={20} /><p>{error}</p>
            </div>
          )}
        </div>

        {/* Side Panel */}
        <div className="space-y-4">
          <div className="glass p-6">
            <h2 className="text-xl font-bold mb-5 flex items-center space-x-2 text-white">
              <ShieldCheck className="text-primary-500" /><span>Detected Employee</span>
            </h2>

            <AnimatePresence mode="wait">
              {result?.recognized ? (
                <motion.div
                  key={result.user.id}
                  initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                  className="space-y-5"
                >
                  {/* User info */}
                  <div className="flex flex-col items-center py-4 border-b border-slate-700">
                    <div className="w-20 h-20 rounded-full bg-primary-600/20 flex items-center justify-center border-4 border-primary-600/30 mb-3">
                      <User size={40} className="text-primary-400" />
                    </div>
                    <h3 className="text-xl font-bold text-white">{result.user.full_name}</h3>
                    <p className="text-slate-400 text-sm">{result.user.employee_id}</p>
                    {result.user.department && (
                      <div className="flex items-center gap-1 mt-1 text-slate-500 text-xs">
                        <Building2 size={11} />
                        <span>{result.user.department.name}</span>
                      </div>
                    )}
                  </div>

                  {/* Status & Time */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/50">
                      <p className="text-xs text-slate-500 mb-1 flex items-center gap-1"><Clock size={11} />TIME</p>
                      <p className="font-semibold text-sm">{new Date().toLocaleTimeString()}</p>
                    </div>
                    <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/50">
                      <p className="text-xs text-slate-500 mb-1">STATUS</p>
                      <StatusBadge status={result.attendance_status} />
                      {!result.attendance_status && <span className="text-slate-500 text-xs">Not recorded</span>}
                    </div>
                  </div>

                  {/* Action message */}
                  <AnimatePresence>
                    {actionMsg && (
                      <motion.div
                        initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                        className={`p-3 rounded-xl text-sm flex items-center gap-2 ${
                          actionMsg.type === 'success'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        }`}
                      >
                        {actionMsg.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                        <span>{actionMsg.text}</span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Check-In / Check-Out buttons */}
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={handleCheckIn}
                      disabled={!canCheckIn || actionLoading !== null}
                      className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-sm transition-all ${
                        canCheckIn
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-900/30'
                          : 'bg-slate-800 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      {actionLoading === 'in' ? <RefreshCw size={16} className="animate-spin" /> : <LogIn size={16} />}
                      Check In
                    </button>
                    <button
                      onClick={handleCheckOut}
                      disabled={!canCheckOut || actionLoading !== null}
                      className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-sm transition-all ${
                        canCheckOut
                          ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-lg shadow-amber-900/30'
                          : 'bg-slate-800 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      {actionLoading === 'out' ? <RefreshCw size={16} className="animate-spin" /> : <LogOut size={16} />}
                      Check Out
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 text-center">
                    Confidence: {(result.confidence * 100).toFixed(1)}%
                  </p>
                </motion.div>
              ) : (
                <div className="py-10 flex flex-col items-center justify-center text-slate-500 border-2 border-dashed border-slate-800 rounded-2xl">
                  <div className="w-14 h-14 rounded-full bg-slate-800 flex items-center justify-center mb-3">
                    <User size={28} />
                  </div>
                  <p className="text-center px-6 text-sm">Position your face in the camera to detect.</p>
                </div>
              )}
            </AnimatePresence>
          </div>

          <div className="p-5 glass bg-primary-600/5 border-primary-600/10">
            <h3 className="text-xs font-bold text-primary-400 uppercase tracking-wider mb-2">Instructions</h3>
            <ul className="text-xs text-slate-400 space-y-1.5">
              {[
                'Face the camera clearly for recognition.',
                'Click Check-In when you arrive at work.',
                'Click Check-Out before leaving.',
                'Ensure good lighting for best accuracy.',
              ].map((tip, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary-500 mt-1 flex-shrink-0" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Recognition;
