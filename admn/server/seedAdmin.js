require('dotenv').config(); const m = require('mongoose'); const b = require('bcryptjs'); const { User } = require('./models');
m.connect(process.env.MONGO_URI).then(async () => { await User.create({ name: 'Admin', email: process.env.ADMIN_EMAIL, password: await b.hash(process.env.ADMIN_PASSWORD, 12), role: 'admin', status: 'active' }); console.log('Admin created'); process.exit(); });
