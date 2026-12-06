import axios from 'axios';
const api = axios.create({ baseURL: (import.meta.env.VITE_API_URL || 'http://localhost:5001') + '/api' });
api.interceptors.request.use(c => { const t = localStorage.getItem('token'); if (t) c.headers.Authorization = 'Bearer ' + t; return c; });
api.interceptors.response.use(r => r, e => { if (e.response?.status === 401) { localStorage.clear(); if (!location.pathname.startsWith('/login')) location.href = '/login'; } return Promise.reject(e); });
export const err = e => e.response?.data?.message || 'Something went wrong'; export default api;
