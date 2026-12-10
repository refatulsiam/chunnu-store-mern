import React, { useEffect, useState } from 'react';
import api, { fmt } from '../api.js';

// পণ্যের আলাদা ডিটেইল পেজ — নিজের রুট: /product/:id
export default function ProductDetail({ productId, cart, addToCart, setQty, navigate }) {
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [qty, setQtyLocal] = useState(1);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true); setErr(''); setProduct(null); setRelated([]); setQtyLocal(1);
    api.get(`/products/${productId}`)
      .then(async (r) => {
        if (!alive) return;
        setProduct(r.data);
        setLoading(false);
        // একই সেকশনের (ক্যাটাগরি) অন্যান্য পণ্য — সম্পর্কিত পণ্য
        try {
          const rel = await api.get('/products', { params: { category: r.data.category?._id || r.data.category } });
          if (alive) setRelated(rel.data.filter((p) => p._id !== r.data._id).slice(0, 4));
        } catch { /* related না পেলেও ডিটেইল পেজ চলবে */ }
      })
      .catch((e) => { if (alive) { setErr(e.message); setLoading(false); } });
    return () => { alive = false; };
  }, [productId]);

  if (loading) return <div className="card">পণ্য লোড হচ্ছে…</div>;
  if (err || !product) return <div className="card"><div className="err">{err || 'পণ্য পাওয়া যায়নি'}</div><button className="ghost" onClick={() => navigate('/')}>← দোকানে ফিরে যান</button></div>;

  const inCart = cart.find((it) => it.product === product._id);
  const maxQty = Math.max(1, product.stock);

  return (
    <div>
      <p><button className="ghost" onClick={() => navigate('/')}>← দোকানে ফিরে যান</button></p>
      <div className="card">
        <div className="form-row">
          <div className="product">
            <div className="photo" style={{ height: 220, fontSize: 72 }}>
              {product.photo ? <img src={product.photo} alt={product.name} /> : product.name.charAt(0)}
            </div>
          </div>
          <div>
            <h2 style={{ marginTop: 0 }}>{product.name}</h2>
            <p className="muted">সেকশন: <button className="chip" onClick={() => navigate(`/category/${product.category?._id || product.category}`)}>{product.category?.name || ''}</button></p>
            <p className="price" style={{ fontSize: 24 }}>{fmt(product.price)} <span className="muted">/ {product.unit}</span></p>
            <p className={product.stock > 0 ? 'muted' : 'stock-out'}>
              {product.stock > 0 ? `স্টক: ${product.stock} ${product.unit}` : 'স্টক শেষ'}
            </p>
            {product.description && <p>{product.description}</p>}
            <div className="row" style={{ margin: '12px 0' }}>
              <span>পরিমাণ:</span>
              <span className="qty">
                <button onClick={() => setQtyLocal((q) => Math.max(1, q - 1))}>−</button>
                <b>{qty} {product.unit}</b>
                <button onClick={() => setQtyLocal((q) => Math.min(maxQty, q + 1))}>+</button>
              </span>
            </div>
            {inCart ? (
              <div>
                <p className="muted">কার্টে আছে: {inCart.qty} {product.unit}</p>
                <span className="qty">
                  <button onClick={() => setQty(product._id, inCart.qty - 1)}>−</button>
                  <b>{inCart.qty}</b>
                  <button onClick={() => setQty(product._id, inCart.qty + 1)}>+</button>
                </span>
                {' '}
                <button className="ghost" onClick={() => navigate('/cart')}>কার্ট দেখুন</button>
              </div>
            ) : (
              <button disabled={product.stock <= 0} onClick={() => addToCart(product, qty)}>
                কার্টে যোগ করুন — {fmt(product.price * qty)}
              </button>
            )}
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <div>
          <h3>একই সেকশনের আরও পণ্য</h3>
          <div className="grid">
            {related.map((p) => (
              <div className="product" key={p._id} onClick={() => navigate(`/product/${p._id}`)} style={{ cursor: 'pointer' }}>
                <div className="photo">{p.photo ? <img src={p.photo} alt={p.name} /> : p.name.charAt(0)}</div>
                <h3>{p.name}</h3>
                <div className="price">{fmt(p.price)} <span className="muted">/ {p.unit}</span></div>
                <div className="muted">স্টক: {p.stock} {p.unit}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
