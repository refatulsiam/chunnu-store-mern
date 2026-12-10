const mongoose = require('mongoose');

// কাস্টমার (ক্রেতা) — ফোন নম্বর দিয়ে লগইন করে।
const CustomerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true, unique: true },
  passwordHash: { type: String, required: true },
  address: { type: String, trim: true, default: '' },
}, { timestamps: true });
module.exports = mongoose.models.Customer || mongoose.model('Customer', CustomerSchema);
