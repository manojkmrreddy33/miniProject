require('dotenv').config(); const express = require('express'); const mongoose = require('mongoose'); const cors = require('cors');
const rateLimit = require('express-rate-limit'); const app = express();
app.use(cors({ origin: process.env.CLIENT_URL })); app.use(express.json({ limit: '5mb' }));
app.use('/api/admin/auth', rateLimit({ windowMs: 15 * 60e3, max: 20 }));
app.use('/api/admin', require('./routes/admin'));
mongoose.connect(process.env.MONGO_URI).then(() => app.listen(process.env.PORT || 5000, () => console.log('Admin API up')));
// Create first admin: node -e "require('./seedAdmin')"
