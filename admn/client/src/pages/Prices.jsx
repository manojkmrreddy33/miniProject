import React, { useEffect, useState, useCallback } from 'react'; import Papa from 'papaparse'; import api, { err } from '../api'; import { useToast } from '../App';
const E = { state: '', district: '', market: '', commodity: '', variety: '', minPrice: '', maxPrice: '', modalPrice: '', arrivals: '', date: '', source: '' };
export default function Prices() {
  const toast = useToast(); const [d, setD] = useState({ items: [], total: 0 }); const [f, setF] = useState(E); const [id, setId] = useState(null); const [q, setQ] = useState({ commodity: '', market: '', page: 1 });
  const load = useCallback(() => api.get('/market-prices', { params: q }).then(r => setD(r.data)), [q]); useEffect(() => { load(); }, [load]);
  const save = async () => { try { id ? await api.put('/market-prices/' + id, f) : await api.post('/market-prices', f); toast('Saved as ADMIN-UPDATED DATA'); setF(E); setId(null); load(); } catch (e) { toast(err(e), 1); } };
  const del = async i => { if (confirm('Delete record?')) { await api.delete('/market-prices/' + i); toast('Deleted'); load(); } };
  const imp = file => Papa.parse(file, { header: true, skipEmptyLines: true, complete: async r => { try { const { data } = await api.post('/market-prices/import', { rows: r.data }); toast(`Imported ${data.imported}, rejected rows: ${data.rejectedRows.join(',') || 'none'}`); load(); } catch (e) { toast(err(e), 1); } } });
  return <><div className="box bar">{Object.keys(E).map(k => <input key={k} type={k === 'date' ? 'date' : 'text'} placeholder={k} value={f[k] ? String(f[k]).slice(0, k === 'date' ? 10 : 99) : ''} onChange={e => setF({ ...f, [k]: e.target.value })} />)}
    <button onClick={save}>{id ? 'Update' : 'Add'} price</button>{id && <button className="ghost" onClick={() => { setF(E); setId(null); }}>Cancel</button>}
    <label className="btn">Import CSV<input hidden type="file" accept=".csv" onChange={e => imp(e.target.files[0])} /></label></div>
    <div className="bar"><input placeholder="Filter commodity" onChange={e => setQ({ ...q, commodity: e.target.value, page: 1 })} /><input placeholder="Filter market" onChange={e => setQ({ ...q, market: e.target.value, page: 1 })} /></div>
    <div className="box tbl"><table><thead><tr><th>Date</th><th>Commodity</th><th>Market</th><th>Min/Max/Modal</th><th>Arrivals</th><th>Source</th><th>Updated</th><th /></tr></thead><tbody>
      {d.items.map(p => <tr key={p._id}><td>{p.date?.slice(0, 10)}</td><td>{p.commodity} {p.variety}</td><td>{p.market}, {p.district}</td><td>{p.minPrice}/{p.maxPrice}/{p.modalPrice}</td><td>{p.arrivals}</td><td><span className="badge">{p.dataType}</span> {p.source}</td><td>{new Date(p.updatedAt).toLocaleString()}</td>
        <td className="bar"><button className="ghost" onClick={() => { setF(p); setId(p._id); }}>Edit</button><button className="red" onClick={() => del(p._id)}>Delete</button></td></tr>)}</tbody></table></div>
    <div className="bar" style={{ marginTop: 10 }}><button disabled={q.page < 2} onClick={() => setQ({ ...q, page: q.page - 1 })}>Prev</button><span>Page {q.page} · {d.total}</span><button disabled={q.page * 10 >= d.total} onClick={() => setQ({ ...q, page: q.page + 1 })}>Next</button></div></>;
}
