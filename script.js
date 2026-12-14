function showToast(msg) {
  const t = document.getElementById('toast');
  document.getElementById('toastText').textContent = msg;
  t.classList.add('show');
  clearTimeout(window.__tt);
  window.__tt = setTimeout(() => t.classList.remove('show'), 2200);
}
function fmt(n) { return Math.round(n).toLocaleString('en-US') + ' ₸'; }

function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const el = document.getElementById('page-' + name);
  if (el) el.classList.add('active');
  document.querySelectorAll('nav a').forEach(a => {
    a.classList.toggle('active', a.dataset.page === name);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ----- storage -----
const LS_USERS = 'kaspi_users';
const LS_SESSION = 'kaspi_session';

function getUsers() {
  try { return JSON.parse(localStorage.getItem(LS_USERS)) || {}; }
  catch { return {}; }
}
function saveUsers(users) { localStorage.setItem(LS_USERS, JSON.stringify(users)); }
function getSession() { return localStorage.getItem(LS_SESSION); }
function setSession(email) {
  if (email) localStorage.setItem(LS_SESSION, email);
  else localStorage.removeItem(LS_SESSION);
}
function currentUser() {
  const email = getSession();
  if (!email) return null;
  const users = getUsers();
  return users[email] ? { email, ...users[email] } : null;
}
function userKey(email, field) { return 'kaspi_' + field + '_' + email; }

let balance = 1250000;
let transactions = [];

function loadUserData() {
  const user = currentUser();
  if (!user) { balance = 1250000; transactions = []; return; }
  const balRaw = localStorage.getItem(userKey(user.email, 'balance'));
  const txRaw = localStorage.getItem(userKey(user.email, 'tx'));
  balance = balRaw !== null ? +balRaw : 1250000;
  transactions = txRaw ? JSON.parse(txRaw) : [];
}
function saveUserData() {
  const user = currentUser();
  if (!user) return;
  localStorage.setItem(userKey(user.email, 'balance'), String(balance));
  localStorage.setItem(userKey(user.email, 'tx'), JSON.stringify(transactions));
}
function updateBalance() {
  const el = document.getElementById('balance');
  if (el) el.textContent = fmt(balance);
}
function renderTx() {
  const html = transactions.length === 0
    ? '<div class="empty">No operations yet</div>'
    : transactions.map(tx => `
      <div class="tx">
        <div class="tx-left">
          <div class="tx-avatar">${(tx.name || '?').charAt(0).toUpperCase()}</div>
          <div>
            <div class="tx-name">${tx.name}</div>
            <div class="tx-sub">${tx.method} · ${tx.time}</div>
          </div>
        </div>
        <div class="tx-amount">− ${fmt(tx.amount)}</div>
      </div>`).join('');
  const a = document.getElementById('txList');
  const b = document.getElementById('txListPage');
  if (a) a.innerHTML = html;
  if (b) b.innerHTML = html;
}
function refreshFromStorage() {
  loadUserData();
  updateBalance();
  renderTx();
}

// ----- auth -----
let authMode = 'login';

function openAuth(mode) {
  authMode = mode || 'login';
  switchAuth(authMode);
  document.getElementById('authModal').classList.add('open');
}
function closeAuth() {
  document.getElementById('authModal').classList.remove('open');
}
function switchAuth(mode) {
  authMode = mode;
  const isReg = mode === 'register';
  document.getElementById('authTitle').textContent = isReg ? 'Create account' : 'Welcome back';
  document.getElementById('authHint').textContent = isReg ? 'Register to open your account' : 'Log in to your account';
  document.getElementById('nameField').style.display = isReg ? 'block' : 'none';
  document.getElementById('tabLogin').classList.toggle('active', !isReg);
  document.getElementById('tabRegister').classList.toggle('active', isReg);
  document.getElementById('authSubmit').textContent = isReg ? 'Register' : 'Log in';
}
function submitAuth() {
  const email = document.getElementById('authEmail').value.trim().toLowerCase();
  const pass = document.getElementById('authPass').value;
  const name = document.getElementById('authName').value.trim();
  if (!email || !pass) { showToast('Please fill all fields'); return; }
  const users = getUsers();

  if (authMode === 'register') {
    if (!name) { showToast('Enter your name'); return; }
    if (users[email]) { showToast('This email is already registered'); return; }
    users[email] = { email, pass, name };
    saveUsers(users);
    setSession(email);
    showToast('Registered successfully');
  } else {
    if (!users[email] || users[email].pass !== pass) {
      showToast('Invalid email or password');
      return;
    }
    setSession(email);
    showToast('Logged in');
  }
  closeAuth();
  updateAuthUI();
  refreshFromStorage();
}
function logout() {
  setSession(null);
  updateAuthUI();
  refreshFromStorage();
  showToast('Logged out');
}
function updateAuthUI() {
  const area = document.getElementById('authArea');
  const user = currentUser();
  if (!area) return;
  if (user) {
    area.innerHTML = `
      <div class="profile-chip">
        <div class="av">${user.name.charAt(0).toUpperCase()}</div>
        <span>${user.name}</span>
      </div>
      <button class="btn-login" onclick="logout()">Log out</button>
    `;
    const ch = document.getElementById('cardHolder');
    if (ch) ch.textContent = user.name.toUpperCase();
  } else {
    area.innerHTML = `
      <button class="btn-login" onclick="openAuth('login')">Log in</button>
      <button class="btn-primary" onclick="openAuth('register')">Open account</button>
    `;
    const ch = document.getElementById('cardHolder');
    if (ch) ch.textContent = 'SNOLY 007';
  }
}

// ----- transfer mask -----
function updateMask() {
  const method = document.getElementById('method').value;
  const input = document.getElementById('recipient');
  const label = document.getElementById('recipientLabel');
  if (method === 'phone') {
    label.textContent = 'Recipient phone';
    input.placeholder = '(777) 123-45-67';
  } else {
    label.textContent = 'Recipient card';
    input.placeholder = '4400-1234-5678-9012';
  }
  input.value = '';
}
function applyMask(el) {
  const method = document.getElementById('method').value;
  let v = el.value.replace(/\D/g, '');
  if (method === 'phone') {
    v = v.substring(0, 10);
    let res = '';
    if (v.length > 0) res += '(' + v.substring(0, 3);
    if (v.length >= 4) res += ') ' + v.substring(3, 6);
    if (v.length >= 7) res += '-' + v.substring(6, 8);
    if (v.length >= 9) res += '-' + v.substring(8, 10);
    el.value = res;
  } else {
    v = v.substring(0, 16);
    el.value = v.replace(/(\d{4})(?=\d)/g, '$1-');
  }
}
function sendMoney() {
  const method = document.getElementById('method').value;
  const name = document.getElementById('recipient').value.trim();
  const amount = +document.getElementById('amount').value;
  const methodLabel = method === 'phone' ? 'Phone' : 'Card';

  if (!name) { showToast('Enter recipient'); return; }
  if (!amount || amount <= 0) { showToast('Enter valid amount'); return; }
  if (amount > balance) { showToast('Not enough money'); return; }

  balance -= amount;
  transactions.unshift({
    name,
    amount,
    method: methodLabel,
    time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  });
  saveUserData();
  updateBalance();
  renderTx();
  document.getElementById('recipient').value = '';
  document.getElementById('amount').value = '';
  showToast('Transfer sent');
}

// ----- payments -----
let currentPay = null;

function openPay(title, targetLabel, placeholder) {
  currentPay = { title, targetLabel, placeholder };
  document.getElementById('payTitle').textContent = title + ' payment';
  document.getElementById('payHint').textContent = 'Pay for ' + title.toLowerCase();
  document.getElementById('payTargetLabel').textContent = targetLabel;
  const inp = document.getElementById('payTarget');
  inp.value = '';
  inp.placeholder = placeholder;
  document.getElementById('payAmount').value = '';
  document.getElementById('payModal').classList.add('open');
}
function closePay() {
  document.getElementById('payModal').classList.remove('open');
}
function setPayAmount(v) {
  document.getElementById('payAmount').value = v;
}
function submitPayment() {
  const target = document.getElementById('payTarget').value.trim();
  const amount = +document.getElementById('payAmount').value;

  if (!target) { showToast('Enter account or phone'); return; }
  if (!amount || amount <= 0) { showToast('Enter valid amount'); return; }
  if (amount > balance) { showToast('Not enough money'); return; }

  balance -= amount;
  transactions.unshift({
    name: currentPay ? currentPay.title : 'Payment',
    amount,
    method: 'Payment',
    time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  });
  saveUserData();
  updateBalance();
  renderTx();
  closePay();
  showToast('Payment successful');
}

// ----- loan & converter -----
function calcLoan() {
  const P = +document.getElementById('loanAmt').value;
  const n = +document.getElementById('loanTerm').value;
  const r = (+document.getElementById('loanRate').value) / 100 / 12;
  document.getElementById('amtVal').textContent = fmt(P);
  document.getElementById('termVal').textContent = n + ' months';
  document.getElementById('rateVal').textContent = (+document.getElementById('loanRate').value) + '%';
  const m = r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n));
  document.getElementById('monthly').textContent = fmt(m);
  document.getElementById('totalPay').textContent = 'Total payout: ' + fmt(m * n);
}

const rates = { KZT: 1, USD: 0.0021, EUR: 0.0019, RUB: 0.19 };
const symbols = { KZT: '₸', USD: '$', EUR: '€', RUB: '₽' };
function convert() {
  const amount = +document.getElementById('convAmt').value || 0;
  const from = document.getElementById('convFrom').value;
  const to = document.getElementById('convTo').value;
  const inKzt = amount / rates[from];
  const result = inKzt * rates[to];
  document.getElementById('convResult').innerHTML =
    `${result.toFixed(2)} ${symbols[to]}<small>${amount} ${symbols[from]} → ${symbols[to]}</small>`;
}

// init
updateAuthUI();
refreshFromStorage();
calcLoan();
convert();

