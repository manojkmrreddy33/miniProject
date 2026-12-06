import React, { useEffect, useState } from 'react'; import api from '../api'; import { Count, Skeleton } from '../ui';
const money = n => '₹' + Math.round(n).toLocaleString('en-IN');
export default function Earnings() {
  const [d, setD] = useState(null); useEffect(() => { api.get('/earnings').then(r => setD(r.data)); }, []); if (!d) return <Skeleton n={3} />;
  const T = ({ rows }) => rows.length ? <table><thead><tr><th>Crop</th><th>Buyer</th><th>Qty</th><th>Price</th><th>Revenue</th><th>Expenses ({d.rate * 100}%)</th><th>Profit</th></tr></thead><tbody>{rows.map(x => <tr key={x._id}><td>{x.crop}</td><td>{x.buyer}</td><td>{x.quantity}</td><td>₹{x.price}</td><td>{money(x.gross)}</td><td>{money(x.expenses)}</td><td><b style={{ color: 'var(--forest)' }}>{money(x.profit)}</b></td></tr>)}</tbody></table> : <p>Nothing here yet.</p>;
  return <><div className="cards">{[['Total revenue', d.totals.gross], ['Expenses (' + d.rate * 100 + '%)', d.totals.expenses], ['Net profit', d.totals.profit], ['Expected profit (in progress)', d.expected.profit]].map(([l, v]) => <div className="card" key={l}><b>₹<Count to={Math.round(v)} /></b><span>{l}</span></div>)}</div>
    <div className="box lift tbl" style={{ marginBottom: 16 }}><h4>Sold crops (delivery confirmed)</h4><T rows={d.sold} /></div><div className="box lift tbl"><h4>Orders in progress</h4><T rows={d.inProgress} /></div></>;
}
