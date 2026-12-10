const express = require('express');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { requireCustomer, requireAdmin } = require('../utils/auth');
const router = express.Router();

const STATUS_BN = { pending: 'নতুন', accepted: 'গৃহীত', delivered: 'ডেলিভারি হয়েছে', cancelled: 'বাতিল' };

// ---------- কাস্টমার: অর্ডার করা (লগইন লাগবে) ----------
// কার্ট ক্লায়েন্টে (localStorage) লগইন ছাড়াই তৈরি হয়; এখানে শুধু
// চেকআউটের সময় সেই কার্টের আইটেমগুলো পাঠানো হয়।
router.post('/', requireCustomer, async (req, res) => {
  try {
    const itemsIn = Array.isArray(req.body.items) ? req.body.items : [];
    const address = String(req.body.address || req.customer.address || '').trim();
    if (!itemsIn.length) return res.status(400).json({ error: 'কার্ট খালি, আগে পণ্য যোগ করুন' });
    if (!address) return res.status(400).json({ error: 'ডেলিভারির ঠিকানা দিন' });

    const items = [];
    let total = 0;
    for (const it of itemsIn) {
      const qty = Number(it.qty);
      if (!it.product || !qty || qty < 1) return res.status(400).json({ error: 'সঠিক পরিমাণ দিন' });
      const p = await Product.findById(it.product);
      if (!p || !p.active) return res.status(400).json({ error: 'একটি পণ্য আর পাওয়া যাচ্ছে না' });
      if (p.stock < qty) return res.status(400).json({ error: `${p.name}-এর স্টক মাত্র ${p.stock} ${p.unit}` });
      items.push({ product: p._id, name: p.name, price: p.price, unit: p.unit, qty });
      total += p.price * qty;
    }
    // স্টক কমানো (অর্ডার কনফার্ম হলেই)
    for (const it of items) {
      await Product.updateOne({ _id: it.product, stock: { $gte: it.qty } }, { $inc: { stock: -it.qty } });
    }
    const order = await Order.create({
      customer: req.customer._id,
      customerName: req.customer.name,
      phone: req.customer.phone,
      address,
      items,
      total,
      payment: 'COD',
      status: 'pending',
    });
    res.status(201).json(order);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// কাস্টমার: নিজের অর্ডারের ইতিহাস (নতুনটা উপরে)
router.get('/mine', requireCustomer, async (req, res) => {
  try {
    const list = await Order.find({ customer: req.customer._id }).sort({ createdAt: -1 });
    res.json(list);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ---------- অ্যাডমিন: সব অর্ডার ----------
// নতুন (pending) অর্ডার সবার উপরে আসে, তারপর সময় অনুযায়ী।
router.get('/', requireAdmin(['orders']), async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    const list = await Order.find(filter).sort({ createdAt: -1 });
    // pending গুলো উপরে তুলে আনা
    list.sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1));
    res.json(list);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'অর্ডার পাওয়া যায়নি' });
    // কাস্টমার শুধু নিজের অর্ডার দেখতে পারবে; অ্যাডমিন সব দেখতে পারবে।
    // এই রুটে টোকেন ঐচ্ছিক নয় — নিচে দুই ধরনের টোকেনই চেক করা হয়।
    const { verifyToken } = require('../utils/auth');
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'লগইন করুন' });
    const data = verifyToken(token);
    if (data.kind === 'customer' && String(order.customer) !== String(data.id)) {
      return res.status(403).json({ error: 'এই অর্ডার আপনার নয়' });
    }
    if (data.kind !== 'customer' && data.kind !== 'admin') {
      return res.status(403).json({ error: 'অনুমতি নেই' });
    }
    res.json(order);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// অ্যাডমিন: স্ট্যাটাস বদলানো — Accept / Delivered / Cancel
router.patch('/:id/status', requireAdmin(['orders']), async (req, res) => {
  try {
    const { status } = req.body;
    if (!['pending', 'accepted', 'delivered', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'সঠিক স্ট্যাটাস দিন' });
    }
    const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true, runValidators: true });
    if (!order) return res.status(404).json({ error: 'অর্ডার পাওয়া যায়নি' });
    // বাতিল হলে স্টক ফেরত দেওয়া
    if (status === 'cancelled') {
      for (const it of order.items) {
        await Product.updateOne({ _id: it.product }, { $inc: { stock: it.qty } });
      }
    }
    res.json(order);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
module.exports.STATUS_BN = STATUS_BN;
