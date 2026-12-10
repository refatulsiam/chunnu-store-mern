import axios from 'axios';

// Vercel: relative /api (same origin). Local dev: Vite proxies /api to :5000.
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

api.interceptors.response.use(
  (r) => r,
  (e) => {
    const msg = e.response?.data?.error || e.message || 'নেটওয়ার্ক সমস্যা হয়েছে';
    return Promise.reject(new Error(msg));
  }
);

export const fmt = (n) => '৳' + (Number(n) || 0).toLocaleString('en-IN');

export const CUSTOMER_TOKEN_KEY = 'chunnu-customer-token';
export const ADMIN_TOKEN_KEY = 'chunnu-admin-token';
// কার্টের চাবি: লগইন ছাড়াই ব্রাউজারে সেভ থাকে (localStorage)।
export const CART_KEY = 'chunnu-cart-v1';

export function authHeaders(token) {
  return token ? { Authorization: 'Bearer ' + token } : {};
}

export const STATUS_BN = { pending: 'নতুন', accepted: 'গৃহীত', delivered: 'ডেলিভারি হয়েছে', cancelled: 'বাতিল' };
export const ROLE_BN = { super: 'সুপার অ্যাডমিন (মালিক)', full: 'ফুল অ্যাডমিন', orders: 'শুধু অর্ডার', products: 'শুধু পণ্য' };

export default api;
