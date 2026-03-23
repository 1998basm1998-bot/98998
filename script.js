const screens = [...document.querySelectorAll('.screen')];
const bottomNav = document.getElementById('bottomNav');
const toast = document.getElementById('toast');
const modalBackdrop = document.getElementById('modalBackdrop');
const storageKey = 'sarfi-demo-state-v1';

const defaultState = {
  user: null,
  balanceVisible: true,
  transactions: [
    { id: 1, type: 'income', title: 'إيداع أولي', amount: 350000, date: '2026-03-20', note: 'رصيد افتتاحي' },
    { id: 2, type: 'expense', title: 'تحويل إلى أحمد', amount: 45000, date: '2026-03-21', note: 'قسط أسبوعي' },
    { id: 3, type: 'expense', title: 'شراء إنترنت', amount: 12000, date: '2026-03-22', note: 'اشتراك شهري' },
    { id: 4, type: 'income', title: 'تحويل وارد', amount: 85000, date: '2026-03-22', note: 'استلام من صديق' }
  ],
  activeFilter: 'all'
};

let state = loadState();
let activeScreen = 'splash';

function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey));
    if (!parsed) return structuredClone(defaultState);
    return {
      ...structuredClone(defaultState),
      ...parsed,
      transactions: parsed.transactions?.length ? parsed.transactions : structuredClone(defaultState.transactions)
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
}

function formatCurrency(value) {
  return new Intl.NumberFormat('ar-IQ').format(value) + ' د.ع';
}

function initials(name = 'صرفلي') {
  return name.trim().slice(0, 1);
}

function computeBalance() {
  return state.transactions.reduce((sum, item) => sum + (item.type === 'income' ? item.amount : -item.amount), 0);
}

function monthlyTotals() {
  return state.transactions.reduce((acc, item) => {
    if (item.type === 'income') acc.income += item.amount;
    else acc.expense += item.amount;
    return acc;
  }, { income: 0, expense: 0 });
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2400);
}

function showScreen(name) {
  activeScreen = name;
  screens.forEach(screen => screen.classList.toggle('active', screen.dataset.screen === name));
  const authMode = ['dashboard', 'transfer', 'cards', 'transactions', 'profile'].includes(name);
  bottomNav.classList.toggle('hidden', !authMode);
  [...bottomNav.querySelectorAll('.nav-item')].forEach(btn => {
    btn.classList.toggle('active', btn.dataset.go === name || (name === 'cards' && btn.dataset.go === 'dashboard'));
  });
  if (name === 'profile') fillProfileForm();
  render();
}

function renderTransactions(listEl, items) {
  listEl.innerHTML = '';
  if (!items.length) {
    listEl.innerHTML = '<li class="transaction-item"><div class="transaction-meta"><strong>لا توجد حركات حالياً</strong><span>أضف رصيدًا أو نفّذ تحويلًا لتظهر العمليات هنا.</span></div></li>';
    return;
  }
  items.forEach(item => {
    const li = document.createElement('li');
    li.className = 'transaction-item';
    li.innerHTML = `
      <div class="transaction-meta">
        <strong>${item.title}</strong>
        <span>${formatDate(item.date)}${item.note ? ' • ' + item.note : ''}</span>
      </div>
      <div class="amount ${item.type}">${item.type === 'income' ? '+' : '-'} ${formatCurrency(item.amount)}</div>
    `;
    listEl.appendChild(li);
  });
}

function formatDate(date) {
  return new Intl.DateTimeFormat('ar-IQ', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(date));
}

function render() {
  const balance = computeBalance();
  const totals = monthlyTotals();
  const userName = state.user?.name || 'مستخدم صرفلي';

  document.getElementById('welcomeName').textContent = userName;
  document.getElementById('profileInitials').textContent = initials(userName);
  document.getElementById('cardHolder').textContent = userName.toUpperCase();
  document.getElementById('balanceValue').textContent = state.balanceVisible ? formatCurrency(balance) : '••••••';
  document.getElementById('incomeValue').textContent = formatCurrency(totals.income);
  document.getElementById('expenseValue').textContent = formatCurrency(totals.expense);
  renderTransactions(document.getElementById('recentTransactions'), [...state.transactions].slice(0, 4));

  const filter = state.activeFilter;
  const filtered = filter === 'all' ? state.transactions : state.transactions.filter(item => item.type === filter);
  renderTransactions(document.getElementById('allTransactions'), filtered);

  document.querySelectorAll('.tab').forEach(tab => tab.classList.toggle('active', tab.dataset.filter === filter));
}

function fillProfileForm() {
  const form = document.getElementById('profileForm');
  const user = state.user || { name: '', phone: '', email: '' };
  form.elements['name'].value = user.name || '';
  form.elements['phone'].value = user.phone || '';
  form.elements['email'].value = user.email || '';
}

function requireAuth(target) {
  if (!state.user) {
    showToast('أنشئ حسابًا أو سجّل الدخول أولاً.');
    showScreen('login');
    return false;
  }
  showScreen(target);
  return true;
}

function addTransaction(entry) {
  state.transactions.unshift({
    id: Date.now(),
    date: new Date().toISOString(),
    ...entry
  });
  saveState();
  render();
}

function validatePassword(password) {
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(password);
}

function seedDemoUser() {
  state.user = {
    name: 'محمد أحمد',
    phone: '07700000000',
    email: 'demo@sarfi.app',
    password: 'Demo@123'
  };
  saveState();
}

setTimeout(() => {
  showScreen(state.user ? 'dashboard' : 'welcome');
}, 1300);


document.querySelectorAll('[data-go]').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.go;
    const needsAuth = ['dashboard', 'transfer', 'cards', 'transactions', 'profile'].includes(target);
    if (needsAuth) return requireAuth(target);
    showScreen(target);
  });
});

document.querySelectorAll('[data-modal="addMoney"]').forEach(btn => {
  btn.addEventListener('click', () => {
    if (!state.user) return requireAuth('login');
    modalBackdrop.classList.remove('hidden');
  });
});

document.getElementById('closeModal').addEventListener('click', () => modalBackdrop.classList.add('hidden'));
modalBackdrop.addEventListener('click', event => {
  if (event.target === modalBackdrop) modalBackdrop.classList.add('hidden');
});

document.getElementById('toggleBalance').addEventListener('click', () => {
  state.balanceVisible = !state.balanceVisible;
  saveState();
  render();
});

document.getElementById('fillDemo').addEventListener('click', () => {
  seedDemoUser();
  document.querySelector('#loginForm [name="email"]').value = 'demo@sarfi.app';
  document.querySelector('#loginForm [name="password"]').value = 'Demo@123';
  showToast('تم ملء بيانات الحساب التجريبي.');
});

document.getElementById('signupPassword').addEventListener('input', event => {
  const hint = document.getElementById('passwordHint');
  if (!event.target.value) {
    hint.textContent = 'يجب أن تحتوي على حرف كبير وصغير ورقم ورمز.';
    hint.style.color = '';
    return;
  }
  if (validatePassword(event.target.value)) {
    hint.textContent = 'كلمة المرور قوية ومناسبة.';
    hint.style.color = '#138a5a';
  } else {
    hint.textContent = 'كلمة المرور ما زالت غير مكتملة.';
    hint.style.color = '#d94f5c';
  }
});

document.getElementById('signupForm').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form).entries());
  if (!validatePassword(data.password)) {
    showToast('كلمة المرور يجب أن تكون 8 أحرف وتتضمن كبير وصغير ورقم ورمز.');
    return;
  }
  state.user = data;
  saveState();
  fillProfileForm();
  showToast('تم إنشاء الحساب بنجاح.');
  showScreen('dashboard');
});

document.getElementById('loginForm').addEventListener('submit', event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget).entries());
  const user = state.user;
  if (!user) {
    showToast('لا يوجد حساب محفوظ. أنشئ حساباً أولاً أو استخدم الحساب التجريبي.');
    return;
  }
  if (data.email !== user.email || data.password !== user.password) {
    showToast('البريد أو كلمة المرور غير صحيحة.');
    return;
  }
  showToast('أهلاً بعودتك.');
  showScreen('dashboard');
});

document.getElementById('forgotForm').addEventListener('submit', event => {
  event.preventDefault();
  showToast('تم إرسال رابط الاستعادة بشكل تجريبي.');
  showScreen('login');
});

document.getElementById('depositForm').addEventListener('submit', event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget).entries());
  addTransaction({
    type: 'income',
    title: data.source,
    amount: Number(data.amount),
    note: 'إضافة رصيد'
  });
  event.currentTarget.reset();
  modalBackdrop.classList.add('hidden');
  showToast('تمت إضافة الرصيد بنجاح.');
});

document.getElementById('transferForm').addEventListener('submit', event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget).entries());
  const amount = Number(data.amount);
  if (amount > computeBalance()) {
    showToast('الرصيد غير كافٍ لإتمام العملية.');
    return;
  }
  addTransaction({
    type: 'expense',
    title: `تحويل إلى ${data.recipient}`,
    amount,
    note: data.note || data.account
  });
  event.currentTarget.reset();
  showToast('تم تنفيذ التحويل بنجاح.');
  showScreen('transactions');
});

document.getElementById('profileForm').addEventListener('submit', event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget).entries());
  state.user = { ...state.user, ...data };
  saveState();
  render();
  showToast('تم حفظ التعديلات.');
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  state.user = null;
  saveState();
  showToast('تم تسجيل الخروج.');
  showScreen('welcome');
});

document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    state.activeFilter = tab.dataset.filter;
    saveState();
    render();
  });
});

render();
