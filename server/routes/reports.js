const express = require('express');
const Order = require('../models/Order');
const { requireAdmin } = require('../utils/auth');
const router = express.Router();

// ৭ / ১৪ / ৩০ দিনের বিক্রির সারসংক্ষেপ: প্রতিদিন অর্ডার সংখ্যা ও টাকা (বাতিল বাদে)।
router.get('/', requireAdmin(), async (req, res) => {
  try {
    const days = [7, 14, 30].includes(Number(req.query.days)) ? Number(req.query.days) : 7;
    const from = new Date();
    from.setDate(from.getDate() - (days - 1));
    from.setHours(0, 0, 0, 0);
    const rows = await Order.aggregate([
      { $match: { createdAt: { $gte: from }, status: { $ne: 'cancelled' } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Dhaka' } }, orders: { $sum: 1 }, sales: { $sum: '$total' } } },
      { $sort: { _id: 1 } },
    ]);
    const byDay = {};
    rows.forEach((r) => { byDay[r._id] = { date: r._id, orders: r.orders, sales: r.sales }; });
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
      out.push(byDay[key] || { date: key, orders: 0, sales: 0 });
    }
    res.json({ days, totalOrders: out.reduce((s, r) => s + r.orders, 0), totalSales: out.reduce((s, r) => s + r.sales, 0), byDay: out });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
