import axios from 'axios';
const api = axios.create({ baseURL: (import.meta.env.VITE_API_URL || 'http://localhost:5000') + '/api/admin' });
api.interceptors.request.use(c => { const t = localStorage.getItem('adminToken'); if (t) c.headers.Authorization = 'Bearer ' + t; return c; });
api.interceptors.response.use(r => r, e => { if (e.response?.status === 401 || e.response?.status === 403) { localStorage.removeItem('adminToken'); if (!location.pathname.endsWith('/login')) location.href = '/admin/login'; } return Promise.reject(e); });
export const err = e => e.response?.data?.message || 'Something went wrong';
export default api;
