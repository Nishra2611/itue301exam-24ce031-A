require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');

const hubs = [
  { name: 'Surat Central Hub', city: 'Surat', pincode: '395003', isOperational: true },
  { name: 'Vadodara Sorting Centre', city: 'Vadodara', pincode: '390001', isOperational: true },
  { name: 'Ahmedabad Gateway', city: 'Ahmedabad', pincode: '380001', isOperational: true },
  { name: 'Rajkot Depot', city: 'Rajkot', pincode: '360001', isOperational: false },
];

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Hub.deleteMany({});
  await Hub.insertMany(hubs);
  console.log(`[SEED] ${hubs.length} hubs inserted (Rajkot is non-operational)`);

  // Agent + customer demo accounts. Passwords come from env or fall back to demo values.
  const accounts = [
    { name: 'Asha Agent', email: process.env.SEED_AGENT_EMAIL || 'agent@swiftparcel.test', pw: process.env.SEED_AGENT_PASSWORD || 'Agent@123', role: 'agent', phone: '9000000001' },
    { name: 'Demo Customer', email: process.env.SEED_CUSTOMER_EMAIL || 'customer@swiftparcel.test', pw: process.env.SEED_CUSTOMER_PASSWORD || 'Customer@123', role: 'customer', phone: '9000000002' },
  ];
  for (const a of accounts) {
    await Customer.updateOne(
      { email: a.email },
      { $set: { name: a.name, password: await bcrypt.hash(a.pw, 10), phone: a.phone, role: a.role } },
      { upsert: true }
    );
    console.log(`[SEED] ${a.role}: ${a.email}`);
  }
  await Customer.syncIndexes(); await Hub.syncIndexes();
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
