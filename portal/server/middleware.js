const jwt = require('jsonwebtoken'); const { User } = require('./models');
exports.auth = async (req, res, next) => { try {
  const { id } = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET);
  const u = await User.findById(id); if (!u || u.status !== 'active' || u.role === 'admin') return res.status(403).json({ message: 'Account unavailable' }); req.user = u; next();
} catch { res.status(401).json({ message: 'Please log in' }); } };
exports.role = (...r) => (req, res, next) => r.includes(req.user.role) ? next() : res.status(403).json({ message: 'Not allowed for your role' });
