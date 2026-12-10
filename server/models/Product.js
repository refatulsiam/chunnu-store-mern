const mongoose = require('mongoose');

const ProductSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
  price: { type: Number, required: true, min: 0, default: 0 },
  unit: { type: String, enum: ['কেজি', 'পিস', 'লিটার'], required: true, default: 'পিস' },
  stock: { type: Number, required: true, min: 0, default: 0 },
  // ছবি: ইমেজের লিংক (URL)। ফাঁকা থাকলে দোকানে পণ্যের নামের আদ্যক্ষর দেখাবে।
  photo: { type: String, trim: true, default: '' },
  // বিবরণ: ডিটেইল পেজে দেখাবে। ঐচ্ছিক।
  description: { type: String, trim: true, default: '' },
  active: { type: Boolean, default: true },
}, { timestamps: true });

ProductSchema.index({ name: 1, category: 1 }, { unique: true });
module.exports = mongoose.models.Product || mongoose.model('Product', ProductSchema);
