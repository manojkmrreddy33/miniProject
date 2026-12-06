import React, { useEffect, useState } from 'react'; import api from '../api'; import { Count, Skeleton, Field } from '../ui';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
export default function Dashboard() {
  const [d, setD] = useState(null); useEffect(() => { api.get('/dashboard').then(r => setD(r.data)); }, []);
  const L = { farmers: '🧑‍🌾 Farmers', buyers: '🛒 Buyers', fpos: '🏘️ FPOs', activeUsers: '✅ Active users', listings: '🌾 Listings', activeLots: '🌱 Active lots', orders: '📦 Orders', completedOrders: '🏁 Completed', pendingOrders: '⏳ Pending', marketRecords: '📈 Market records' };
  return <><div className="banner"><Field /><h2>Welcome back, {localStorage.getItem('adminName')}</h2><p>Here is what is happening on the platform today.</p></div>
    {!d ? <Skeleton n={8} /> : <><div className="cards">{Object.keys(L).map(k => <div className="card" key={k}><b><Count to={d[k]} /></b><span>{L[k]}</span></div>)}</div>
      <div className="box lift" style={{ height: 300, marginBottom: 16 }}><h4>Orders per month</h4>{d.monthly.length ? <ResponsiveContainer width="100%" height="85%"><BarChart data={d.monthly}><XAxis dataKey="_id" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="orders" fill="#4f9d3a" radius={[8, 8, 0, 0]} animationDuration={900} /></BarChart></ResponsiveContainer> : 'No orders yet. Orders will chart here once buyers and farmers close deals.'}</div>
      <div className="box lift tbl"><h4>Latest market price updates</h4>{d.latestPrices.length ? <table><thead><tr><th>Commodity</th><th>Market</th><th>Modal ₹</th><th>Type</th><th>Updated</th></tr></thead><tbody>{d.latestPrices.map(p => <tr key={p._id}><td>{p.commodity}</td><td>{p.market}</td><td><b>{p.modalPrice}</b></td><td><span className="badge">{p.dataType}</span></td><td>{new Date(p.updatedAt).toLocaleString()}</td></tr>)}</tbody></table> : 'No price records yet. Import a CSV under Market prices.'}</div></>}</>;
}
