import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000/api';

const api = axios.create({ baseURL: API_BASE_URL });

// ── Departments ───────────────────────────────────────────────────────────────
export const getDepartments = () => api.get('/departments/').then(r => r.data);
export const createDepartment = (name, shift_start = '09:00', shift_end = '17:00') => api.post('/departments/', { name, shift_start, shift_end }).then(r => r.data);

// ── Users ─────────────────────────────────────────────────────────────────────
export const registerUser = (formData) =>
  api.post('/users/', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
     .then(r => r.data);

export const getUsers = () => api.get('/users/').then(r => r.data);

export const updateUser = (userId, data) => {
  const fd = new FormData();
  if (data.full_name !== undefined)    fd.append('full_name', data.full_name);
  if (data.department_id !== undefined) fd.append('department_id', data.department_id);
  if (data.mobile_number !== undefined) fd.append('mobile_number', data.mobile_number);
  return api.patch(`/users/${userId}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
            .then(r => r.data);
};

export const deleteUser = (userId) => api.delete(`/users/${userId}`).then(r => r.data);

// ── Face Recognition ──────────────────────────────────────────────────────────
export const recognizeFace = (file) => {
  const fd = new FormData();
  fd.append('file', file);
  return api.post('/recognize/', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
            .then(r => r.data);
};

// ── Attendance ────────────────────────────────────────────────────────────────
export const checkIn = (userId) =>
  api.post('/attendance/check-in', { user_id: userId }).then(r => r.data);

export const checkOut = (userId) =>
  api.post('/attendance/check-out', { user_id: userId }).then(r => r.data);

export const getAttendanceLogs = (filter = 'all', search = '', exactDate = '') =>
  api.get('/attendance/', { params: { filter, search, exact_date: exactDate } }).then(r => r.data);

export const deleteAttendance = (id) => api.delete(`/attendance/${id}`).then(r => r.data);

// ── CSV Export ────────────────────────────────────────────────────────────────
export const exportCSV = async (range = 'today', emailAdmin = false) => {
  const response = await api.get('/attendance/export/csv', {
    params: { range, email_admin: emailAdmin },
    responseType: 'blob',
  });
  // Trigger browser download
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `attendance_${range}_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

export default api;
