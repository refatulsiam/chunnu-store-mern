const express = require('express');
const bcrypt = require('bcryptjs');
const Customer = require('../models/Customer');
const Admin = require('../models/Admin');
const { signToken, requireCustomer, requireAdmin } = require('../utils/auth');
const router = express.Router();

function normPhone(p) {
  return String(p || '').replace(/[\s-]/g, '').trim();
}
function validPhone(p) {
  // বাংলাদেশি মোবাইল: 01XXXXXXXXX (11 digit) অথবা +8801XXXXXXXXX
  return /^(\+?8801[3-9]\d{8}|01[3-9]\d{8})$/.test(p);
}

// ---------- কাস্টমার ----------
// সাইন আপ: নাম + ফোন + পাসওয়ার্ড (কমপক্ষে ৪ অক্ষর)
router.post('/customer/signup', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const phone = normPhone(req.body.phone);
    const password = String(req.body.password || '');
    const address = String(req.body.address || '').trim();
    if (!name) return res.status(400).json({ error: 'নাম দিন' });
    if (!validPhone(phone)) return res.status(400).json({ error: 'সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)' });
    if (password.length < 4) return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে' });
    const exists = await Customer.findOne({ phone });
    if (exists) return res.status(400).json({ error: 'এই নম্বরে অ্যাকাউন্ট আগেই আছে, লগইন করুন' });
    const customer = await Customer.create({ name, phone, address, passwordHash: await bcrypt.hash(password, 10) });
    const token = signToken({ kind: 'customer', id: customer._id });
    res.status(201).json({ token, customer: { _id: customer._id, name, phone, address } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/customer/login', async (req, res) => {
  try {
    const phone = normPhone(req.body.phone);
    const password = String(req.body.password || '');
    const customer = await Customer.findOne({ phone });
    if (!customer) return res.status(400).json({ error: 'এই নম্বরে অ্যাকাউন্ট নেই, প্রথমে সাইন আপ করুন' });
    const ok = await bcrypt.compare(password, customer.passwordHash);
    if (!ok) return res.status(400).json({ error: 'পাসওয়ার্ড ভুল হয়েছে' });
    const token = signToken({ kind: 'customer', id: customer._id });
    res.json({ token, customer: { _id: customer._id, name: customer.name, phone, address: customer.address } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/customer/me', requireCustomer, (req, res) => {
  const c = req.customer;
  res.json({ _id: c._id, name: c.name, phone: c.phone, address: c.address });
});

// ---------- অ্যাডমিন ----------
// সুপার অ্যাডমিন আছে কিনা জানা — লগইন পেজে "প্রথম সুপার অ্যাডমিন বানান"
// বোতামটা শুধু তখনই দেখাবে যখন ডেটাবেজে কোনো অ্যাডমিন নেই।
router.get('/admin/setup-status', async (req, res) => {
  try {
    const count = await Admin.countDocuments();
    res.json({ exists: count > 0 });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// প্রথম সুপার অ্যাডমিন বানানো: শুধু তখনই চলবে যখন ডেটাবেজে কোনো অ্যাডমিনই নেই।
// একবার বানানো হয়ে গেলে এই রুট আর কাজ করবে না — এরপর নতুন অ্যাডমিন বানাবে সুপার অ্যাডমিন।
router.post('/admin/setup-super', async (req, res) => {
  try {
    const count = await Admin.countDocuments();
    if (count > 0) return res.status(403).json({ error: 'সুপার অ্যাডমিন আগেই বানানো হয়েছে' });
    const name = String(req.body.name || '').trim();
    const phone = normPhone(req.body.phone);
    const password = String(req.body.password || '');
    if (!name) return res.status(400).json({ error: 'নাম দিন' });
    if (!validPhone(phone)) return res.status(400).json({ error: 'সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)' });
    if (password.length < 4) return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে' });
    const admin = await Admin.create({ name, phone, role: 'super', passwordHash: await bcrypt.hash(password, 10) });
    const token = signToken({ kind: 'admin', id: admin._id });
    res.status(201).json({ token, admin: { _id: admin._id, name, phone, role: 'super' } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/admin/login', async (req, res) => {
  try {
    const phone = normPhone(req.body.phone);
    const password = String(req.body.password || '');
    const admin = await Admin.findOne({ phone });
    if (!admin) return res.status(400).json({ error: 'এই নম্বরে অ্যাডমিন অ্যাকাউন্ট নেই' });
    const ok = await bcrypt.compare(password, admin.passwordHash);
    if (!ok) return res.status(400).json({ error: 'পাসওয়ার্ড ভুল হয়েছে' });
    const token = signToken({ kind: 'admin', id: admin._id });
    res.json({ token, admin: { _id: admin._id, name: admin.name, phone, role: admin.role } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// লগইন করা অ্যাডমিনের নিজের পাসওয়ার্ড বদলানো — পুরনো পাসওয়ার্ড
// মনে না থাকলে এটা কাজে লাগবে না, তবে ভবিষ্যতে পাসওয়ার্ড বদলাতে এটাই লাগবে।
router.post('/admin/change-password', requireAdmin(), async (req, res) => {
  try {
    const password = String(req.body.password || '');
    if (password.length < 4) return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে' });
    req.admin.passwordHash = await bcrypt.hash(password, 10);
    await req.admin.save();
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/admin/me', requireAdmin(), (req, res) => {
  const a = req.admin;
  res.json({ _id: a._id, name: a.name, phone: a.phone, role: a.role });
});

module.exports = router;
