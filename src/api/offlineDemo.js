import AsyncStorage from '@react-native-async-storage/async-storage';

// This local demo backend lets the installable app work without a server.
// All orders, reservations and accounts are sample data kept on this device.
// It does not place real restaurant orders or take real reservations.
const STORE = 'feastflow-android-demo-v1';
const AUTH = 'restaurant-app-token';
const CUSTOMER = { _id: 'demo-customer', name: 'Test Customer', email: 'customer@test.com', role: 'customer' };
const MANAGER = { _id: 'demo-manager', name: 'Restaurant Manager', email: 'manager@test.com', role: 'manager' };
const TABLES = [2, 2, 4, 4, 6, 8].map((seats, index) => ({ _id: 'demo-table-' + (index + 1), number: index + 1, seats }));
const FOOD = [
  ['Crispy Calamari','Tender squid rings with garlic aioli.',12.5,'Starters',true,true],
  ['Bruschetta Pomodoro','Grilled sourdough with tomatoes and basil.',9,'Starters',false,true],
  ['Truffle Mushroom Soup','Wild mushroom soup with truffle oil.',10.5,'Starters',false,false],
  ['Chicken Wings BBQ','Chicken wings with house barbecue glaze.',11,'Starters',false,true],
  ['Grilled Ribeye Steak','Ribeye with herb butter and potatoes.',28,'Mains',true,true],
  ['Smoked Salmon Tagliatelle','Tagliatelle with smoked salmon.',21.5,'Mains',false,true],
  ['Classic Smash Burger','Angus beef, cheddar, pickles, and relish.',16.5,'Mains',false,true],
  ['Pan-Seared Sea Bass','Sea bass with asparagus and lemon sauce.',24,'Mains',false,false],
  ['Molten Lava Cake','Warm chocolate cake with vanilla gelato.',9.5,'Desserts',true,true],
  ['Classic Italian Tiramisu','Espresso-soaked savoiardi and mascarpone.',8.5,'Desserts',false,true],
  ['New York Cheesecake','Baked cheesecake with berry compote.',9,'Desserts',false,true],
  ['Raspberry Sorbet Trio','Raspberry, mango and passion fruit sorbet.',7.5,'Desserts',false,false],
  ['Mint Lemon Mojito','Mint, lime, cane syrup and sparkling water.',6,'Drinks',false,true],
  ['Iced Caramel Macchiato','Cold brew with milk and caramel.',6.5,'Drinks',false,true],
  ['Fresh Mango Passion Cooler','Mango and passionfruit cooler.',7,'Drinks',false,true],
  ['Dragonfruit Sparkling Fizz','Dragonfruit with elderflower and tonic.',7.5,'Drinks',false,true]
];
const seed = () => ({
  users: [CUSTOMER, MANAGER],
  menu: FOOD.map(([name, description, price, category, isSpecial, isAvailable], i) => ({
    _id: 'demo-item-' + (i+1), name, description, price, category, isSpecial, isAvailable, image: ''
  })),
  tables: TABLES, orders: [], reservations: []
});
let cache;
async function data() {
  if (!cache) {
    const saved = await AsyncStorage.getItem(STORE);
    try { cache = saved ? JSON.parse(saved) : seed(); }
    catch (_) { cache = seed(); }
    if (!cache || !Array.isArray(cache.menu)) cache = seed();
  }
  return cache;
}
async function save(db) {
  cache = db;
  await AsyncStorage.setItem(STORE, JSON.stringify(db));
}
function clone(value) { return JSON.parse(JSON.stringify(value)); }
function fail(message) { throw new Error(message); }
function userFromToken(token, db) {
  if (!token || !token.startsWith('local-demo:')) return null;
  return db.users.find(u => u._id === token.slice('local-demo:'.length)) || null;
}
function id(prefix) { return prefix + '-' + String(Date.now()) + '-' + String(Math.floor(Math.random()*100000)); }
function getTable(db, tableId) { return db.tables.find(x => x._id === tableId); }
function enrichedOrder(db, order) {
  return { ...order, user: db.users.find(u => u._id === order.user), table: getTable(db, order.table) || null };
}
function enrichedReservation(db, booking) {
  return { ...booking, user: db.users.find(u => u._id === booking.user), table: getTable(db, booking.table) || null };
}
function parseParams(path) {
  const query = (path.split('?')[1] || '');
  const params = {};
  query.split('&').forEach(pair => {
    const [key, value] = pair.split('=');
    if (key) params[decodeURIComponent(key)] = decodeURIComponent((value || '').replace(/\\+/g,' '));
  });
  return params;
}
function availableTables(db, params) {
  const size = Number(params.partySize) || 1;
  if (!params.date || !params.timeSlot) return [];
  const blocked = db.reservations.filter(x =>
    x.date.slice(0,10) === params.date.slice(0,10) &&
    x.timeSlot === params.timeSlot &&
    (x.status === 'Pending' || x.status === 'Accepted')
  ).map(x => x.table);
  return db.tables.filter(x => x.seats >= size && !blocked.includes(x._id));
}
// Mimics the existing app's API response shapes without making network calls.
export async function demoRequest(path, options = {}) {
  const db = await data();
  const method = (options.method || 'GET').toUpperCase();
  const body = typeof options.body === 'string' ? JSON.parse(options.body) : (options.body || {});
  const clean = path.split('?')[0];
  const token = options.token || await AsyncStorage.getItem(AUTH);
  const activeUser = userFromToken(token, db);
  const manager = activeUser?.role === 'manager';

  if (clean === '/api/health') return { status: 'ok', mode: 'offline-demo' };
  if (clean === '/api/auth/login' && method === 'POST') {
    const target = db.users.find(x => x.email.toLowerCase() === String(body.email || '').toLowerCase());
    // Demo credentials exist solely for demonstrating app navigation.
    if (!target || (target._id === 'demo-manager' && body.password !== 'Pass1234') ||
      (target._id === 'demo-customer' && body.password !== 'Pass1234') ||
      (target._id.startsWith('local-user') && body.password !== 'Demo1234')) fail('Use the sample accounts shown on the login screen (password: Pass1234).');
    return { token: 'local-demo:' + target._id, user: clone(target) };
  }
  if (clean === '/api/auth/register' && method === 'POST') {
    if (!body.name || !body.email || !body.password) fail('Complete all account fields.');
    if (db.users.some(u => u.email.toLowerCase() === String(body.email).toLowerCase())) fail('This email already exists in this demo.');
    const newUser = { _id: id('local-user'), name: String(body.name), email: String(body.email), role: body.role === 'manager' ? 'manager' : 'customer' };
    db.users.push(newUser);
    await save(db);
    return { token: 'local-demo:' + newUser._id, user: clone(newUser) };
  }
  if (!activeUser && clean !== '/api/menu' && !clean.startsWith('/api/menu/')) fail('Sign in with a demo account first.');
  if (clean === '/api/auth/me') return clone(activeUser);

  if (clean === '/api/menu' && method === 'GET') {
    const q = parseParams(path);
    return clone(db.menu.filter(m => (!q.category || m.category === q.category) && (!q.search || m.name.toLowerCase().includes(q.search.toLowerCase()))).sort((a,b) => a.name.localeCompare(b.name)));
  }
  if (clean === '/api/menu' && method === 'POST') {
    if (!manager) fail('Manager account required.');
    const item = { _id: id('demo-item'), name: String(body.name || ''), description: String(body.description || ''), price: Number(body.price), category: body.category || 'Mains', image: '', isSpecial: !!body.isSpecial, isAvailable: body.isAvailable !== false };
    if (!item.name || !Number.isFinite(item.price) || item.price < 0) fail('Invalid menu item.');
    db.menu.push(item); await save(db); return clone(item);
  }
  if (clean.startsWith('/api/menu/')) {
    const item = db.menu.find(x => x._id === clean.split('/')[3]);
    if (!item) fail('Menu item not found.');
    if (method === 'GET') return clone(item);
    if (!manager) fail('Manager account required.');
    if (method === 'PUT') { Object.assign(item, body); await save(db); return clone(item); }
    if (method === 'DELETE') { db.menu = db.menu.filter(x => x._id !== item._id); await save(db); return { message: 'Menu item deleted' }; }
  }
  if (clean === '/api/tables') return clone(db.tables);
  if (clean === '/api/reservations/availability') return clone(availableTables(db, parseParams(path)));
  if (clean === '/api/reservations/my') return clone(db.reservations.filter(x => x.user === activeUser._id).map(x => enrichedReservation(db,x)));
  if (clean === '/api/reservations' && method === 'GET') {
    if (!manager) fail('Manager account required.');
    return clone(db.reservations.map(x => enrichedReservation(db,x)));
  }
  if (clean === '/api/reservations' && method === 'POST') {
    if (!getTable(db, body.table)) fail('Choose a table.');
    if (!availableTables(db, {date: body.date, timeSlot: body.timeSlot, partySize: body.partySize}).some(x => x._id === body.table)) fail('That table is not available.');
    const booking = { _id: id('demo-reservation'), user: activeUser._id, table: body.table, date: body.date, timeSlot: body.timeSlot, partySize: Number(body.partySize), phone: body.phone, status: 'Pending', createdAt: new Date().toISOString() };
    db.reservations.unshift(booking); await save(db); return clone(enrichedReservation(db,booking));
  }
  if (clean.startsWith('/api/reservations/') && method === 'PATCH') {
    const booking = db.reservations.find(x => x._id === clean.split('/')[3]);
    if (!booking) fail('Reservation not found.');
    if (!manager && (booking.user !== activeUser._id || body.status !== 'Cancelled')) fail('Not allowed.');
    if (manager && !['Accepted','Declined'].includes(body.status)) fail('Invalid status.');
    booking.status = body.status; await save(db); return clone(enrichedReservation(db,booking));
  }

  if (clean === '/api/orders/my') return clone(db.orders.filter(x => x.user === activeUser._id).map(x => enrichedOrder(db,x)));
  if (clean === '/api/orders' && method === 'GET') {
    if (!manager) fail('Manager account required.');
    return clone(db.orders.map(x => enrichedOrder(db,x)));
  }
  if (clean === '/api/orders' && method === 'POST') {
    if (!Array.isArray(body.items) || body.items.length === 0) fail('Add something to the cart.');
    const lines = body.items.map(x => {
      const item = db.menu.find(m => m._id === x.menuItem);
      if (!item || item.isAvailable === false || !Number.isInteger(x.quantity) || x.quantity < 1) fail('An item in your cart is unavailable.');
      return { menuItem:item._id, name:item.name, price:item.price, quantity:x.quantity, note:x.note || '' };
    });
    const subtotal = lines.reduce((n, x) => n + x.price*x.quantity, 0);
    const promo = String(body.promoCode || '').trim().toUpperCase();
    const discount = promo === 'FEAST20' ? 20 : promo === 'WELCOME10' ? 10 : 0;
    const order = { _id:id('demo-order'), user:activeUser._id, items:lines, type:body.type || 'Dine-in', table:body.table || null,
      pickupTime:body.pickupTime || null, promoCode:promo, discountPercent:discount, status:'Pending',
      total:Math.round((subtotal * 1.2 - subtotal * discount/100)*100)/100, createdAt:new Date().toISOString() };
    db.orders.unshift(order); await save(db); return clone(enrichedOrder(db,order));
  }
  if (clean.startsWith('/api/orders/') && clean.endsWith('/status') && method === 'PATCH') {
    const order = db.orders.find(x => x._id === clean.split('/')[3]);
    if (!order) fail('Order not found.');
    if (!manager && (order.user !== activeUser._id || body.status !== 'Cancelled')) fail('Not allowed.');
    if (manager && !['Preparing','Ready','Served','Cancelled'].includes(body.status)) fail('Invalid status.');
    order.status = body.status; await save(db); return clone(enrichedOrder(db,order));
  }
  fail('This demo operation is not available: ' + method + ' ' + clean);
}
