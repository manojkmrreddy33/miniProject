import React, { useState, createContext, useContext, useCallback } from 'react'; import { Routes, Route, Navigate, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion'; import api, { err } from './api'; import { Field } from './ui';
import Dashboard from './pages/Dashboard'; import Users from './pages/Users'; import Prices from './pages/Prices'; import Simple from './pages/Simple';
export const Toast = createContext(); export const useToast = () => useContext(Toast);
function Login() {
  const [f, setF] = useState({ email: '', password: '' }); const [e, setE] = useState(''); const [busy, setBusy] = useState(false); const nav = useNavigate();
  const go = async () => { setBusy(true); try { const { data } = await api.post('/auth/login', f); localStorage.setItem('adminToken', data.token); localStorage.setItem('adminName', data.admin.name); nav('/'); } catch (x) { setE(err(x)); } setBusy(false); };
  return <div className="auth"><div className="art">{['🍃', '🌿', '🍂', '🍃', '🌱'].map((l, i) => <span key={i} className="leaf" style={{ left: 8 + i * 19 + '%', animationDuration: 9 + i * 2 + 's', animationDelay: -i * 3 + 's' }}>{l}</span>)}
    <h1>Run the whole<br />platform from here</h1><p>Manage users, market prices, listings and orders for farmers and buyers.</p><div style={{ position: 'absolute', inset: 'auto 0 0 0', height: '45%' }}><Field /></div></div>
    <motion.div className="form" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}><h2 style={{ color: 'var(--forest)' }}>Admin sign in</h2><div className="bar">
      <input placeholder="Admin email" onChange={x => setF({ ...f, email: x.target.value })} /><input type="password" placeholder="Password" onChange={x => setF({ ...f, password: x.target.value })} onKeyDown={x => x.key === 'Enter' && go()} />
      {e && <span style={{ color: '#b3472f', fontSize: 13 }}>{e}</span>}<button disabled={busy} onClick={go}>{busy ? 'Signing in…' : 'Sign in'}</button></div></motion.div></div>;
}
const NAV = [['', '🏡 Dashboard'], ['users', '👥 Users & verification'], ['prices', '📈 Market prices'], ['listings', '🌾 Listings'], ['orders', '🚚 Orders'], ['logs', '📜 Audit logs'], ['reports', '📊 Reports'], ['settings', '⚙️ Settings']];
export default function App() {
  const [t, setT] = useState(null); const [open, setOpen] = useState(false); const loc = useLocation(); const toast = useCallback((m, bad) => { setT({ m, bad }); setTimeout(() => setT(null), 3000); }, []);
  const Guard = ({ el }) => localStorage.getItem('adminToken') ? <><nav className={'side ' + (open ? 'open' : '')} onClick={() => setOpen(false)}><h3>🌿Admin<small>Control center</small></h3>{NAV.map(([p, l]) => <NavLink key={p} to={'/' + p} end={p === ''} className={({ isActive }) => isActive ? 'active' : ''}>{l}</NavLink>)}</nav>
    <div className="main"><div className="top"><span><button className="burger ghost" aria-label="Menu" onClick={() => setOpen(!open)}>☰</button> Smart Agriculture Platform</span><span>👤 {localStorage.getItem('adminName')} <button className="ghost" onClick={() => { localStorage.removeItem('adminToken'); location.href = '/admin/login'; }}>Log out</button></span></div><div className="pg">{el}</div></div></> : <Navigate to="/login" />;
  const P = (p, el) => <Route key={p} path={p} element={<Guard el={<motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .25 }}>{el}</motion.div>} />} />;
  return <MotionConfig reducedMotion="user"><Toast.Provider value={toast}><Routes location={loc} key={loc.pathname}><Route path="/login" element={<Login />} />{P('/', <Dashboard />)}{P('/users', <Users />)}{P('/prices', <Prices />)}{['listings', 'orders', 'logs', 'reports', 'settings'].map(k => P('/' + k, <Simple kind={k} />))}</Routes>
    <AnimatePresence>{t && <motion.div className={'toast ' + (t.bad ? 'e' : '')} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }}>{t.m}</motion.div>}</AnimatePresence></Toast.Provider></MotionConfig>;
}
