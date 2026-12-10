const express = require('express');
const Category = require('../models/Category');
const { requireAdmin } = require('../utils/auth');
const router = express.Router();

// সবাই দেখতে পারে (পণ্য ব্রাউজ করতে লগইন লাগে না)
router.get('/', async (req, res) => {
  try {
    res.json(await Category.find().sort({ name: 1 }));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// শুধু পণ্য-অ্যাডমিন (products/full/super)
router.post('/', requireAdmin(['products']), async (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    if (!name) return res.status(400).json({ error: 'ক্যাটাগরির নাম দিন' });
    const c = await Category.create({ name });
    res.status(201).json(c);
  } catch (e) {
    if (e.code === 11000) return res.status(400).json({ error: 'এই ক্যাটাগরি আগেই আছে' });
    res.status(500).json({ error: e.message });
  }
});

router.put('/:id', requireAdmin(['products']), async (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    if (!name) return res.status(400).json({ error: 'ক্যাটাগরির নাম দিন' });
    const c = await Category.findByIdAndUpdate(req.params.id, { name }, { new: true, runValidators: true });
    if (!c) return res.status(404).json({ error: 'ক্যাটাগরি পাওয়া যায়নি' });
    res.json(c);
  } catch (e) {
    if (e.code === 11000) return res.status(400).json({ error: 'এই ক্যাটাগরি আগেই আছে' });
    res.status(500).json({ error: e.message });
  }
});

router.delete('/:id', requireAdmin(['products']), async (req, res) => {
  try {
    const Product = require('../models/Product');
    const used = await Product.countDocuments({ category: req.params.id });
    if (used > 0) return res.status(400).json({ error: `এই ক্যাটাগরিতে ${used}টি পণ্য আছে, আগে পণ্য সরান` });
    await Category.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
