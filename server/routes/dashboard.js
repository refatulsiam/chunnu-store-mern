const express = require('express');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { requireAdmin } = require('../utils/auth');
const router = express.Router();

// অ্যাডমিন ড্যাশবোর্ড: মোট অর্ডার, নতুন (pending) অর্ডার, মোট বিক্রি, মোট পণ্য
router.get('/', requireAdmin(), async (req, res) => {
  try {
    const [totalOrders, pendingOrders, totalProducts] = await Promise.all([
      Order.countDocuments(),
      Order.countDocuments({ status: 'pending' }),
      Product.countDocuments({ active: true }),
    ]);
    // মোট বিক্রি = গৃহীত + ডেলিভারি হওয়া অর্ডারের মোট (বাতিল বাদে)
    const sales = await Order.aggregate([
      { $match: { status: { $in: ['accepted', 'delivered'] } } },
      { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } },
    ]);
    const recent = await Order.find().sort({ createdAt: -1 }).limit(5);
    res.json({
      totalOrders,
      pendingOrders,
      totalProducts,
      totalSales: sales[0]?.total || 0,
      completedOrders: sales[0]?.count || 0,
      recentOrders: recent,
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
