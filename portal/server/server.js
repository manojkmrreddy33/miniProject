require('express-async-errors');
require('dotenv').config(); const express = require('express'); const mongoose = require('mongoose'); const cors = require('cors'); const rl = require('express-rate-limit'); const app = express();
app.use(cors({ origin: (process.env.CLIENT_URL || '').split(',') })); app.use(express.json()); app.use('/api/auth', rl({ windowMs: 15 * 60e3, max: 30 }));
app.use('/api', require('./routes/portal')); app.use((e, req, res, next) => { console.error(e); res.status(e.code === 11000 ? 409 : 500).json({ message: e.code === 11000 ? 'Duplicate value: ' + JSON.stringify(e.keyValue) : e.message }); }); mongoose.connect(process.env.MONGO_URI).then(() => app.listen(process.env.PORT || 5001, () => console.log('Portal API up')));
