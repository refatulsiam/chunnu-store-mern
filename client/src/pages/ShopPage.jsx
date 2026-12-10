import React, { useEffect, useState } from 'react';
import api from '../api.js';

// দোকানের আলাদা পেজ — নিজের রুট: /shop
// নাম, ঠিকানা, ফোন, খোলার সময়, ডেলিভারি এলাকা দেখায়।
// অ্যাডমিন এখনো কিছু না বসালে ফাঁকা জায়গায় "এখনো যোগ করা হয়নি" দেখাবে —
// কোনো আসল ঠিকানা বা নম্বর আগে থেকে বসানো হয় না।
export default function ShopPage({ navigate }) {
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get('/shop')
      .then((r) => setInfo(r.data))
      .catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="card"><div className="err">{err}</div></div>;
  if (!info) return <div className="card">দোকানের তথ্য লোড হচ্ছে…</div>;

  const row = (label, value) => (
    <p><b>{label}:</b> {value ? value : <span className="muted">এখনো যোগ করা হয়নি</span>}</p>
  );

  return (
    <div>
      <p><button className="ghost" onClick={() => navigate('/')}>← হোমে ফিরে যান</button></p>
      <div className="card" style={{ textAlign: 'center' }}>
        <img src="/logo.webp" alt="চুন্নু স্টোর লোগো" className="shop-logo" />
        <h2 style={{ marginTop: 0 }}>{info.name || 'চুন্নু স্টোর'}</h2>
        {row('ঠিকানা', info.address)}
        {row('ফোন / যোগাযোগ', info.phone)}
        {row('খোলার সময়', info.hours)}
        {row('ডেলিভারি এলাকা', info.deliveryArea)}
        <p className="muted">পণ্য দেখতে ও অর্ডার করতে হোমপেজে যান। অর্ডার করলে পেমেন্ট ক্যাশ অন ডেলিভারি।</p>
        <button onClick={() => navigate('/')}>পণ্য দেখুন</button>
      </div>
    </div>
  );
}
