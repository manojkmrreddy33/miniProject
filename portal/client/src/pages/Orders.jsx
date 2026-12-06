import React, { useEffect, useState } from 'react'; import api, { err } from '../api'; import { useToast } from '../App'; import { Skeleton, Badge } from '../ui';
const ST = ['accepted', 'dispatched', 'completed'];
export default function Orders() {
  const toast = useToast(), me = localStorage.getItem('role'); const [rows, setRows] = useState(null); const load = () => api.get('/orders').then(r => setRows(r.data)); useEffect(() => { load(); }, []);
  const act = async (id, body) => { try { await api.patch('/orders/' + id, body); toast('Order updated'); load(); } catch (e) { toast(err(e), 1); } };
  if (!rows) return <Skeleton n={3} />; if (!rows.length) return <div className="box">No orders yet. Accepted offers become orders here.</div>;
  return <div style={{ display: 'grid', gap: 14 }}>{rows.map(o => { const i = ST.indexOf(o.status); return <div className="box lift" key={o._id}><div className="bar" style={{ justifyContent: 'space-between' }}><b>{o.listing?.crop} · {o.quantity} @ ₹{o.agreedPrice}</b><span><Badge s={o.status} /> <span className="badge">payment: {o.paymentStatus}</span></span></div>
    <small>{me === 'farmer' ? 'Buyer' : 'Farmer'}: {(me === 'farmer' ? o.buyer : o.farmer)?.name}</small>
    {o.status !== 'cancelled' && <div className="steps" style={{ margin: '14px 0' }}>{ST.map((s, k) => <React.Fragment key={s}><div className={'step ' + (k <= i ? 'on' : '')}><div className="dot" />{s}</div>{k < 2 && <div className={'line ' + (k < i ? 'on' : '')} />}</React.Fragment>)}</div>}
    <div className="bar">{me === 'farmer' && o.status === 'accepted' && <button onClick={() => act(o._id, { status: 'dispatched' })}>Mark dispatched</button>}{me === 'farmer' && o.paymentStatus === 'paid' && <button onClick={() => act(o._id, { paymentStatus: 'received' })}>Confirm payment received</button>}
      {me === 'buyer' && o.paymentStatus === 'pending' && <button className="ghost" onClick={() => act(o._id, { paymentStatus: 'paid' })}>Mark as paid</button>}{me === 'buyer' && o.status === 'dispatched' && <button onClick={() => act(o._id, { status: 'completed' })}>Confirm delivery</button>}
      {['pending', 'accepted'].includes(o.status) && <button className="red" onClick={() => confirm('Cancel this order?') && act(o._id, { status: 'cancelled' })}>Cancel order</button>}</div></div>; })}</div>;
}
