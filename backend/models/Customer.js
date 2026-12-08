const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, minlength: [2, 'Name must be at least 2 characters'], maxlength: 80 },
    email: {
      type: String, required: [true, 'Email is required'], unique: true, lowercase: true, trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Email is not valid'],
    },
    password: { type: String, required: [true, 'Password is required'], select: false },
    phone: { type: String, trim: true, match: [/^[0-9+\-\s]{7,15}$/, 'Phone must be 7-15 digits'] },
    role: { type: String, enum: { values: ['customer', 'agent', 'admin'], message: 'Role must be customer, agent or admin' }, default: 'customer' },
  },
  { timestamps: true }
);

// third arg pins the collection name to exactly "Customer"
module.exports = mongoose.model('Customer', customerSchema, 'Customer');
