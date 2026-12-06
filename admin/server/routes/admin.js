const r = require('express').Router(); const bcrypt = require('bcryptjs'); const jwt = require('jsonwebtoken');
const { User, Listing, Order, MarketPrice, AuditLog } = require('../models'); const { adminOnly, audit } = require('../middleware');

r.post('/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const u = await User.findOne({ email, role: 'admin' });
  if (!u || u.status !== 'active' || !(await bcrypt.compare(password || '', u.password || '')))
    return res.status(401).json({ message: 'Invalid admin credentials' });
  res.json({ token: jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '8h' }), admin: { name: u.name, email: u.email } });
});
r.use(adminOnly);

const page = (q) => ({ skip: ((+q.page || 1) - 1) * (+q.limit || 10), limit: +q.limit || 10 });
const list = (Model, filter, req, populate = '') => Promise.all([
  Model.find(filter).populate(populate).sort('-createdAt').skip(page(req.query).skip).limit(page(req.query).limit),
  Model.countDocuments(filter)]).then(([items, total]) => ({ items, total }));

r.get('/dashboard', async (req, res) => {
  const c = (M, f = {}) => M.countDocuments(f);
  const monthly = await Order.aggregate([{ $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, orders: { $sum: 1 } } }, { $sort: { _id: 1 } }]);
  res.json({
    farmers: await c(User, { role: 'farmer' }), buyers: await c(User, { role: 'buyer' }), fpos: await c(User, { role: 'fpo' }),
    activeUsers: await c(User, { status: 'active', role: { $ne: 'admin' } }), listings: await c(Listing), activeLots: await c(Listing, { status: 'active' }),
    orders: await c(Order), completedOrders: await c(Order, { status: 'completed' }), pendingOrders: await c(Order, { status: 'pending' }),
    marketRecords: await c(MarketPrice), latestPrices: await MarketPrice.find().sort('-updatedAt').limit(5), monthly });
});

// Users (farmers, buyers, FPOs) incl. status + buyer verification
r.get('/users', async (req, res) => {
  const { q, role, status, verificationStatus } = req.query; const f = { role: { $in: ['farmer', 'buyer', 'fpo'] } };
  if (role) f.role = role; if (status) f.status = status; if (verificationStatus) f.verificationStatus = verificationStatus;
  if (q) { const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); f.$or = [{ name: rx }, { email: rx }, { phone: rx }]; }
  const d = await list(User, f, req); d.items = d.items.map(u => { const o = u.toObject(); delete o.password; return o; }); res.json(d);
});
r.get('/users/:id', async (req, res) => res.json({ user: await User.findById(req.params.id).select('-password'), listings: await Listing.find({ owner: req.params.id }).limit(50) }));
r.patch('/users/:id', async (req, res) => {
  const allowed = ['name', 'email', 'phone', 'status', 'verificationStatus']; const upd = {};
  allowed.forEach(k => req.body[k] !== undefined && (upd[k] = req.body[k]));
  if (upd.status && !['active', 'inactive', 'blocked'].includes(upd.status)) return res.status(400).json({ message: 'Invalid status' });
  const u = await User.findOneAndUpdate({ _id: req.params.id, role: { $ne: 'admin' } }, upd, { new: true }).select('-password');
  if (!u) return res.status(404).json({ message: 'User not found' });
  await audit(req, 'USER_UPDATE', u.email, upd); res.json(u);
});
r.delete('/users/:id', async (req, res) => {
  const u = await User.findOneAndDelete({ _id: req.params.id, role: { $ne: 'admin' } });
  if (!u) return res.status(404).json({ message: 'User not found' }); await audit(req, 'USER_DELETE', u.email); res.json({ ok: true });
});

// Market prices — admin edits are tagged ADMIN-UPDATED; AI predictions never stored here
const mpBody = (b, id) => {
  const o = {}; ['state', 'district', 'market', 'commodity', 'variety', 'minPrice', 'maxPrice', 'modalPrice', 'arrivals', 'date', 'source'].forEach(k => o[k] = b[k]);
  if (!o.commodity || !o.market || !o.date || [o.minPrice, o.maxPrice, o.modalPrice].some(v => isNaN(+v)) || +o.minPrice > +o.maxPrice) throw new Error('Invalid market record');
  return { ...o, dataType: 'ADMIN-UPDATED DATA', updatedBy: id };
};
r.get('/market-prices', async (req, res) => {
  const { q, market, commodity, from, to } = req.query; const f = {};
  if (market) f.market = new RegExp(market, 'i'); if (commodity) f.commodity = new RegExp(commodity, 'i');
  if (from || to) f.date = { ...(from && { $gte: new Date(from) }), ...(to && { $lte: new Date(to) }) };
  res.json(await list(MarketPrice, f, req));
});
r.post('/market-prices', async (req, res) => { try { const p = await MarketPrice.create(mpBody(req.body, req.admin._id)); await audit(req, 'PRICE_CREATE', p.commodity); res.status(201).json(p); } catch (e) { res.status(400).json({ message: e.message }); } });
r.post('/market-prices/import', async (req, res) => { // rows parsed from CSV client-side
  const ok = [], bad = []; (req.body.rows || []).forEach((row, i) => { try { ok.push({ ...mpBody({ source: 'CSV import', ...row }, req.admin._id) }); } catch { bad.push(i + 1); } });
  await MarketPrice.insertMany(ok); await audit(req, 'PRICE_IMPORT', 'csv', { imported: ok.length, rejectedRows: bad }); res.json({ imported: ok.length, rejectedRows: bad });
});
r.put('/market-prices/:id', async (req, res) => { try { const p = await MarketPrice.findByIdAndUpdate(req.params.id, mpBody(req.body, req.admin._id), { new: true }); await audit(req, 'PRICE_UPDATE', req.params.id); res.json(p); } catch (e) { res.status(400).json({ message: e.message }); } });
r.delete('/market-prices/:id', async (req, res) => { await MarketPrice.findByIdAndDelete(req.params.id); await audit(req, 'PRICE_DELETE', req.params.id); res.json({ ok: true }); });

// Listings & orders
r.get('/listings', async (req, res) => { const f = {}; if (req.query.status) f.status = req.query.status; if (req.query.q) f.crop = new RegExp(req.query.q, 'i'); res.json(await list(Listing, f, req, 'owner')); });
r.patch('/listings/:id', async (req, res) => { const l = await Listing.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true }); await audit(req, 'LISTING_STATUS', req.params.id, req.body); res.json(l); });
r.delete('/listings/:id', async (req, res) => { await Listing.findByIdAndDelete(req.params.id); await audit(req, 'LISTING_DELETE', req.params.id); res.json({ ok: true }); });
r.get('/orders', async (req, res) => { const f = req.query.status ? { status: req.query.status } : {}; res.json(await list(Order, f, req, 'farmer buyer')); });
r.patch('/orders/:id', async (req, res) => {
  if (!['pending', 'accepted', 'dispatched', 'completed', 'cancelled'].includes(req.body.status)) return res.status(400).json({ message: 'Invalid status' });
  const o = await Order.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true }); await audit(req, 'ORDER_STATUS', req.params.id, req.body); res.json(o);
});
r.get('/audit-logs', async (req, res) => res.json(await list(AuditLog, {}, req, 'admin')));

// Password + CSV reports
r.post('/settings/password', async (req, res) => {
  if ((req.body.newPassword || '').length < 8) return res.status(400).json({ message: 'Min 8 characters' });
  if (!(await bcrypt.compare(req.body.oldPassword || '', req.admin.password))) return res.status(400).json({ message: 'Wrong current password' });
  req.admin.password = await bcrypt.hash(req.body.newPassword, 12); await req.admin.save(); await audit(req, 'PASSWORD_CHANGE', req.admin.email); res.json({ ok: true });
});
r.get('/reports/:type', async (req, res) => {
  const M = { farmers: [User, { role: 'farmer' }], buyers: [User, { role: 'buyer' }], listings: [Listing, {}], 'market-prices': [MarketPrice, {}], orders: [Order, {}] }[req.params.type];
  if (!M) return res.status(404).json({ message: 'Unknown report' });
  const rows = (await M[0].find(M[1]).select('-password').lean()).map(x => ({ ...x, _id: String(x._id) }));
  const cols = [...new Set(rows.flatMap(Object.keys))].filter(k => !['__v', 'documents'].includes(k));
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  res.type('text/csv').attachment(`${req.params.type}.csv`).send([cols.join(','), ...rows.map(x => cols.map(c => esc(x[c])).join(','))].join('\n'));
});
module.exports = r;
