// Reuses existing collections: if your app already registered a model, it is reused (no duplicate DB).
const m = require('mongoose'); const S = m.Schema;
const get = (n, def) => m.models[n] || m.model(n, new S(def, { timestamps: true, strict: false }));
exports.User = get('User', { name: String, email: { type: String, unique: true }, phone: String, password: String,
  role: String /* farmer|buyer|fpo|admin */, status: { type: String, default: 'active' } /* active|inactive|blocked */,
  verificationStatus: { type: String, default: 'pending' }, documents: [String] });
exports.Listing = get('Listing', { owner: { type: S.Types.ObjectId, ref: 'User' }, crop: String, quantity: Number,
  quality: String, location: String, expectedPrice: Number, status: { type: String, default: 'active' } /* pending|active|sold|expired|rejected */ });
exports.Order = get('Order', { farmer: { type: S.Types.ObjectId, ref: 'User' }, buyer: { type: S.Types.ObjectId, ref: 'User' }, listing: { type: S.Types.ObjectId, ref: 'Listing' },
  quantity: Number, agreedPrice: Number, status: { type: String, default: 'pending' }, paymentStatus: String });
exports.MarketPrice = get('MarketPrice', { state: String, district: String, market: String, commodity: String, variety: String,
  minPrice: Number, maxPrice: Number, modalPrice: Number, arrivals: Number, date: Date, source: String, dataType: String, updatedBy: S.Types.ObjectId });
exports.AuditLog = get('AuditLog', { admin: { type: S.Types.ObjectId, ref: 'User' }, action: String, target: String, details: Object });
exports.Offer = get('Offer', { listing: { type: S.Types.ObjectId, ref: 'Listing' }, farmer: { type: S.Types.ObjectId, ref: 'User' }, buyer: { type: S.Types.ObjectId, ref: 'User' },
  quantity: Number, price: Number, lastBy: String, status: { type: String, default: 'pending' } /* pending|countered|accepted|rejected|withdrawn|expired */, history: [Object] });
exports.Notification = get('Notification', { user: { type: S.Types.ObjectId, ref: 'User' }, text: String, read: { type: Boolean, default: false } });
exports.Farm = get('Farm', { owner: { type: S.Types.ObjectId, ref: 'User' }, location: String, soilType: String, landArea: Number, irrigation: String });
