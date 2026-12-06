const r = require('express').Router(); const bcrypt = require('bcryptjs'); const jwt = require('jsonwebtoken');
const { User, Listing, Order, MarketPrice, Offer, Notification, Farm } = require('../models'); const { auth, role } = require('../middleware');
const notify = (user, text) => Notification.create({ user, text }); const bad = (res, m, c = 400) => res.status(c).json({ message: m });

r.post('/auth/register', async (req, res) => {
  const { name, email, phone, password, role: ro } = req.body;
  if (!['farmer', 'buyer'].includes(ro) || !/^\S+@\S+\.\S+$/.test(email || '') || (password || '').length < 8 || !name) return bad(res, 'Valid name, email, role and 8+ char password required');
  if (await User.findOne({ email })) return bad(res, 'Email already registered', 409);
  await User.create({ name, email, phone, role: ro, password: await bcrypt.hash(password, 12), status: 'active', verificationStatus: 'pending' }); res.status(201).json({ ok: true });
});
r.post('/auth/login', async (req, res) => {
  const u = await User.findOne({ email: req.body.email, role: { $in: ['farmer', 'buyer'] } });
  if (!u || !(await bcrypt.compare(req.body.password || '', u.password || ''))) return bad(res, 'Invalid email or password', 401);
  if (u.status !== 'active') return bad(res, 'Account is ' + u.status + '. Contact support.', 403);
  res.json({ token: jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' }), user: { name: u.name, role: u.role, verificationStatus: u.verificationStatus } });
});
r.use(auth);
r.get('/me', async (req, res) => { const u = req.user.toObject(); delete u.password; res.json({ user: u, farm: await Farm.findOne({ owner: req.user._id }) }); });
r.put('/me', async (req, res) => { const k = ['name', 'phone', 'address', 'location']; k.forEach(f => req.body[f] !== undefined && (req.user[f] = req.body[f])); await req.user.save(); res.json({ ok: true }); });
r.put('/farm', role('farmer'), async (req, res) => { const { location, soilType, landArea, irrigation, season } = req.body; res.json(await Farm.findOneAndUpdate({ owner: req.user._id }, { location, soilType, landArea, irrigation, season }, { upsert: true, new: true })); });

r.get('/dashboard', async (req, res) => {
  const me = req.user._id, isF = req.user.role === 'farmer', k = isF ? 'farmer' : 'buyer', c = (M, f) => M.countDocuments({ [k]: me, ...f });
  const base = { offersPending: await c(Offer, { status: { $in: ['pending', 'countered'] } }), offersAccepted: await c(Offer, { status: 'accepted' }), activeOrders: await c(Order, { status: { $in: ['pending', 'accepted', 'dispatched'] } }), completedOrders: await c(Order, { status: 'completed' }) };
  if (isF) Object.assign(base, { listings: await Listing.countDocuments({ owner: me }), activeLots: await Listing.countDocuments({ owner: me, status: 'active' }), offersReceived: await c(Offer, {}) });
  else Object.assign(base, { availableListings: await Listing.countDocuments({ status: 'active' }), offersSent: await c(Offer, {}) });
  res.json({ ...base, notifications: await Notification.find({ user: me }).sort('-createdAt').limit(5), latestPrices: await MarketPrice.find().sort('-updatedAt').limit(5) });
});

// Listings: farmers manage own; buyers browse active ones
r.get('/listings', async (req, res) => {
  const f = req.user.role === 'farmer' ? { owner: req.user._id } : { status: 'active' }; const { q, location, minQty, maxPrice, quality } = req.query;
  if (q) f.crop = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); if (location) f.location = new RegExp(location, 'i'); if (quality) f.quality = quality;
  if (minQty) f.quantity = { $gte: +minQty }; if (maxPrice) f.expectedPrice = { $lte: +maxPrice };
  res.json(await Listing.find(f).populate('owner', 'name location verificationStatus').sort('-createdAt').limit(100));
});
const lbody = b => { const o = { crop: b.crop, variety: b.variety, quantity: +b.quantity, quality: b.quality, location: b.location, expectedPrice: +b.expectedPrice }; if (!o.crop || !(o.quantity > 0) || !(o.expectedPrice > 0)) throw new Error('Crop, quantity and price must be valid'); return o; };
r.post('/listings', role('farmer'), async (req, res) => { try { res.status(201).json(await Listing.create({ ...lbody(req.body), owner: req.user._id, status: 'active' })); } catch (e) { bad(res, e.message); } });
r.put('/listings/:id', role('farmer'), async (req, res) => { try { const l = await Listing.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, { ...lbody(req.body), ...(req.body.status && { status: req.body.status }) }, { new: true }); l ? res.json(l) : bad(res, 'Not found', 404); } catch (e) { bad(res, e.message); } });
r.delete('/listings/:id', role('farmer'), async (req, res) => { await Listing.deleteOne({ _id: req.params.id, owner: req.user._id }); res.json({ ok: true }); });

// Offers & negotiation; accepting creates the Order
r.post('/offers', role('buyer'), async (req, res) => {
  const l = await Listing.findById(req.body.listing); const quantity = +req.body.quantity, price = +req.body.price;
  if (!l || l.status !== 'active') return bad(res, 'Listing unavailable'); if (!(quantity > 0 && quantity <= l.quantity) || !(price > 0)) return bad(res, 'Invalid quantity or price');
  const o = await Offer.create({ listing: l._id, farmer: l.owner, buyer: req.user._id, quantity, price, lastBy: 'buyer', history: [{ by: 'buyer', price, quantity, at: new Date() }] });
  await notify(l.owner, `New offer of ₹${price} for ${quantity} on ${l.crop}`); res.status(201).json(o);
});
r.get('/offers', async (req, res) => res.json(await Offer.find({ [req.user.role]: req.user._id }).populate('listing', 'crop quantity').populate('farmer buyer', 'name').sort('-updatedAt')));
r.patch('/offers/:id', async (req, res) => {
  const k = req.user.role, other = k === 'farmer' ? 'buyer' : 'farmer'; const o = await Offer.findOne({ _id: req.params.id, [k]: req.user._id });
  if (!o) return bad(res, 'Offer not found', 404); if (!['pending', 'countered'].includes(o.status)) return bad(res, 'Offer is already ' + o.status);
  const { action, price } = req.body;
  if (action === 'withdraw' && k === 'buyer') o.status = 'withdrawn';
  else if (action === 'reject' && o.lastBy !== k) o.status = 'rejected';
  else if (action === 'counter' && o.lastBy !== k && +price > 0) { o.price = +price; o.lastBy = k; o.status = 'countered'; o.history.push({ by: k, price: +price, quantity: o.quantity, at: new Date() }); }
  else if (action === 'accept' && o.lastBy !== k) {
    const l = await Listing.findById(o.listing); if (!l || l.status !== 'active' || l.quantity < o.quantity) return bad(res, 'Listing no longer has enough quantity');
    l.quantity -= o.quantity; if (l.quantity === 0) l.status = 'sold'; await l.save(); o.status = 'accepted';
    await Order.create({ farmer: o.farmer, buyer: o.buyer, listing: o.listing, quantity: o.quantity, agreedPrice: o.price, status: 'accepted', paymentStatus: 'pending' });
  } else return bad(res, 'Action not allowed now');
  await o.save(); await notify(o[other], `Offer ${o.status} (₹${o.price})`); res.json(o);
});

// Orders: farmer dispatches / confirms payment, buyer confirms receipt, either may cancel early
r.get('/orders', async (req, res) => res.json(await Order.find({ [req.user.role]: req.user._id }).populate('farmer buyer', 'name phone').populate('listing', 'crop').sort('-createdAt')));
r.patch('/orders/:id', async (req, res) => {
  const k = req.user.role, o = await Order.findOne({ _id: req.params.id, [k]: req.user._id }); if (!o) return bad(res, 'Order not found', 404);
  const { status, paymentStatus } = req.body;
  if (status === 'dispatched' && k === 'farmer' && o.status === 'accepted') o.status = status;
  else if (status === 'completed' && k === 'buyer' && o.status === 'dispatched') o.status = status;
  else if (status === 'cancelled' && ['pending', 'accepted'].includes(o.status)) o.status = status;
  else if (paymentStatus === 'paid' && k === 'buyer') o.paymentStatus = 'paid';
  else if (paymentStatus === 'received' && k === 'farmer' && o.paymentStatus === 'paid') o.paymentStatus = 'received';
  else return bad(res, 'Action not allowed now');
  await o.save(); await notify(o[k === 'farmer' ? 'buyer' : 'farmer'], `Order updated: ${o.status}, payment ${o.paymentStatus}`); res.json(o);
});

// Market intelligence (actual prices only; AI forecasts must come from a separate Python API and be labelled)
r.get('/market', async (req, res) => { const f = {}; ['commodity', 'market', 'district'].forEach(k => req.query[k] && (f[k] = new RegExp(req.query[k], 'i'))); res.json(await MarketPrice.find(f).sort('-date').limit(100)); });
r.get('/market/trend', async (req, res) => res.json(await MarketPrice.find({ commodity: new RegExp(`^${req.query.commodity}$`, 'i'), ...(req.query.market && { market: req.query.market }) }).sort('date').limit(90).select('date modalPrice minPrice maxPrice market')));
r.get('/market/compare', async (req, res) => res.json(await MarketPrice.aggregate([{ $match: { commodity: new RegExp(`^${req.query.commodity}$`, 'i') } }, { $sort: { date: -1 } }, { $group: { _id: '$market', modalPrice: { $first: '$modalPrice' }, date: { $first: '$date' }, source: { $first: '$source' } } }])));
r.get('/notifications', async (req, res) => res.json(await Notification.find({ user: req.user._id }).sort('-createdAt').limit(50)));
r.post('/notifications/read', async (req, res) => { await Notification.updateMany({ user: req.user._id }, { read: true }); res.json({ ok: true }); });

// Earnings: expenses are a fixed share of gross revenue (default 10%)
const EXP = +process.env.EXPENSE_RATE || 0.1;
r.get('/earnings', role('farmer'), async (req, res) => {
  const os = await Order.find({ farmer: req.user._id, status: { $ne: 'cancelled' } }).populate('listing', 'crop').populate('buyer', 'name').sort('-createdAt');
  const rows = os.map(o => { const gross = o.quantity * o.agreedPrice, expenses = +(gross * EXP).toFixed(2); return { _id: o._id, crop: o.listing?.crop, buyer: o.buyer?.name, quantity: o.quantity, price: o.agreedPrice, gross, expenses, profit: +(gross - expenses).toFixed(2), status: o.status, date: o.updatedAt }; });
  const sum = list => list.reduce((a, x) => ({ gross: a.gross + x.gross, expenses: a.expenses + x.expenses, profit: a.profit + x.profit }), { gross: 0, expenses: 0, profit: 0 });
  res.json({ rate: EXP, sold: rows.filter(x => x.status === 'completed'), inProgress: rows.filter(x => x.status !== 'completed'), totals: sum(rows.filter(x => x.status === 'completed')), expected: sum(rows.filter(x => x.status !== 'completed')) });
});
// Rule-based crop suggestions by soil type and season, with the latest actual market price from the database
const COND = {"Rice": "High water, 20-35°C", "Maize": "Warm, well drained", "Cotton": "Warm, moderate water", "Soybean": "Moderate rain, warm", "Groundnut": "Warm, light to medium soil", "Jowar": "Low water, hardy", "Bajra": "Hot, low water", "Ragi": "Low water, hardy", "Tur": "Low water, warm", "Moong": "Warm, low water", "Urad": "Warm, moderate rain", "Sesame": "Hot, low water", "Sunflower": "Moderate water, sunny", "Jute": "Warm, humid, high water", "Sugarcane": "High water, warm", "Turmeric": "Warm, moist, well drained", "Ginger": "Warm, humid, shade tolerant", "Okra": "Warm, regular water", "Brinjal": "Warm, regular water", "Chilli": "Warm, regular water", "Tomato": "Moderate water, well drained", "Cowpea": "Warm, low water", "Tapioca": "Warm, moderate water", "Pineapple": "Warm, well drained, humid", "Banana": "High water, warm", "Cucumber": "Warm, regular water", "Bottle gourd": "Warm, regular water", "Bitter gourd": "Warm, regular water", "Castor": "Warm, low water", "Cluster bean": "Hot, low water", "Sweet potato": "Warm, moderate water", "Colocasia": "Warm, high water", "Wheat": "Cool, moderate water", "Barley": "Cool, low water", "Chickpea": "Cool, low water", "Mustard": "Cool, low water", "Lentil": "Cool, moderate water", "Peas": "Cool, moderate water", "Potato": "Cool, loose soil", "Onion": "Moderate water, cool start", "Garlic": "Cool, well drained", "Cabbage": "Cool, regular water", "Cauliflower": "Cool, regular water", "Carrot": "Cool, loose soil", "Radish": "Cool, loose soil", "Spinach": "Cool, regular water", "Coriander": "Cool, moderate water", "Fenugreek": "Cool, low water", "Linseed": "Cool, low water", "Safflower": "Cool, low water", "Beetroot": "Cool, loose soil", "Horse gram": "Very low water, hardy", "Turnip": "Cool, loose soil", "Fennel": "Cool, low water", "Watermelon": "Hot, low water", "Muskmelon": "Hot, low water", "Pumpkin": "Warm, regular water", "Ridge gourd": "Warm, regular water", "Fodder sorghum": "Warm, moderate water", "Papaya": "Warm, well drained", "Amaranthus": "Warm, low to moderate water"};
const SOIL = {"alluvial": {"kharif": ["Rice", "Maize", "Sugarcane", "Jute", "Cotton", "Soybean", "Tur", "Moong", "Urad", "Okra", "Brinjal", "Groundnut"], "rabi": ["Wheat", "Mustard", "Potato", "Barley", "Chickpea", "Lentil", "Peas", "Onion", "Garlic", "Cabbage", "Cauliflower", "Carrot"], "zaid": ["Watermelon", "Muskmelon", "Cucumber", "Bottle gourd", "Bitter gourd", "Pumpkin", "Okra", "Moong", "Maize", "Sunflower", "Sugarcane", "Cowpea"]}, "black": {"kharif": ["Cotton", "Soybean", "Tur", "Jowar", "Groundnut", "Sunflower", "Moong", "Urad", "Maize", "Sesame", "Chilli", "Bajra"], "rabi": ["Jowar", "Chickpea", "Wheat", "Safflower", "Sunflower", "Linseed", "Onion", "Garlic", "Coriander", "Mustard", "Lentil", "Peas"], "zaid": ["Sunflower", "Moong", "Maize", "Cowpea", "Cucumber", "Watermelon", "Muskmelon", "Okra", "Bottle gourd", "Sesame", "Groundnut", "Fodder sorghum"]}, "red": {"kharif": ["Groundnut", "Ragi", "Bajra", "Jowar", "Tur", "Cowpea", "Sesame", "Castor", "Maize", "Tomato", "Chilli", "Cluster bean"], "rabi": ["Horse gram", "Onion", "Tomato", "Chickpea", "Sunflower", "Jowar", "Coriander", "Carrot", "Radish", "Brinjal", "Cabbage", "Safflower"], "zaid": ["Chilli", "Brinjal", "Okra", "Tomato", "Cucumber", "Bitter gourd", "Ridge gourd", "Moong", "Watermelon", "Groundnut", "Cowpea", "Papaya"]}, "laterite": {"kharif": ["Tapioca", "Pineapple", "Rice", "Ginger", "Turmeric", "Sweet potato", "Colocasia", "Cowpea", "Banana", "Okra", "Brinjal", "Ragi"], "rabi": ["Sweet potato", "Cowpea", "Cabbage", "Cauliflower", "Carrot", "Radish", "Beetroot", "Tomato", "Peas", "Coriander", "Spinach", "Garlic"], "zaid": ["Banana", "Tapioca", "Turmeric", "Papaya", "Cucumber", "Bitter gourd", "Pumpkin", "Okra", "Amaranthus", "Moong", "Ridge gourd", "Pineapple"]}, "sandy": {"kharif": ["Groundnut", "Bajra", "Cowpea", "Moong", "Sesame", "Cluster bean", "Castor", "Sweet potato", "Watermelon", "Okra", "Ragi", "Jowar"], "rabi": ["Carrot", "Potato", "Radish", "Beetroot", "Onion", "Garlic", "Coriander", "Fenugreek", "Turnip", "Fennel", "Spinach", "Mustard"], "zaid": ["Watermelon", "Muskmelon", "Cucumber", "Pumpkin", "Bottle gourd", "Bitter gourd", "Ridge gourd", "Moong", "Cowpea", "Cluster bean", "Sesame", "Amaranthus"]}, "loamy": {"kharif": ["Maize", "Rice", "Soybean", "Tur", "Groundnut", "Cotton", "Okra", "Brinjal", "Tomato", "Chilli", "Cucumber", "Ginger"], "rabi": ["Tomato", "Onion", "Potato", "Wheat", "Cabbage", "Cauliflower", "Carrot", "Peas", "Garlic", "Spinach", "Chickpea", "Coriander"], "zaid": ["Brinjal", "Okra", "Tomato", "Chilli", "Cucumber", "Bitter gourd", "Bottle gourd", "Pumpkin", "Watermelon", "Maize", "Moong", "Sunflower"]}, "clay": {"kharif": ["Rice", "Sugarcane", "Jute", "Soybean", "Cotton", "Tur", "Maize", "Colocasia", "Bottle gourd", "Cowpea", "Turmeric", "Urad"], "rabi": ["Wheat", "Chickpea", "Lentil", "Mustard", "Barley", "Linseed", "Peas", "Cabbage", "Cauliflower", "Onion", "Coriander", "Fenugreek"], "zaid": ["Sugarcane", "Rice", "Moong", "Urad", "Cucumber", "Pumpkin", "Bottle gourd", "Okra", "Maize", "Fodder sorghum", "Sunflower", "Watermelon"]}};
const CROPS = Object.fromEntries(Object.entries(SOIL).map(([s, o]) => [s, Object.entries(o).flatMap(([se, l]) => l.map(c => [c, se, COND[c]]))]));
r.get('/recommend', role('farmer'), async (req, res) => {
  const soil = (req.query.soil || '').toLowerCase(), season = (req.query.season || '').toLowerCase(); if (!CROPS[soil]) return bad(res, 'Choose a valid soil type');
  const seen = {}; CROPS[soil].filter(c => !season || c[1] === season).forEach(c => { seen[c[0]] ? seen[c[0]][1] += ', ' + c[1] : seen[c[0]] = [...c]; }); const list = Object.values(seen);
  res.json(await Promise.all(list.map(async ([crop, s, conditions]) => { const p = await MarketPrice.findOne({ commodity: new RegExp('^' + crop + '$', 'i') }).sort('-date'); return { crop, season: s, conditions, price: p ? { modal: p.modalPrice, market: p.market, date: p.date, source: p.source } : null }; })));
});
// AI: thin proxy to your Python crop-recommendation API
r.post('/ai/recommend', role('farmer'), async (req, res) => { try { const p = await fetch(process.env.AI_URL + '/recommend', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(req.body) }); res.json(await p.json()); } catch { bad(res, 'AI service unavailable', 503); } });
module.exports = r;