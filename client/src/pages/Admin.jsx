import React, { useEffect, useState } from 'react';
import api, { fmt, ADMIN_TOKEN_KEY, authHeaders, STATUS_BN, ROLE_BN } from '../api.js';

const UNITS = ['কেজি', 'পিস', 'লিটার'];

export default function AdminPanel({ onBack }) {
  const [admin, setAdmin] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(ADMIN_TOKEN_KEY) || '');
  const [tab, setTab] = useState('orders');
  const [login, setLogin] = useState({ phone: '', password: '' });
  const [setup, setSetup] = useState(false);
  const [hasAdmin, setHasAdmin] = useState(null); // null = এখনো চেক হয়নি, true/false = চেকের ফল
  const [setupForm, setSetupForm] = useState({ name: '', phone: '', password: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [report, setReport] = useState(null);
  const [reportDays, setReportDays] = useState(7);
  const [pForm, setPForm] = useState({ _id: '', name: '', category: '', price: '', unit: 'পিস', stock: '', photo: '', description: '' });
  const [catName, setCatName] = useState('');
  const [shopInfo, setShopInfo] = useState({ name: 'চুন্নু স্টোর', address: '', phone: '', hours: '', deliveryArea: '' });
  const [newAdmin, setNewAdmin] = useState({ name: '', phone: '', password: '', role: 'orders' });
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const headers = () => authHeaders(token);
  const can = (what) => admin && (admin.role === 'super' || admin.role === 'full' || admin.role === what);

  useEffect(() => {
    if (!token) return;
    api.get('/auth/admin/me', { headers: headers() })
      .then((r) => { setAdmin(r.data); refreshAll(); })
      .catch(() => { setToken(''); localStorage.removeItem(ADMIN_TOKEN_KEY); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // লগইন পেজে সুপার অ্যাডমিন আছে কিনা চেক করা — থাকলে "প্রথম সুপার
  // অ্যাডমিন বানান" বোতামটা আর দেখাবে না।
  useEffect(() => {
    if (admin) return;
    api.get('/auth/admin/setup-status')
      .then((r) => setHasAdmin(r.data.exists))
      .catch(() => setHasAdmin(null));
  }, [admin]);

  async function refreshAll() {
    try {
      const [d, o, p, c, s] = await Promise.all([
        api.get('/dashboard', { headers: headers() }),
        api.get('/orders', { headers: headers() }),
        api.get('/products', { headers: headers() }),
        api.get('/categories', { headers: headers() }),
        api.get('/shop'),
      ]);
      setStats(d.data); setOrders(o.data); setProducts(p.data); setCategories(c.data); setShopInfo(s.data);
    } catch (e) { setErr(e.message); }
  }
  async function loadReport(days) {
    try {
      const r = await api.get('/reports', { params: { days }, headers: headers() });
      setReport(r.data);
    } catch (e) { setErr(e.message); }
  }
  async function loadAdmins() {
    try {
      const r = await api.get('/admins', { headers: headers() });
      setAdmins(r.data);
    } catch (e) { setErr(e.message); }
  }

  async function submitLogin(e) {
    e.preventDefault(); setErr(''); setMsg(''); setLoading(true);
    try {
      const r = await api.post('/auth/admin/login', login);
      localStorage.setItem(ADMIN_TOKEN_KEY, r.data.token);
      setToken(r.data.token); setAdmin(r.data.admin);
      setMsg(`স্বাগতম, ${r.data.admin.name}!`);
    } catch (e2) { setErr(e2.message); } finally { setLoading(false); }
  }

  async function submitSetup(e) {
    e.preventDefault(); setErr(''); setMsg(''); setLoading(true);
    try {
      const r = await api.post('/auth/admin/setup-super', setupForm);
      localStorage.setItem(ADMIN_TOKEN_KEY, r.data.token);
      setToken(r.data.token); setAdmin(r.data.admin);
      setMsg('সুপার অ্যাডমিন বানানো হয়েছে — আপনিই মালিক। এই লগইন দিয়ে পরে অন্য অ্যাডমিন বানাতে পারবেন।');
    } catch (e2) { setErr(e2.message); } finally { setLoading(false); }
  }

  async function submitChangePassword(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      await api.post('/auth/admin/change-password', { password: newPassword }, { headers: headers() });
      setNewPassword('');
      setMsg('পাসওয়ার্ড বদলে গেছে — পরেরবার এই নতুন পাসওয়ার্ড দিয়ে লগইন করবেন');
    } catch (e2) { setErr(e2.message); }
  }

  function logout() {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    setToken(''); setAdmin(null);
  }

  async function setOrderStatus(id, status) {
    setErr('');
    try {
      await api.patch(`/orders/${id}/status`, { status }, { headers: headers() });
      setMsg('অর্ডারের স্ট্যাটাস বদলানো হয়েছে');
      refreshAll();
    } catch (e) { setErr(e.message); }
  }

  async function submitProduct(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      const body = { name: pForm.name, category: pForm.category, price: Number(pForm.price), unit: pForm.unit, stock: Number(pForm.stock), photo: pForm.photo, description: pForm.description };
      if (pForm._id) await api.put(`/products/${pForm._id}`, body, { headers: headers() });
      else await api.post('/products', body, { headers: headers() });
      setMsg(pForm._id ? 'পণ্য এডিট হয়েছে' : 'পণ্য যোগ হয়েছে');
      setPForm({ _id: '', name: '', category: '', price: '', unit: 'পিস', stock: '', photo: '', description: '' });
      refreshAll();
    } catch (e2) { setErr(e2.message); }
  }
  async function deleteProduct(id) {
    if (!window.confirm('পণ্যটি ডিলিট করবেন?')) return;
    try { await api.delete(`/products/${id}`, { headers: headers() }); setMsg('পণ্য ডিলিট হয়েছে'); refreshAll(); }
    catch (e) { setErr(e.message); }
  }
  async function addCategory(e) {
    e.preventDefault(); setErr('');
    try {
      await api.post('/categories', { name: catName }, { headers: headers() });
      setCatName(''); setMsg('ক্যাটাগরি যোগ হয়েছে'); refreshAll();
    } catch (e2) { setErr(e2.message); }
  }
  async function deleteCategory(id) {
    if (!window.confirm('ক্যাটাগরিটি ডিলিট করবেন?')) return;
    try { await api.delete(`/categories/${id}`, { headers: headers() }); setMsg('ক্যাটাগরি ডিলিট হয়েছে'); refreshAll(); }
    catch (e) { setErr(e.message); }
  }
  async function submitShopInfo(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      const r = await api.put('/shop', shopInfo, { headers: headers() });
      setShopInfo(r.data);
      setMsg('দোকানের তথ্য সেভ হয়েছে — /shop পেজে দেখা যাবে');
    } catch (e2) { setErr(e2.message); }
  }

  async function submitNewAdmin(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      await api.post('/admins', newAdmin, { headers: headers() });
      setMsg('নতুন অ্যাডমিন বানানো হয়েছে');
      setNewAdmin({ name: '', phone: '', password: '', role: 'orders' });
      loadAdmins();
    } catch (e2) { setErr(e2.message); }
  }
  async function removeAdmin(id, name) {
    if (!window.confirm(`${name}-কে অ্যাডমিন থেকে সরাবেন?`)) return;
    try { await api.delete(`/admins/${id}`, { headers: headers() }); setMsg('অ্যাডমিন সরানো হয়েছে'); loadAdmins(); }
    catch (e) { setErr(e.message); }
  }

  if (!admin) {
    return (
      <div className="card">
        <h2 style={{ marginTop: 0 }}>অ্যাডমিন লগইন</h2>
        {msg && <div className="msg">{msg}</div>}
        {err && <div className="err">{err}</div>}
        {!setup ? (
          <div>
            <form onSubmit={submitLogin}>
              <label>মোবাইল নম্বর</label>
              <input value={login.phone} onChange={(e) => setLogin({ ...login, phone: e.target.value })} placeholder="01XXXXXXXXX" required />
              <label>পাসওয়ার্ড</label>
              <input type="password" value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} required />
              <div style={{ marginTop: 12 }}><button disabled={loading}>অ্যাডমিন লগইন</button></div>
            </form>
            {hasAdmin === false && (
              <p className="muted">এখনো কোনো অ্যাডমিন বানানো হয়নি? <button className="ghost" onClick={() => setSetup(true)}>প্রথম সুপার অ্যাডমিন বানান</button></p>
            )}
          </div>
        ) : (
          <div>
            <p><b>প্রথম সুপার অ্যাডমিন (মালিক) বানান</b> — এটা শুধু একবারই করা যায়, যখন ডেটাবেজে কোনো অ্যাডমিন নেই। এরপর নতুন অ্যাডমিন আপনিই বানাবেন।</p>
            <form onSubmit={submitSetup}>
              <label>নাম</label>
              <input value={setupForm.name} onChange={(e) => setSetupForm({ ...setupForm, name: e.target.value })} placeholder="যেমন: সিয়াম" required />
              <label>মোবাইল নম্বর</label>
              <input value={setupForm.phone} onChange={(e) => setSetupForm({ ...setupForm, phone: e.target.value })} placeholder="01XXXXXXXXX" required />
              <label>পাসওয়ার্ড</label>
              <input type="password" value={setupForm.password} onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })} required />
              <div style={{ marginTop: 12 }} className="row">
                <button disabled={loading}>সুপার অ্যাডমিন বানান</button>
                <button type="button" className="ghost" onClick={() => setSetup(false)}>ফিরে যান</button>
              </div>
            </form>
          </div>
        )}
        <p><button className="ghost" onClick={onBack}>← দোকানে ফিরে যান</button></p>
      </div>
    );
  }

  const pendingCount = orders.filter((o) => o.status === 'pending').length;

  return (
    <div>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0 }}>অ্যাডমিন প্যানেল — {admin.name} <span className="muted">({ROLE_BN[admin.role]})</span></h2>
          <span className="row">
            <button className="ghost" onClick={refreshAll}>রিফ্রেশ</button>
            <button className="ghost" onClick={logout}>লগআউট</button>
            <button className="ghost" onClick={onBack}>দোকান দেখুন</button>
          </span>
        </div>
      </div>
      {msg && <div className="msg">{msg}</div>}
      {err && <div className="err">{err}</div>}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>নিজের পাসওয়ার্ড বদলান</h3>
        <form onSubmit={submitChangePassword} className="row">
          <input style={{ flex: 1 }} type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="নতুন পাসওয়ার্ড (কমপক্ষে ৪ অক্ষর)" required />
          <button>পাসওয়ার্ড বদলান</button>
        </form>
      </div>

      {stats && (
        <div className="stats">
          <div className="stat"><b>{stats.totalOrders}</b>মোট অর্ডার</div>
          <div className="stat"><b>{stats.pendingOrders}</b>নতুন অর্ডার {stats.pendingOrders > 0 && <span className="badge">{stats.pendingOrders}</span>}</div>
          <div className="stat"><b>{fmt(stats.totalSales)}</b>মোট বিক্রি</div>
          <div className="stat"><b>{stats.totalProducts}</b>মোট পণ্য</div>
        </div>
      )}

      <div className="tabs">
        {can('orders') && <button className={tab === 'orders' ? '' : 'ghost'} onClick={() => setTab('orders')}>অর্ডার {pendingCount > 0 && <span className="badge">{pendingCount}</span>}</button>}
        {can('products') && <button className={tab === 'products' ? '' : 'ghost'} onClick={() => setTab('products')}>পণ্য</button>}
        {can('products') && <button className={tab === 'categories' ? '' : 'ghost'} onClick={() => setTab('categories')}>ক্যাটাগরি</button>}
        {can('products') && <button className={tab === 'shopinfo' ? '' : 'ghost'} onClick={() => setTab('shopinfo')}>দোকানের তথ্য</button>}
        <button className={tab === 'reports' ? '' : 'ghost'} onClick={() => { setTab('reports'); loadReport(reportDays); }}>রিপোর্ট</button>
        {admin.role === 'super' && <button className={tab === 'admins' ? '' : 'ghost'} onClick={() => { setTab('admins'); loadAdmins(); }}>অ্যাডমিনগণ</button>}
      </div>

      {tab === 'orders' && can('orders') && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>অর্ডারসমূহ — নতুনগুলো উপরে</h3>
          {orders.length === 0 && <p>এখনো কোনো অর্ডার আসেনি।</p>}
          {orders.map((o) => (
            <div key={o._id} style={{ borderBottom: '1px solid #ddd', padding: '12px 0' }}>
              <div className="row">
                <b>অর্ডার {String(o._id).slice(-6).toUpperCase()}</b>
                <span className={'badge ' + (o.status === 'pending' ? '' : o.status === 'delivered' ? 'green' : o.status === 'cancelled' ? 'grey' : 'orange')}>{STATUS_BN[o.status]}</span>
                <span className="muted">{new Date(o.createdAt).toLocaleString('bn-BD', { timeZone: 'Asia/Dhaka' })}</span>
              </div>
              <div>কাস্টমার: <b>{o.customerName}</b> — {o.phone}</div>
              <div className="muted">ঠিকানা: {o.address}</div>
              <div>{o.items.map((it) => `${it.name} × ${it.qty} ${it.unit} — ${fmt(it.price * it.qty)}`).join(' | ')}</div>
              <div>মোট: <b>{fmt(o.total)}</b> — ক্যাশ অন ডেলিভারি</div>
              <div className="row" style={{ marginTop: 8 }}>
                {o.status === 'pending' && <button onClick={() => setOrderStatus(o._id, 'accepted')}>গ্রহণ করুন</button>}
                {o.status === 'accepted' && <button onClick={() => setOrderStatus(o._id, 'delivered')}>ডেলিভারি হয়েছে</button>}
                {(o.status === 'pending' || o.status === 'accepted') && <button className="danger" onClick={() => setOrderStatus(o._id, 'cancelled')}>বাতিল করুন</button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'products' && can('products') && (
        <div>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>{pForm._id ? 'পণ্য এডিট করুন' : 'নতুন পণ্য যোগ করুন'}</h3>
            <form onSubmit={submitProduct}>
              <div className="form-row">
                <div><label>পণ্যের নাম</label><input value={pForm.name} onChange={(e) => setPForm({ ...pForm, name: e.target.value })} placeholder="যেমন: মিনিকেট চাল" required /></div>
                <div><label>ক্যাটাগরি</label>
                  <select value={pForm.category} onChange={(e) => setPForm({ ...pForm, category: e.target.value })} required>
                    <option value="">— বেছে নিন —</option>
                    {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </select>
                </div>
                <div><label>দাম (৳)</label><input type="number" min="0" value={pForm.price} onChange={(e) => setPForm({ ...pForm, price: e.target.value })} required /></div>
                <div><label>একক</label>
                  <select value={pForm.unit} onChange={(e) => setPForm({ ...pForm, unit: e.target.value })}>
                    {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div><label>স্টক</label><input type="number" min="0" value={pForm.stock} onChange={(e) => setPForm({ ...pForm, stock: e.target.value })} required /></div>
                <div><label>ছবির লিংক (ঐচ্ছিক)</label><input value={pForm.photo} onChange={(e) => setPForm({ ...pForm, photo: e.target.value })} placeholder="https://…" /></div>
                <div><label>বিবরণ (ঐচ্ছিক — ডিটেইল পেজে দেখাবে)</label><textarea rows="2" value={pForm.description} onChange={(e) => setPForm({ ...pForm, description: e.target.value })} placeholder="যেমন: ভালো মানের মিনিকেট চাল, ১ কেজির প্যাক" /></div>
              </div>
              <div style={{ marginTop: 12 }} className="row">
                <button>{pForm._id ? 'সেভ করুন' : 'পণ্য যোগ করুন'}</button>
                {pForm._id && <button type="button" className="ghost" onClick={() => setPForm({ _id: '', name: '', category: '', price: '', unit: 'পিস', stock: '', photo: '', description: '' })}>বাতিল</button>}
              </div>
            </form>
          </div>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>পণ্যের তালিকা ({products.length}টি)</h3>
            {products.length === 0 && <p>এখনো কোনো পণ্য নেই — উপরের ফর্ম থেকে যোগ করুন।</p>}
            <table><thead><tr><th>পণ্য</th><th>দাম</th><th>স্টক</th><th></th></tr></thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id}>
                    <td><b>{p.name}</b><br /><span className="muted">{p.category?.name || ''}</span></td>
                    <td>{fmt(p.price)} / {p.unit}</td>
                    <td>{p.stock} {p.unit}</td>
                    <td>
                      <span className="row">
                        <button className="ghost" onClick={() => setPForm({ _id: p._id, name: p.name, category: p.category?._id || p.category, price: String(p.price), unit: p.unit, stock: String(p.stock), photo: p.photo || '', description: p.description || '' })}>এডিট</button>
                        <button className="danger" onClick={() => deleteProduct(p._id)}>ডিলিট</button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'categories' && can('products') && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>ক্যাটাগরি</h3>
          <form onSubmit={addCategory} className="row">
            <input style={{ flex: 1 }} value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="নতুন ক্যাটাগরির নাম (যেমন: চাল-ডাল)" required />
            <button>যোগ করুন</button>
          </form>
          {categories.length === 0 && <p>এখনো কোনো ক্যাটাগরি নেই।</p>}
          <ul>
            {categories.map((c) => (
              <li key={c._id} style={{ margin: '8px 0' }}>{c.name} <button className="danger" onClick={() => deleteCategory(c._id)}>ডিলিট</button></li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'shopinfo' && can('products') && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>দোকানের তথ্য</h3>
          <p className="muted">এই তথ্যগুলো দোকানের আলাদা পেজে (/shop) দেখাবে। ফাঁকা রাখলে সেখানে "এখনো যোগ করা হয়নি" দেখাবে।</p>
          <form onSubmit={submitShopInfo}>
            <label>দোকানের নাম</label>
            <input value={shopInfo.name || ''} onChange={(e) => setShopInfo({ ...shopInfo, name: e.target.value })} />
            <label>ঠিকানা / লোকেশন</label>
            <input value={shopInfo.address || ''} onChange={(e) => setShopInfo({ ...shopInfo, address: e.target.value })} placeholder="যেমন: বাজার রোড, …" />
            <label>ফোন / যোগাযোগ</label>
            <input value={shopInfo.phone || ''} onChange={(e) => setShopInfo({ ...shopInfo, phone: e.target.value })} placeholder="01XXXXXXXXX" />
            <label>খোলার সময়</label>
            <input value={shopInfo.hours || ''} onChange={(e) => setShopInfo({ ...shopInfo, hours: e.target.value })} placeholder="যেমন: প্রতিদিন সকাল ৮টা — রাত ১০টা" />
            <label>ডেলিভারি এলাকা</label>
            <input value={shopInfo.deliveryArea || ''} onChange={(e) => setShopInfo({ ...shopInfo, deliveryArea: e.target.value })} placeholder="যেমন: … এলাকার মধ্যে ডেলিভারি" />
            <div style={{ marginTop: 12 }}><button>সেভ করুন</button></div>
          </form>
        </div>
      )}

      {tab === 'reports' && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>বিক্রির রিপোর্ট</h3>
          <div className="tabs">
            {[7, 14, 30].map((d) => (
              <button key={d} className={reportDays === d ? '' : 'ghost'} onClick={() => { setReportDays(d); loadReport(d); }}>{d} দিন</button>
            ))}
          </div>
          {report && (
            <div>
              <p>মোট অর্ডার: <b>{report.totalOrders}</b> &nbsp; মোট বিক্রি: <b>{fmt(report.totalSales)}</b></p>
              <table><thead><tr><th>তারিখ</th><th>অর্ডার</th><th>বিক্রি</th></tr></thead>
                <tbody>
                  {report.byDay.map((r) => (
                    <tr key={r.date}><td>{r.date}</td><td>{r.orders}</td><td>{fmt(r.sales)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'admins' && admin.role === 'super' && (
        <div>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>নতুন অ্যাডমিন বানান</h3>
            <p className="muted">শুধু সুপার অ্যাডমিন (আপনি) এটা করতে পারবেন।</p>
            <form onSubmit={submitNewAdmin}>
              <div className="form-row">
                <div><label>নাম</label><input value={newAdmin.name} onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })} required /></div>
                <div><label>মোবাইল নম্বর</label><input value={newAdmin.phone} onChange={(e) => setNewAdmin({ ...newAdmin, phone: e.target.value })} placeholder="01XXXXXXXXX" required /></div>
                <div><label>পাসওয়ার্ড</label><input type="password" value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} required /></div>
                <div><label>রোল</label>
                  <select value={newAdmin.role} onChange={(e) => setNewAdmin({ ...newAdmin, role: e.target.value })}>
                    <option value="orders">শুধু অর্ডার</option>
                    <option value="products">শুধু পণ্য</option>
                    <option value="full">ফুল অ্যাডমিন</option>
                  </select>
                </div>
              </div>
              <div style={{ marginTop: 12 }}><button>অ্যাডমিন বানান</button></div>
            </form>
          </div>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>অ্যাডমিনদের তালিকা</h3>
            <table><thead><tr><th>নাম</th><th>ফোন</th><th>রোল</th><th></th></tr></thead>
              <tbody>
                {admins.map((a) => (
                  <tr key={a._id}>
                    <td>{a.name}</td><td>{a.phone}</td><td>{a.roleBn || ROLE_BN[a.role]}</td>
                    <td>{a.role !== 'super' && <button className="danger" onClick={() => removeAdmin(a._id, a.name)}>সরান</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
