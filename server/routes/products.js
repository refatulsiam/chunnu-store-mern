const express = require('express');
const Product = require('../models/Product');
const { requireAdmin } = require('../utils/auth');
const router = express.Router();
const UNITS = ['কেজি', 'পিস', 'লিটার'];

// পাবলিক: সবাই দেখতে পারে। ?q= (সার্চ) ও ?category= (ক্যাটাগরি আইডি) ফিল্টার।
router.get('/', async (req, res) => {
  try {
    const filter = { active: true };
    if (req.query.category) filter.category = req.query.category;
    if (req.query.q) filter.name = { $regex: req.query.q.trim(), $options: 'i' };
    const list = await Product.find(filter).populate('category', 'name').sort({ name: 1 });
    res.json(list);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const p = await Product.findById(req.params.id).populate('category', 'name');
    if (!p) return res.status(404).json({ error: 'পণ্য পাওয়া যায়নি' });
    res.json(p);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

function validateProduct(body) {
  const { name, category, price, unit, stock } = body;
  if (!name || !String(name).trim()) return 'পণ্যের নাম দিন';
  if (!category) return 'ক্যাটাগরি বেছে নিন';
  if (price === undefined || Number(price) < 0 || Number.isNaN(Number(price))) return 'সঠিক দাম দিন';
  if (!UNITS.includes(unit)) return 'একক হতে হবে কেজি / পিস / লিটার';
  if (stock === undefined || Number(stock) < 0 || Number.isNaN(Number(stock))) return 'সঠিক স্টক দিন';
  return null;
}

// শুধু পণ্য-অ্যাডমিন (products/full/super)
router.post('/', requireAdmin(['products']), async (req, res) => {
  try {
    const err = validateProduct(req.body);
    if (err) return res.status(400).json({ error: err });
    const { name, category, price, unit, stock, photo, description } = req.body;
    const p = await Product.create({
      name: name.trim(), category, price: Number(price), unit,
      stock: Number(stock), photo: (photo || '').trim(), description: (description || '').trim(),
    });
    res.status(201).json(await p.populate('category', 'name'));
  } catch (e) {
    if (e.code === 11000) return res.status(400).json({ error: 'এই ক্যাটাগরিতে এই পণ্য আগেই আছে' });
    res.status(500).json({ error: e.message });
  }
});

router.put('/:id', requireAdmin(['products']), async (req, res) => {
  try {
    const update = {};
    if (req.body.name !== undefined) update.name = String(req.body.name).trim();
    if (req.body.category !== undefined) update.category = req.body.category;
    if (req.body.price !== undefined) update.price = Number(req.body.price);
    if (req.body.unit !== undefined) {
      if (!UNITS.includes(req.body.unit)) return res.status(400).json({ error: 'একক হতে হবে কেজি / পিস / লিটার' });
      update.unit = req.body.unit;
    }
    if (req.body.stock !== undefined) update.stock = Number(req.body.stock);
    if (req.body.photo !== undefined) update.photo = String(req.body.photo).trim();
    if (req.body.description !== undefined) update.description = String(req.body.description).trim();
    if (req.body.active !== undefined) update.active = !!req.body.active;
    const p = await Product.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true }).populate('category', 'name');
    if (!p) return res.status(404).json({ error: 'পণ্য পাওয়া যায়নি' });
    res.json(p);
  } catch (e) {
    if (e.code === 11000) return res.status(400).json({ error: 'এই ক্যাটাগরিতে এই পণ্য আগেই আছে' });
    res.status(500).json({ error: e.message });
  }
});

router.delete('/:id', requireAdmin(['products']), async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
