import React, { useEffect, useState, useCallback } from 'react'; import api, { err } from '../api'; import { useToast } from '../App';
export default function Users() {
  const toast = useToast(); const [d, setD] = useState({ items: [], total: 0 }); const [q, setQ] = useState({ q: '', role: '', status: '', page: 1 });
  const load = useCallback(() => api.get('/users', { params: q }).then(r => setD(r.data)).catch(e => toast(err(e), 1)), [q]); useEffect(() => { load(); }, [load]);
  const patch = async (id, body, msg) => { if (!confirm(msg)) return; try { await api.patch('/users/' + id, body); toast('Updated'); load(); } catch (e) { toast(err(e), 1); } };
  const del = async id => { if (!confirm('Permanently delete this account?')) return; try { await api.delete('/users/' + id); toast('Deleted'); load(); } catch (e) { toast(err(e), 1); } };
  return <><div className="bar"><input placeholder="Search name/email/phone" onChange={e => setQ({ ...q, q: e.target.value, page: 1 })} />
    <select onChange={e => setQ({ ...q, role: e.target.value, page: 1 })}><option value="">All roles</option><option>farmer</option><option>buyer</option><option>fpo</option></select>
    <select onChange={e => setQ({ ...q, status: e.target.value, page: 1 })}><option value="">All status</option><option>active</option><option>inactive</option><option>blocked</option></select></div>
    <div className="box tbl"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Verification</th><th>Joined</th><th>Actions</th></tr></thead><tbody>
      {d.items.map(u => <tr key={u._id}><td>{u.name}</td><td>{u.email}</td><td>{u.role}</td><td>{u.status}</td><td>{u.role === 'buyer' ? u.verificationStatus : '-'}</td><td>{new Date(u.createdAt).toLocaleDateString()}</td><td className="bar">
        {u.status === 'blocked' ? <button onClick={() => patch(u._id, { status: 'active' }, 'Unblock user?')}>Unblock</button> : <button className="red" onClick={() => patch(u._id, { status: 'blocked' }, 'Block user?')}>Block</button>}
        <button className="ghost" onClick={() => patch(u._id, { status: u.status === 'active' ? 'inactive' : 'active' }, 'Change active state?')}>{u.status === 'active' ? 'Deactivate' : 'Activate'}</button>
        {u.role === 'buyer' && <><button onClick={() => patch(u._id, { verificationStatus: 'approved' }, 'Approve buyer?')}>Approve</button><button className="ghost" onClick={() => patch(u._id, { verificationStatus: 'rejected' }, 'Reject buyer?')}>Reject</button></>}
        <button className="red" onClick={() => del(u._id)}>Delete</button></td></tr>)}</tbody></table></div>
    <div className="bar" style={{ marginTop: 10 }}><button disabled={q.page < 2} onClick={() => setQ({ ...q, page: q.page - 1 })}>Prev</button><span>Page {q.page} · {d.total} users</span><button disabled={q.page * 10 >= d.total} onClick={() => setQ({ ...q, page: q.page + 1 })}>Next</button></div></>;
}
