const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Customer = require('../models/Customer');
const AppError = require('../utils/AppError');

const publicCustomer = (c) => ({ id: c._id, name: c.name, email: c.email, phone: c.phone, role: c.role });

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body || {};
    if (!name || !email || !password) throw new AppError('name, email and password are required', 400);
    if (typeof password !== 'string' || password.length < 6) throw new AppError('Password must be at least 6 characters', 400);
    const hash = await bcrypt.hash(password, 10);
    // role is deliberately NOT read from the body: always "customer"
    const customer = await Customer.create({ name, email, password: hash, phone, role: 'customer' });
    res.status(201).json({ success: true, message: 'Registered successfully', data: publicCustomer(customer) });
  } catch (err) {
    // email is the only unique field on this collection, so a duplicate key here always means "email taken"
    if (err && err.code === 11000) return next(new AppError('Email is already registered', 409));
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) throw new AppError('email and password are required', 400);
    const customer = await Customer.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    const ok = customer && (await bcrypt.compare(String(password), customer.password));
    if (!ok) throw new AppError('Invalid email or password', 401);
    const token = jwt.sign({ id: customer._id.toString(), role: customer.role }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    });
    res.status(200).json({ success: true, message: 'Login successful', data: { token, customer: publicCustomer(customer) } });
  } catch (err) { next(err); }
};
