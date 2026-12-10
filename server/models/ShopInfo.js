const mongoose = require('mongoose');

// দোকানের তথ্য — একটাই রেকর্ড থাকবে (singleton)।
// অ্যাডমিন নিজে পূরণ করবে; ডিফল্টে নাম ছাড়া বাকি সব ফাঁকা থাকে —
// কোনো আসল ঠিকানা বা ফোন নম্বর আগে থেকে বসানো হয় না।
const ShopInfoSchema = new mongoose.Schema({
  name: { type: String, trim: true, default: 'চুন্নু স্টোর' },
  address: { type: String, trim: true, default: '' },
  phone: { type: String, trim: true, default: '' },
  hours: { type: String, trim: true, default: '' },
  deliveryArea: { type: String, trim: true, default: '' },
}, { timestamps: true });
module.exports = mongoose.models.ShopInfo || mongoose.model('ShopInfo', ShopInfoSchema);
