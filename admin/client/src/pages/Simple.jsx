import React, { useEffect, useState } from 'react'; import api, { err } from '../api'; import { useToast } from '../App';
const dl = async t => { const r = await api.get('/reports/' + t, { responseType: 'blob' }); const a = document.createElement('a'); a.href = URL.createObjectURL(r.data); a.download = t + '.csv'; a.click(); };
export default function Simple({ kind }) {
  const toast = useToast(); const [d, setD] = useState({ items: [] }); const [pw, setPw] = useState({ oldPassword: '', newPassword: '' });
  const url = { listings: '/listings', orders: '/orders', logs: '/audit-logs' }[kind]; const load = () => url && api.get(url).then(r => setD(r.data)); useEffect(() => { load(); }, [kind]);
  const act = async (u, method, body) => { try { await api[method](u, body); toast('Done'); load(); } catch (e) { toast(err(e), 1); } };
  if (kind === 'reports') return <div className="box bar">{['farmers', 'buyers', 'listings', 'market-prices', 'orders'].map(t => <button key={t} onClick={() => dl(t)}>Export {t} CSV</button>)}</div>;
  if (kind === 'settings') return <div className="box bar"><h4 style={{ width: '100%' }}>Change password</h4><input type="password" placeholder="Current" onChange={e => setPw({ ...pw, oldPassword: e.target.value })} /><input type="password" placeholder="New (min 8)" onChange={e => setPw({ ...pw, newPassword: e.target.value })} /><button onClick={() => act('/settings/password', 'post', pw)}>Update</button></div>;
  return <div className="box tbl"><table><tbody>{d.items.map(x => <tr key={x._id}>
    {kind === 'listings' && <><td>{x.crop}</td><td>{x.quantity}</td><td>{x.location}</td><td>₹{x.expectedPrice}</td><td>{x.status}</td><td className="bar">
      <button onClick={() => act('/listings/' + x._id, 'patch', { status: 'active' })}>Approve</button><button className="ghost" onClick={() => act('/listings/' + x._id, 'patch', { status: 'rejected' })}>Reject</button>
      <button className="red" onClick={() => confirm('Remove listing?') && act('/listings/' + x._id, 'delete')}>Remove</button></td></>}
    {kind === 'orders' && <><td>{x.farmer?.name}</td><td>{x.buyer?.name}</td><td>{x.quantity}</td><td>₹{x.agreedPrice}</td><td>{x.paymentStatus}</td><td><select value={x.status} onChange={e => confirm('Change status?') && act('/orders/' + x._id, 'patch', { status: e.target.value })}>{['pending', 'accepted', 'dispatched', 'completed', 'cancelled'].map(s => <option key={s}>{s}</option>)}</select></td></>}
    {kind === 'logs' && <><td>{new Date(x.createdAt).toLocaleString()}</td><td>{x.admin?.email}</td><td>{x.action}</td><td>{x.target}</td></>}</tr>)}</tbody></table></div>;
}
