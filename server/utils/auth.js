const jwt = require('jsonwebtoken');
const Customer = require('../models/Customer');
const Admin = require('../models/Admin');

function signToken(payload) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set');
  return jwt.sign(payload, secret, { expiresIn: '30d' });
}

function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

// কাস্টমার লগইন চেক — Authorization: Bearer <token>
async function requireCustomer(req, res, next) {
  try {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'লগইন করুন' });
    const data = verifyToken(token);
    if (data.kind !== 'customer') return res.status(403).json({ error: 'কাস্টমার লগইন লাগবে' });
    const customer = await Customer.findById(data.id);
    if (!customer) return res.status(401).json({ error: 'কাস্টমার পাওয়া যায়নি' });
    req.customer = customer;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'লগইন সেশন শেষ হয়েছে, আবার লগইন করুন' });
  }
}

// অ্যাডমিন লগইন চেক। allowedRoles দিলে শুধু সেই রোলগুলো ঢুকতে পারবে।
// 'super' সবসময় সব রোলে ঢুকতে পারে (মালিক)।
function requireAdmin(allowedRoles) {
  return async (req, res, next) => {
    try {
      const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      if (!token) return res.status(401).json({ error: 'অ্যাডমিন লগইন করুন' });
      const data = verifyToken(token);
      if (data.kind !== 'admin') return res.status(403).json({ error: 'অ্যাডমিন লগইন লাগবে' });
      const admin = await Admin.findById(data.id);
      if (!admin) return res.status(401).json({ error: 'অ্যাডমিন পাওয়া যায়নি' });
      req.admin = admin;
      if (allowedRoles && allowedRoles.length) {
        // 'super' (মালিক) সবকিছু করতে পারে। 'full' অর্ডার ও পণ্য — দুই কাজই করতে পারে।
        const covers = admin.role === 'super'
          || allowedRoles.includes(admin.role)
          || (admin.role === 'full' && (allowedRoles.includes('orders') || allowedRoles.includes('products')));
        if (!covers) return res.status(403).json({ error: 'এই কাজের অনুমতি আপনার নেই' });
      }
      next();
    } catch (e) {
      return res.status(401).json({ error: 'লগইন সেশন শেষ হয়েছে, আবার লগইন করুন' });
    }
  };
}

module.exports = { signToken, verifyToken, requireCustomer, requireAdmin };
