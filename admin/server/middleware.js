const jwt = require('jsonwebtoken'); const { User, AuditLog } = require('./models');
exports.adminOnly = async (req, res, next) => {
  try {
    const t = (req.headers.authorization || '').replace('Bearer ', '');
    const { id } = jwt.verify(t, process.env.JWT_SECRET);
    const u = await User.findById(id);
    if (!u || u.role !== 'admin' || u.status !== 'active') return res.status(403).json({ message: 'Admin access only' });
    req.admin = u; next();
  } catch { res.status(401).json({ message: 'Invalid or expired token' }); }
};
exports.audit = (req, action, target, details) => AuditLog.create({ admin: req.admin._id, action, target, details });
