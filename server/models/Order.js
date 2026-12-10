const mongoose = require('mongoose');

// অর্ডার। status: pending (নতুন) -> accepted (গৃহীত) -> delivered (ডেলিভারি হয়েছে)
// অথবা cancelled (বাতিল)। payment আপাতত শুধু ক্যাশ অন ডেলিভারি (COD)।
const OrderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  name: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  unit: { type: String, required: true },
  qty: { type: Number, required: true, min: 1 },
}, { _id: false });

const OrderSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
  customerName: { type: String, required: true },
  phone: { type: String, required: true },
  address: { type: String, required: true },
  items: { type: [OrderItemSchema], required: true, validate: (v) => v.length > 0 },
  total: { type: Number, required: true, min: 0 },
  payment: { type: String, enum: ['COD'], default: 'COD', required: true },
  status: { type: String, enum: ['pending', 'accepted', 'delivered', 'cancelled'], default: 'pending', required: true },
}, { timestamps: true });

OrderSchema.index({ createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });
module.exports = mongoose.models.Order || mongoose.model('Order', OrderSchema);
