import React, { useEffect, useState } from 'react';
import api, { fmt, CART_KEY, CUSTOMER_TOKEN_KEY, authHeaders, STATUS_BN } from './api.js';
import AdminPanel from './pages/Admin.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import ShopPage from './pages/ShopPage.jsx';

// ---------- হিরো স্লাইডশো: সিয়ামের দেওয়া দোকানের ২টি ছবি ----------
const HERO_IMAGES = ['/hero-shop-1.jpg', '/hero-shop-2.jpg'];
function HeroSlideshow() {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % HERO_IMAGES.length), 4000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="hero">
      <img src={HERO_IMAGES[idx]} alt="চুন্নু স্টোর" />
      <button className="hero-btn prev" aria-label="আগের ছবি" onClick={() => setIdx((idx - 1 + HERO_IMAGES.length) % HERO_IMAGES.length)}>‹</button>
      <button className="hero-btn next" aria-label="পরের ছবি" onClick={() => setIdx((idx + 1) % HERO_IMAGES.length)}>›</button>
      <div className="hero-dots">
        {HERO_IMAGES.map((_, i) => (
          <button key={i} aria-label={`ছবি ${i + 1}`} className={i === idx ? 'on' : ''} onClick={() => setIdx(i)} />
        ))}
      </div>
    </div>
  );
}

// ---------- কার্ট: লগইন ছাড়াই চলে, ব্রাউজারে সেভ থাকে ----------
// localStorage-এ রাখা হয় বলে সাইট বন্ধ করে আবার খুললেও, বা লগইন
// পেজে গেলেও কার্ট হারায় না। লগইনের পর একই কার্ট দিয়েই অর্ডার হয়।
function loadCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((it) => it && it.product && it.qty > 0) : [];
  } catch { return []; }
}

// ---------- রাউটিং (নিজের রুট, পেজ রিলোড ছাড়া) ----------
// /                 → হোম (সেকশন অনুযায়ী গ্রুপ করা পণ্য)
// /shop             → দোকানের আলাদা পেজ (নাম, ঠিকানা, ফোন, সময়, ডেলিভারি এলাকা)
// /category/:id     → সেকশন/ক্যাটাগরির পেজ
// /product/:id      → পণ্যের আলাদা ডিটেইল পেজ
// /cart /checkout /orders /admin → কার্ট, চেকআউট, আমার অর্ডার, অ্যাডমিন
function parseRoute(path) {
  const p = (path || '/').split('?')[0];
  if (p === '/' || p === '') return { name: 'shop', param: '' };
  if (p === '/shop') return { name: 'shopinfo', param: '' };
  if (p === '/cart') return { name: 'cart', param: '' };
  if (p === '/checkout') return { name: 'checkout', param: '' };
  if (p === '/orders') return { name: 'orders', param: '' };
  if (p === '/admin') return { name: 'admin', param: '' };
  const cat = p.match(/^\/category\/([\w-]+)$/);
  if (cat) return { name: 'category', param: cat[1] };
  const prod = p.match(/^\/product\/([\w-]+)$/);
  if (prod) return { name: 'product', param: prod[1] };
  return { name: 'shop', param: '' };
}

function ProductCard({ p, cart, addToCart, setQty, removeItem, navigate }) {
  const inCart = cart.find((it) => it.product === p._id);
  return (
    <div className="product" onClick={() => navigate(`/product/${p._id}`)} style={{ cursor: 'pointer' }}>
      <div className="photo">{p.photo ? <img src={p.photo} alt={p.name} /> : p.name.charAt(0)}</div>
      <h3>{p.name}</h3>
      <div className="muted">{p.category?.name || ''}</div>
      <div className="price">{fmt(p.price)} <span className="muted">/ {p.unit}</span></div>
      <div className={p.stock > 0 ? 'muted' : 'stock-out'}>
        {p.stock > 0 ? `স্টক: ${p.stock} ${p.unit}` : 'স্টক শেষ'}
      </div>
      <div onClick={(e) => e.stopPropagation()}>
        {inCart ? (
          <div className="qty">
            <button onClick={() => setQty(p._id, inCart.qty - 1)}>−</button>
            <b>{inCart.qty} {p.unit}</b>
            <button onClick={() => setQty(p._id, inCart.qty + 1)}>+</button>
            <button className="ghost" onClick={() => removeItem(p._id)}>সরান</button>
          </div>
        ) : (
          <button disabled={p.stock <= 0} onClick={() => addToCart(p)}>কার্টে যোগ করুন</button>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [cart, setCart] = useState(loadCart);
  const [customer, setCustomer] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(CUSTOMER_TOKEN_KEY) || '');
  const [myOrders, setMyOrders] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // login | signup
  const [auth, setAuth] = useState({ name: '', phone: '', password: '', address: '' });
  const [address, setAddress] = useState('');

  function navigate(path) {
    window.history.pushState({}, '', path);
    setRoute(parseRoute(path));
    window.scrollTo(0, 0);
  }

  // ব্রাউজারের ব্যাক/ফরওয়ার্ড বোতাম
  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const view = route.name;

  // কার্ট বদলালেই ব্রাউজারে সেভ করা — পেজ বন্ধ করলেও থাকবে।
  useEffect(() => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* storage full/blocked */ }
  }, [cart]);

  useEffect(() => { loadShop(); }, []);
  useEffect(() => {
    if (token) api.get('/auth/customer/me', { headers: authHeaders(token) })
      .then((r) => { setCustomer(r.data); setAddress(r.data.address || ''); })
      .catch(() => { setToken(''); localStorage.removeItem(CUSTOMER_TOKEN_KEY); });
  }, [token]);

  async function loadShop() {
    try {
      const [p, c] = await Promise.all([api.get('/products'), api.get('/categories')]);
      setProducts(p.data); setCategories(c.data);
    } catch (e) { setErr(e.message); }
  }
  async function searchProducts(q, cat) {
    try {
      const params = {};
      if (q) params.q = q;
      if (cat) params.category = cat;
      const r = await api.get('/products', { params });
      setProducts(r.data);
    } catch (e) { setErr(e.message); }
  }
  // ক্যাটাগরি পেজের পণ্য: সেকশন অনুযায়ী ফিল্টার
  async function loadCategory(catId) {
    try {
      const r = await api.get('/products', { params: { category: catId } });
      setProducts(r.data);
    } catch (e) { setErr(e.message); }
  }
  useEffect(() => {
    if (view === 'category' && route.param) loadCategory(route.param);
    if (view === 'shop') loadShop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, route.param]);

  // ----- কার্ট অপারেশন (লগইন লাগে না) -----
  function addToCart(p, qty = 1) {
    setErr(''); setMsg('');
    setCart((prev) => {
      const found = prev.find((it) => it.product === p._id);
      if (found) {
        if (found.qty + qty > p.stock) { setErr(`${p.name}-এর স্টক মাত্র ${p.stock} ${p.unit}`); return prev; }
        return prev.map((it) => it.product === p._id ? { ...it, qty: it.qty + qty } : it);
      }
      if (qty > p.stock) { setErr(`${p.name}-এর স্টক মাত্র ${p.stock} ${p.unit}`); return prev; }
      return [...prev, { product: p._id, name: p.name, price: p.price, unit: p.unit, photo: p.photo || '', qty }];
    });
    setMsg(`${p.name} কার্টে যোগ হয়েছে`);
  }
  function setQty(productId, qty) {
    if (qty <= 0) { setCart((prev) => prev.filter((it) => it.product !== productId)); return; }
    setCart((prev) => prev.map((it) => {
      if (it.product !== productId) return it;
      const p = products.find((x) => x._id === productId);
      if (p && qty > p.stock) { setErr(`${p.name}-এর স্টক মাত্র ${p.stock} ${p.unit}`); return it; }
      return { ...it, qty };
    }));
  }
  function removeItem(productId) { setCart((prev) => prev.filter((it) => it.product !== productId)); }
  const cartCount = cart.reduce((s, it) => s + it.qty, 0);
  const cartTotal = cart.reduce((s, it) => s + it.price * it.qty, 0);

  // ----- কাস্টমার লগইন / সাইন আপ (শুধু চেকআউটের সময় লাগবে) -----
  async function submitAuth(e) {
    e.preventDefault();
    setErr(''); setMsg(''); setLoading(true);
    try {
      const url = authMode === 'login' ? '/auth/customer/login' : '/auth/customer/signup';
      const r = await api.post(url, auth);
      localStorage.setItem(CUSTOMER_TOKEN_KEY, r.data.token);
      setToken(r.data.token);
      setCustomer(r.data.customer);
      setAddress(r.data.customer.address || address);
      // কার্ট এখানেই আছে — লগইনের জন্য কার্ট মোছা হয় না।
      setMsg(`লগইন হয়েছে, ${r.data.customer.name}! আপনার কার্ট আগের মতোই আছে (${cartCount}টি পণ্য), এখন অর্ডার করতে পারবেন।`);
      navigate('/checkout');
    } catch (e2) { setErr(e2.message); } finally { setLoading(false); }
  }
  function logout() {
    localStorage.removeItem(CUSTOMER_TOKEN_KEY);
    setToken(''); setCustomer(null); navigate('/');
    setMsg('লগআউট হয়েছে। আপনার কার্ট সেভ আছে, পরে লগইন করলেও পাবেন।');
  }

  async function loadMyOrders() {
    if (!token) { navigate('/checkout'); setMsg('অর্ডার দেখতে লগইন করুন।'); return; }
    try {
      const r = await api.get('/orders/mine', { headers: authHeaders(token) });
      setMyOrders(r.data); navigate('/orders');
    } catch (e) { setErr(e.message); }
  }

  async function placeOrder(e) {
    e.preventDefault();
    setErr(''); setMsg(''); setLoading(true);
    try {
      const r = await api.post('/orders',
        { items: cart.map((it) => ({ product: it.product, qty: it.qty })), address },
        { headers: authHeaders(token) });
      setCart([]); // অর্ডার হয়ে গেলে কার্ট খালি করা
      setMsg(`অর্ডার হয়েছে! অর্ডার নম্বর: ${String(r.data._id).slice(-6).toUpperCase()} — মোট ${fmt(r.data.total)} (ক্যাশ অন ডেলিভারি)`);
      await loadShop();
      navigate('/orders');
      const mine = await api.get('/orders/mine', { headers: authHeaders(token) });
      setMyOrders(mine.data);
    } catch (e2) { setErr(e2.message); } finally { setLoading(false); }
  }

  // হোমপেজ: ক্যাটাগরি (সেকশন) অনুযায়ী পণ্য গ্রুপ করা — অ্যাডমিন যে
  // সেকশনগুলো বানাবে (যেমন চাল-ডাল, তেল-মসলা), সেগুলোই এখানে আসবে।
  const grouped = categories.map((c) => ({
    category: c,
    items: products.filter((p) => (p.category?._id || p.category) === c._id),
  })).filter((g) => g.items.length > 0);
  const currentCategory = categories.find((c) => c._id === route.param);

  return (
    <div>
      <header>
        <div className="wrap">
          <h1 className="brand" style={{ cursor: 'pointer' }} onClick={() => navigate('/')}><img src="/logo.webp" alt="চুন্নু স্টোর লোগো" className="brand-logo" /><span>চুন্নু স্টোর <small>মুদি দোকান অনলাইন — ক্যাশ অন ডেলিভারি</small></span></h1>
          <nav>
            <button className="ghost" onClick={() => navigate('/')}>হোম</button>
            <button className="ghost" onClick={() => navigate('/shop')}>দোকান সম্পর্কে</button>
            <button className="ghost" onClick={() => navigate('/cart')}>কার্ট ({cartCount})</button>
            <button className="ghost" onClick={loadMyOrders}>আমার অর্ডার</button>
            <button className="ghost" onClick={() => navigate('/admin')}>অ্যাডমিন</button>
            {customer
              ? <button onClick={logout}>{customer.name} — লগআউট</button>
              : <button onClick={() => { navigate('/checkout'); setAuthMode('login'); }}>লগইন</button>}
          </nav>
        </div>
      </header>

      <main>
        {msg && <div className="msg">{msg}</div>}
        {err && <div className="err">{err}</div>}

        {view === 'admin' && <AdminPanel onBack={() => navigate('/')} />}

        {view === 'shopinfo' && <ShopPage navigate={navigate} />}

        {view === 'product' && (
          <ProductDetail productId={route.param} cart={cart} addToCart={addToCart} setQty={setQty} navigate={navigate} />
        )}

        {view === 'category' && (
          <div>
            <p><button className="ghost" onClick={() => navigate('/')}>← হোমে ফিরে যান</button></p>
            <h2 style={{ marginTop: 0 }}>{currentCategory ? currentCategory.name : 'সেকশন'}</h2>
            {products.length === 0 && <div className="card">এই সেকশনে এখনো কোনো পণ্য যোগ হয়নি।</div>}
            <div className="grid">
              {products.map((p) => (
                <ProductCard key={p._id} p={p} cart={cart} addToCart={addToCart} setQty={setQty} removeItem={removeItem} navigate={navigate} />
              ))}
            </div>
          </div>
        )}

        {view === 'shop' && (
          <div>
            <HeroSlideshow />
            <div className="toolbar">
              <input placeholder="পণ্য খুঁজুন… (যেমন: চাল, ডাল, তেল)" value={search}
                onChange={(e) => { setSearch(e.target.value); searchProducts(e.target.value, catFilter); }} />
              <button onClick={() => navigate('/cart')}>কার্ট দেখুন ({cartCount}) — {fmt(cartTotal)}</button>
            </div>
            <div className="chips">
              <button className={'chip' + (!catFilter ? ' on' : '')} onClick={() => { setCatFilter(''); searchProducts(search, ''); }}>সব পণ্য</button>
              {categories.map((c) => (
                <button key={c._id} className={'chip' + (catFilter === c._id ? ' on' : '')}
                  onClick={() => { setCatFilter(c._id); searchProducts(search, c._id); }}>{c.name}</button>
              ))}
            </div>

            {search || catFilter ? (
              <div>
                <h2>খুঁজে পাওয়া পণ্য ({products.length}টি)</h2>
                {products.length === 0 && <div className="card">কোনো পণ্য পাওয়া যায়নি।</div>}
                <div className="grid">
                  {products.map((p) => (
                    <ProductCard key={p._id} p={p} cart={cart} addToCart={addToCart} setQty={setQty} removeItem={removeItem} navigate={navigate} />
                  ))}
                </div>
              </div>
            ) : (
              <div>
                {products.length === 0 && categories.length === 0 && (
                  <div className="card">এখনো কোনো পণ্য যোগ হয়নি। অ্যাডমিন পণ্য যোগ করলেই এখানে সেকশন অনুযায়ী দেখা যাবে।</div>
                )}
                {grouped.map((g) => (
                  <div key={g.category._id} style={{ marginBottom: 24 }}>
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <h2 style={{ margin: '8px 0' }}>{g.category.name}</h2>
                      <button className="ghost" onClick={() => navigate(`/category/${g.category._id}`)}>
                        সব দেখুন ({g.items.length}টি) →
                      </button>
                    </div>
                    <div className="grid">
                      {g.items.slice(0, 4).map((p) => (
                        <ProductCard key={p._id} p={p} cart={cart} addToCart={addToCart} setQty={setQty} removeItem={removeItem} navigate={navigate} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {(view === 'cart' || view === 'checkout') && (
          <div>
            <div className="card">
              <h2 style={{ marginTop: 0 }}>আপনার কার্ট {cart.length > 0 && `(${cartCount}টি পণ্য)`}</h2>
              <p className="muted">কার্ট লগইন ছাড়াই সেভ থাকে — সাইট বন্ধ করে আবার খুললেও কার্ট হারাবে না।</p>
              {cart.length === 0 && <p>কার্ট খালি। দোকান থেকে পণ্য যোগ করুন।</p>}
              {cart.length > 0 && (
                <table>
                  <thead><tr><th>পণ্য</th><th>দাম</th><th>পরিমাণ</th><th>মোট</th><th></th></tr></thead>
                  <tbody>
                    {cart.map((it) => (
                      <tr key={it.product}>
                        <td><b>{it.name}</b><br /><span className="muted">/ {it.unit}</span></td>
                        <td>{fmt(it.price)}</td>
                        <td>
                          <span className="qty">
                            <button onClick={() => setQty(it.product, it.qty - 1)}>−</button>
                            <b>{it.qty}</b>
                            <button onClick={() => setQty(it.product, it.qty + 1)}>+</button>
                          </span>
                        </td>
                        <td><b>{fmt(it.price * it.qty)}</b></td>
                        <td><button className="danger" onClick={() => removeItem(it.product)}>সরান</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <h3>সর্বমোট: {fmt(cartTotal)}</h3>
              {view === 'cart' && cart.length > 0 && (
                <button onClick={() => navigate('/checkout')}>অর্ডার করতে এগিয়ে যান</button>
              )}
            </div>

            {view === 'checkout' && cart.length > 0 && (
              <div className="card">
                {!customer ? (
                  <div>
                    <h2 style={{ marginTop: 0 }}>অর্ডার করতে লগইন করুন</h2>
                    <p className="muted">পণ্য দেখা আর কার্টে যোগ করা লগইন ছাড়াই যায়। শুধু অর্ডার করার সময় লগইন লাগবে। আপনার কার্ট সেভ আছে — লগইন করলেও হারাবে না।</p>
                    <div className="tabs">
                      <button className={authMode === 'login' ? '' : 'ghost'} onClick={() => setAuthMode('login')}>লগইন</button>
                      <button className={authMode === 'signup' ? '' : 'ghost'} onClick={() => setAuthMode('signup')}>নতুন অ্যাকাউন্ট</button>
                    </div>
                    <form onSubmit={submitAuth}>
                      {authMode === 'signup' && (
                        <div><label>নাম</label><input value={auth.name} onChange={(e) => setAuth({ ...auth, name: e.target.value })} required /></div>
                      )}
                      <label>মোবাইল নম্বর</label>
                      <input value={auth.phone} onChange={(e) => setAuth({ ...auth, phone: e.target.value })} placeholder="01XXXXXXXXX" required />
                      <label>পাসওয়ার্ড</label>
                      <input type="password" value={auth.password} onChange={(e) => setAuth({ ...auth, password: e.target.value })} required />
                      {authMode === 'signup' && (
                        <div><label>ঠিকানা</label><input value={auth.address} onChange={(e) => setAuth({ ...auth, address: e.target.value })} placeholder="বাসা / এলাকা" /></div>
                      )}
                      <div style={{ marginTop: 12 }}><button disabled={loading}>{authMode === 'login' ? 'লগইন করুন' : 'অ্যাকাউন্ট খুলুন'}</button></div>
                    </form>
                  </div>
                ) : (
                  <form onSubmit={placeOrder}>
                    <h2 style={{ marginTop: 0 }}>অর্ডার নিশ্চিত করুন</h2>
                    <p>নাম: <b>{customer.name}</b> &nbsp; ফোন: <b>{customer.phone}</b></p>
                    <label>ডেলিভারির ঠিকানা</label>
                    <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="বাসা / রোড / এলাকা" required />
                    <p>পেমেন্ট: <b>ক্যাশ অন ডেলিভারি</b> — পণ্য পেয়ে টাকা দেবেন।</p>
                    <p>সর্বমোট: <b>{fmt(cartTotal)}</b></p>
                    <button disabled={loading}>অর্ডার করুন — {fmt(cartTotal)}</button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}

        {view === 'orders' && (
          <div className="card">
            <h2 style={{ marginTop: 0 }}>আমার অর্ডার</h2>
            {myOrders.length === 0 && <p>এখনো কোনো অর্ডার নেই।</p>}
            {myOrders.map((o) => (
              <div key={o._id} style={{ borderBottom: '1px solid #ddd', padding: '10px 0' }}>
                <div className="row">
                  <b>অর্ডার {String(o._id).slice(-6).toUpperCase()}</b>
                  <span className={'badge ' + (o.status === 'pending' ? '' : o.status === 'delivered' ? 'green' : o.status === 'cancelled' ? 'grey' : 'orange')}>{STATUS_BN[o.status]}</span>
                  <span className="muted">{new Date(o.createdAt).toLocaleString('bn-BD', { timeZone: 'Asia/Dhaka' })}</span>
                </div>
                <div className="muted">{o.items.map((it) => `${it.name} × ${it.qty} ${it.unit}`).join(', ')}</div>
                <div>মোট: <b>{fmt(o.total)}</b> — ক্যাশ অন ডেলিভারি</div>
                <div className="muted">ঠিকানা: {o.address}</div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
