const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is not set. Copy .env.example to .env');
  await mongoose.connect(uri);
  console.log(`[DB] connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}
module.exports = connectDB;
