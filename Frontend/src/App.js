import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';

// The specific brand colors from your image
const BRAND_YELLOW = '#fdf033';
const BG_DARK = '#0d0d0d';
const CARD_BG = '#141414';
const GRID_PATTERN = 'linear-gradient(90deg, rgba(255,255,255,.03) 1px, transparent 1px), linear-gradient(rgba(255,255,255,.03) 1px, transparent 1px)';

function App() {
  const [view, setView] = useState('shop');
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [history, setHistory] = useState([]);
  const [adminOrders, setAdminOrders] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  
  const deliveryRef = useRef(null);

  // Checkout States
  const [checkoutStep, setCheckoutStep] = useState('cart'); 
  const [deliveryData, setDeliveryData] = useState({ address: '', notes: '', method: 'COD' });
  const [cardData, setCardData] = useState({ number: '', cvv: '', expiry: '' });
  const [deliveryFee, setDeliveryFee] = useState(0); 
  const [errors, setErrors] = useState({});

  // Promo State
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [discountAmount, setDiscountAmount] = useState(0);

  useEffect(() => {
    fetchProducts();
    fetchHistory(); 
    if (view === 'admin') fetchAdminOrders();
  }, [view]);

  const fetchProducts = () => axios.get('http://localhost:8080/api/products').then(res => setProducts(res.data));
  const fetchHistory = () => axios.get(`http://localhost:8080/api/orders/user/1`).then(res => setHistory(res.data));
  const fetchAdminOrders = () => axios.get('http://localhost:8080/api/orders/admin/all').then(res => setAdminOrders(res.data));

  // --- CART & STOCK LOGIC ---
  const addToCart = (product) => {
    if (product.stockQuantity <= 0) return;
    setProducts(prev => prev.map(p => p.id === product.id ? { ...p, stockQuantity: p.stockQuantity - 1 } : p));
    setCart(prev => {
      const existing = prev.find(i => i.id === product.id);
      if (existing) return prev.map(i => i.id === product.id ? { ...i, qty: i.qty + 1 } : i);
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const updateQty = (id, delta) => {
    const pInStore = products.find(p => p.id === id);
    if (delta > 0 && pInStore.stockQuantity <= 0) return;
    setCart(prev => prev.map(i => {
      if (i.id === id) {
        const newQty = i.qty + delta;
        if (newQty <= 0) return i;
        setProducts(pst => pst.map(p => p.id === id ? { ...p, stockQuantity: p.stockQuantity - delta } : p));
        return { ...i, qty: newQty };
      }
      return i;
    }));
  };

  const removeFromCart = (id) => {
    const item = cart.find(i => i.id === id);
    setProducts(prev => prev.map(p => p.id === id ? { ...p, stockQuantity: p.stockQuantity + item.qty } : p));
    setCart(prev => prev.filter(i => i.id !== id));
  };

  const applyPromo = () => {
    if (promoInput === 'HARDWARE10') {
      setDiscountAmount(subtotal * 0.1);
      setAppliedPromo('HARDWARE10 (10%)');
    } else if (promoInput === 'SAVE500') {
      setDiscountAmount(500);
      setAppliedPromo('SAVE500 (Rs. 500)');
    } else { alert("Invalid Promo Code"); }
  };

  const subtotal = cart.reduce((acc, i) => acc + (i.price * i.qty), 0);
  const totalAfterDiscount = subtotal - discountAmount;
  const grandTotal = totalAfterDiscount + deliveryFee;

  // --- VALIDATIONS ---
  const handleExpiryChange = (e) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.length >= 2) {
      let month = parseInt(val.substring(0, 2));
      if (month < 1 || month > 12) {
        alert("Invalid Month! Please enter 01 - 12");
        return;
      }
      val = val.substring(0, 2) + '/' + val.substring(2, 4);
    }
    setCardData({ ...cardData, expiry: val });
  };

  const isCardFormValid = () => {
    return cardData.number.length === 16 && cardData.cvv.length === 3 && cardData.expiry.length === 5;
  };

  // --- ORDER SUBMISSION ---
  const handleFinalSubmit = () => {
    const payload = {
      userId: 1, 
      address: deliveryData.address, 
      notes: deliveryData.notes,
      paymentMethod: deliveryData.method, 
      finalAmount: grandTotal, 
      promoCode: appliedPromo, 
      discountAmount: discountAmount,
      items: cart.map(i => ({ productId: i.id, quantity: i.qty, price: i.price }))
    };

    axios.post('http://localhost:8080/api/orders/checkout', payload).then(() => {
        alert("Success! Order placed and sent for Admin Approval.");
        setCart([]); setDiscountAmount(0); setAppliedPromo(null); setDeliveryFee(0);
        setCheckoutStep('cart'); setView('history'); fetchProducts();
    }).catch(err => alert("Error: " + (err.response?.data || "Server Connection Failed")));
  };

  const cancelOrder = (id) => {
    if(window.confirm("Are you sure you want to cancel this order?")) {
      axios.delete(`http://localhost:8080/api/orders/${id}`)
        .then(() => { fetchHistory(); fetchAdminOrders(); })
        .catch(err => alert("Error: " + err.message));
    }
  };

  const updateOrderStatus = (id, status) => {
    axios.patch(`http://localhost:8080/api/orders/admin/${id}/status`, { status })
      .then(() => fetchAdminOrders());
  };

  const downloadPDFReceipt = (order) => {
    const win = window.open('', '_blank');
    const calculatedSubtotal = order.finalAmount + order.discountAmount; 
    win.document.write(`
      <html>
        <body style="font-family: Arial; padding: 40px; line-height: 1.6; background: #fff; color: #000;">
          <h1 style="text-align: center; border-bottom: 4px solid ${BRAND_YELLOW}; padding-bottom: 10px;">ATHUKORALA TRADERS</h1>
          <h3>Transaction Receipt</h3>
          <p><b>Order ID:</b> #${order.orderId}</p>
          <p><b>Delivery Address:</b> ${order.address}</p>
          <p><b>Payment Method:</b> ${order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Online Card Payment'}</p>
          <hr/>
          <p>Subtotal: Rs. ${calculatedSubtotal.toFixed(2)}</p>
          ${order.promoCode ? `<p>Promotion: -Rs. ${order.discountAmount.toFixed(2)}</p>` : ''}
          <h2 style="color: #000;">Total Paid: Rs. ${order.finalAmount.toFixed(2)}</h2>
        </body>
      </html>
    `);
    win.document.close(); win.print();
  };

  const initPlaceOrder = () => {
    setDeliveryFee(Math.floor(Math.random() * (600 - 200 + 1)) + 200);
    setCheckoutStep('details');
    setTimeout(() => deliveryRef.current?.scrollIntoView({behavior:'smooth'}), 100);
  };

  return (
    <div style={styles.appContainer}>
      <header style={styles.header}>
        <div style={styles.logoSection} onClick={() => setView('shop')}>
            <span style={styles.gearIcon}>⚙</span>
            <div>
                <h2 style={styles.logoText}>ATHUKORALA TRADERS</h2>
                <small style={styles.subLogo}>SMART HARDWARE INVENTORY SYSTEM</small>
            </div>
        </div>
        <input placeholder="Search products..." style={styles.search} onChange={e => setSearchTerm(e.target.value)} />
        <nav style={styles.nav}>
          <button onClick={() => setView('shop')} style={view === 'shop' ? styles.navBtnActive : styles.navBtn}>SHOP</button>
          <button onClick={() => setView('history')} style={view === 'history' ? styles.navBtnActive : styles.navBtn}>TRACKING</button>
          <button onClick={() => setView('admin')} style={view === 'admin' ? styles.navBtnActive : styles.navBtn}>ADMIN</button>
        </nav>
      </header>

      {view === 'shop' && (
        <div style={styles.mainContent}>
          <div style={styles.shopGrid}>
            <div style={styles.productsArea}>
                {products.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase())).map(p => (
                <div key={p.id} style={styles.productCard}>
                    <span style={{...styles.badge, background: p.stockQuantity <= 0 ? '#ff4d4d' : '#2ecc71'}}>
                        {p.stockQuantity <= 0 ? 'OUT OF STOCK' : `${p.stockQuantity} IN STOCK`}
                    </span>
                    <div style={styles.imgContainer}>
                        <img src={p.imageUrl} style={styles.img} alt={p.name} />
                    </div>
                    <h4 style={styles.productName}>{p.name.toUpperCase()}</h4>
                    <p style={styles.productPrice}>Rs. {p.price.toLocaleString()}</p>
                    <button disabled={p.stockQuantity <= 0} onClick={() => addToCart(p)} style={styles.addBtn}>
                        {p.stockQuantity <= 0 ? 'UNAVAILABLE' : 'ADD TO CART'}
                    </button>
                </div>
                ))}
            </div>

            <div style={styles.sidebar}>
                <h3 style={styles.sidebarTitle}>YOUR CART</h3>
                <div style={styles.cartList}>
                    {cart.length === 0 && <p style={{color:'#666', textAlign:'center'}}>Cart is empty</p>}
                    {cart.map(i => (
                    <div key={i.id} style={styles.cartItem}>
                        <div style={{fontWeight:'bold', color:BRAND_YELLOW}}>{i.name}</div>
                        <div style={styles.cartControls}>
                            <div style={styles.qtyWrapper}>
                                <button onClick={() => updateQty(i.id, -1)} style={styles.qtyBtn}>-</button>
                                <span style={{margin:'0 10px'}}>{i.qty}</span>
                                <button onClick={() => updateQty(i.id, 1)} style={styles.qtyBtn}>+</button>
                            </div>
                            <button onClick={() => removeFromCart(i.id)} style={styles.removeBtn}>REMOVE</button>
                        </div>
                    </div>
                    ))}
                </div>
                
                <div style={styles.promoSection}>
                    <input placeholder="PROMO CODE" style={styles.promoInput} onChange={(e) => setPromoInput(e.target.value.toUpperCase())}/>
                    <button onClick={applyPromo} style={styles.promoBtn}>APPLY</button>
                </div>
                {appliedPromo && <p style={styles.promoLabel}>✓ {appliedPromo}</p>}

                <div style={styles.totalSection}>
                    <div style={styles.totalRow}><span>SUBTOTAL</span><span>Rs.{subtotal.toFixed(2)}</span></div>
                    {discountAmount > 0 && <div style={styles.totalRow}><span>DISCOUNT</span><span style={{color:'#ff4d4d'}}>-Rs.{discountAmount.toFixed(2)}</span></div>}
                    <button 
                        disabled={cart.length === 0}
                        style={{...styles.checkoutBtn, opacity: cart.length === 0 ? 0.3 : 1}} 
                        onClick={initPlaceOrder}
                    >
                        PROCEED TO CHECKOUT
                    </button>
                </div>
            </div>
          </div>

          <div ref={deliveryRef} style={{...styles.checkoutPanel, display: checkoutStep !== 'cart' ? 'block' : 'none'}}>
             {checkoutStep === 'details' && (
                <div style={styles.formContainer}>
                    <h2 style={styles.stepTitle}>01. DELIVERY DETAILS</h2>
                    <div style={styles.inputGroup}>
                        <label style={styles.label}>SHIPPING ADDRESS</label>
                        <input placeholder="Enter full address..." style={styles.darkInput} value={deliveryData.address} onChange={e => setDeliveryData({...deliveryData, address: e.target.value})} />
                    </div>
                    
                    <div style={styles.inputGroup}>
                        <label style={styles.label}>SPECIAL NOTES</label>
                        <textarea placeholder="e.g. Near the clock tower..." style={styles.darkTextarea} value={deliveryData.notes} onChange={e => setDeliveryData({...deliveryData, notes: e.target.value})} />
                    </div>
                    
                    <div style={styles.inputGroup}>
                        <label style={styles.label}>PAYMENT METHOD</label>
                        <select style={styles.darkInput} value={deliveryData.method} onChange={e => setDeliveryData({...deliveryData, method: e.target.value})}>
                            <option value="COD">CASH ON DELIVERY</option>
                            <option value="ONLINE">ONLINE CARD PAYMENT</option>
                        </select>
                    </div>
                    
                    <button disabled={!deliveryData.address} style={styles.brandBtn} onClick={() => setCheckoutStep('payment')}>CONTINUE</button>
                    <button style={styles.textBtn} onClick={() => setCheckoutStep('cart')}>← BACK TO SHOPPING</button>
                </div>
             )}

             {checkoutStep === 'payment' && (
                <div style={styles.formContainer}>
                    <h2 style={styles.stepTitle}>02. ORDER CONFIRMATION</h2>
                    <div style={styles.summaryCard}>
                        <div style={styles.totalRow}><span>ITEMS</span><span>Rs.{totalAfterDiscount.toFixed(2)}</span></div>
                        <div style={styles.totalRow}><span>DELIVERY</span><span>Rs.{deliveryFee.toFixed(2)}</span></div>
                        <div style={{...styles.totalRow, borderTop:'1px solid #333', marginTop:'10px', paddingTop:'10px'}}>
                            <span style={{fontWeight:'bold', color:BRAND_YELLOW}}>GRAND TOTAL</span>
                            <span style={{fontWeight:'bold', color:BRAND_YELLOW, fontSize:'20px'}}>Rs.{grandTotal.toFixed(2)}</span>
                        </div>
                    </div>
                    
                    {deliveryData.method === 'ONLINE' ? (
                    <div style={{marginTop:'25px'}}>
                        <label style={styles.label}>CARD INFORMATION</label>
                        <input placeholder="CARD NUMBER" style={styles.darkInput} value={cardData.number} onChange={e => setCardData({...cardData, number: e.target.value.replace(/\D/g,'').slice(0,16)})} />
                        <div style={{display:'flex', gap:'10px'}}>
                            <input placeholder="MM/YY" style={styles.darkInput} value={cardData.expiry} onChange={handleExpiryChange} />
                            <input placeholder="CVV" type="password" style={styles.darkInput} value={cardData.cvv} onChange={e => setCardData({...cardData, cvv: e.target.value.replace(/\D/g,'').slice(0,3)})} />
                        </div>
                    </div>
                    ) : (
                      <div style={styles.codAlert}>
                        <p style={{margin:0}}>PAYMENT OF <b>Rs.{grandTotal.toFixed(2)}</b> DUE ON DELIVERY</p>
                      </div>
                    )}
                    
                    <button 
                      disabled={deliveryData.method === 'ONLINE' && !isCardFormValid()}
                      style={styles.brandBtn} 
                      onClick={handleFinalSubmit}
                    >
                      {deliveryData.method === 'ONLINE' ? 'PAY & CONFIRM' : 'PLACE ORDER'}
                    </button>
                    <button style={styles.textBtn} onClick={() => setCheckoutStep('details')}>← EDIT DELIVERY INFO</button>
                </div>
             )}
          </div>
        </div>
      )}

      {view === 'history' && (
        <div style={styles.adminContainer}>
          <h2 style={styles.pageTitle}>ORDER HISTORY & TRACKING</h2>
          {history.length === 0 && <p style={{color:'#666'}}>No recent transactions.</p>}
          {history.map(o => (
            <div key={o.orderId} style={styles.orderStrip}>
                <div style={styles.stripLeft}>
                    <span style={styles.orderId}>ORDER #{o.orderId}</span>
                    <span style={styles.orderStatusBadge}>{o.orderStatus}</span>
                </div>
                <div style={styles.stripRight}>
                    <span style={{marginRight:'20px'}}>Rs.{o.finalAmount.toFixed(2)}</span>
                    <button onClick={()=>downloadPDFReceipt(o)} style={styles.actionBtn}>RECEIPT</button>
                    {o.orderStatus === 'PENDING' && <button onClick={()=>cancelOrder(o.orderId)} style={styles.cancelBtn}>CANCEL</button>}
                </div>
            </div>
          ))}
        </div>
      )}

      {view === 'admin' && (
        <div style={styles.adminContainer}>
          <h2 style={styles.pageTitle}>SYSTEM ADMINISTRATION</h2>
          <table style={styles.table}>
            <thead><tr><th style={styles.th}>ID</th><th style={styles.th}>ADDRESS</th><th style={styles.th}>TOTAL</th><th style={styles.th}>STATUS</th><th style={styles.th}>ACTIONS</th></tr></thead>
            <tbody>
              {adminOrders.map(o => (
                <tr key={o.orderId} style={styles.tr}>
                  <td style={styles.td}>#{o.orderId}</td>
                  <td style={styles.td}>{o.address}</td>
                  <td style={styles.td}>Rs.{o.finalAmount.toFixed(2)}</td>
                  <td style={styles.td}><span style={{color: BRAND_YELLOW}}>{o.orderStatus}</span></td>
                  <td style={styles.td}>
                    {o.orderStatus === 'PENDING' && (
                        <>
                            <button style={styles.approveBtn} onClick={() => updateOrderStatus(o.orderId, 'APPROVED')}>APPROVE</button>
                            <button style={styles.rejectBtn} onClick={() => updateOrderStatus(o.orderId, 'REJECT')}>REJECT</button>
                        </>
                    )}
                    {o.orderStatus === 'CONFIRMED' && <button style={styles.approveBtn} onClick={() => updateOrderStatus(o.orderId, 'DELIVERED')}>MARK DELIVERED</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const styles = {
  appContainer: { background: BG_DARK, color: '#fff', minHeight: '100vh', fontFamily: '"Inter", sans-serif', backgroundImage: GRID_PATTERN, backgroundSize: '40px 40px' },
  header: { display:'flex', justifyContent:'space-between', padding:'20px 40px', background: 'rgba(13,13,13,0.95)', borderBottom: `1px solid ${BRAND_YELLOW}`, alignItems:'center', position:'sticky', top:0, zIndex:100, backdropFilter:'blur(10px)' },
  logoSection: { display:'flex', alignItems:'center', gap:'15px', cursor:'pointer' },
  gearIcon: { fontSize:'30px', color: BRAND_YELLOW },
  logoText: { margin:0, fontSize:'20px', letterSpacing:'1px', color: BRAND_YELLOW },
  subLogo: { color:'#666', fontSize:'10px', letterSpacing:'1px' },
  search: { background:'#1a1a1a', border:'1px solid #333', color:'#fff', padding:'10px 20px', borderRadius:'4px', width:'25%' },
  nav: { display:'flex', gap:'5px' },
  navBtn: { background:'transparent', border:'none', color:'#888', fontWeight:'bold', cursor:'pointer', padding:'10px 15px', fontSize:'12px', transition:'0.3s' },
  navBtnActive: { background: BRAND_YELLOW, border:'none', color:'#000', fontWeight:'bold', cursor:'pointer', padding:'10px 15px', fontSize:'12px', borderRadius:'4px' },
  mainContent: { padding:'30px 40px' },
  shopGrid: { display:'flex', gap:'30px' },
  productsArea: { flex:3, display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(240px, 1fr))', gap:'25px' },
  productCard: { background: CARD_BG, padding:'20px', borderRadius:'8px', border:'1px solid #222', transition:'0.3s', position:'relative' },
  imgContainer: { background:'#fff', padding:'15px', borderRadius:'4px', marginBottom:'15px' },
  img: { width:'100%', height:'140px', objectFit:'contain' },
  productName: { margin:'10px 0 5px 0', fontSize:'14px', letterSpacing:'0.5px' },
  productPrice: { color: BRAND_YELLOW, fontSize:'18px', fontWeight:'bold', margin:'0 0 15px 0' },
  addBtn: { background:'transparent', border:`1px solid ${BRAND_YELLOW}`, color:BRAND_YELLOW, width:'100%', padding:'10px', fontWeight:'bold', cursor:'pointer', borderRadius:'4px', transition:'0.3s' },
  sidebar: { flex:1, background: '#111', padding:'25px', borderRadius:'8px', border:`1px solid #333`, height:'fit-content' },
  sidebarTitle: { borderBottom:`1px solid ${BRAND_YELLOW}`, paddingBottom:'15px', margin:'0 0 20px 0', fontSize:'16px' },
  cartItem: { padding:'15px 0', borderBottom:'1px solid #222' },
  cartControls: { display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:'10px' },
  qtyWrapper: { display:'flex', alignItems:'center', background:'#000', padding:'5px 10px', borderRadius:'4px', border:'1px solid #333' },
  qtyBtn: { background:'none', border:'none', color:BRAND_YELLOW, cursor:'pointer', fontSize:'16px' },
  removeBtn: { background:'none', border:'none', color:'#ff4d4d', fontSize:'10px', cursor:'pointer', fontWeight:'bold' },
  totalSection: { marginTop:'25px' },
  totalRow: { display:'flex', justifyContent:'space-between', marginBottom:'10px', fontSize:'13px' },
  checkoutBtn: { background: BRAND_YELLOW, color:'#000', width:'100%', padding:'15px', fontWeight:'900', border:'none', borderRadius:'4px', cursor:'pointer', marginTop:'10px' },
  promoSection: { display:'flex', gap:'5px', marginTop:'20px' },
  promoInput: { flex:1, background:'#000', border:'1px solid #333', color:'#fff', padding:'8px', fontSize:'12px' },
  promoBtn: { background:'#333', color:'#fff', border:'none', padding:'0 15px', cursor:'pointer' },
  promoLabel: { color:'#2ecc71', fontSize:'11px', marginTop:'5px' },
  checkoutPanel: { marginTop: '40px', background: CARD_BG, padding: '40px', borderRadius: '12px', border: `1px solid ${BRAND_YELLOW}`, maxWidth:'800px', margin:'40px auto' },
  formContainer: { maxWidth:'500px', margin:'0 auto' },
  stepTitle: { textAlign:'center', color: BRAND_YELLOW, fontSize:'24px', marginBottom:'30px' },
  inputGroup: { marginBottom:'20px' },
  label: { display:'block', fontSize:'11px', color:'#888', marginBottom:'8px', letterSpacing:'1px' },
  darkInput: { width:'100%', padding:'12px', background:'#000', border:'1px solid #333', color:'#fff', borderRadius:'4px' },
  darkTextarea: { width:'100%', padding:'12px', background:'#000', border:'1px solid #333', color:'#fff', borderRadius:'4px', height:'80px' },
  brandBtn: { background: BRAND_YELLOW, color:'#000', width:'100%', padding:'15px', fontWeight:'bold', border:'none', cursor:'pointer', borderRadius:'4px', marginTop:'10px' },
  textBtn: { background:'none', border:'none', color:'#666', width:'100%', marginTop:'15px', cursor:'pointer', fontSize:'12px' },
  summaryCard: { background:'#000', padding:'20px', borderRadius:'8px', border:'1px solid #222' },
  codAlert: { padding:'20px', border:`1px dashed ${BRAND_YELLOW}`, borderRadius:'8px', textAlign:'center', color:BRAND_YELLOW, background:'rgba(253,240,51,0.05)' },
  adminContainer: { padding:'40px', maxWidth:'1000px', margin:'0 auto' },
  pageTitle: { color: BRAND_YELLOW, fontSize:'24px', marginBottom:'30px', borderLeft:`4px solid ${BRAND_YELLOW}`, paddingLeft:'15px' },
  orderStrip: { background: CARD_BG, padding:'20px', marginBottom:'15px', borderRadius:'8px', border:'1px solid #222', display:'flex', justifyContent:'space-between', alignItems:'center' },
  stripLeft: { display:'flex', flexDirection:'column', gap:'5px' },
  orderId: { fontWeight:'bold', fontSize:'16px' },
  orderStatusBadge: { fontSize:'10px', color: BRAND_YELLOW, letterSpacing:'1px' },
  actionBtn: { background:'#333', color:'#fff', border:'none', padding:'8px 15px', borderRadius:'4px', cursor:'pointer', fontSize:'11px' },
  cancelBtn: { background:'#ff4d4d', color:'#fff', border:'none', padding:'8px 15px', borderRadius:'4px', marginLeft:'10px', cursor:'pointer', fontSize:'11px' },
  table: { width:'100%', borderCollapse:'collapse' },
  th: { textAlign:'left', padding:'15px', borderBottom:'2px solid #333', color:'#888', fontSize:'12px' },
  td: { padding:'15px', borderBottom:'1px solid #222', fontSize:'14px' },
  approveBtn: { background:'#2ecc71', color:'#fff', border:'none', padding:'6px 12px', borderRadius:'4px', marginRight:'5px', cursor:'pointer', fontSize:'11px' },
  rejectBtn: { background:'#ff4d4d', color:'#fff', border:'none', padding:'6px 12px', borderRadius:'4px', cursor:'pointer', fontSize:'11px' },
  badge: { position:'absolute', top:'10px', left:'10px', fontSize:'9px', padding:'4px 8px', borderRadius:'2px', color:'#fff', fontWeight:'bold' }
};

export default App;