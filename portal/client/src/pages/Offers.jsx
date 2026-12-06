import React, { useEffect, useState } from 'react'; import api, { err } from '../api'; import { useToast } from '../App';
export default function Offers() {
  const toast = useToast(), me = localStorage.getItem('role'); const [rows, setRows] = useState([]); const load = () => api.get('/offers').then(r => setRows(r.data)); useEffect(() => { load(); }, []);
  const act = async (id, action, price) => { try { await api.patch('/offers/' + id, { action, price }); toast('Offer ' + action); load(); } catch (e) { toast(err(e), 1); } };
  return <div className="box tbl"><table><thead><tr><th>Crop</th><th>{me === 'farmer' ? 'Buyer' : 'Farmer'}</th><th>Qty</th><th>Price ₹</th><th>Status</th><th>Actions</th></tr></thead><tbody>
    {rows.map(o => { const open = ['pending', 'countered'].includes(o.status), mine = o.lastBy === me; return <tr key={o._id}><td>{o.listing?.crop}</td><td>{(me === 'farmer' ? o.buyer : o.farmer)?.name}</td><td>{o.quantity}</td><td>{o.price} <small>({o.lastBy})</small></td><td>{o.status}</td><td className="bar">
      {open && !mine && <><button onClick={() => act(o._id, 'accept')}>Accept</button><button className="red" onClick={() => act(o._id, 'reject')}>Reject</button><button className="ghost" onClick={() => { const p = prompt('Counter price ₹'); p && act(o._id, 'counter', p); }}>Counter</button></>}
      {open && mine && me === 'buyer' && <button className="red" onClick={() => act(o._id, 'withdraw')}>Withdraw</button>}{open && mine && <small>Waiting for reply</small>}</td></tr>; })}</tbody></table></div>;
}
