import React, { useEffect, useState } from 'react'; import api from '../api'; import { Count, Skeleton, Field } from '../ui';
export default function Dashboard() {
  const [d, setD] = useState(null); useEffect(() => { api.get('/dashboard').then(r => setD(r.data)); }, []); const farmer = localStorage.getItem('role') === 'farmer';
  const L = { listings: '🌾 Crop listings', activeLots: '🌱 Active lots', offersReceived: '📨 Offers received', availableListings: '🛒 Available listings', offersSent: '📤 Offers sent', offersPending: '⏳ Pending offers', offersAccepted: '✅ Accepted offers', activeOrders: '🚚 Active orders', completedOrders: '🏁 Completed orders' };
  return <><div className="banner"><Field /><h2>Good day, {localStorage.getItem('name')}</h2><p>{farmer ? 'Here is how your harvest is selling.' : 'Fresh listings and your open deals at a glance.'}</p></div>
    {!d ? <Skeleton n={6} /> : <><div className="cards">{Object.keys(L).filter(k => d[k] !== undefined).map(k => <div className="card" key={k}><b><Count to={d[k]} /></b><span>{L[k]}</span></div>)}</div>
      <div className="box lift" style={{ marginBottom: 16 }}><h4 style={{ marginTop: 0 }}>🔔 Recent activity</h4>{d.notifications.length ? d.notifications.map(n => <div key={n._id} style={{ padding: '6px 0', fontSize: 14 }}><span className="badge">{new Date(n.createdAt).toLocaleDateString()}</span> {n.text}</div>) : 'No activity yet. Offers and order updates will appear here.'}</div>
      <div className="box lift tbl"><h4 style={{ marginTop: 0 }}>📈 Latest market prices</h4><table><tbody>{d.latestPrices.map(p => <tr key={p._id}><td>{p.commodity}</td><td>{p.market}</td><td><b>₹{p.modalPrice}</b></td><td><span className="badge">{p.dataType || 'Market data'}</span> </td></tr>)}</tbody></table></div></>}</>;
}
