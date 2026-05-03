// ==================== STATE MANAGEMENT & AUTH ====================
let currentUser = null;
let appData = { incomes: [], expenses: [], goals: [], bills: [] };

document.addEventListener('DOMContentLoaded', () => {
    checkAuthStatus();
    document.getElementById('current-date').innerText = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
});

// Switch between Login and Register Views
function toggleAuth(view) {
    document.getElementById('form-login').classList.remove('active');
    document.getElementById('form-register').classList.remove('active');
    document.getElementById('login-error').innerText = '';
    document.getElementById('reg-error').innerText = '';

    if (view === 'login') {
        document.getElementById('form-login').classList.add('active');
        document.getElementById('auth-subtitle').innerText = "Welcome back! Please login to your account.";
    } else {
        document.getElementById('form-register').classList.add('active');
        document.getElementById('auth-subtitle').innerText = "Create an account to start managing your wealth.";
    }
}

// Handle Registration
document.getElementById('form-register').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = document.getElementById('reg-username').value.trim();
    const pass = document.getElementById('reg-password').value.trim();
    
    let users = JSON.parse(localStorage.getItem('cw_users')) || {};
    
    if (users[user]) {
        document.getElementById('reg-error').innerText = "Username already exists!";
        return;
    }

    users[user] = { password: pass, data: { incomes: [], expenses: [], goals: [], bills: [] } };
    localStorage.setItem('cw_users', JSON.stringify(users));
    
    alert("Account created successfully! Please login.");
    toggleAuth('login');
});

// Handle Login
document.getElementById('form-login').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = document.getElementById('login-username').value.trim();
    const pass = document.getElementById('login-password').value.trim();
    
    let users = JSON.parse(localStorage.getItem('cw_users')) || {};

    if (users[user] && users[user].password === pass) {
        localStorage.setItem('cw_current_user', user);
        loginUser(user, users[user].data);
    } else {
        document.getElementById('login-error').innerText = "Invalid username or password!";
    }
});

// Check if user is already logged in on page load
function checkAuthStatus() {
    const savedUser = localStorage.getItem('cw_current_user');
    if (savedUser) {
        let users = JSON.parse(localStorage.getItem('cw_users')) || {};
        loginUser(savedUser, users[savedUser].data);
    }
}

function loginUser(username, data) {
    currentUser = username;
    appData = data;
    
    document.getElementById('auth-container').classList.remove('active');
    document.getElementById('auth-container').classList.add('hidden');
    document.getElementById('app-wrapper').classList.remove('hidden');
    document.getElementById('display-username').innerText = username;
    
    updateDashboard();
}

function logoutUser() {
    localStorage.removeItem('cw_current_user');
    currentUser = null;
    appData = { incomes: [], expenses: [], goals: [], bills: [] };
    
    document.getElementById('app-wrapper').classList.add('hidden');
    document.getElementById('auth-container').classList.remove('hidden');
    document.getElementById('auth-container').classList.add('active');
    document.getElementById('form-login').reset();
}

function saveData() {
    if (!currentUser) return;
    let users = JSON.parse(localStorage.getItem('cw_users')) || {};
    users[currentUser].data = appData;
    localStorage.setItem('cw_users', JSON.stringify(users));
    updateDashboard();
}

// ==================== UI NAVIGATION ====================
function switchTab(tabId) {
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
    document.querySelectorAll('.nav-links li').forEach(li => li.classList.remove('active'));
    
    document.getElementById(`view-${tabId}`).classList.add('active');
    event.currentTarget.classList.add('active');

    if(tabId === 'reports') generateReportChart();
    if(tabId === 'ai') generateAIInsights();
}

// ==================== CORE FUNCTIONALITY ====================

// Add Income
document.getElementById('form-income').addEventListener('submit', (e) => {
    e.preventDefault();
    appData.incomes.push({
        amount: parseFloat(document.getElementById('inc-amount').value),
        type: document.getElementById('inc-type').value,
        source: document.getElementById('inc-source').value,
        date: new Date().toLocaleDateString()
    });
    e.target.reset();
    saveData();
});

// Add Expense
document.getElementById('form-expense').addEventListener('submit', (e) => {
    e.preventDefault();
    appData.expenses.push({
        amount: parseFloat(document.getElementById('exp-amount').value),
        category: document.getElementById('exp-category').value,
        desc: document.getElementById('exp-desc').value,
        date: new Date().toLocaleDateString()
    });
    e.target.reset();
    saveData();
});

// Update Dashboard & Lists
function updateDashboard() {
    let totalInc = appData.incomes.reduce((sum, item) => sum + item.amount, 0);
    let totalExp = appData.expenses.reduce((sum, item) => sum + item.amount, 0);
    let totalSav = appData.goals.reduce((sum, item) => sum + item.current, 0);
    
    document.getElementById('dash-balance').innerText = `₹${(totalInc - totalExp).toFixed(2)}`;
    document.getElementById('dash-income').innerText = `₹${totalInc.toFixed(2)}`;
    document.getElementById('dash-expenses').innerText = `₹${totalExp.toFixed(2)}`;
    document.getElementById('dash-savings').innerText = `₹${totalSav.toFixed(2)}`;

    updateLists();
    updateCharts();
    updateBudget(totalInc);
}

function updateLists() {
    const incList = document.getElementById('list-income');
    incList.innerHTML = appData.incomes.map(i => `<li><span>${i.source} (${i.type})</span> <strong>+₹${i.amount}</strong></li>`).join('');

    const expList = document.getElementById('list-expense');
    const recentExpList = document.getElementById('dash-recent-list');
    const expHTML = appData.expenses.map(e => `<li><span>${e.desc} [${e.category}]</span> <strong style="color:var(--danger)">-₹${e.amount}</strong></li>`).join('');
    
    expList.innerHTML = expHTML;
    recentExpList.innerHTML = appData.expenses.slice(-5).map(e => `<li><span>${e.desc}</span> <strong>-₹${e.amount}</strong></li>`).join('');
}

// Budgeting 50-30-20
function updateBudget(income) {
    let needs = 0, wants = 0;
    
    appData.expenses.forEach(e => {
        if(['Travelling', 'Groceries'].includes(e.category)) needs += e.amount;
        else wants += e.amount;
    });

    let sav = appData.goals.reduce((s, g) => s + g.current, 0);

    let needsLimit = income * 0.50;
    let wantsLimit = income * 0.30;
    let savLimit = income * 0.20;

    let pNeeds = income === 0 ? 0 : Math.min((needs / needsLimit) * 100, 100);
    let pWants = income === 0 ? 0 : Math.min((wants / wantsLimit) * 100, 100);
    let pSav = income === 0 ? 0 : Math.min((sav / savLimit) * 100, 100);

    document.getElementById('prog-needs').style.width = `${pNeeds}%`;
    document.getElementById('prog-needs-text').innerText = `₹${needs.toFixed(0)} / ₹${needsLimit.toFixed(0)}`;
    
    document.getElementById('prog-wants').style.width = `${pWants}%`;
    document.getElementById('prog-wants-text').innerText = `₹${wants.toFixed(0)} / ₹${wantsLimit.toFixed(0)}`;
    
    document.getElementById('prog-savings').style.width = `${pSav}%`;
    document.getElementById('prog-savings-text').innerText = `₹${sav.toFixed(0)} / ₹${savLimit.toFixed(0)}`;
}

// Charts
let expChartInst = null;
function updateCharts() {
    const ctx = document.getElementById('expenseBreakdownChart').getContext('2d');
    
    let categories = {};
    appData.expenses.forEach(e => {
        categories[e.category] = (categories[e.category] || 0) + e.amount;
    });

    if(expChartInst) expChartInst.destroy();
    
    expChartInst = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(categories),
            datasets: [{
                data: Object.values(categories),
                backgroundColor: ['#e74c3c', '#3498db', '#f1c40f', '#2ecc71', '#9b59b6', '#34495e']
            }]
        },
        options: { maintainAspectRatio: false, plugins: { legend: { position: 'right' } } }
    });
}

// Calculators
function calcSIP() {
    let p = parseFloat(document.getElementById('sip-amount').value);
    let r = parseFloat(document.getElementById('sip-rate').value) / 12 / 100;
    let n = parseFloat(document.getElementById('sip-time').value) * 12;
    if(p && r && n) {
        let fv = p * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
        document.getElementById('sip-result').innerText = `Total Future Value: ₹${fv.toFixed(2)}`;
    }
}

function calcLum() {
    let p = parseFloat(document.getElementById('lum-amount').value);
    let r = parseFloat(document.getElementById('lum-rate').value) / 100;
    let n = parseFloat(document.getElementById('lum-time').value);
    if(p && r && n) {
        let fv = p * Math.pow(1 + r, n);
        document.getElementById('lum-result').innerText = `Total Future Value: ₹${fv.toFixed(2)}`;
    }
}

// AI Advisor
function generateAIInsights() {
    let text = document.getElementById('ai-insight-text');
    let totalInc = appData.incomes.reduce((s, i) => s + i.amount, 0);
    let totalExp = appData.expenses.reduce((s, e) => s + e.amount, 0);
    
    if (totalInc === 0) {
        text.innerHTML = "<strong>Welcome to ClearWealth!</strong> Please add some income and expenses so I can generate insights for you.";
        return;
    }
    
    let ratio = (totalExp / totalInc) * 100;
    let msg = `<ul>`;
    
    if (ratio > 80) msg += `<li><strong style="color:red">Warning:</strong> Your expenses are consuming ${ratio.toFixed(1)}% of your income. You are at high risk of a cash-flow shortage. Cut down on 'Wants'.</li>`;
    else if (ratio > 50) msg += `<li><strong>On Track:</strong> You are spending ${ratio.toFixed(1)}% of your income. Look into the SIP calculator to invest the remainder.</li>`;
    else msg += `<li><strong style="color:green">Excellent:</strong> Your savings rate is exceptional! Consider Lumpsum investments for faster wealth compounding.</li>`;
    
    msg += `</ul>`;
    text.innerHTML = msg;
}

// PDF Download
function downloadPDF() {
    const element = document.getElementById('report-content');
    html2pdf().from(element).save('ClearWealth_Report.pdf');
}