const express = require('express');
const ShopInfo = require('../models/ShopInfo');
const { requireAdmin } = require('../utils/auth');
const router = express.Router();

// পাবলিক: দোকানের তথ্য দেখা (না থাকলে ডিফল্ট নামসহ ফাঁকা তথ্য)
router.get('/', async (req, res) => {
  try {
    let info = await ShopInfo.findOne();
    if (!info) info = { name: 'চুন্নু স্টোর', address: '', phone: '', hours: '', deliveryArea: '' };
    res.json(info);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// অ্যাডমিন: দোকানের তথ্য এডিট (নাম, ঠিকানা, ফোন, খোলার সময়, ডেলিভারি এলাকা)
router.put('/', requireAdmin(['products']), async (req, res) => {
  try {
    const fields = {};
    for (const key of ['name', 'address', 'phone', 'hours', 'deliveryArea']) {
      if (req.body[key] !== undefined) fields[key] = String(req.body[key]).trim();
    }
    if (fields.name === '') fields.name = 'চুন্নু স্টোর';
    let info = await ShopInfo.findOne();
    if (!info) info = await ShopInfo.create(fields);
    else { Object.assign(info, fields); await info.save(); }
    res.json(info);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
