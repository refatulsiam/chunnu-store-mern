const express = require('express');
const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const { requireAdmin, signToken } = require('../utils/auth');
const router = express.Router();

const ROLE_BN = { super: 'সুপার অ্যাডমিন (মালিক)', full: 'ফুল অ্যাডমিন', orders: 'শুধু অর্ডার', products: 'শুধু পণ্য' };

// শুধু সুপার অ্যাডমিন (মালিক) অ্যাডমিনদের দেখতে/বানাতে/সরাতে পারবে।
const requireSuper = requireAdmin(['super']);

// সব অ্যাডমিনের তালিকা (পাসওয়ার্ড ছাড়া)
router.get('/', requireSuper, async (req, res) => {
  try {
    const list = await Admin.find().select('-passwordHash').sort({ createdAt: 1 });
    res.json(list.map((a) => ({ ...a.toObject(), roleBn: ROLE_BN[a.role] || a.role })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// নতুন অ্যাডমিন বানানো
router.post('/', requireSuper, async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const phone = String(req.body.phone || '').replace(/[\s-]/g, '').trim();
    const password = String(req.body.password || '');
    const role = req.body.role;
    if (!name) return res.status(400).json({ error: 'নাম দিন' });
    if (!/^(\+?8801[3-9]\d{8}|01[3-9]\d{8})$/.test(phone)) return res.status(400).json({ error: 'সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)' });
    if (password.length < 4) return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে' });
    if (!['full', 'orders', 'products'].includes(role)) return res.status(400).json({ error: 'রোল বেছে নিন: শুধু অর্ডার / শুধু পণ্য / ফুল অ্যাডমিন' });
    const exists = await Admin.findOne({ phone });
    if (exists) return res.status(400).json({ error: 'এই নম্বরে অ্যাডমিন আগেই আছে' });
    const admin = await Admin.create({ name, phone, role, passwordHash: await bcrypt.hash(password, 10) });
    res.status(201).json({ _id: admin._id, name, phone, role });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// অ্যাডমিনের রোল বদলানো (সুপার অ্যাডমিনের রোল বদলানো যাবে না)
router.patch('/:id/role', requireSuper, async (req, res) => {
  try {
    const { role } = req.body;
    if (!['full', 'orders', 'products'].includes(role)) return res.status(400).json({ error: 'সঠিক রোল দিন' });
    const admin = await Admin.findById(req.params.id);
    if (!admin) return res.status(404).json({ error: 'অ্যাডমিন পাওয়া যায়নি' });
    if (admin.role === 'super') return res.status(400).json({ error: 'সুপার অ্যাডমিনের রোল বদলানো যাবে না' });
    admin.role = role;
    await admin.save();
    res.json({ _id: admin._id, name: admin.name, phone: admin.phone, role });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// অ্যাডমিন সরানো (নিজেকে বা একমাত্র সুপার অ্যাডমিনকে সরানো যাবে না)
router.delete('/:id', requireSuper, async (req, res) => {
  try {
    if (String(req.params.id) === String(req.admin._id)) {
      return res.status(400).json({ error: 'নিজেকে সরানো যাবে না' });
    }
    const admin = await Admin.findById(req.params.id);
    if (!admin) return res.status(404).json({ error: 'অ্যাডমিন পাওয়া যায়নি' });
    if (admin.role === 'super') {
      const supers = await Admin.countDocuments({ role: 'super' });
      if (supers <= 1) return res.status(400).json({ error: 'একমাত্র সুপার অ্যাডমিনকে সরানো যাবে না' });
    }
    await Admin.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
module.exports.ROLE_BN = ROLE_BN;
