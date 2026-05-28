/* ==========================================================================
   MaltaTab core Application Script
   Author: Antigravity AI
   ========================================================================== */

// --- INITIAL DATA SEEDING ---
const INITIAL_TRANSACTIONS = [];

const INITIAL_GROUPS = [];

const MALTESE_TIPS = [
    { title: "Tallinja Student Card", text: "Register your Tallinja Card using your University enrollment letter. Bus rides are FREE in Malta for students, saving €26.00/month." },
    { title: "Lidl & Eurospin Shopping", text: "Grocery stores like Lidl and Eurospin are hard discounters. Shopping here instead of convenience stores saves up to 45%." },
    { title: "ARMS Form H Utility Hack", text: "Make sure your landlord registers you under 'Form H' for Residential rates. Domestic rates are 30% higher!" },
    { title: "Tallinja Bike & Ferry", text: "Your Tallinja card offers discounted student fares on the Valletta-Sliema ferry. Great scenic commute!" },
    { title: "Local Green Markets", text: "Buy fresh produce from local 'Tal-Ħaxix' vans or Qormi markets. Often cheaper and fresher than supermarkets." }
];

// --- CUSTOM UI SYSTEM ---
window.showToast = function(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `custom-toast toast-${type}`;
    
    let iconClass = 'fa-circle-info';
    if (type === 'error') iconClass = 'fa-triangle-exclamation';
    else if (type === 'success') iconClass = 'fa-circle-check';

    toast.innerHTML = `<i class="fa-solid ${iconClass}"></i><span>${escapeHTML(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('toast-fade-out');
        setTimeout(() => toast.remove(), 300);
    }, 3500);
};

window.showConfirm = function(message, title = "Confirm Action") {
    return new Promise((resolve) => {
        const modal = document.getElementById('custom-confirm-modal');
        const titleEl = document.getElementById('custom-confirm-title');
        const msgEl = document.getElementById('custom-confirm-message');
        const btnCancel = document.getElementById('custom-confirm-cancel-btn');
        const btnOk = document.getElementById('custom-confirm-ok-btn');
        
        if (!modal) {
            resolve(confirm(message));
            return;
        }

        titleEl.textContent = title;
        msgEl.textContent = message;
        modal.classList.remove('hidden');

        const cleanup = () => {
            btnCancel.removeEventListener('click', onCancel);
            btnOk.removeEventListener('click', onOk);
            modal.classList.add('hidden');
        };

        const onCancel = () => { cleanup(); resolve(false); };
        const onOk = () => { cleanup(); resolve(true); };

        btnCancel.addEventListener('click', onCancel);
        btnOk.addEventListener('click', onOk);
    });
};

// --- FIREBASE CONFIGURATION ---
const firebaseConfig = {
  apiKey: "AIzaSyA3VxmONxmaUUlSt0WwI-jd4Rzxvn-vCCI",
  authDomain: "maltatab-212004.firebaseapp.com",
  projectId: "maltatab-212004",
  storageBucket: "maltatab-212004.firebasestorage.app",
  messagingSenderId: "1018772260716",
  appId: "1:1018772260716:web:1791904cdd5fcf5ee09549",
  measurementId: "G-0K4PZVWBRE",
  databaseURL: "https://maltatab-212004-default-rtdb.firebaseio.com/"
};

firebase.initializeApp(firebaseConfig);
const database = firebase.database();

// --- SECURITY HELPERS ---
async function hashPassword(password) {
    if (!password) return '';
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

function escapeHTML(str) {
    if (!str) return '';
    return str.toString().replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}

// --- CLOUD KEY-VALUE ENDPOINT OPERATIONS ---
async function logSystemError(type, message, context = '') {
    try {
        const logId = 'log-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
        const logData = {
            timestamp: Date.now(),
            type: type.toUpperCase(),
            message: message,
            context: context
        };
        await database.ref('system-logs/' + logId).set(logData);
    } catch (err) {
        console.error('[Diagnostics] Failed to write system log:', err);
    }
}

async function cloudGet(key) {
    try {
        const snapshot = await database.ref(key).once('value');
        return snapshot.exists() ? snapshot.val() : null;
    } catch (err) {
        console.error(`[Firebase] cloudGet failed for key "${key}":`, err.code, err.message);
        logSystemError('ERROR', err.message || 'Unknown network read error', `cloudGet key: ${key}`);
        return null;
    }
}

// Returns { ok: true } on success, { ok: false, code, message } on failure
async function cloudPost(key, value) {
    try {
        // Strip undefined values which cause Firebase SDK to throw synchronous errors
        const sanitizedValue = JSON.parse(JSON.stringify(value));
        await database.ref(key).set(sanitizedValue);
        return { ok: true };
    } catch (err) {
        console.error(`[Firebase] cloudPost failed for key "${key}":`, err.code, err.message);
        logSystemError('ERROR', err.message || 'Unknown network write error', `cloudPost key: ${key}`);
        return { ok: false, code: err.code || 'UNKNOWN', message: err.message || 'Unknown error' };
    }
}

// Returns { ok: true } on success, { ok: false, code, message } on failure
async function cloudDelete(key) {
    try {
        await database.ref(key).remove();
        return { ok: true };
    } catch (err) {
        console.error(`[Firebase] cloudDelete failed for key "${key}":`, err.code, err.message);
        logSystemError('ERROR', err.message || 'Unknown network delete error', `cloudDelete key: ${key}`);
        return { ok: false, code: err.code || 'UNKNOWN', message: err.message || 'Unknown error' };
    }
}

// Human-readable message from a Firebase error code
function firebaseErrorMessage(result) {
    if (!result || result.ok) return '';
    const code = (result.code || '').toUpperCase();
    if (code.includes('NETWORK') || code.includes('UNAVAILABLE') || code.includes('OFFLINE')) {
        return 'No internet connection. Please check your network and try again.';
    }
    if (code.includes('PERMISSION') || code.includes('DENIED')) {
        return 'Database permission denied. Please contact support.';
    }
    if (code.includes('TIMEOUT')) {
        return 'Connection timed out. Please try again.';
    }
    return `Server error (${result.code}). Please try again.`;
}

// Startup connectivity probe — runs once after DOM is ready
async function probeFirebaseConnection() {
    try {
        await database.ref('.info/connected').once('value');
        console.log('[Firebase] Connection probe OK.');
    } catch (err) {
        console.error('[Firebase] Connection probe FAILED:', err.code, err.message);
    }
}

function getMemberName(group, phone) {
    if (!group || !group.members) return phone;
    const m = group.members.find(m => m.phone === phone);
    return m ? m.name : phone;
}

function isGroupAdmin(group) {
    if (!group) return false;
    if (!state || !state.currentUser) return false;
    const currentUserPhone = state.currentUser.phone;
    const creatorPhone = group.creatorPhone || (group.members && group.members.length > 0 ? group.members[0].phone : '');
    return currentUserPhone === creatorPhone;
}

function ensureArray(val) {
    if (!val) return [];
    if (Array.isArray(val)) return val;
    if (typeof val === 'object') {
        return Object.values(val);
    }
    return [];
}

// --- CENTRAL STATE CLASS ---
class StateManager {
    constructor() {
        this.displayCurrency = localStorage.getItem('displayCurrency') || 'EUR';
        this.exchangeRate = parseFloat(localStorage.getItem('exchangeRate')) || 90.00;
        this.budgetLimit = parseFloat(localStorage.getItem('budgetLimit')) || 350.00;
        this.currentView = 'dashboard';
        this.activeGroupId = null;
        this.activeChartType = 'daily';
        
        // User Authentication Session
        this.currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;
        this.lastUpdated = parseInt(localStorage.getItem('lastUpdated')) || Date.now();
        
        // Load collections
        this.transactions = ensureArray(JSON.parse(localStorage.getItem('transactions')) || INITIAL_TRANSACTIONS);
        this.groups = ensureArray(JSON.parse(localStorage.getItem('groups')) || INITIAL_GROUPS);
        this.groups.forEach(g => {
            if (g) {
                g.expenses = ensureArray(g.expenses);
                g.members = ensureArray(g.members);
            }
        });
        
        this.profile = JSON.parse(localStorage.getItem('profile')) || {
            name: 'Alan',
            college: "University of Malta",
            email: 'alan.student@um.edu.mt',
            maltaPhone: '',
            indiaPhone: '',
            address: 'Msida, Malta'
        };

        this.categoryLimits = JSON.parse(localStorage.getItem('categoryLimits')) || {};
        this.groupListeners = {};
    }

    saveToStorage() {
        localStorage.setItem('displayCurrency', this.displayCurrency);
        localStorage.setItem('exchangeRate', this.exchangeRate.toString());
        localStorage.setItem('budgetLimit', this.budgetLimit.toString());
        localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
        localStorage.setItem('lastUpdated', this.lastUpdated.toString());
        localStorage.setItem('transactions', JSON.stringify(this.transactions));
        localStorage.setItem('groups', JSON.stringify(this.groups));
        localStorage.setItem('profile', JSON.stringify(this.profile));
        localStorage.setItem('categoryLimits', JSON.stringify(this.categoryLimits));
    }

    setupRealtimeListeners() {
        if (!this.currentUser || this.currentUser.isSuperAdmin) return;
        
        // Listen to User Record
        const userRef = database.ref('user-' + this.currentUser.phone);
        userRef.off('value'); // Prevent duplicates
        userRef.on('value', async (snapshot) => {
            const cloudUser = snapshot.val();
            if (cloudUser && cloudUser.lastUpdated > this.lastUpdated) {
                console.log('Real-time sync: User data updated');
                this.transactions = ensureArray(cloudUser.transactions);
                this.profile = cloudUser.profile || this.profile;
                this.categoryLimits = cloudUser.categoryLimits || this.categoryLimits;
                this.budgetLimit = parseFloat(cloudUser.budgetLimit) || this.budgetLimit;
                this.displayCurrency = cloudUser.displayCurrency || this.displayCurrency;
                this.lastUpdated = cloudUser.lastUpdated;

                // Fetch group objects for the group IDs in cloud
                const cloudGroupIds = ensureArray(cloudUser.groups);
                const fetchedGroups = [];
                for (const gId of cloudGroupIds) {
                    const existingLocal = this.groups.find(g => g.id === gId);
                    const gData = await cloudGet('group-' + gId);
                    if (gData) {
                        gData.expenses = ensureArray(gData.expenses);
                        gData.members = ensureArray(gData.members);
                        fetchedGroups.push(gData);
                    } else if (existingLocal) {
                        existingLocal.expenses = ensureArray(existingLocal.expenses);
                        existingLocal.members = ensureArray(existingLocal.members);
                        fetchedGroups.push(existingLocal);
                    }
                }

                // Smart merge logic for local-only groups: only preserve if they
                // do not exist in the database (created offline) or if the user is
                // still a member of the group in the database (real-time delay).
                const localOnlyGroups = [];
                const userPhone = this.currentUser ? this.currentUser.phone : '';
                for (const lg of this.groups) {
                    if (!cloudGroupIds.includes(lg.id)) {
                        try {
                            const cloudG = await cloudGet('group-' + lg.id);
                            if (!cloudG) {
                                localOnlyGroups.push(lg);
                            } else {
                                const isMember = ensureArray(cloudG.members).some(m => m.phone === userPhone);
                                if (isMember) {
                                    localOnlyGroups.push(lg);
                                }
                            }
                        } catch (e) {
                            // On network error, keep it locally to be safe
                            localOnlyGroups.push(lg);
                        }
                    }
                }
                this.groups = [...fetchedGroups, ...localOnlyGroups];
                this.resyncAllGroupExpenses();

                this.saveToStorage();
                renderAll();
                this.setupGroupListeners(); // Re-bind new groups
            }
        });
        
        this.setupGroupListeners();
    }

    setupGroupListeners() {
        if (!this.groupListeners) this.groupListeners = {};
        this.groups.forEach(g => {
            if (this.groupListeners[g.id]) return;
            this.groupListeners[g.id] = true;
            
            const groupRef = database.ref('group-' + g.id);
            groupRef.off('value'); // Prevent duplicates
            groupRef.on('value', (snapshot) => {
                const cloudGroup = snapshot.val();
                if (cloudGroup && (!g.lastUpdated || cloudGroup.lastUpdated > g.lastUpdated)) {
                    console.log('Real-time sync: Group data updated');
                    const idx = this.groups.findIndex(localG => localG.id === g.id);
                    if (idx !== -1) {
                        cloudGroup.expenses = ensureArray(cloudGroup.expenses);
                        cloudGroup.members = ensureArray(cloudGroup.members);
                        this.groups[idx] = cloudGroup;
                        this.saveToStorage();
                        renderAll();
                    }
                }
            });
        });
    }

    async pullUserDataFromCloud() {
        if (!this.currentUser) return;

        try {
            const cloudUser = await cloudGet('user-' + this.currentUser.phone);
            if (cloudUser) {
                if (cloudUser.lastUpdated > this.lastUpdated) {
                    console.log('Cloud user record is newer. Merging changes...');
                    this.transactions = ensureArray(cloudUser.transactions);
                    this.profile = cloudUser.profile || this.profile;
                    this.categoryLimits = cloudUser.categoryLimits || this.categoryLimits;
                    this.budgetLimit = parseFloat(cloudUser.budgetLimit) || this.budgetLimit;
                    this.displayCurrency = cloudUser.displayCurrency || this.displayCurrency;
                    this.lastUpdated = cloudUser.lastUpdated;
                }

                // Fetch groups from cloud
                const cloudGroupIds = ensureArray(cloudUser.groups);
                const fetchedGroups = [];
                for (const gId of cloudGroupIds) {
                    const gData = await cloudGet('group-' + gId);
                    if (gData) {
                        gData.expenses = ensureArray(gData.expenses);
                        gData.members = ensureArray(gData.members);
                        fetchedGroups.push(gData);
                    }
                }

                // Smart merge logic for local-only groups: only preserve if they
                // do not exist in the database (created offline) or if the user is
                // still a member of the group in the database (real-time delay).
                const localOnlyGroups = [];
                const userPhone = this.currentUser ? this.currentUser.phone : '';
                for (const lg of this.groups) {
                    if (!cloudGroupIds.includes(lg.id)) {
                        try {
                            const cloudG = await cloudGet('group-' + lg.id);
                            if (!cloudG) {
                                localOnlyGroups.push(lg);
                            } else {
                                const isMember = ensureArray(cloudG.members).some(m => m.phone === userPhone);
                                if (isMember) {
                                    localOnlyGroups.push(lg);
                                }
                            }
                        } catch (e) {
                            // On network error, keep it locally to be safe
                            localOnlyGroups.push(lg);
                        }
                    }
                }
                this.groups = [...fetchedGroups, ...localOnlyGroups];
                this.resyncAllGroupExpenses();

                this.saveToStorage();
                renderAll();
            }
            this.setupRealtimeListeners();
        } catch (err) {
            console.warn('Could not pull user data from cloud:', err);
        }
    }

    // Save individual group to cloud
    async saveGroupToCloud(group) {
        group.lastUpdated = Date.now();
        await cloudPost('group-' + group.id, group);
    }

    // Add groupId to another user's record
    async addGroupIdToUser(phone, groupId, memberName) {
        try {
            const existingUser = await cloudGet('user-' + phone);
            if (existingUser) {
                existingUser.groups = ensureArray(existingUser.groups);
                existingUser.transactions = ensureArray(existingUser.transactions);
                if (!existingUser.groups.includes(groupId)) {
                    existingUser.groups.push(groupId);
                    // FIX Bug #1: always bump lastUpdated so this cloud record
                    // is treated as authoritative on the next pull.
                    existingUser.lastUpdated = Date.now();
                    await cloudPost('user-' + phone, existingUser);
                    // If this is the current user, keep local lastUpdated in sync
                    if (this.currentUser && this.currentUser.phone === phone) {
                        this.lastUpdated = existingUser.lastUpdated;
                    }
                }
            } else {
                // Create placeholder user
                const placeholder = {
                    name: memberName,
                    phone: phone,
                    password: "",
                    groups: [groupId],
                    transactions: [],
                    categoryLimits: {},
                    budgetLimit: 350.00,
                    lastUpdated: Date.now()
                };
                await cloudPost('user-' + phone, placeholder);
            }
        } catch (err) {
            console.warn(`Failed to add groupId to user ${phone}:`, err);
        }
    }

    // Remove groupId from user record
    async removeGroupIdFromUser(phone, groupId) {
        try {
            const existingUser = await cloudGet('user-' + phone);
            if (existingUser) {
                existingUser.groups = ensureArray(existingUser.groups);
                existingUser.groups = existingUser.groups.filter(id => id !== groupId);
                existingUser.lastUpdated = Date.now();
                await cloudPost('user-' + phone, existingUser);
                // If this is the current user, keep local lastUpdated in sync
                if (this.currentUser && this.currentUser.phone === phone) {
                    this.lastUpdated = existingUser.lastUpdated;
                }
            }
        } catch (err) {
            console.warn(`Failed to remove groupId from user ${phone}:`, err);
        }
    }

    resyncAllGroupExpenses() {
        this.transactions = ensureArray(this.transactions);
        // Remove all old synced group expenses from personal transactions
        this.transactions = this.transactions.filter(t => !t.id.startsWith('t_sync_g_exp_'));
        
        if (!this.currentUser) return;
        const userPhone = this.currentUser.phone;

        // Loop through all groups and expenses
        this.groups.forEach(group => {
            const expenses = ensureArray(group.expenses);
            expenses.forEach(expense => {
                // Skip settlements
                if (expense.title && expense.title.startsWith('Settle:')) return;
                
                const splitList = ensureArray(expense.splitBetween);
                const isParticipant = splitList.includes(userPhone);
                if (isParticipant) {
                    const shareAmount = expense.amount / (splitList.length || 1);
                    const personalTx = {
                        id: 't_sync_g_exp_' + expense.id,
                        title: `[${group.name}] ${expense.title} (Share)`,
                        amount: parseFloat(shareAmount.toFixed(2)),
                        currency: expense.currency,
                        type: 'expense',
                        category: expense.category,
                        date: expense.date
                    };
                    this.transactions.push(personalTx);
                }
            });
        });
    }

    // Convert value helper
    convert(amount, from, to) {
        if (from === to) return amount;
        if (from === 'EUR' && to === 'INR') return amount * this.exchangeRate;
        if (from === 'INR' && to === 'EUR') return amount / this.exchangeRate;
        return amount;
    }

    // Format money helper
    formatMoney(amount, currency) {
        const symbol = currency === 'EUR' ? '€' : '₹';
        return `${symbol}${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }

    // Format to current display currency
    formatToDisplay(amount, sourceCurrency) {
        const converted = this.convert(amount, sourceCurrency, this.displayCurrency);
        return this.formatMoney(converted, this.displayCurrency);
    }

    // Get current month's expenses total (converted to display currency)
    getCurrentMonthExpenses() {
        const now = new Date();
        const currentYear = now.getFullYear();
        const currentMonth = now.getMonth(); // 0-11
        
        return this.transactions
            .filter(t => {
                if (t.type !== 'expense') return false;
                const d = new Date(t.date);
                return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
            })
            .reduce((sum, t) => sum + this.convert(t.amount, t.currency, this.displayCurrency), 0);
    }

    // Get total balances
    getWalletTotals() {
        let eurSum = 0;
        let inrSum = 0;

        this.transactions.forEach(t => {
            const factor = t.type === 'income' ? 1 : -1;
            if (t.currency === 'EUR') eurSum += t.amount * factor;
            if (t.currency === 'INR') inrSum += t.amount * factor;
        });

        // Combined Net Balance in display currency
        const combinedNet = this.convert(eurSum, 'EUR', this.displayCurrency) + this.convert(inrSum, 'INR', this.displayCurrency);

        return {
            eur: eurSum,
            inr: inrSum,
            net: combinedNet
        };
    }
}

const state = new StateManager();

// --- EXCHANGE RATE FETCHING ---
async function fetchRealExchangeRate() {
    const btn = document.getElementById('refresh-rate-btn');
    if (btn) btn.classList.add('fa-spin');
    
    try {
        const response = await fetch('https://open.er-api.com/v6/latest/EUR');
        if (!response.ok) throw new Error('API request failed');
        const data = await response.json();
        
        if (data && data.rates && data.rates.INR) {
            state.exchangeRate = data.rates.INR;
            state.saveToStorage();
            
            const rateText = document.getElementById('rate-value-text');
            if (rateText) rateText.textContent = state.exchangeRate.toFixed(2);
            
            const rateStatus = document.querySelector('.rate-status');
            if (rateStatus) rateStatus.textContent = 'Live exchange rate loaded';
            
            renderAll();
        }
    } catch (e) {
        console.warn('Could not load exchange rate, using offline fallback', e);
        const rateStatus = document.querySelector('.rate-status');
        if (rateStatus) rateStatus.textContent = 'Offline. Using cached rate.';
    } finally {
        if (btn) btn.classList.remove('fa-spin');
    }
}



// --- DEBT SPLITTING SETTLEMENT CALCULATOR ---
function calculateSettlements(groupId) {
    const group = state.groups.find(g => g.id === groupId);
    if (!group) return { memberBalances: [], settlements: [] };

    // 1. Calculate net balance for each member in EUR
    const netBalances = {};
    
    // Add current active members by phone number
    ensureArray(group.members).forEach(m => {
        if (m && m.phone) netBalances[m.phone] = 0;
    });
    
    const expenses = ensureArray(group.expenses);

    // Add historical members from expenses to avoid calculation breaking when a member is removed
    expenses.forEach(e => {
        if (e) {
            if (e.payer && netBalances[e.payer] === undefined) netBalances[e.payer] = 0;
            ensureArray(e.splitBetween).forEach(phone => {
                if (phone && netBalances[phone] === undefined) netBalances[phone] = 0;
            });
        }
    });

    // Initialize 2D pairwise debts structure
    const allPhones = Object.keys(netBalances);
    const debts = {};
    allPhones.forEach(p1 => {
        debts[p1] = {};
        allPhones.forEach(p2 => {
            debts[p1][p2] = 0;
        });
    });

    expenses.forEach(e => {
        if (!e) return;
        const amountEUR = state.convert(e.amount, e.currency, 'EUR');
        // Payer gets credit
        if (e.payer && netBalances[e.payer] !== undefined) {
            netBalances[e.payer] += amountEUR;
        }
        
        // split list
        const splitList = ensureArray(e.splitBetween);
        const splitCount = splitList.length;
        if (splitCount > 0) {
            const share = amountEUR / splitCount;
            splitList.forEach(phone => {
                if (phone && netBalances[phone] !== undefined) {
                    netBalances[phone] -= share;
                }
                
                // Track direct pairwise debt: phone owes e.payer
                if (phone !== e.payer && phone && e.payer && debts[phone] && debts[phone][e.payer] !== undefined) {
                    debts[phone][e.payer] += share;
                }
            });
        }
    });

    // 2. Resolve balances pairwise (direct/non-simplified model)
    const settlements = [];
    for (let i = 0; i < allPhones.length; i++) {
        for (let j = i + 1; j < allPhones.length; j++) {
            const phoneA = allPhones[i];
            const phoneB = allPhones[j];
            
            const owesAtoB = debts[phoneA][phoneB] || 0;
            const owesBtoA = debts[phoneB][phoneA] || 0;
            
            if (owesAtoB > owesBtoA) {
                const diff = owesAtoB - owesBtoA;
                if (diff > 0.01) {
                    settlements.push({
                        from: phoneA,
                        to: phoneB,
                        amountEUR: diff
                    });
                }
            } else if (owesBtoA > owesAtoB) {
                const diff = owesBtoA - owesAtoB;
                if (diff > 0.01) {
                    settlements.push({
                        from: phoneB,
                        to: phoneA,
                        amountEUR: diff
                    });
                }
            }
        }
    }

    return {
        memberBalances: Object.keys(netBalances).map(phone => ({ name: phone, balanceEUR: netBalances[phone] })),
        settlements
    };
}

// --- DOM RENDER FUNCTIONS ---

function updateStaticUI() {
    // Current date label
    const dateLabel = document.getElementById('current-date-str');
    if (dateLabel) {
        const now = new Date();
        dateLabel.textContent = now.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    }

    // Exchange rate text in sidebar
    const rateText = document.getElementById('rate-value-text');
    if (rateText) rateText.textContent = state.exchangeRate.toFixed(2);

    // Active currency switch button highlighting
    document.getElementById('currency-eur-btn').classList.toggle('active', state.displayCurrency === 'EUR');
    document.getElementById('currency-inr-btn').classList.toggle('active', state.displayCurrency === 'INR');
}

function renderDashboard() {
    if (state.currentUser && state.currentUser.isSuperAdmin) {
        document.getElementById('admin-dashboard-content')?.classList.remove('hidden');
        document.getElementById('student-dashboard-content')?.classList.add('hidden');
        renderSuperAdminDashboard();
        return;
    }
    document.getElementById('admin-dashboard-content')?.classList.add('hidden');
    document.getElementById('student-dashboard-content')?.classList.remove('hidden');
    // Total wallet displays
    const totals = state.getWalletTotals();
    const netText = document.getElementById('net-balance-text');
    const symbolText = document.querySelector('.balance-summary .currency-symbol');
    if (netText) {
        netText.textContent = Math.abs(totals.net).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        if (totals.net < 0) {
            netText.parentNode.style.color = '#e71d36'; // Red text for negative balance
        } else {
            netText.parentNode.style.color = '';
        }
    }
    if (symbolText) symbolText.textContent = state.displayCurrency === 'EUR' ? '€' : '₹';

    const eurWalletText = document.getElementById('eur-wallet-text');
    if (eurWalletText) eurWalletText.textContent = state.formatMoney(totals.eur, 'EUR');

    const inrWalletText = document.getElementById('inr-wallet-text');
    if (inrWalletText) inrWalletText.textContent = state.formatMoney(totals.inr, 'INR');

    // Budget Ring calculations
    const spent = state.getCurrentMonthExpenses();
    const limit = state.convert(state.budgetLimit, 'EUR', state.displayCurrency);
    const spentPct = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;

    const spentBudgetLabel = document.getElementById('spent-budget-text');
    if (spentBudgetLabel) spentBudgetLabel.textContent = state.formatMoney(spent, state.displayCurrency);

    const limitBudgetLabel = document.getElementById('limit-budget-text');
    if (limitBudgetLabel) limitBudgetLabel.textContent = state.formatMoney(limit, state.displayCurrency);

    const spentPctLabel = document.getElementById('budget-percentage');
    if (spentPctLabel) spentPctLabel.textContent = `${spentPct}%`;

    // Animate Budget Ring
    const circle = document.querySelector('.progress-ring-bar');
    if (circle) {
        const radius = circle.r.baseVal.value;
        const circumference = 2 * Math.PI * radius; // 408.4
        const offset = circumference - (spentPct / 100) * circumference;
        circle.style.strokeDashoffset = offset;

        // Change color based on warning levels
        if (spentPct >= 100) {
            circle.style.stroke = '#e71d36'; // red limit
        } else if (spentPct >= 80) {
            circle.style.stroke = '#ffd700'; // gold warnings
        } else {
            circle.style.stroke = 'url(#goldGradient)'; // standard gold gradient
        }
    }

    // Quick Stats Cards (Income vs Expenses)
    const incomeTotal = state.transactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + state.convert(t.amount, t.currency, state.displayCurrency), 0);
    const expenseTotal = state.transactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + state.convert(t.amount, t.currency, state.displayCurrency), 0);

    const incomeLabel = document.getElementById('total-income-text');
    if (incomeLabel) incomeLabel.textContent = state.formatMoney(incomeTotal, state.displayCurrency);

    const expenseLabel = document.getElementById('total-expense-text');
    if (expenseLabel) expenseLabel.textContent = state.formatMoney(expenseTotal, state.displayCurrency);

    // Transactions list rendering
    const listContainer = document.getElementById('transactions-list');
    const emptyMsg = document.getElementById('empty-tx-message');
    if (listContainer) {
        listContainer.innerHTML = '';
        
        // Find active filter
        const activeFilter = document.querySelector('.tx-filter-btn.active')?.dataset.filter || 'all';
        
        const filteredTx = state.transactions
            .filter(t => {
                if (activeFilter === 'all') return true;
                return t.type === activeFilter;
            })
            .sort((a, b) => new Date(b.date) - new Date(a.date)); // newest first

        if (filteredTx.length === 0) {
            emptyMsg.classList.remove('hidden');
        } else {
            emptyMsg.classList.add('hidden');
            
            filteredTx.forEach(t => {
                const li = document.createElement('li');
                li.className = 'tx-item';
                
                // Category icon selection
                let iconClass = 'fa-receipt';
                if (t.category === 'Rent') iconClass = 'fa-house';
                else if (t.category === 'Utilities') iconClass = 'fa-bolt';
                else if (t.category === 'Groceries') iconClass = 'fa-cart-shopping';
                else if (t.category === 'Tuition') iconClass = 'fa-graduation-cap';
                else if (t.category === 'Leisure') iconClass = 'fa-pizza-slice';
                else if (t.category === 'Travel') iconClass = 'fa-plane';
                else if (t.category === 'Income') iconClass = 'fa-wallet';

                const formattedAmt = state.formatMoney(t.amount, t.currency);
                const showConverted = t.currency !== state.displayCurrency;
                const convertedText = showConverted ? `<small class="text-right d-block" style="font-size:10px; color:var(--text-muted)">≈ ${state.formatToDisplay(t.amount, t.currency)}</small>` : '';

                li.innerHTML = `
                    <div class="tx-details">
                        <div class="tx-category-icon"><i class="fa-solid ${iconClass}"></i></div>
                        <div class="tx-meta">
                            <span class="tx-name">${t.title}</span>
                            <span class="tx-date-cat">${t.date} &bull; ${t.category}</span>
                        </div>
                    </div>
                    <div class="tx-values">
                        <div class="text-right">
                            <span class="tx-amount ${t.type === 'income' ? 'income-type' : 'expense-type'}">
                                ${t.type === 'income' ? '+' : '-'}${formattedAmt}
                            </span>
                            ${convertedText}
                        </div>
                        <button class="tx-delete-btn" onclick="deleteTransaction('${t.id}')">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </div>
                `;
                listContainer.appendChild(li);
            });
        }
    }

    // Render Student Tip of the Day Carousel
    const tipContainer = document.getElementById('tip-carousel-container');
    if (tipContainer && tipContainer.children.length === 0) {
        const randomTip = MALTESE_TIPS[Math.floor(Math.random() * MALTESE_TIPS.length)];
        tipContainer.innerHTML = `
            <div class="tip-card">
                <h5><i class="fa-solid fa-lightbulb"></i> ${randomTip.title}</h5>
                <p>${randomTip.text}</p>
            </div>
        `;
    }
}

function renderGroups() {
    const gridContainer = document.getElementById('groups-grid-container');
    const emptyMsg = document.getElementById('empty-groups-message');
    const ledgerPanel = document.getElementById('group-ledger-panel');

    if (state.activeGroupId) {
        // Render Group ledger detail
        gridContainer.classList.add('hidden');
        emptyMsg.classList.add('hidden');
        ledgerPanel.classList.remove('hidden');
        renderGroupLedger(state.activeGroupId);
    } else {
        // Render groups list
        gridContainer.classList.remove('hidden');
        ledgerPanel.classList.add('hidden');
        
        if (gridContainer) {
            gridContainer.innerHTML = '';
            
            if (state.groups.length === 0) {
                emptyMsg.classList.remove('hidden');
            } else {
                emptyMsg.classList.add('hidden');
                
                state.groups.forEach(g => {
                    const card = document.createElement('div');
                    card.className = 'group-card';
                    card.onclick = () => selectGroup(g.id);

                    // Calculate user standing balance (assuming user is state.profile.name for splitting checks)
                    const resolved = calculateSettlements(g.id);
                    let balanceText = 'All Settled';
                    let balanceClass = 'settled';
                    
                    const activeUserBal = resolved.memberBalances.find(b => b.name === (state.currentUser ? state.currentUser.phone : ''));
                    if (activeUserBal) {
                        const balDisplay = state.formatToDisplay(Math.abs(activeUserBal.balanceEUR), 'EUR');
                        if (activeUserBal.balanceEUR > 0.01) {
                            balanceText = `You are owed ${balDisplay}`;
                            balanceClass = 'owed';
                        } else if (activeUserBal.balanceEUR < -0.01) {
                            balanceText = `You owe ${balDisplay}`;
                            balanceClass = 'owes';
                        }
                    }

                    card.innerHTML = `
                        <div class="group-info">
                            <h3>${escapeHTML(g.name)}</h3>
                            <p>${escapeHTML(g.description || 'No description')}</p>
                        </div>
                        <div class="group-footer">
                            <span class="group-members-count">
                                <i class="fa-solid fa-users"></i> ${g.members.length} members
                            </span>
                            <span class="group-balance ${balanceClass}">
                                ${balanceText}
                            </span>
                        </div>
                    `;
                    gridContainer.appendChild(card);
                });
            }
        }
    }
}

function renderGroupLedger(groupId) {
    const group = state.groups.find(g => g.id === groupId);
    if (!group) return;

    group.expenses = ensureArray(group.expenses);
    group.members = ensureArray(group.members);

    document.getElementById('ledger-group-title').textContent = group.name;
    document.getElementById('ledger-group-desc').textContent = group.description || 'Utility sharing and rent splits';

    // Show/hide Delete Group vs Exit Group and Add Member button based on Admin status
    const deleteBtn = document.getElementById('delete-group-btn');
    const exitBtn = document.getElementById('exit-group-btn');
    const addMemberBtn = document.getElementById('add-member-btn');
    const isAdmin = isGroupAdmin(group);

    if (isAdmin) {
        deleteBtn?.classList.remove('hidden');
        exitBtn?.classList.add('hidden');
        addMemberBtn?.classList.remove('hidden');
    } else {
        deleteBtn?.classList.add('hidden');
        exitBtn?.classList.remove('hidden');
        addMemberBtn?.classList.add('hidden');
    }

    // Populate "Paid By" select in the add group expense modal
    const payerSelect = document.getElementById('g-expense-payer');
    if (payerSelect) {
        payerSelect.innerHTML = group.members.map(m => `<option value="${m.phone}">${m.name}</option>`).join('');
    }

    // Populate splitting checkboxes
    const checklistDiv = document.getElementById('g-expense-split-checklist');
    if (checklistDiv) {
        checklistDiv.innerHTML = group.members.map(m => `
            <label>
                <input type="checkbox" name="split-member" value="${m.phone}" checked>
                <span>${m.name}</span>
            </label>
        `).join('');
    }

    // 1. Render members list
    const membersList = document.getElementById('ledger-members-list');
    const resolvedDebts = calculateSettlements(groupId);
    
    if (membersList) {
        membersList.innerHTML = '';
        
        // Find all unique members to render (currently active + historical ones who have non-zero balances)
        const membersToRender = new Set(group.members.map(m => m.phone));
        ensureArray(resolvedDebts.memberBalances).forEach(b => {
            if (Math.abs(b.balanceEUR) > 0.01) {
                membersToRender.add(b.name); // which is phone
            }
        });

        membersToRender.forEach(mPhone => {
            const li = document.createElement('li');
            li.className = 'member-chip';
            
            const balObj = ensureArray(resolvedDebts.memberBalances).find(b => b.name === mPhone);
            const balEUR = balObj ? balObj.balanceEUR : 0;
            
            let balDisplay = 'Settled';
            let style = 'color: var(--text-muted)';
            if (balEUR > 0.01) {
                balDisplay = `+${state.formatToDisplay(balEUR, 'EUR')}`;
                style = 'color: var(--green); font-weight: 700';
            } else if (balEUR < -0.01) {
                balDisplay = `-${state.formatToDisplay(Math.abs(balEUR), 'EUR')}`;
                style = 'color: var(--red); font-weight: 700';
            }

            const mName = getMemberName(group, mPhone);
            const isActive = group.members.some(m => m.phone === mPhone);
            const isMemberAdmin = mPhone === (group.creatorPhone || (group.members && group.members.length > 0 ? group.members[0].phone : ''));
            const adminBadge = isMemberAdmin ? ` <span class="admin-badge"><i class="fa-solid fa-crown"></i> Admin</span>` : '';
            const labelText = isActive ? `${mName}${adminBadge}` : `${mName}${adminBadge} <span class="left-tag">Left</span>`;
            
            const myPhone = state.currentUser ? state.currentUser.phone : '';
            const isAdmin = isGroupAdmin(group);
            const isSelf = mPhone === myPhone;

            let showRemove = false;
            let btnTitle = '';
            let btnIcon = 'fa-user-minus';

            if (isActive) {
                if (isAdmin) {
                    if (!isSelf) {
                        showRemove = true;
                        btnTitle = "Remove member from group";
                    }
                } else {
                    if (isSelf) {
                        showRemove = true;
                        btnTitle = "Exit group";
                        btnIcon = "fa-right-from-bracket";
                    }
                }
            }

            const removeBtn = showRemove ? `<button class="remove-member-btn" title="${btnTitle}" onclick="window.removeGroupMember('${group.id}', '${mPhone}')"><i class="fa-solid ${btnIcon}"></i></button>` : '';

            li.innerHTML = `
                <div class="member-chip-content">
                    <div class="member-info-row">
                        <span><i class="fa-solid fa-circle-user gold-text"></i> ${labelText}</span>
                        ${removeBtn}
                    </div>
                    <span style="${style}">${balDisplay}</span>
                </div>
            `;
            membersList.appendChild(li);
        });
    }

    // 2. Render settlements ("Who owes Whom")
    const balancesContainer = document.getElementById('ledger-balances-container');
    if (balancesContainer) {
        balancesContainer.innerHTML = '';
        const settlementsList = ensureArray(resolvedDebts.settlements);
        if (settlementsList.length === 0) {
            balancesContainer.innerHTML = `<div class="empty-state" style="padding: 10px; font-size:12px;"><p>No transactions needed, everyone is even!</p></div>`;
        } else {
            settlementsList.forEach(s => {
                const div = document.createElement('div');
                div.className = 'balance-stmt debt-settle';
                
                const fromName = getMemberName(group, s.from);
                const toName = getMemberName(group, s.to);
                
                const isUserInvolved = s.from === (state.currentUser ? state.currentUser.phone : '') || s.to === (state.currentUser ? state.currentUser.phone : '');
                if (isUserInvolved) {
                    div.style = 'display: flex; justify-content: space-between; align-items: center; gap: 8px; border-left: 3px solid var(--gold); background: rgba(212, 175, 55, 0.05); padding: 12px 14px;';
                } else {
                    div.style = 'display: flex; justify-content: space-between; align-items: center; gap: 8px; opacity: 0.65;';
                }
                
                const amtFormatted = state.formatToDisplay(s.amountEUR, 'EUR');
                
                // Determine group currency to settle in (default to group's first expense currency or EUR)
                const groupCurrency = group.expenses.length > 0 ? group.expenses[0].currency : 'EUR';
                const amtGroupCurrency = state.convert(s.amountEUR, 'EUR', groupCurrency);
                
                const badgeText = isUserInvolved ? `<span class="left-tag" style="background-color: var(--gold-glow); color: var(--gold-bright); font-size: 8px; margin-left: 6px; padding: 2px 6px; font-weight:700;">YOU</span>` : '';
                
                div.innerHTML = `
                    <span style="flex-grow: 1; text-align: left;"><strong>${fromName}</strong> owes <strong>${toName}</strong>${badgeText}: <span class="amount-highlight">${amtFormatted}</span></span>
                    <button class="btn btn-secondary btn-xs" style="margin-left: auto; flex-shrink: 0;" onclick="window.recordSettlement('${group.id}', '${s.from}', '${s.to}', ${amtGroupCurrency.toFixed(2)}, '${groupCurrency}')">
                        <i class="fa-solid fa-check"></i> Settle
                    </button>
                `;
                balancesContainer.appendChild(div);
            });
        }
    }

    // 3. Render group expenses ledger
    const expensesContainer = document.getElementById('ledger-expenses-list');
    const emptyLedgerMsg = document.getElementById('empty-ledger-message');
    if (expensesContainer) {
        expensesContainer.innerHTML = '';
        
        const sortedExpenses = [...group.expenses].sort((a,b) => new Date(b.date) - new Date(a.date));

        if (sortedExpenses.length === 0) {
            emptyLedgerMsg.classList.remove('hidden');
        } else {
            emptyLedgerMsg.classList.add('hidden');
            
            sortedExpenses.forEach(e => {
                const li = document.createElement('li');
                li.className = 'ledger-item';
                
                let iconClass = 'fa-receipt';
                if (e.category === 'Rent') iconClass = 'fa-house';
                else if (e.category === 'Utilities') iconClass = 'fa-bolt';
                else if (e.category === 'Groceries') iconClass = 'fa-cart-shopping';
                else if (e.category === 'Travel') iconClass = 'fa-plane';
                else if (e.category === 'Leisure') iconClass = 'fa-pizza-slice';

                const displayAmt = state.formatMoney(e.amount, e.currency);
                const convertedText = e.currency !== state.displayCurrency ? `≈ ${state.formatToDisplay(e.amount, e.currency)}` : '';
                const payerName = getMemberName(group, e.payer);
                const splitList = ensureArray(e.splitBetween);
                const participantsText = splitList.length === group.members.length ? 'Split equally' : `Split among ${splitList.length}`;

                li.innerHTML = `
                    <div class="ledger-item-left">
                        <div class="ledger-icon"><i class="fa-solid ${iconClass}"></i></div>
                        <div class="ledger-meta">
                            <span class="ledger-title">${e.title}</span>
                            <span class="ledger-sub">Paid by <span>${payerName}</span> &bull; ${e.date}</span>
                        </div>
                    </div>
                    <div class="ledger-item-right">
                        <div class="ledger-amount-box">
                            <span class="ledger-amount">${displayAmt}</span>
                            <span class="ledger-split-desc">${participantsText} ${convertedText}</span>
                        </div>
                        <button class="ledger-delete-btn" onclick="deleteGroupExpense('${group.id}', '${e.id}')">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </div>
                `;
                expensesContainer.appendChild(li);
            });
        }
    }
}

// --- ANALYTICS CANVAS DRAWING ENGINE ---
let canvasHoverIndex = -1;
let canvasMouseX = -1;
let canvasMouseY = -1;

function renderAnalytics() {
    const canvas = document.getElementById('financial-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    
    // Handle retina display crispness
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    
    const width = rect.width;
    const height = rect.height;
    
    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Update active tab styles
    document.querySelectorAll('.analytics-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.chart === state.activeChartType);
    });

    const displayCurrencyText = document.getElementById('chart-currency-text');
    if (displayCurrencyText) displayCurrencyText.textContent = state.displayCurrency === 'EUR' ? 'EUR (€)' : 'INR (₹)';

    // Choose which chart to draw
    if (state.activeChartType === 'daily') {
        drawDailySpendingChart(ctx, width, height);
    } else if (state.activeChartType === 'monthly') {
        drawMonthlyIncomeExpenseChart(ctx, width, height);
    } else if (state.activeChartType === 'yearly') {
        drawCategoryBreakdownChart(ctx, width, height);
    }

    renderFinancialInsights();
    renderCategoryTrackers();
}

// 1. Daily Spending Chart (Line Chart)
function drawDailySpendingChart(ctx, width, height) {
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    
    // Aggregate daily expenses for the current month
    const dailyExpenses = new Array(daysInMonth).fill(0);
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    
    state.transactions.forEach(t => {
        if (t.type !== 'expense') return;
        const d = new Date(t.date);
        if (d.getFullYear() === currentYear && d.getMonth() === currentMonth) {
            const dayNum = d.getDate(); // 1 - 31
            dailyExpenses[dayNum - 1] += state.convert(t.amount, t.currency, state.displayCurrency);
        }
    });

    const padding = { top: 30, right: 30, bottom: 40, left: 50 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    
    const maxVal = Math.max(...dailyExpenses, 10); // avoid division by 0
    const roundedMax = Math.ceil(maxVal / 10) * 10;

    // Draw grid lines & Y-axis labels
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#9aa8c3';
    ctx.font = '10px Plus Jakarta Sans';
    ctx.textAlign = 'right';
    
    const gridLinesCount = 4;
    for (let i = 0; i <= gridLinesCount; i++) {
        const val = (roundedMax / gridLinesCount) * i;
        const y = padding.top + chartHeight - (val / roundedMax) * chartHeight;
        
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(width - padding.right, y);
        ctx.stroke();
        
        ctx.fillText(state.displayCurrency === 'EUR' ? `€${val.toFixed(0)}` : `₹${val.toFixed(0)}`, padding.left - 10, y + 3);
    }

    // Draw X-axis day labels (every 5 days)
    ctx.textAlign = 'center';
    for (let i = 0; i < daysInMonth; i++) {
        if ((i + 1) === 1 || (i + 1) % 5 === 0 || (i + 1) === daysInMonth) {
            const x = padding.left + (i / (daysInMonth - 1)) * chartWidth;
            ctx.fillText(i + 1, x, padding.top + chartHeight + 18);
        }
    }

    // Build data points coordinates
    const points = dailyExpenses.map((val, i) => {
        return {
            x: padding.left + (i / (daysInMonth - 1)) * chartWidth,
            y: padding.top + chartHeight - (val / roundedMax) * chartHeight,
            val: val,
            day: i + 1
        };
    });

    // Draw gold line gradient path
    if (points.length > 0) {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
            // Cubic bezier control points for smooth line representation
            const cp1x = points[i-1].x + (points[i].x - points[i-1].x) / 2;
            const cp1y = points[i-1].y;
            const cp2x = points[i-1].x + (points[i].x - points[i-1].x) / 2;
            const cp2y = points[i].y;
            ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, points[i].x, points[i].y);
        }
        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Draw area gradient under the line
        ctx.beginPath();
        ctx.moveTo(points[0].x, padding.top + chartHeight);
        ctx.lineTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
            const cp1x = points[i-1].x + (points[i].x - points[i-1].x) / 2;
            const cp1y = points[i-1].y;
            const cp2x = points[i-1].x + (points[i].x - points[i-1].x) / 2;
            const cp2y = points[i].y;
            ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, points[i].x, points[i].y);
        }
        ctx.lineTo(points[points.length - 1].x, padding.top + chartHeight);
        ctx.closePath();
        
        const areaGrad = ctx.createLinearGradient(0, padding.top, 0, padding.top + chartHeight);
        areaGrad.addColorStop(0, 'rgba(212, 175, 55, 0.2)');
        areaGrad.addColorStop(1, 'rgba(212, 175, 55, 0)');
        ctx.fillStyle = areaGrad;
        ctx.fill();
    }

    // Draw active dots & check mouse hover interactions
    let activePoint = null;
    let minDist = 20;

    points.forEach((p, idx) => {
        // Draw simple dot on non-zero points or if hovered
        if (p.val > 0) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3, 0, 2 * Math.PI);
            ctx.fillStyle = '#ffd700';
            ctx.fill();
        }

        // Mouse hover tracking
        const dx = canvasMouseX - p.x;
        const dy = canvasMouseY - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < minDist) {
            minDist = dist;
            activePoint = p;
        }
    });

    // Draw Tooltip for active hover item
    if (activePoint) {
        ctx.beginPath();
        ctx.arc(activePoint.x, activePoint.y, 6, 0, 2 * Math.PI);
        ctx.strokeStyle = '#f8f9fa';
        ctx.lineWidth = 2;
        ctx.fillStyle = '#d4af37';
        ctx.fill();
        ctx.stroke();

        // Render floating glass-box tooltip on canvas
        const tooltipW = 85;
        const tooltipH = 40;
        let tx = activePoint.x - tooltipW / 2;
        let ty = activePoint.y - tooltipH - 8;

        // Constraint adjustments
        if (tx < padding.left) tx = padding.left;
        if (tx + tooltipW > width - padding.right) tx = width - padding.right - tooltipW;

        ctx.fillStyle = 'rgba(7, 14, 27, 0.9)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(tx, ty, tooltipW, tooltipH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8f9fa';
        ctx.font = 'bold 9px Plus Jakarta Sans';
        ctx.textAlign = 'center';
        ctx.fillText(`May ${activePoint.day}`, tx + tooltipW / 2, ty + 14);
        
        ctx.fillStyle = '#ffd700';
        ctx.font = 'bold 10px Outfit';
        ctx.fillText(state.formatMoney(activePoint.val, state.displayCurrency), tx + tooltipW / 2, ty + 30);
    }
}

// 2. Monthly Income vs Expenses (Bar Chart)
function drawMonthlyIncomeExpenseChart(ctx, width, height) {
    const padding = { top: 30, right: 30, bottom: 40, left: 55 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    // Last 6 months labels & values
    const monthNames = ["Dec", "Jan", "Feb", "Mar", "Apr", "May"];
    
    // Populate mock historic/actual transactions monthly sums
    // For demo purposes, we will compute actual data for April & May, seed constants for Dec, Jan, Feb, Mar.
    const monthlyIncome = [380, 420, 390, 440, 500, 0];
    const monthlyExpense = [310, 350, 410, 320, 467, 0];

    // Compute May values dynamically
    const now = new Date();
    const currentYear = now.getFullYear();
    
    state.transactions.forEach(t => {
        const d = new Date(t.date);
        const m = d.getMonth();
        const convertedAmt = state.convert(t.amount, t.currency, state.displayCurrency);
        
        if (d.getFullYear() === currentYear) {
            // Mapping relative to current timeline (May is month index 4, April index 3, etc.)
            if (m === 4) { // May
                if (t.type === 'income') monthlyIncome[5] += convertedAmt;
                if (t.type === 'expense') monthlyExpense[5] += convertedAmt;
            } else if (m === 3) { // April
                // Merge with base values
                if (t.type === 'income') monthlyIncome[4] += convertedAmt;
                if (t.type === 'expense') monthlyExpense[4] += convertedAmt;
            }
        }
    });

    const maxVal = Math.max(...monthlyIncome, ...monthlyExpense, 100);
    const roundedMax = Math.ceil(maxVal / 100) * 100;

    // Draw Grid & Y labels
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillStyle = '#9aa8c3';
    ctx.font = '10px Plus Jakarta Sans';
    ctx.textAlign = 'right';
    
    const lines = 4;
    for (let i = 0; i <= lines; i++) {
        const val = (roundedMax / lines) * i;
        const y = padding.top + chartHeight - (val / roundedMax) * chartHeight;
        
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(width - padding.right, y);
        ctx.stroke();
        
        ctx.fillText(state.displayCurrency === 'EUR' ? `€${val.toFixed(0)}` : `₹${val.toFixed(0)}`, padding.left - 10, y + 3);
    }

    // Draw bar configurations
    const barGroupWidth = chartWidth / monthNames.length;
    const barWidth = 14;
    const barGap = 3;

    let hoveredBar = null;

    monthNames.forEach((month, idx) => {
        const centerX = padding.left + (idx * barGroupWidth) + (barGroupWidth / 2);
        
        // Income Bar (Left - Green)
        const incVal = monthlyIncome[idx];
        const incHeight = (incVal / roundedMax) * chartHeight;
        const incX = centerX - barWidth - (barGap / 2);
        const incY = padding.top + chartHeight - incHeight;

        // Draw Income Bar
        ctx.fillStyle = '#2ec4b6';
        ctx.beginPath();
        ctx.roundRect(incX, incY, barWidth, incHeight, [4, 4, 0, 0]);
        ctx.fill();

        // Expense Bar (Right - Gold)
        const expVal = monthlyExpense[idx];
        const expHeight = (expVal / roundedMax) * chartHeight;
        const expX = centerX + (barGap / 2);
        const expY = padding.top + chartHeight - expHeight;

        // Draw Expense Bar
        ctx.fillStyle = '#d4af37';
        ctx.beginPath();
        ctx.roundRect(expX, expY, barWidth, expHeight, [4, 4, 0, 0]);
        ctx.fill();

        // Draw Month label
        ctx.fillStyle = '#9aa8c3';
        ctx.textAlign = 'center';
        ctx.fillText(month, centerX, padding.top + chartHeight + 18);

        // Check hover coordinates
        if (canvasMouseX >= incX && canvasMouseX <= incX + barWidth && canvasMouseY >= incY && canvasMouseY <= padding.top + chartHeight) {
            hoveredBar = { x: incX + barWidth/2, y: incY, val: incVal, label: 'Income', month };
        }
        if (canvasMouseX >= expX && canvasMouseX <= expX + barWidth && canvasMouseY >= expY && canvasMouseY <= padding.top + chartHeight) {
            hoveredBar = { x: expX + barWidth/2, y: expY, val: expVal, label: 'Expense', month };
        }
    });

    // Draw active tooltip if bar hovered
    if (hoveredBar) {
        ctx.fillStyle = 'rgba(7, 14, 27, 0.9)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 1;
        
        const tooltipW = 100;
        const tooltipH = 45;
        const tx = hoveredBar.x - tooltipW / 2;
        const ty = hoveredBar.y - tooltipH - 6;

        ctx.beginPath();
        ctx.roundRect(tx, ty, tooltipW, tooltipH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8f9fa';
        ctx.font = 'bold 9px Plus Jakarta Sans';
        ctx.textAlign = 'center';
        ctx.fillText(`${hoveredBar.month} - ${hoveredBar.label}`, tx + tooltipW / 2, ty + 15);

        ctx.fillStyle = hoveredBar.label === 'Income' ? '#2ec4b6' : '#ffd700';
        ctx.font = 'bold 11px Outfit';
        ctx.fillText(state.formatMoney(hoveredBar.val, state.displayCurrency), tx + tooltipW / 2, ty + 32);
    }
}

// 3. Category Breakdown (Donut Pie Chart)
function drawCategoryBreakdownChart(ctx, width, height) {
    // Collect category totals for expenses
    const categoryTotals = {};
    let totalExpenses = 0;

    state.transactions.forEach(t => {
        if (t.type !== 'expense') return;
        const converted = state.convert(t.amount, t.currency, state.displayCurrency);
        categoryTotals[t.category] = (categoryTotals[t.category] || 0) + converted;
        totalExpenses += converted;
    });

    const categories = Object.keys(categoryTotals);
    
    // Draw empty state chart if no expenses
    if (totalExpenses === 0) {
        ctx.fillStyle = '#9aa8c3';
        ctx.textAlign = 'center';
        ctx.font = '14px Plus Jakarta Sans';
        ctx.fillText('No expenses logged yet.', width / 2, height / 2);
        return;
    }

    // Constants for Arc Colors
    const colors = {
        'Rent': '#b5179e',
        'Utilities': '#00b4d8',
        'Groceries': '#2ec4b6',
        'Tuition': '#9d4edd',
        'Leisure': '#ffd700',
        'Travel': '#e71d36',
        'Other': '#5e6e8c'
    };

    const centerX = width * 0.4;
    const centerY = height / 2;
    const radius = Math.min(width, height) * 0.35;
    const innerRadius = radius * 0.6; // Donut hole size

    let currentAngle = -Math.PI / 2; // Start from top
    let hoveredSlice = null;

    categories.forEach((cat, idx) => {
        const val = categoryTotals[cat];
        const pct = val / totalExpenses;
        const sliceAngle = pct * 2 * Math.PI;

        const endAngle = currentAngle + sliceAngle;

        // Check if mouse is within this slice
        // Calculate angle of mouse relative to center
        const dx = canvasMouseX - centerX;
        const dy = canvasMouseY - centerY;
        const mouseDist = Math.sqrt(dx * dx + dy * dy);
        
        let isHovered = false;
        if (mouseDist >= innerRadius && mouseDist <= radius) {
            let mouseAngle = Math.atan2(dy, dx);
            if (mouseAngle < -Math.PI / 2) mouseAngle += 2 * Math.PI; // normalize to start at -PI/2
            
            // Adjust angles for checks
            let start = currentAngle;
            let end = endAngle;
            
            if (mouseAngle >= start && mouseAngle <= end) {
                isHovered = true;
                hoveredSlice = { cat, val, pct, start, end };
            }
        }

        // Draw Arc Slice
        ctx.beginPath();
        ctx.arc(centerX, centerY, isHovered ? radius + 5 : radius, currentAngle, endAngle);
        ctx.arc(centerX, centerY, innerRadius, endAngle, currentAngle, true);
        ctx.closePath();
        
        ctx.fillStyle = colors[cat] || '#5e6e8c';
        ctx.fill();
        ctx.strokeStyle = '#0c1527';
        ctx.lineWidth = 2;
        ctx.stroke();

        currentAngle = endAngle;
    });

    // Draw Center text hole in donut
    ctx.beginPath();
    ctx.arc(centerX, centerY, innerRadius - 2, 0, 2 * Math.PI);
    ctx.fillStyle = '#0c1527';
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#9aa8c3';
    ctx.font = 'bold 9px Plus Jakarta Sans';
    ctx.fillText('TOTAL EXPENSE', centerX, centerY - 8);

    ctx.fillStyle = '#f8f9fa';
    ctx.font = 'bold 14px Outfit';
    ctx.fillText(state.formatMoney(totalExpenses, state.displayCurrency), centerX, centerY + 10);

    // Draw Legend on right hand side
    const legendX = width * 0.72;
    let legendY = centerY - (categories.length * 20) / 2;

    ctx.textAlign = 'left';
    ctx.font = '12px Plus Jakarta Sans';
    
    categories.forEach((cat, idx) => {
        const color = colors[cat] || '#5e6e8c';
        const pctText = ((categoryTotals[cat] / totalExpenses) * 100).toFixed(0);

        // Bold text if hovered
        const isHovered = hoveredSlice && hoveredSlice.cat === cat;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(legendX, legendY + 2, 10, 10, 3);
        ctx.fill();

        ctx.fillStyle = isHovered ? '#f8f9fa' : '#9aa8c3';
        ctx.font = isHovered ? 'bold 12px Plus Jakarta Sans' : '11px Plus Jakarta Sans';
        ctx.fillText(`${cat}: ${pctText}%`, legendX + 18, legendY + 11);
        
        legendY += 20;
    });

    // Render tooltip on canvas if slice hovered
    if (hoveredSlice) {
        ctx.fillStyle = 'rgba(7, 14, 27, 0.95)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 1;
        
        const tooltipW = 110;
        const tooltipH = 45;
        const tx = canvasMouseX - tooltipW / 2;
        const ty = canvasMouseY - tooltipH - 8;

        ctx.beginPath();
        ctx.roundRect(tx, ty, tooltipW, tooltipH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8f9fa';
        ctx.font = 'bold 10px Plus Jakarta Sans';
        ctx.textAlign = 'center';
        ctx.fillText(hoveredSlice.cat, tx + tooltipW / 2, ty + 16);

        ctx.fillStyle = colors[hoveredSlice.cat] || '#ffffff';
        ctx.font = 'bold 11px Outfit';
        ctx.fillText(`${state.formatMoney(hoveredSlice.val, state.displayCurrency)} (${(hoveredSlice.pct * 100).toFixed(1)}%)`, tx + tooltipW / 2, ty + 33);
    }
}

// Render dynamic AI budgeting insights in analytics view
function renderFinancialInsights() {
    const list = document.getElementById('insights-list');
    if (!list) return;

    list.innerHTML = '';

    const totalExp = state.transactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + state.convert(t.amount, t.currency, state.displayCurrency), 0);

    const rentExp = state.transactions
        .filter(t => t.type === 'expense' && t.category === 'Rent')
        .reduce((sum, t) => sum + state.convert(t.amount, t.currency, state.displayCurrency), 0);

    const tuitionExp = state.transactions
        .filter(t => t.type === 'expense' && t.category === 'Tuition')
        .reduce((sum, t) => sum + state.convert(t.amount, t.currency, state.displayCurrency), 0);

    const utilitiesExp = state.transactions
        .filter(t => t.type === 'expense' && t.category === 'Utilities')
        .reduce((sum, t) => sum + state.convert(t.amount, t.currency, state.displayCurrency), 0);

    // Insight 1: Rent percentage warning
    if (totalExp > 0 && (rentExp / totalExp) > 0.45) {
        const pct = Math.round((rentExp / totalExp) * 100);
        list.appendChild(createInsightItem('warning', 'High Rent Burden', `Rent accounts for ${pct}% of your total spending. This is typical for Malta, but try flat-sharing to keep it under 40%.`));
    } else {
        list.appendChild(createInsightItem('success', 'Rent in Check', 'Your rent costs are within the healthy recommended limit of student budgets.'));
    }

    // Insight 2: Utility bill warning
    if (utilitiesExp > 35) {
        list.appendChild(createInsightItem('warning', 'Utility Check', 'Your utilities are high. Check if your landlord is charging you "Domestic" instead of "Residential" rates (ARMS Form H).'));
    } else {
        list.appendChild(createInsightItem('info', 'Tallinja Savings active', 'By using the student Tallinja card, you have free public bus transit, saving you €26.00 per month.'));
    }

    // Insight 3: Income surplus status
    const totals = state.getWalletTotals();
    if (totals.net < 0) {
        list.appendChild(createInsightItem('warning', 'Deficit Warning', 'You are currently spending more than your local income. Track your parent allowances or look for part-time student jobs in Malta.'));
    } else {
        list.appendChild(createInsightItem('success', 'Surplus Achieved', 'Great job! Your total income and allowance exceeds your current Maltese spending. Keep saving!'));
    }
}

function createInsightItem(type, title, text) {
    const li = document.createElement('li');
    li.className = 'insight-item';
    
    let iconClass = 'fa-circle-info';
    if (type === 'warning') iconClass = 'fa-triangle-exclamation';
    else if (type === 'success') iconClass = 'fa-circle-check';

    li.innerHTML = `
        <div class="insight-icon ${type}"><i class="fa-solid ${iconClass}"></i></div>
        <div class="insight-text">
            <h5>${title}</h5>
            <p>${text}</p>
        </div>
    `;
    return li;
}

// --- UTILITY BILL CALCULATOR ARMS ---
function calculateARMSUtilities() {
    const electInput = document.getElementById('calc-electricity');
    const waterInput = document.getElementById('calc-water');
    const billingRateRadio = document.querySelector('input[name="billing-rate"]:checked');
    const totalDisplay = document.getElementById('arms-calc-total');
    const warningLabel = document.getElementById('arms-calc-warning');

    if (!electInput || !waterInput || !totalDisplay) return;

    const electUsage = parseFloat(electInput.value) || 0;
    const waterUsage = parseFloat(waterInput.value) || 0;
    const rateType = billingRateRadio ? billingRateRadio.value : 'residential';

    // Pricing formulas based on Maltese ARMS Tariffs
    // Electricity service charge: 
    // Residential = €0.33/day (~€9.90/month)
    // Domestic = €0.40/day (~€12.00/month)
    // Electricity kWh rate:
    // Residential: 10.47c for first 2000 kWh per year (avg 166 kWh/month)
    // Domestic: 13.00c flat rate
    
    // Water rate:
    // Residential: €1.40 per m³
    // Domestic: €2.20 per m³ + higher fixed service charge

    let electCost = 0;
    let waterCost = 0;
    let serviceCharge = 0;

    if (rateType === 'residential') {
        serviceCharge = 9.90 + 3.00; // Elec + water service charges
        electCost = electUsage * 0.1047;
        waterCost = waterUsage * 1.40;
        warningLabel.classList.add('hidden');
    } else {
        serviceCharge = 12.00 + 5.50; // Higher service charge
        electCost = electUsage * 0.1300;
        waterCost = waterUsage * 2.20;
        
        // Show difference warning
        const chepTotal = (9.90 + 3.00) + (electUsage * 0.1047) + (waterUsage * 1.40);
        const diff = (serviceCharge + electCost + waterCost) - chepTotal;
        
        warningLabel.classList.remove('hidden');
        document.querySelector('#arms-calc-warning span')?.remove();
        warningLabel.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> You pay €${diff.toFixed(2)} extra per month on domestic rates! Ask your landlord to register you via Form H.`;
    }

    const total = serviceCharge + electCost + waterCost;
    totalDisplay.textContent = `€${total.toFixed(2)}`;
}

// --- WHATSAPP SPLIT SHARING CONSOLE COMPILER ---
function shareGroupSummaryWhatsApp() {
    if (!state.activeGroupId) return;
    
    const group = state.groups.find(g => g.id === state.activeGroupId);
    if (!group) return;

    const resolved = calculateSettlements(state.activeGroupId);
    
    let message = `*MaltaTab Split Summary: ${group.name}*\n`;
    const expensesCount = group.expenses ? group.expenses.length : 0;
    message += `_Total shared expenses: ${expensesCount} logs_\n\n`;
    
    if (resolved.settlements.length === 0) {
        message += `✅ All expenses split equally. Balances settled!`;
    } else {
        message += `⚖️ *Pending Settle Ups:* \n`;
        resolved.settlements.forEach(s => {
            const amtFormatted = state.formatMoney(s.amountEUR, 'EUR');
            message += `• *${s.from}* owes *${s.to}* → _${amtFormatted}_\n`;
        });
        
        message += `\n💬 Settle up via Revolut/Cash, then update in MaltaTab!`;
    }

    const encodedText = encodeURIComponent(message);
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodedText}`;
    
    window.open(whatsappUrl, '_blank');
}



// --- STUDENT PROFILE RENDERING & STATEMENT ENGINE ---
function renderProfile() {
    const textarea = document.getElementById('financial-simple-text');
    if (!textarea) return;

    // Update Profile Card UI fields dynamically
    const avatarInit = document.getElementById('profile-avatar-initial');
    if (avatarInit) avatarInit.textContent = state.profile.name.charAt(0).toUpperCase();

    const nameDisp = document.getElementById('profile-name-display');
    if (nameDisp) nameDisp.textContent = state.profile.name;

    const collegeDisp = document.getElementById('profile-college-display');
    if (collegeDisp) collegeDisp.textContent = state.profile.college;

    const emailDisp = document.getElementById('profile-email-display');
    if (emailDisp) emailDisp.textContent = state.profile.email;

    const maltaPhoneDisp = document.getElementById('profile-malta-phone-display');
    if (maltaPhoneDisp) maltaPhoneDisp.textContent = state.profile.maltaPhone;

    const indiaPhoneDisp = document.getElementById('profile-india-phone-display');
    if (indiaPhoneDisp) indiaPhoneDisp.textContent = state.profile.indiaPhone;

    const addressDisp = document.getElementById('profile-address-display');
    if (addressDisp) addressDisp.textContent = state.profile.address;

    const groupsCountDisp = document.getElementById('profile-groups-count-display');
    if (groupsCountDisp) {
        groupsCountDisp.textContent = state.groups ? state.groups.length : 0;
    }

    // Generate plain text report
    const totals = state.getWalletTotals();
    const spent = state.getCurrentMonthExpenses();
    const limit = state.convert(state.budgetLimit, 'EUR', state.displayCurrency);
    const spentPct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
    
    let summary = `========================================================================\n`;
    summary += `                    MALTA POCKET STATEMENT STATEMENT\n`;
    summary += `========================================================================\n`;
    summary += `Generated on  : ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}\n`;
    summary += `Student Name  : ${state.profile.name || 'Unknown'}\n`;
    summary += `College       : ${state.profile.college || 'N/A'}\n`;
    summary += `Base Currency : ${state.displayCurrency || 'EUR'}\n\n`;
    
    summary += `------------------------------------------------------------------------\n`;
    summary += ` 💰 ACCOUNT BALANCES\n`;
    summary += `------------------------------------------------------------------------\n`;
    summary += `EUR Wallet    : ${state.formatMoney(totals.eur, 'EUR')}\n`;
    summary += `INR Wallet    : ${state.formatMoney(totals.inr, 'INR')}\n`;
    summary += `Combined Net  : ${state.formatMoney(totals.net, state.displayCurrency)}\n\n`;
    
    summary += `------------------------------------------------------------------------\n`;
    summary += ` 📅 MONTHLY BUDGET STATUS\n`;
    summary += `------------------------------------------------------------------------\n`;
    summary += `Limit Amount  : ${state.formatMoney(limit, state.displayCurrency)}\n`;
    summary += `Spent Amount  : ${state.formatMoney(spent, state.displayCurrency)}\n`;
    summary += `Usage Ratio   : ${spentPct}%\n`;
    if (spent > limit) {
        summary += `Budget Status : OVER LIMIT by ${state.formatMoney(spent - limit, state.displayCurrency)}\n\n`;
    } else {
        summary += `Budget Status : Safe (Remaining: ${state.formatMoney(limit - spent, state.displayCurrency)})\n\n`;
    }
    
    summary += `------------------------------------------------------------------------\n`;
    summary += ` 📝 RECORDED TRANSACTIONS LOG\n`;
    summary += `------------------------------------------------------------------------\n`;
    
    const sortedTx = [...state.transactions].sort((a,b) => new Date(b.date) - new Date(a.date));
    if (sortedTx.length === 0) {
        summary += `No transactions logged.\n`;
    } else {
        sortedTx.forEach(t => {
            const sign = t.type === 'income' ? '+' : '-';
            const dateStr = t.date;
            const categoryPadded = t.category.padEnd(10);
            const amtFormatted = `${sign}${state.formatMoney(t.amount, t.currency)}`;
            
            // Compile clean aligned line
            summary += `[${dateStr}] [${categoryPadded}] ${t.title.padEnd(30)} : ${amtFormatted}\n`;
        });
    }
    summary += `========================================================================\n`;
    summary += `                MaltaTab Pocket Companion Finance App\n`;
    summary += `========================================================================\n`;
    
    textarea.value = summary;

    // Sync Card UI updates
    const syncInput = document.getElementById('sync-code-input');
    const connectBtn = document.getElementById('connect-sync-btn');
    const statusRow = document.getElementById('sync-status-row');
    const headerSyncInd = document.getElementById('header-sync-indicator');

    if (state.currentUser) {
        if (syncInput) {
            syncInput.value = state.currentUser.phone;
            syncInput.disabled = true;
        }
        if (connectBtn) {
            connectBtn.innerHTML = '<i class="fa-solid fa-right-from-bracket"></i> Log Out';
            connectBtn.style.backgroundColor = 'rgba(231, 29, 54, 0.2)';
            connectBtn.style.color = 'var(--red)';
            connectBtn.style.border = '1px solid var(--red)';
        }
        if (statusRow) statusRow.classList.remove('hidden');
        if (headerSyncInd) headerSyncInd.classList.remove('hidden');
    } else {
        if (syncInput) {
            syncInput.value = '';
            syncInput.disabled = false;
        }
        if (connectBtn) {
            connectBtn.innerHTML = '<i class="fa-solid fa-link"></i> Connect';
            connectBtn.style.backgroundColor = '';
            connectBtn.style.color = '';
            connectBtn.style.border = '';
        }
        if (statusRow) statusRow.classList.add('hidden');
        if (headerSyncInd) headerSyncInd.classList.add('hidden');
    }
}

// --- CATEGORY BUDGET TRACKERS COMPONENT ---
function renderCategoryTrackers() {
    const listContainer = document.getElementById('category-trackers-list');
    if (!listContainer) return;

    listContainer.innerHTML = '';

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    // Aggregate current month's expenses per category in EUR
    const spentByCategoryEUR = {};
    state.transactions.forEach(t => {
        if (t.type !== 'expense') return;
        const d = new Date(t.date);
        if (d.getFullYear() === currentYear && d.getMonth() === currentMonth) {
            const cat = t.category;
            const amtEUR = state.convert(t.amount, t.currency, 'EUR');
            spentByCategoryEUR[cat] = (spentByCategoryEUR[cat] || 0) + amtEUR;
        }
    });

    const trackingCategories = ['Rent', 'Groceries', 'Utilities', 'Leisure', 'Travel', 'Other'];

    const icons = {
        Rent: 'fa-house',
        Groceries: 'fa-cart-shopping',
        Utilities: 'fa-bolt',
        Leisure: 'fa-pizza-slice',
        Travel: 'fa-plane',
        Other: 'fa-receipt'
    };

    trackingCategories.forEach(cat => {
        const spentEUR = spentByCategoryEUR[cat] || 0;
        const limitEUR = state.categoryLimits[cat] || 0;

        const spentDisplay = state.convert(spentEUR, 'EUR', state.displayCurrency);
        const limitDisplay = state.convert(limitEUR, 'EUR', state.displayCurrency);

        const spentText = state.formatMoney(spentDisplay, state.displayCurrency);
        
        let limitText = 'No limit';
        let pct = 0;
        let progressColor = 'var(--green)';
        let statusClass = 'safe';

        if (limitEUR > 0) {
            pct = Math.round((spentEUR / limitEUR) * 100);
            limitText = state.formatMoney(limitDisplay, state.displayCurrency);
            
            if (pct >= 100) {
                progressColor = 'var(--red)';
                statusClass = 'over';
            } else if (pct >= 80) {
                progressColor = '#ffd700'; // gold warnings
                statusClass = 'warning';
            } else {
                progressColor = 'var(--teal)';
                statusClass = 'safe';
            }
        }

        const barPct = Math.min(100, pct);
        const iconClass = icons[cat] || 'fa-receipt';

        const card = document.createElement('div');
        card.className = 'tracker-item-card';
        
        card.innerHTML = `
            <div class="tracker-header-row">
                <div class="tracker-name-icon">
                    <i class="fa-solid ${iconClass}"></i>
                    <span>${cat}</span>
                </div>
                <button class="tracker-limit-edit" onclick="window.openEditCategoryLimitModal('${cat}')">
                    <span>${limitText}</span> <i class="fa-solid fa-pen" style="font-size: 10px;"></i>
                </button>
            </div>
            <div class="tracker-bar-wrapper">
                <div class="tracker-bar-fill" style="width: ${barPct}%; background-color: ${progressColor};"></div>
            </div>
            <div class="tracker-footer-row">
                <span>Spent: ${spentText}</span>
                <span class="tracker-pct-label ${statusClass}">${limitEUR > 0 ? `${pct}%` : 'Off'}</span>
            </div>
        `;
        
        listContainer.appendChild(card);
    });
}

window.openEditCategoryLimitModal = function(catName) {
    const limitEUR = state.categoryLimits[catName] || 0;
    const limitDisplay = state.convert(limitEUR, 'EUR', state.displayCurrency);
    
    const label = document.getElementById('edit-cat-limit-label');
    if (label) label.textContent = `Set Limit for ${catName} (${state.displayCurrency})`;

    const nameInput = document.getElementById('edit-cat-limit-name');
    if (nameInput) nameInput.value = catName;

    const limitInput = document.getElementById('edit-cat-limit-input');
    if (limitInput) limitInput.value = limitDisplay > 0 ? Math.round(limitDisplay) : '';

    // Show modal
    document.getElementById('edit-cat-limit-modal')?.classList.remove('hidden');
};

// --- CONTROLLER / EVENT ACTIONS ---

window.deleteTransaction = function(id) {
    state.transactions = state.transactions.filter(t => t.id !== id);
    state.saveToStorage();
    renderAll();
};



window.deleteGroupExpense = async function(groupId, expenseId) {
    const group = state.groups.find(g => g.id === groupId);
    if (group) {
        group.expenses = ensureArray(group.expenses).filter(e => e.id !== expenseId);
        await state.saveGroupToCloud(group);
        state.resyncAllGroupExpenses();
        state.saveToStorage();
        renderAll();
    }
};

window.recordSettlement = async function(groupId, fromPhone, toPhone, amount, currency) {
    const group = state.groups.find(g => g.id === groupId);
    if (!group) return;

    const fromName = getMemberName(group, fromPhone);
    const toName = getMemberName(group, toPhone);

    if (await showConfirm(`Record payment: ${fromName} paid ${toName} ${state.formatMoney(amount, currency)} to settle debt?`)) {
        const today = new Date().toISOString().split('T')[0];
        const newExpense = {
            id: 'ge_' + Date.now(),
            title: `Settle: ${fromName} paid ${toName}`,
            amount: amount,
            payer: fromPhone,
            currency: currency,
            category: 'Other',
            splitBetween: [toPhone],
            date: today
        };

        group.expenses = ensureArray(group.expenses);
        group.expenses.push(newExpense);
        await state.saveGroupToCloud(group);
        state.resyncAllGroupExpenses();
        state.saveToStorage();
        renderAll();
    }
};

window.removeGroupMember = async function(groupId, memberPhone) {
    const group = state.groups.find(g => g.id === groupId);
    if (group) {
        const memberName = getMemberName(group, memberPhone);
        const myPhone = state.currentUser ? state.currentUser.phone : '';
        const isAdmin = isGroupAdmin(group);
        const isSelf = memberPhone === myPhone;

        if (!isAdmin && !isSelf) {
            showToast('Only the group admin can remove other members.', 'error');
            return;
        }

        const confirmMsg = isSelf 
            ? `Are you sure you want to exit the group? Past expenses involving you will still be computed.`
            : `Are you sure you want to remove ${memberName} from active group splits? Past expenses involving ${memberName} will still be computed.`;

        if (await showConfirm(confirmMsg)) {
            group.members = ensureArray(group.members).filter(m => m.phone !== memberPhone);
            await state.saveGroupToCloud(group);
            await state.removeGroupIdFromUser(memberPhone, group.id);
            
            if (isSelf) {
                state.groups = ensureArray(state.groups).filter(g => g.id !== group.id);
                state.activeGroupId = null;
            }
            state.saveToStorage();
            renderAll();
        }
    }
};

// Local cache for Super Admin data to allow instant searching and filtering
state.adminUsers = [];
state.adminGroups = [];

async function loadSuperAdminData() {
    const usersList = document.getElementById('admin-users-list');
    const groupsList = document.getElementById('admin-groups-list');
    
    if (usersList) usersList.innerHTML = '<div class="admin-loading"><i class="fa-solid fa-spinner fa-spin"></i> Loading users directory...</div>';
    if (groupsList) groupsList.innerHTML = '<div class="admin-loading"><i class="fa-solid fa-spinner fa-spin"></i> Loading groups directory...</div>';

    try {
        // Fetch all data from Firebase root
        const snapshot = await database.ref('/').once('value');
        const data = snapshot.val() || {};
        
        const users = [];
        const groups = [];
        
        Object.keys(data).forEach(key => {
            if (key.startsWith('user-')) {
                const u = data[key];
                if (u && u.phone) users.push(u);
            } else if (key.startsWith('group-')) {
                const g = data[key];
                if (g && g.id) groups.push(g);
            }
        });

        state.adminUsers = users;
        state.adminGroups = groups;

        if (state.currentUser && state.currentUser.isSuperAdmin) {
            renderSuperAdminDashboard();
        } else {
            renderAdminUsers();
            renderAdminGroups();
        }
    } catch (err) {
        console.error("Super Admin Load failed:", err);
        if (usersList) usersList.innerHTML = `<div class="admin-error"><i class="fa-solid fa-triangle-exclamation"></i> Load failed: ${err.message}</div>`;
        if (groupsList) groupsList.innerHTML = `<div class="admin-error"><i class="fa-solid fa-triangle-exclamation"></i> Load failed: ${err.message}</div>`;
    }
}

function renderSuperAdminDashboard() {
    // 1. Calculate stats
    const totalUsers = state.adminUsers.filter(u => !u.isSuperAdmin && u.phone !== '1234567890').length;
    const totalGroups = state.adminGroups.length;
    
    let totalTxs = 0;
    state.adminGroups.forEach(g => {
        if (g.expenses) {
            totalTxs += g.expenses.length;
        }
    });
    state.adminUsers.forEach(u => {
        if (u.transactions) {
            totalTxs += u.transactions.length;
        }
    });
    
    // 2. Populate stats cards
    const usersStat = document.getElementById('admin-stat-users');
    const groupsStat = document.getElementById('admin-stat-groups');
    const txsStat = document.getElementById('admin-stat-txs');
    
    if (usersStat) usersStat.textContent = totalUsers;
    if (groupsStat) groupsStat.textContent = totalGroups;
    if (txsStat) txsStat.textContent = totalTxs;
    
    // 3. Render directories
    renderAdminUsers();
    renderAdminGroups();

    // 4. Populate Admin Profile fields
    const adminObj = state.adminUsers.find(u => u.phone === '1234567890') || {};
    const pName = document.getElementById('admin-profile-name');
    const pPhone = document.getElementById('admin-profile-phone');
    const pPass = document.getElementById('admin-profile-password');
    const pCollege = document.getElementById('admin-profile-college');
    const pEmail = document.getElementById('admin-profile-email');
    const pAddress = document.getElementById('admin-profile-address');
    
    if (pName && document.activeElement !== pName) pName.value = adminObj.name || 'Admin';
    if (pPhone && document.activeElement !== pPhone) pPhone.value = adminObj.phone || '1234567890';
    if (pPass && document.activeElement !== pPass) pPass.value = adminObj.password || 'Admin$7890';
    if (pCollege && document.activeElement !== pCollege) pCollege.value = adminObj.profile?.college || 'System';
    if (pEmail && document.activeElement !== pEmail) pEmail.value = adminObj.profile?.email || 'admin@maltatab.com';
    if (pAddress && document.activeElement !== pAddress) pAddress.value = adminObj.profile?.address || 'System Office';
}

function renderAdminUsers() {
    const container = document.getElementById('admin-users-list');
    if (!container) return;

    const query = (document.getElementById('admin-users-search')?.value || '').toLowerCase().trim();
    
    const filteredUsers = state.adminUsers.filter(u => {
        // Exclude the Super Admin themselves from the user directory
        if (u.isSuperAdmin || u.phone === '1234567890') return false;
        const name = (u.name || '').toLowerCase();
        const phone = (u.phone || '').toLowerCase();
        const college = (u.profile?.college || '').toLowerCase();
        return name.includes(query) || phone.includes(query) || college.includes(query);
    });

    if (filteredUsers.length === 0) {
        container.innerHTML = '<div class="admin-loading" style="grid-column:1/-1;">No matching users found.</div>';
        return;
    }

    container.innerHTML = filteredUsers.map(u => {
        const initial = (u.name || 'U')[0].toUpperCase();
        const groupsCount = u.groups ? u.groups.length : 0;
        const txsCount = u.transactions ? u.transactions.length : 0;
        const college = u.profile?.college || 'Not Specified';
        const email = u.profile?.email || 'No email';
        const budget = u.budgetLimit ? `€${u.budgetLimit.toFixed(2)}` : '€350.00';
        
        // Groups detail calculation
        const createdGroupsList = state.adminGroups.filter(g => g.creatorPhone === u.phone);
        const createdNames = createdGroupsList.map(g => g.name).join(', ') || 'None';
        
        const joinedIds = u.groups ? u.groups.filter(id => !createdGroupsList.some(cg => cg.id === id)) : [];
        const joinedNames = state.adminGroups.filter(g => joinedIds.includes(g.id)).map(g => g.name).join(', ') || 'None';
        
        return `
            <div class="admin-card">
                <div class="admin-card-header">
                    <div class="admin-card-avatar">${escapeHTML(initial)}</div>
                    <div class="admin-card-title-block">
                        <h3>${escapeHTML(u.name || 'Anonymous')}</h3>
                        <p><i class="fa-solid fa-phone"></i> ${escapeHTML(u.phone)}</p>
                    </div>
                </div>
                <div class="admin-card-body">
                    <div class="detail-row" style="flex-direction:row; justify-content:space-between; align-items:center; margin-top: 4px;">
                        <span class="label">Groups Admin:</span>
                        <span class="val" style="font-weight:600; font-size:14px; color:var(--accent-gold);">${createdGroupsList.length}</span>
                    </div>
                    <div class="detail-row" style="flex-direction:row; justify-content:space-between; align-items:center; margin-top: 4px;">
                        <span class="label">Groups Included:</span>
                        <span class="val" style="font-weight:600; font-size:14px; color:var(--accent-blue);">${joinedIds.length}</span>
                    </div>
                </div>
                <div class="admin-card-footer" style="display: flex; gap: 8px; flex-wrap: wrap; width: 100%;">
                    <button class="btn btn-primary btn-sm" style="font-size:11px; padding: 4px 8px; flex: 1; min-width: 60px;" onclick="window.adminOpenUserDetails('${u.phone}')"><i class="fa-solid fa-circle-info"></i> Details</button>
                    <button class="btn btn-secondary btn-sm" style="font-size:11px; padding: 4px 8px; flex: 1; min-width: 60px;" onclick="window.adminOpenEditUser('${u.phone}')"><i class="fa-solid fa-user-pen"></i> Edit</button>
                    <button class="btn btn-secondary btn-sm" style="border-color:rgba(231, 29, 54, 0.3); color:var(--red) !important; font-size:11px; padding: 4px 8px; flex: 1; min-width: 60px;" onclick="window.adminDeleteUser('${u.phone}')"><i class="fa-solid fa-trash-can"></i> Delete</button>
                </div>
            </div>
        `;
    }).join('');
}

function renderAdminGroups() {
    const container = document.getElementById('admin-groups-list');
    if (!container) return;

    const query = (document.getElementById('admin-groups-search')?.value || '').toLowerCase().trim();

    const filteredGroups = state.adminGroups.filter(g => {
        const name = (g.name || '').toLowerCase();
        const desc = (g.description || '').toLowerCase();
        return name.includes(query) || desc.includes(query);
    });

    if (filteredGroups.length === 0) {
        container.innerHTML = '<div class="admin-loading" style="grid-column:1/-1;">No matching groups found.</div>';
        return;
    }

    container.innerHTML = filteredGroups.map(g => {
        const initial = (g.name || 'G')[0].toUpperCase();
        const membersList = g.members ? g.members.map(m => m.name).join(', ') : 'None';
        const membersCount = g.members ? g.members.length : 0;
        const expensesCount = g.expenses ? g.expenses.length : 0;
        const creator = g.creatorPhone || 'Unknown Creator';
        
        // Calculate total expenses in EUR
        let totalEUR = 0;
        if (g.expenses) {
            g.expenses.forEach(e => {
                totalEUR += state.convert(e.amount, e.currency, 'EUR');
            });
        }

        return `
            <div class="admin-card">
                <div class="admin-card-header">
                    <div class="admin-card-avatar" style="background: linear-gradient(135deg, #4cc9f0, #4361ee); color:#fff; display:flex; align-items:center; justify-content:center; border-radius:50%;">${escapeHTML(initial)}</div>
                    <div class="admin-card-title-block">
                        <h3>${escapeHTML(g.name)}</h3>
                        <p><i class="fa-solid fa-hashtag"></i> ID: ${escapeHTML(g.id)}</p>
                    </div>
                </div>
                <div class="admin-card-body">
                    <div class="detail-row" style="flex-direction:column; gap:4px;">
                        <span class="label">Description:</span>
                        <span class="val" style="font-weight:400; font-style:italic;">${escapeHTML(g.description || 'No description')}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Creator Phone:</span>
                        <span class="val">${escapeHTML(creator)}</span>
                    </div>
                    <div class="detail-row" style="flex-direction:column; gap:4px; margin-top:4px;">
                        <span class="label">Members (${membersCount}):</span>
                        <span class="val" style="font-weight:400; font-size:12px; color:var(--text-secondary); line-height:1.4;">${escapeHTML(membersList)}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Expenses Count:</span>
                        <span class="val">${expensesCount} expenses</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Total Expense Volume:</span>
                        <span class="val" style="color:var(--accent-gold); font-weight:700;">€${totalEUR.toFixed(2)}</span>
                    </div>
                </div>
                <div class="admin-card-footer" style="display: flex; gap: 8px; flex-wrap: wrap; width: 100%;">
                    <button class="btn btn-primary btn-sm" style="font-size:11px; padding: 4px 8px; flex: 1; min-width: 60px;" onclick="window.adminOpenGroupDetails('${g.id}')"><i class="fa-solid fa-circle-info"></i> Details</button>
                    <button class="btn btn-secondary btn-sm" style="border-color:rgba(231, 29, 54, 0.3); color:var(--red) !important; font-size:11px; padding: 4px 8px; flex: 1; min-width: 60px;" onclick="window.adminDeleteGroup('${g.id}')"><i class="fa-solid fa-trash-can"></i> Delete</button>
                </div>
            </div>
        `;
    }).join('');
}

window.adminOpenGroupDetails = function(groupId) {
    const group = state.adminGroups.find(g => g.id === groupId);
    if (!group) return;
    
    const modal = document.getElementById('admin-group-details-modal');
    if (!modal) return;
    
    // Set headers
    const initial = (group.name || 'G')[0].toUpperCase();
    const avatarEl = document.getElementById('admin-group-details-avatar');
    if (avatarEl) {
        avatarEl.textContent = initial;
    }
    document.getElementById('admin-group-details-name').textContent = group.name || 'Unnamed Group';
    document.getElementById('admin-group-details-id').textContent = group.id;
    
    // Calculate total expense volume
    let totalEUR = 0;
    if (group.expenses) {
        group.expenses.forEach(e => {
            totalEUR += state.convert(e.amount, e.currency, 'EUR');
        });
    }
    
    // Populate Overview Info
    document.getElementById('det-group-desc').textContent = group.description || 'No description provided';
    document.getElementById('det-group-creator').textContent = group.creatorPhone || 'Unknown Creator';
    document.getElementById('det-group-member-count').textContent = group.members ? group.members.length : 0;
    document.getElementById('det-group-spending').textContent = `€${totalEUR.toFixed(2)}`;
    document.getElementById('det-group-expense-count').textContent = group.expenses ? group.expenses.length : 0;
    
    // Populate Members List Block
    const membersList = document.getElementById('admin-group-members-list');
    membersList.innerHTML = '';
    const groupMembers = group.members || [];
    
    if (groupMembers.length === 0) {
        membersList.innerHTML = '<li class="member-item" style="color:var(--text-secondary); font-style:italic; border-bottom:none;">No active members.</li>';
    } else {
        // Calculate net balances inside the group
        const netBalances = {};
        groupMembers.forEach(m => netBalances[m.phone] = 0);
        if (group.expenses) {
            group.expenses.forEach(e => {
                const splitCount = e.splitBetween ? e.splitBetween.length : 1;
                const share = e.amount / splitCount;
                if (netBalances[e.payer] !== undefined) netBalances[e.payer] += e.amount;
                if (e.splitBetween) {
                    e.splitBetween.forEach(phone => {
                        if (netBalances[phone] !== undefined) netBalances[phone] -= share;
                    });
                }
            });
        }

        groupMembers.forEach(m => {
            const isCreator = group.creatorPhone === m.phone;
            const roleBadge = isCreator ? ' <span class="admin-badge" style="background:var(--accent-gold); color:#1a1c24; margin-left:6px;"><i class="fa-solid fa-crown"></i> Creator</span>' : '';
            const bal = netBalances[m.phone] || 0;
            const balFormatted = bal >= 0 ? `+€${bal.toFixed(2)}` : `-€${Math.abs(bal).toFixed(2)}`;
            const balColor = bal >= 0 ? 'var(--green)' : 'var(--red)';
            
            const li = document.createElement('li');
            li.className = 'member-item';
            li.style.justifyContent = 'space-between';
            li.style.width = '100%';
            li.innerHTML = `
                <div style="display:flex; align-items:center; gap:8px;">
                    <i class="fa-solid fa-user" style="color:var(--accent-gold);"></i>
                    <div>
                        <span style="font-weight:600;">${escapeHTML(m.name)}</span>${roleBadge}
                        <div style="font-size:11px; color:var(--text-secondary);">${escapeHTML(m.phone)}</div>
                    </div>
                </div>
                <span style="font-size:12px; font-weight:700; color:${balColor};">${balFormatted}</span>
            `;
            membersList.appendChild(li);
        });
    }
    
    // Populate Expenses Block
    const expensesList = document.getElementById('admin-group-expenses-list');
    expensesList.innerHTML = '';
    const groupExpenses = group.expenses || [];
    
    if (groupExpenses.length === 0) {
        expensesList.innerHTML = '<li style="color:var(--text-secondary); font-style:italic; padding: 12px 0; text-align:center; font-size:13px;">No shared expenses in this group.</li>';
    } else {
        // Sort expenses by date descending if available
        const sortedExpenses = [...groupExpenses].sort((a, b) => {
            const dateA = a.date ? new Date(a.date).getTime() : 0;
            const dateB = b.date ? new Date(b.date).getTime() : 0;
            return dateB - dateA;
        });
        
        sortedExpenses.forEach(exp => {
            const payerName = group.members.find(m => m.phone === exp.payer)?.name || exp.payer;
            const dateFormatted = exp.date ? new Date(exp.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Unknown Date';
            const amountFormatted = state.formatMoney(exp.amount, exp.currency);
            
            const li = document.createElement('li');
            li.style.display = 'flex';
            li.style.justifyContent = 'space-between';
            li.style.alignItems = 'center';
            li.style.padding = '10px 0';
            li.style.borderBottom = '1px solid rgba(255,255,255,0.05)';
            li.innerHTML = `
                <div style="display:flex; align-items:center; gap:10px;">
                    <div style="width:30px; height:30px; border-radius:50%; background:rgba(255,255,255,0.03); display:flex; align-items:center; justify-content:center; color:var(--accent-gold); flex-shrink:0;">
                        <i class="fa-solid fa-file-invoice-dollar"></i>
                    </div>
                    <div>
                        <div style="font-size:13px; font-weight:600;">
                            ${escapeHTML(exp.title || 'Expense')}
                        </div>
                        <div style="font-size:11px; color:var(--text-secondary); margin-top:2px;">
                            <span>Paid by: <strong>${escapeHTML(payerName)}</strong></span> &bull; <span>${dateFormatted}</span> &bull; <span>${escapeHTML(exp.category || 'Other')}</span>
                        </div>
                    </div>
                </div>
                <div style="font-weight:700; font-size:13px; color:var(--text-primary);">
                    ${amountFormatted}
                </div>
            `;
            expensesList.appendChild(li);
        });
    }
    
    // Default tab active: Overview
    document.getElementById('admin-group-tab-info').click();
    
    modal.classList.remove('hidden');
};

function setupGroupDetailsModalTabs() {
    const tabInfo = document.getElementById('admin-group-tab-info');
    const tabMembers = document.getElementById('admin-group-tab-members');
    const tabExpenses = document.getElementById('admin-group-tab-expenses');
    
    const blockInfo = document.getElementById('admin-group-block-info');
    const blockMembers = document.getElementById('admin-group-block-members');
    const blockExpenses = document.getElementById('admin-group-block-expenses');
    
    const activateTab = (activeTab, activeBlock) => {
        [tabInfo, tabMembers, tabExpenses].forEach(t => t?.classList.remove('active'));
        [blockInfo, blockMembers, blockExpenses].forEach(b => b?.classList.add('hidden'));
        
        activeTab?.classList.add('active');
        activeBlock?.classList.remove('hidden');
    };
    
    tabInfo?.addEventListener('click', () => activateTab(tabInfo, blockInfo));
    tabMembers?.addEventListener('click', () => activateTab(tabMembers, blockMembers));
    tabExpenses?.addEventListener('click', () => activateTab(tabExpenses, blockExpenses));
}

window.toggleFieldPasswordVisibility = function(fieldId) {
    const input = document.getElementById(fieldId);
    if (!input) return;
    
    const button = input.nextElementSibling;
    if (!button) return;
    
    const icon = button.querySelector('i');
    if (!icon) return;
    
    if (input.type === 'password') {
        input.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        input.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
};

window.adminOpenEditUser = function(phone) {
    const user = state.adminUsers.find(u => u.phone === phone);
    if (!user) return;
    
    const modal = document.getElementById('admin-edit-user-modal');
    if (!modal) return;
    
    document.getElementById('admin-edit-user-orig-phone').value = user.phone;
    document.getElementById('admin-edit-user-name').value = user.name || '';
    document.getElementById('admin-edit-user-phone').value = user.phone || '';
    document.getElementById('admin-edit-user-password').value = user.password || '';
    document.getElementById('admin-edit-user-college').value = user.profile?.college || '';
    document.getElementById('admin-edit-user-email').value = user.profile?.email || '';
    document.getElementById('admin-edit-user-malta-phone').value = user.profile?.maltaPhone || '';
    document.getElementById('admin-edit-user-india-phone').value = user.profile?.indiaPhone || '';
    document.getElementById('admin-edit-user-address').value = user.profile?.address || '';
    
    modal.classList.remove('hidden');
};

window.adminOpenUserDetails = function(phone) {
    const user = state.adminUsers.find(u => u.phone === phone);
    if (!user) return;
    
    const modal = document.getElementById('admin-user-details-modal');
    if (!modal) return;
    
    // Set headers
    const initial = (user.name || 'U')[0].toUpperCase();
    const avatarEl = document.getElementById('admin-details-avatar');
    if (avatarEl) {
        avatarEl.textContent = initial;
    }
    document.getElementById('admin-details-name').textContent = user.name || 'Anonymous';
    document.getElementById('admin-details-phone').textContent = user.phone;
    
    // Populate Info Block
    document.getElementById('det-college').textContent = user.profile?.college || 'Not Specified';
    document.getElementById('det-email').textContent = user.profile?.email || 'Not Specified';
    document.getElementById('det-malta-phone').textContent = user.profile?.maltaPhone || 'Not Specified';
    document.getElementById('det-india-phone').textContent = user.profile?.indiaPhone || 'Not Specified';
    document.getElementById('det-address').textContent = user.profile?.address || 'Not Specified';
    document.getElementById('det-password').textContent = user.password || 'Not Set';
    document.getElementById('det-budget').textContent = user.budgetLimit ? `€${user.budgetLimit.toFixed(2)}` : '€350.00';
    
    // Populate Groups Block
    const groupsList = document.getElementById('admin-details-groups-list');
    groupsList.innerHTML = '';
    const userGroupIds = user.groups || [];
    
    if (userGroupIds.length === 0) {
        groupsList.innerHTML = '<li style="color:var(--text-secondary); font-style:italic; padding: 12px 0; text-align:center; list-style:none;">Not a member of any roommate groups.</li>';
    } else {
        const created = [];
        const joined = [];
        
        userGroupIds.forEach(gid => {
            const group = state.adminGroups.find(g => g.id === gid);
            if (group) {
                if (group.creatorPhone === user.phone) {
                    created.push(group);
                } else {
                    joined.push(group);
                }
            }
        });
        
        let htmlContent = '';
        
        if (created.length > 0) {
            htmlContent += `<div style="font-weight:700; font-size:12px; color:var(--accent-gold); margin-top:8px; margin-bottom:8px; display:flex; align-items:center; gap:6px;"><i class="fa-solid fa-crown"></i> Groups Created (${created.length}):</div>`;
            created.forEach(group => {
                let totalEUR = 0;
                if (group.expenses) {
                    group.expenses.forEach(e => {
                        totalEUR += state.convert(e.amount, e.currency, 'EUR');
                    });
                }
                const mCount = group.members ? group.members.length : 0;
                htmlContent += `
                    <li class="member-item" style="justify-content:space-between; width:100%; border-bottom:1px solid rgba(255,255,255,0.03); padding:10px 0; align-items:flex-start; list-style:none;">
                        <div style="display:flex; align-items:flex-start; gap:8px;">
                            <i class="fa-solid fa-folder-open" style="color:var(--accent-gold); margin-top:4px;"></i>
                            <div>
                                <span style="font-weight:600; font-size:13px; color:var(--text-primary);">${group.name}</span>
                                <div style="font-size:11px; color:var(--text-secondary); margin-top:2px;">ID: ${group.id}</div>
                                <div style="font-size:11px; color:var(--text-secondary); font-style:italic; margin-top:2px;">${group.description || 'No description'}</div>
                            </div>
                        </div>
                        <div style="text-align:right;">
                            <span style="font-size:12px; color:var(--text-primary); display:block; font-weight:600;">${mCount} members</span>
                            <span style="font-size:11px; color:var(--accent-gold); display:block; margin-top:2px; font-weight:700;">€${totalEUR.toFixed(2)} Vol</span>
                        </div>
                    </li>
                `;
            });
        }
        
        if (joined.length > 0) {
            htmlContent += `<div style="font-weight:700; font-size:12px; color:#4cc9f0; margin-top:16px; margin-bottom:8px; display:flex; align-items:center; gap:6px;"><i class="fa-solid fa-people-group"></i> Joined Group Memberships (${joined.length}):</div>`;
            joined.forEach(group => {
                let totalEUR = 0;
                if (group.expenses) {
                    group.expenses.forEach(e => {
                        totalEUR += state.convert(e.amount, e.currency, 'EUR');
                    });
                }
                const mCount = group.members ? group.members.length : 0;
                htmlContent += `
                    <li class="member-item" style="justify-content:space-between; width:100%; border-bottom:1px solid rgba(255,255,255,0.03); padding:10px 0; align-items:flex-start; list-style:none;">
                        <div style="display:flex; align-items:flex-start; gap:8px;">
                            <i class="fa-solid fa-folder" style="color:#4cc9f0; margin-top:4px;"></i>
                            <div>
                                <span style="font-weight:600; font-size:13px; color:var(--text-primary);">${group.name}</span>
                                <div style="font-size:11px; color:var(--text-secondary); margin-top:2px;">ID: ${group.id}</div>
                                <div style="font-size:11px; color:var(--text-secondary); font-style:italic; margin-top:2px;">${group.description || 'No description'}</div>
                            </div>
                        </div>
                        <div style="text-align:right;">
                            <span style="font-size:12px; color:var(--text-primary); display:block; font-weight:600;">${mCount} members</span>
                            <span style="font-size:11px; color:var(--text-secondary); display:block; margin-top:2px;">€${totalEUR.toFixed(2)} Vol</span>
                        </div>
                    </li>
                `;
            });
        }
        
        groupsList.innerHTML = htmlContent;
    }
    
    // Populate Transactions Block
    const txsList = document.getElementById('admin-details-txs-list');
    txsList.innerHTML = '';
    const userTxs = user.transactions || [];
    
    if (userTxs.length === 0) {
        txsList.innerHTML = '<li style="color:var(--text-secondary); font-style:italic; padding: 12px 0; text-align:center; font-size:13px;">No personal transactions logged.</li>';
    } else {
        // Sort transactions descending by date
        const sortedTxs = [...userTxs].sort((a, b) => new Date(b.date) - new Date(a.date));
        sortedTxs.forEach(tx => {
            const dateStr = new Date(tx.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
            const amountFormatted = state.formatMoney(tx.amount, tx.currency);
            
            // Try to find if this tx is associated with a group
            let groupMeta = '';
            if (tx.groupId) {
                const group = state.adminGroups.find(g => g.id === tx.groupId);
                if (group) {
                    groupMeta = `<span style="font-size:10px; color:var(--accent-gold); background:rgba(255,184,0,0.08); padding:2px 6px; border-radius:10px; margin-left:6px; display:inline-flex; align-items:center; gap:3px;"><i class="fa-solid fa-people-group"></i> ${group.name}</span>`;
                }
            }
            
            const isExpense = tx.type === 'expense' || tx.amount < 0 || !tx.type;
            const txIcon = isExpense ? 'fa-arrow-up-from-bracket' : 'fa-arrow-down-to-bracket';
            const txIconColor = isExpense ? 'var(--red)' : 'var(--green)';
            
            const li = document.createElement('li');
            li.style.display = 'flex';
            li.style.justifyContent = 'space-between';
            li.style.alignItems = 'center';
            li.style.padding = '10px 0';
            li.style.borderBottom = '1px solid rgba(255,255,255,0.05)';
            li.innerHTML = `
                <div style="display:flex; align-items:center; gap:10px;">
                    <div style="width:30px; height:30px; border-radius:50%; background:rgba(255,255,255,0.03); display:flex; align-items:center; justify-content:center; color:${txIconColor}; flex-shrink:0;">
                        <i class="fa-solid ${txIcon}"></i>
                    </div>
                    <div>
                        <div style="font-size:13px; font-weight:600; display:flex; align-items:center; flex-wrap:wrap;">
                            ${tx.description || 'Transaction'}${groupMeta}
                        </div>
                        <div style="font-size:11px; color:var(--text-secondary); margin-top:2px;">
                            <span>${dateStr}</span> &bull; <span style="text-transform: capitalize;">${tx.category || 'Other'}</span>
                        </div>
                    </div>
                </div>
                <div style="font-weight:700; font-size:13px; color:${isExpense ? 'var(--red)' : 'var(--green)'};">
                    ${isExpense ? '-' : '+'}${amountFormatted}
                </div>
            `;
            txsList.appendChild(li);
        });
    }
    
    // Default to profile info tab active
    document.getElementById('admin-details-tab-info').click();
    
    modal.classList.remove('hidden');
};

function setupDetailsModalTabs() {
    const tabInfo = document.getElementById('admin-details-tab-info');
    const tabGroups = document.getElementById('admin-details-tab-groups');
    const tabTxs = document.getElementById('admin-details-tab-txs');
    
    const blockInfo = document.getElementById('admin-details-block-info');
    const blockGroups = document.getElementById('admin-details-block-groups');
    const blockTxs = document.getElementById('admin-details-block-txs');
    
    const activateTab = (activeTab, activeBlock) => {
        [tabInfo, tabGroups, tabTxs].forEach(t => t?.classList.remove('active'));
        [blockInfo, blockGroups, blockTxs].forEach(b => b?.classList.add('hidden'));
        
        activeTab?.classList.add('active');
        activeBlock?.classList.remove('hidden');
    };
    
    tabInfo?.addEventListener('click', () => activateTab(tabInfo, blockInfo));
    tabGroups?.addEventListener('click', () => activateTab(tabGroups, blockGroups));
    tabTxs?.addEventListener('click', () => activateTab(tabTxs, blockTxs));
}

window.toggleAdminPasswordReveal = function(phone) {
    const masked = document.getElementById(`pwd-masked-${phone}`);
    const plain = document.getElementById(`pwd-plain-${phone}`);
    if (masked && plain) {
        masked.classList.toggle('hidden');
        plain.classList.toggle('hidden');
    }
};

window.adminDeleteUser = async function(phone) {
    if (await showConfirm(`⚠️ WARNING: Are you sure you want to delete user ${phone}? This will permanently delete their account and records from the database.`)) {
        const btn = event?.currentTarget;
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Deleting...';
        }
        
        try {
            // Delete user record from cloud
            await cloudDelete('user-' + phone);

            // Also, clean up this user from all groups they are a member of
            for (const group of state.adminGroups) {
                const isMember = group.members && group.members.some(m => m.phone === phone);
                if (isMember) {
                    group.members = group.members.filter(m => m.phone !== phone);
                    await cloudPost('group-' + group.id, group);
                }
            }

            console.log(`User ${phone} deleted by Admin.`);
            await loadSuperAdminData();
        } catch (err) {
            console.error(`Failed to delete user ${phone}:`, err);
            showToast(`Delete failed: ${err.message}`, 'error');
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-trash-can"></i> Delete User';
            }
        }
    }
};

window.adminDeleteGroup = async function(groupId) {
    if (await showConfirm(`⚠️ WARNING: Are you sure you want to delete group ${groupId}? This will permanently delete the group ledger and unlink it from all members.`)) {
        const btn = event?.currentTarget;
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Deleting...';
        }

        try {
            // Delete group record from cloud
            await cloudDelete('group-' + groupId);

            // Scrape all users and remove this group ID from their profiles
            for (const user of state.adminUsers) {
                if (user.groups && user.groups.includes(groupId)) {
                    user.groups = user.groups.filter(id => id !== groupId);
                    await cloudPost('user-' + user.phone, user);
                }
            }

            console.log(`Group ${groupId} deleted by Admin.`);
            await loadSuperAdminData();
        } catch (err) {
            console.error(`Failed to delete group ${groupId}:`, err);
            showToast(`Delete failed: ${err.message}`, 'error');
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-trash-can"></i> Delete Group';
            }
        }
    }
};

function selectGroup(id) {
    state.activeGroupId = id;
    renderAll();
}

function renderAll() {
    if (state.currentUser && state.currentUser.isSuperAdmin) {
        state.currentView = 'dashboard';
    }
    updateStaticUI();
    
    // Hide all views first
    document.querySelectorAll('.app-view').forEach(view => view.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.bottom-nav-btn').forEach(btn => btn.classList.remove('active'));

    // Highlight menu button
    const view = state.currentView;
    const viewEl = document.getElementById(`${view}-view`);
    if (viewEl) viewEl.classList.add('active');

    // Sidebar highlight
    document.querySelector(`.nav-btn[data-view="${view}"]`)?.classList.add('active');
    // Bottom nav highlight
    document.querySelector(`.bottom-nav-btn[data-view="${view}"]`)?.classList.add('active');

    if (view === 'dashboard') {
        renderDashboard();
    } else if (view === 'groups') {
        renderGroups();
    } else if (view === 'analytics') {
        renderAnalytics();
    } else if (view === 'profile') {
        renderProfile();
    }
}

// --- ADMINISTRATIVE FEATURES (LOGS & ANNOUNCEMENTS) ---
async function renderAdminLogs() {
    const listContainer = document.getElementById('admin-logs-list');
    if (!listContainer) return;
    listContainer.innerHTML = '<div style="color:var(--text-secondary); text-align:center; padding:20px;"><i class="fa-solid fa-spinner fa-spin"></i> Loading diagnostic logs...</div>';
    try {
        const snapshot = await database.ref('system-logs').once('value');
        const data = snapshot.val();
        if (!data) {
            listContainer.innerHTML = '<div style="color:var(--text-secondary); font-style:italic; padding:20px; text-align:center;">No system logs found. System is healthy!</div>';
            return;
        }
        const logs = Object.values(data).sort((a, b) => b.timestamp - a.timestamp);
        listContainer.innerHTML = logs.map(l => {
            const timeStr = new Date(l.timestamp).toLocaleString();
            let badgeClass = 'info';
            if (l.type === 'ERROR') badgeClass = 'error';
            if (l.type === 'WARNING') badgeClass = 'warning';
            const contextHtml = l.context ? `<div class="log-context">${l.context}</div>` : '';
            return `
                <div class="log-item">
                    <div class="log-header">
                        <span class="log-badge ${badgeClass}">${l.type}</span>
                        <span class="log-time">${timeStr}</span>
                    </div>
                    <div class="log-msg">${l.message}</div>
                    ${contextHtml}
                </div>
            `;
        }).join('');
    } catch (err) {
        listContainer.innerHTML = `<div style="color:var(--red); padding:20px; text-align:center;">Error fetching logs: ${err.message}</div>`;
    }
}

async function clearAdminLogs() {
    if (!confirm('Are you sure you want to clear all diagnostics and system logs?')) return;
    const listContainer = document.getElementById('admin-logs-list');
    if (listContainer) {
        listContainer.innerHTML = '<div style="color:var(--text-secondary); text-align:center; padding:20px;"><i class="fa-solid fa-spinner fa-spin"></i> Clearing logs...</div>';
    }
    try {
        await database.ref('system-logs').remove();
        showToast('System logs cleared successfully.', 'success');
        renderAdminLogs();
    } catch (err) {
        showToast('Failed to clear logs: ' + err.message, 'error');
    }
}

async function loadCurrentAnnouncementIntoForm() {
    const msgInput = document.getElementById('broadcast-message');
    const typeSelect = document.getElementById('broadcast-type');
    if (!msgInput || !typeSelect) return;
    try {
        const snapshot = await database.ref('system-announcement').once('value');
        const ann = snapshot.val();
        if (ann && ann.active) {
            msgInput.value = ann.message;
            typeSelect.value = ann.type || 'info';
        } else {
            msgInput.value = '';
            typeSelect.value = 'info';
        }
    } catch (err) {
        console.error('Failed to load current announcement:', err);
    }
}

async function publishAnnouncement(e) {
    if (e) e.preventDefault();
    const message = document.getElementById('broadcast-message').value.trim();
    const type = document.getElementById('broadcast-type').value;
    const submitBtn = document.querySelector('#admin-announcement-form button[type="submit"]');
    if (!message) {
        showToast('Please enter an announcement message!', 'error');
        return;
    }
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Publishing...';
    }
    try {
        const annData = {
            message: message,
            type: type,
            timestamp: Date.now(),
            active: true
        };
        await database.ref('system-announcement').set(annData);
        showToast('Announcement broadcasted globally!', 'success');
        logSystemError('INFO', `Published announcement: "${message.substring(0, 30)}..."`, 'Admin Broadcast');
    } catch (err) {
        showToast('Failed to publish announcement: ' + err.message, 'error');
        logSystemError('ERROR', 'Failed to publish announcement: ' + err.message, 'Admin Broadcast');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Publish Broadcast Announcement';
        }
    }
}

async function clearAnnouncement() {
    const submitBtn = document.querySelector('#admin-announcement-form button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
        await database.ref('system-announcement').set({ active: false, timestamp: Date.now() });
        document.getElementById('broadcast-message').value = '';
        showToast('Announcement deactivated.', 'success');
        logSystemError('INFO', 'Deactivated active announcement', 'Admin Broadcast');
    } catch (err) {
        showToast('Failed to deactivate announcement: ' + err.message, 'error');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

function renderAnnouncementBanner(ann) {
    const banner = document.getElementById('system-announcement-banner');
    if (!banner) return;
    if (!ann || !ann.active || !ann.message) {
        banner.classList.add('hidden');
        return;
    }
    const dismissedTime = localStorage.getItem('dismissedAnnouncementTimestamp');
    if (dismissedTime && parseInt(dismissedTime) === ann.timestamp) {
        banner.classList.add('hidden');
        return;
    }
    banner.className = 'announcement-banner ' + (ann.type || 'info');
    let icon = '<i class="fa-solid fa-circle-info" style="color:var(--accent-blue); font-size:16px;"></i>';
    if (ann.type === 'warning') {
        icon = '<i class="fa-solid fa-triangle-exclamation" style="color:var(--accent-gold); font-size:16px;"></i>';
    } else if (ann.type === 'success') {
        icon = '<i class="fa-solid fa-circle-check" style="color:var(--green); font-size:16px;"></i>';
    }
    banner.innerHTML = `
        <div class="announcement-content">
            ${icon}
            <div>
                <strong style="text-transform: capitalize;">${ann.type || 'Notice'}:</strong> ${ann.message}
            </div>
        </div>
        <button class="announcement-close" onclick="window.dismissAnnouncement(${ann.timestamp})">
            <i class="fa-solid fa-xmark"></i>
        </button>
    `;
    banner.classList.remove('hidden');
}

window.dismissAnnouncement = function(timestamp) {
    localStorage.setItem('dismissedAnnouncementTimestamp', timestamp.toString());
    const banner = document.getElementById('system-announcement-banner');
    if (banner) banner.classList.add('hidden');
};

function setupAnnouncementListener() {
    try {
        const annRef = database.ref('system-announcement');
        annRef.off('value');
        annRef.on('value', (snapshot) => {
            const ann = snapshot.val();
            renderAnnouncementBanner(ann);
        });
    } catch (err) {
        console.error('Failed to set up announcement listener:', err);
    }
}

// Global Exception/Error Logger Trap
window.addEventListener('error', (event) => {
    logSystemError('ERROR', event.message || 'Unhandled error', `Source: ${event.filename || 'unknown'}:${event.lineno || 0}:${event.colno || 0}`);
});

window.addEventListener('unhandledrejection', (event) => {
    logSystemError('ERROR', `Unhandled Promise Rejection: ${event.reason ? (event.reason.message || event.reason) : 'Unknown reason'}`, 'Unhandled Rejection');
});

function updatePasswordValidationUI() {
    const password = document.getElementById('register-password')?.value || '';
    const confirmPassword = document.getElementById('register-confirm-password')?.value || '';
    const submitBtn = document.getElementById('register-submit-btn');
    const strengthHints = document.getElementById('password-strength-hints');
    const matchHintContainer = document.getElementById('password-match-hint');
    
    if (!submitBtn) return;

    const checks = {
        length: password.length >= 6,
        letter: /[a-zA-Z]/.test(password),
        number: /\d/.test(password),
        sign: /[^a-zA-Z0-9]/.test(password),
        match: password === confirmPassword && password.length > 0
    };

    const strengthPassed = checks.length && checks.letter && checks.number && checks.sign;

    if (strengthHints) {
        if (password.length > 0 && !strengthPassed) {
            strengthHints.classList.remove('hidden');
        } else {
            strengthHints.classList.add('hidden');
        }
    }

    const hints = {
        'hint-length': { check: checks.length, text: 'At least 6 characters' },
        'hint-letter': { check: checks.letter, text: 'At least 1 letter (a-z, A-Z)' },
        'hint-number': { check: checks.number, text: 'At least 1 number (0-9)' },
        'hint-sign': { check: checks.sign, text: 'At least 1 sign (special character)' },
        'hint-match': { check: checks.match, text: 'Passwords match', mismatchText: 'Passwords do not match' }
    };

    for (const [id, val] of Object.entries(hints)) {
        const el = document.getElementById(id);
        if (el) {
            if (val.check) {
                el.style.color = 'var(--green)';
                el.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${val.text}`;
            } else {
                el.style.color = 'var(--red)';
                el.innerHTML = `<i class="fa-solid fa-circle-xmark"></i> ${val.mismatchText || val.text}`;
            }
        }
    }

    if (matchHintContainer) {
        if (confirmPassword.length > 0) {
            matchHintContainer.classList.remove('hidden');
        } else {
            matchHintContainer.classList.add('hidden');
        }
    }

    const allPassed = Object.values(checks).every(c => c);
    submitBtn.disabled = !allPassed;
}

// --- SETUP EVENT LISTENERS ---
document.addEventListener('DOMContentLoaded', () => {
    // Probe Firebase connectivity as early as possible (async, non-blocking)
    probeFirebaseConnection();

    // Password strength & matching real-time validators
    document.getElementById('register-password')?.addEventListener('input', updatePasswordValidationUI);
    document.getElementById('register-confirm-password')?.addEventListener('input', updatePasswordValidationUI);

    // Nav Click routing
    const bindNavBtn = (btn) => {
        btn.addEventListener('click', () => {
            if (!btn.dataset.view) return;
            state.currentView = btn.dataset.view;
            if (state.currentView !== 'groups') {
                state.activeGroupId = null; // Reset nested group state
            }
            renderAll();
        });
    };
    document.querySelectorAll('.nav-btn').forEach(bindNavBtn);
    document.querySelectorAll('.bottom-nav-btn').forEach(bindNavBtn);

    // Quick go to student guide link
    document.getElementById('go-to-guide-btn')?.addEventListener('click', () => {
        state.currentView = 'guide';
        renderAll();
    });

    // Back to groups button inside ledger
    document.getElementById('close-ledger-btn')?.addEventListener('click', () => {
        state.activeGroupId = null;
        renderAll();
    });

    // Toggle Display Currencies
    document.getElementById('currency-eur-btn')?.addEventListener('click', () => {
        state.displayCurrency = 'EUR';
        state.saveToStorage();
        renderAll();
    });
    document.getElementById('currency-inr-btn')?.addEventListener('click', () => {
        state.displayCurrency = 'INR';
        state.saveToStorage();
        renderAll();
    });

    // Refresh Exchange rate API btn
    document.getElementById('refresh-rate-btn')?.addEventListener('click', fetchRealExchangeRate);

    // Modal Control helper
    const openModal = (id) => document.getElementById(id)?.classList.remove('hidden');
    const closeModal = (id) => document.getElementById(id)?.classList.add('hidden');

    document.querySelectorAll('[data-close]').forEach(btn => {
        btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });

    // Add Personal Transaction trigger
    document.getElementById('open-add-tx-modal-btn')?.addEventListener('click', () => {
        // Set today's date in picker as default
        const today = new Date().toISOString().split('T')[0];
        const dateInput = document.getElementById('tx-date');
        if (dateInput) dateInput.value = today;
        openModal('add-tx-modal');
    });

    // Add Personal Transaction Form Submission
    document.getElementById('add-tx-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = document.getElementById('tx-title').value;
        const amount = parseFloat(document.getElementById('tx-amount').value);
        const currency = document.getElementById('tx-currency').value;
        const type = document.getElementById('tx-type').value;
        const category = document.getElementById('tx-category').value;
        const date = document.getElementById('tx-date').value;

        const newTx = {
            id: 't_' + Date.now(),
            title,
            amount,
            currency,
            type,
            category,
            date
        };

        state.transactions.push(newTx);
        state.saveToStorage();
        closeModal('add-tx-modal');
        e.target.reset();
        renderAll();
    });

    // Pending group members builder array
    let pendingGroupMembers = [];

    function renderPendingGroupMembers() {
        const container = document.getElementById('create-group-members-list');
        if (!container) return;
        
        container.innerHTML = '';
        pendingGroupMembers.forEach((member, index) => {
            const chip = document.createElement('div');
            chip.className = 'member-build-chip';
            chip.innerHTML = `
                <span>${member.name}</span>
                <small>(${member.phone})</small>
                <button type="button" class="remove-chip-btn" onclick="window.removePendingMember(${index})">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            `;
            container.appendChild(chip);
        });
    }

    window.removePendingMember = function(index) {
        pendingGroupMembers.splice(index, 1);
        renderPendingGroupMembers();
    };

    // Add member to group builder array
    document.getElementById('add-group-member-btn')?.addEventListener('click', () => {
        const nameInput = document.getElementById('group-member-name-input');
        const phoneInput = document.getElementById('group-member-phone-input');
        if (!nameInput || !phoneInput) return;

        const name = nameInput.value.trim();
        const phone = phoneInput.value.trim();

        if (!name || !phone) {
            showToast('Please enter both member name and phone number.', 'error');
            return;
        }

        if (pendingGroupMembers.some(m => m.phone === phone)) {
            showToast('A member with this phone number is already added.', 'error');
            return;
        }

        pendingGroupMembers.push({ name, phone });
        renderPendingGroupMembers();

        nameInput.value = '';
        phoneInput.value = '';
    });

    // Create Group triggers
    document.getElementById('open-create-group-modal-btn')?.addEventListener('click', () => {
        pendingGroupMembers = [];
        renderPendingGroupMembers();
        openModal('create-group-modal');
    });

    document.getElementById('create-group-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('group-name').value;
        const description = document.getElementById('group-description').value;
        
        if (pendingGroupMembers.length === 0) {
            showToast('Please add at least one member to the group!', 'error');
            return;
        }
        
        // Ensure active user is included in group
        const activeUser = { name: state.currentUser ? state.currentUser.name : state.profile.name, phone: state.currentUser ? state.currentUser.phone : '' };
        if (activeUser.phone && !pendingGroupMembers.some(m => m.phone === activeUser.phone)) {
            pendingGroupMembers.unshift(activeUser);
        }

        const groupId = 'g_' + Date.now();
        const newGroup = {
            id: groupId,
            name,
            description,
            members: pendingGroupMembers,
            expenses: [],
            creatorPhone: state.currentUser ? state.currentUser.phone : ''
        };

        // FIX Bug #3: Add the group to local state FIRST before any async
        // cloud calls, so the realtime listener cannot race-overwrite it.
        state.groups.push(newGroup);
        state.saveToStorage();
        renderAll();

        // Push group data to cloud
        await state.saveGroupToCloud(newGroup);

        // Add group ID to each member's user record in cloud
        for (const member of pendingGroupMembers) {
            await state.addGroupIdToUser(member.phone, groupId, member.name);
        }

        closeModal('create-group-modal');
        e.target.reset();
        pendingGroupMembers = [];
        renderPendingGroupMembers();
        renderAll();
    });

    // Add group member triggers inside ledger
    document.getElementById('add-member-btn')?.addEventListener('click', () => openModal('add-member-modal'));
    document.getElementById('add-member-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const memberName = document.getElementById('member-name-input').value.trim();
        const memberPhone = document.getElementById('member-phone-input').value.trim();
        const group = state.groups.find(g => g.id === state.activeGroupId);
        
        if (group && memberName && memberPhone) {
            if (group.members.some(m => m.phone === memberPhone)) {
                showToast('A member with this phone number is already in the group!', 'error');
                return;
            }

            const newMember = { name: memberName, phone: memberPhone };
            group.members.push(newMember);

            await state.saveGroupToCloud(group);
            await state.addGroupIdToUser(memberPhone, group.id, memberName);

            state.saveToStorage();
            closeModal('add-member-modal');
            e.target.reset();
            renderAll();
        }
    });

    // Open add group expense
    document.getElementById('open-add-group-expense-btn')?.addEventListener('click', () => openModal('add-group-expense-modal'));
    document.getElementById('add-group-expense-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const submitBtn = e.target.querySelector('button[type="submit"]');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Adding Expense...';
        }

        try {
            const title = document.getElementById('g-expense-title').value.trim();
            const amount = parseFloat(document.getElementById('g-expense-amount').value);
            const currency = document.getElementById('g-expense-currency').value;
            const payer = document.getElementById('g-expense-payer').value;
            const category = document.getElementById('g-expense-category').value;
            
            // Collect checked members for splitting
            const checkboxes = document.querySelectorAll('input[name="split-member"]:checked');
            const splitBetween = Array.from(checkboxes).map(cb => cb.value);
            
            if (splitBetween.length === 0) {
                showToast('Please select at least one member to split the expense with!', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = 'Add Group Expense';
                }
                return;
            }

            const today = new Date().toISOString().split('T')[0];
            const newExpense = {
                id: 'ge_' + Date.now(),
                title,
                amount,
                payer,
                currency,
                category,
                splitBetween,
                date: today
            };

            const group = state.groups.find(g => g.id === state.activeGroupId);
            if (group) {
                group.expenses = ensureArray(group.expenses);
                group.members = ensureArray(group.members);
                group.expenses.push(newExpense);
                
                await state.saveGroupToCloud(group);
                state.resyncAllGroupExpenses();
                state.saveToStorage();
                closeModal('add-group-expense-modal');
                e.target.reset();
                renderAll();
                showToast('Expense added to group successfully.', 'success');
            } else {
                showToast('Error: Active group not found.', 'error');
            }
        } catch (err) {
            console.error("Failed to add group expense:", err);
            showToast(`Failed to add expense: ${err.message}`, 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = 'Add Group Expense';
            }
        }
    });

    // Edit budget limit modal triggers
    document.getElementById('edit-budget-btn')?.addEventListener('click', () => {
        const currentLimit = state.convert(state.budgetLimit, 'EUR', state.displayCurrency);
        const input = document.getElementById('budget-limit-input');
        if (input) input.value = Math.round(currentLimit);
        openModal('edit-budget-modal');
    });

    document.getElementById('edit-budget-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const limitAmt = parseFloat(document.getElementById('budget-limit-input').value);
        
        // Store internally in EUR
        state.budgetLimit = state.convert(limitAmt, state.displayCurrency, 'EUR');
        state.saveToStorage();
        closeModal('edit-budget-modal');
        renderAll();
    });

    // ARMS calculator events
    document.getElementById('open-arms-calculator')?.addEventListener('click', () => {
        document.getElementById('arms-calculator-widget')?.classList.remove('hidden');
    });
    document.getElementById('close-arms-calculator')?.addEventListener('click', () => {
        document.getElementById('arms-calculator-widget')?.classList.add('hidden');
    });
    document.getElementById('calc-electricity')?.addEventListener('input', calculateARMSUtilities);
    document.getElementById('calc-water')?.addEventListener('input', calculateARMSUtilities);
    document.querySelectorAll('input[name="billing-rate"]').forEach(radio => {
        radio.addEventListener('change', calculateARMSUtilities);
    });

    // WhatsApp summary button trigger
    document.getElementById('whatsapp-share-btn')?.addEventListener('click', shareGroupSummaryWhatsApp);

    // Delete group button trigger
    document.getElementById('delete-group-btn')?.addEventListener('click', async () => {
        if (state.activeGroupId) {
            const group = state.groups.find(g => g.id === state.activeGroupId);
            if (group) {
                if (!isGroupAdmin(group)) {
                    showToast('Only the group admin can delete this group.', 'error');
                    return;
                }
                if (await showConfirm(`Are you sure you want to delete the group "${group.name}" and all its transaction history? This cannot be undone.`)) {
                    // Remove group ID from all members' user records in cloud
                    for (const member of group.members) {
                        await state.removeGroupIdFromUser(member.phone, state.activeGroupId);
                    }
                    
                    state.groups = state.groups.filter(g => g.id !== state.activeGroupId);
                    state.activeGroupId = null;
                    state.saveToStorage();
                    renderAll();
                }
            }
        }
    });

    // Exit group button trigger
    document.getElementById('exit-group-btn')?.addEventListener('click', async () => {
        if (state.activeGroupId) {
            const group = state.groups.find(g => g.id === state.activeGroupId);
            if (group) {
                if (await showConfirm(`Are you sure you want to exit the group "${group.name}"?`)) {
                    const myPhone = state.currentUser ? state.currentUser.phone : '';
                    if (!myPhone) return;

                    // Remove me from the group's member list
                    group.members = group.members.filter(m => m.phone !== myPhone);
                    await state.saveGroupToCloud(group);

                    // Remove the group ID from my user record in the cloud
                    await state.removeGroupIdFromUser(myPhone, group.id);

                    // Remove the group from my local state
                    state.groups = state.groups.filter(g => g.id !== group.id);
                    state.activeGroupId = null;
                    state.saveToStorage();
                    renderAll();
                }
            }
        }
    });

    // Copy summary button trigger
    document.getElementById('copy-summary-btn')?.addEventListener('click', () => {
        const textarea = document.getElementById('financial-simple-text');
        if (textarea) {
            textarea.select();
            navigator.clipboard.writeText(textarea.value).then(() => {
                const copyBtn = document.getElementById('copy-summary-btn');
                if (copyBtn) {
                    const originalHTML = copyBtn.innerHTML;
                    copyBtn.innerHTML = `<i class="fa-solid fa-check"></i> Copied!`;
                    setTimeout(() => {
                        copyBtn.innerHTML = originalHTML;
                    }, 2000);
                }
            }).catch(err => {
                console.error('Could not copy text: ', err);
            });
        }
    });

    // Edit Profile Modal trigger
    document.getElementById('open-edit-profile-btn')?.addEventListener('click', () => {
        // Pre-fill fields
        document.getElementById('edit-profile-name').value = state.profile.name;
        document.getElementById('edit-profile-college').value = state.profile.college;
        document.getElementById('edit-profile-email').value = state.profile.email;
        document.getElementById('edit-profile-malta-phone').value = state.profile.maltaPhone;
        document.getElementById('edit-profile-india-phone').value = state.profile.indiaPhone;
        document.getElementById('edit-profile-address').value = state.profile.address;
        
        openModal('edit-profile-modal');
    });

    document.getElementById('edit-profile-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        
        state.profile.name = document.getElementById('edit-profile-name').value.trim();
        state.profile.college = document.getElementById('edit-profile-college').value.trim();
        state.profile.email = document.getElementById('edit-profile-email').value.trim();
        state.profile.maltaPhone = document.getElementById('edit-profile-malta-phone').value.trim();
        state.profile.indiaPhone = document.getElementById('edit-profile-india-phone').value.trim();
        state.profile.address = document.getElementById('edit-profile-address').value.trim();
        
        if (state.currentUser) {
            state.currentUser.name = state.profile.name;
        }

        // Re-sync all group expenses under the new profile name
        state.resyncAllGroupExpenses();
        state.saveToStorage();
        closeModal('edit-profile-modal');
        renderAll();
    });

    // Edit Category Limit Form Submission
    document.getElementById('edit-cat-limit-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const catName = document.getElementById('edit-cat-limit-name').value;
        const limitAmtDisplay = parseFloat(document.getElementById('edit-cat-limit-input').value) || 0;
        
        // Convert input limit back to EUR if display is currently INR
        const limitAmtEUR = state.convert(limitAmtDisplay, state.displayCurrency, 'EUR');
        
        state.categoryLimits[catName] = limitAmtEUR;
        state.saveToStorage();
        closeModal('edit-cat-limit-modal');
        renderAll();
    });

    // Dashboard transaction filters trigger
    document.querySelectorAll('.tx-filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tx-filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderDashboard();
        });
    });

    // Analytics Chart Tab clicks
    document.querySelectorAll('.analytics-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            state.activeChartType = tab.dataset.chart;
            // Reset hover triggers
            canvasHoverIndex = -1;
            renderAnalytics();
        });
    });

    // Canvas interactivity triggers
    const canvas = document.getElementById('financial-canvas');
    if (canvas) {
        canvas.addEventListener('mousemove', (e) => {
            const rect = canvas.getBoundingClientRect();
            canvasMouseX = e.clientX - rect.left;
            canvasMouseY = e.clientY - rect.top;
            renderAnalytics();
        });
        
        canvas.addEventListener('mouseleave', () => {
            canvasMouseX = -1;
            canvasMouseY = -1;
            renderAnalytics();
        });
    }

    // Reset All App Data Click Handler
    document.getElementById('reset-app-btn')?.addEventListener('click', async () => {
        if (await showConfirm("Are you sure you want to reset MaltaTab? This will clear all transactions, budgets, groups, and settings from local storage, returning to a completely fresh state.")) {
            localStorage.clear();
            window.location.reload();
        }
    });

    // Start clocks update loop
    function updateClocks() {
        const clockMalta = document.getElementById('clock-malta');
        const clockIndia = document.getElementById('clock-india');
        
        const now = new Date();
        
        if (clockMalta) {
            clockMalta.textContent = now.toLocaleTimeString('en-US', {
                timeZone: 'Europe/Malta',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true
            });
        }
        
        if (clockIndia) {
            clockIndia.textContent = now.toLocaleTimeString('en-US', {
                timeZone: 'Asia/Kolkata',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true
            });
        }
    }
    updateClocks();
    setInterval(updateClocks, 1000);

    // Auth overlay tab toggles
    const tabLogin = document.getElementById('auth-tab-login');
    const tabRegister = document.getElementById('auth-tab-register');
    const formLogin = document.getElementById('login-form');
    const formRegister = document.getElementById('register-form');

    tabLogin?.addEventListener('click', () => {
        tabLogin.classList.add('active');
        tabRegister.classList.remove('active');
        formLogin.classList.remove('hidden');
        formRegister.classList.add('hidden');
    });

    tabRegister?.addEventListener('click', () => {
        tabRegister.classList.add('active');
        tabLogin.classList.remove('active');
        formRegister.classList.remove('hidden');
        formLogin.classList.add('hidden');
    });

    // Login Form Submit
    formLogin?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const phone = document.getElementById('login-phone').value.trim();
        const password = document.getElementById('login-password').value;
        const errorMsg = document.getElementById('login-error-msg');
        const submitBtn = formLogin.querySelector('button[type="submit"]');

        if (errorMsg) errorMsg.classList.add('hidden');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Signing In...';
        }

        const hashedInput = await hashPassword(password);

        // Super Admin login check
        if (phone === '1234567890') {
            let dbAdmin = null;
            try {
                dbAdmin = await cloudGet('user-1234567890');
            } catch (e) {
                dbAdmin = null;
            }
            const expectedHash = dbAdmin && dbAdmin.password ? dbAdmin.password : '6f57cd4ea5e67934d3bcc95be2345a224be2cb5d4452d91830c3fad38eaee338';
            
            let authenticated = false;
            if (expectedHash.length === 64 && /^[0-9a-fA-F]+$/.test(expectedHash)) {
                authenticated = (hashedInput === expectedHash);
            } else {
                authenticated = (password === expectedHash);
                if (authenticated && dbAdmin) {
                    // Auto-migrate Super Admin plaintext password in database
                    dbAdmin.password = hashedInput;
                    await cloudPost('user-1234567890', dbAdmin);
                }
            }

            if (authenticated) {
                state.currentUser = { name: "Admin", phone: "1234567890", isSuperAdmin: true };
                state.saveToStorage();
                
                document.body.classList.add('super-admin-mode');
                document.getElementById('auth-overlay').classList.add('hidden');
                state.currentView = 'dashboard';
                
                renderAll();
                await loadSuperAdminData();
                document.getElementById('admin-dashboard-tab-users')?.click();
                document.querySelector('.nav-btn[data-view="dashboard"]')?.focus();
                return;
            } else {
                logSystemError('WARNING', 'Login failed: Incorrect password for Super Admin', 'Super Admin authentication');
                if (errorMsg) {
                    errorMsg.textContent = "Incorrect password. Please try again.";
                    errorMsg.classList.remove('hidden');
                }
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Sign In';
                }
                return;
            }
        }

        let user = null;
        try {
            user = await cloudGet('user-' + phone);
        } catch(e) {
            user = null;
        }
        if (!user) {
            logSystemError('WARNING', `Login failed: Unregistered number "${phone}"`, 'User authentication');
            if (errorMsg) {
                errorMsg.textContent = 'No account found for this phone number. Please register first.';
                errorMsg.classList.remove('hidden');
            }
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Sign In';
            }
            return;
        }

        // Check password matching (hashed or plaintext migration)
        const storedPassword = user.password || '';
        let authenticatedUser = false;
        if (storedPassword.length === 64 && /^[0-9a-fA-F]+$/.test(storedPassword)) {
            authenticatedUser = (hashedInput === storedPassword);
        } else {
            authenticatedUser = (password === storedPassword);
            if (authenticatedUser) {
                // Auto-migrate plaintext password to hash in database
                user.password = hashedInput;
                await cloudPost('user-' + phone, user);
                logSystemError('INFO', `Migrated password to SHA-256 hash for "${phone}"`, 'User migration');
            }
        }

        if (!authenticatedUser) {
            logSystemError('WARNING', `Login failed: Incorrect password for "${phone}"`, 'User authentication');
            if (errorMsg) {
                errorMsg.textContent = "Incorrect password. Please try again.";
                errorMsg.classList.remove('hidden');
            }
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Sign In';
            }
            return;
        }

        // Successfully authenticated
        state.currentUser = { name: user.name, phone: user.phone, isSuperAdmin: !!user.isSuperAdmin };
        state.profile = user.profile || {
            name: user.name,
            college: "University of Malta",
            email: '',
            maltaPhone: user.phone,
            indiaPhone: '',
            address: 'Msida, Malta'
        };
        state.transactions = user.transactions || [];
        state.categoryLimits = user.categoryLimits || {};
        state.budgetLimit = parseFloat(user.budgetLimit) || 350.00;
        state.displayCurrency = user.displayCurrency || 'EUR';
        state.lastUpdated = user.lastUpdated || Date.now();
        state.groups = []; // Clear previous groups cache

        state.saveToStorage();
        
        if (user.isSuperAdmin) {
            document.body.classList.add('super-admin-mode');
            document.getElementById('auth-overlay').classList.add('hidden');
            state.currentView = 'dashboard';
            renderAll();
            await loadSuperAdminData();
            document.getElementById('admin-dashboard-tab-users')?.click();
            document.querySelector('.nav-btn[data-view="dashboard"]')?.focus();
            return;
        }

        await state.pullUserDataFromCloud();

        document.getElementById('auth-overlay').classList.add('hidden');
        renderAll();
    });

    // Register Form Submit
    formRegister?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('register-name').value.trim();
        const phone = document.getElementById('register-phone').value.trim();
        const password = document.getElementById('register-password').value;
        const confirmPassword = document.getElementById('register-confirm-password').value;
        const errorMsg = document.getElementById('register-error-msg');
        const submitBtn = formRegister.querySelector('button[type="submit"]');

        if (errorMsg) errorMsg.classList.add('hidden');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Registering...';
        }

        // Validate password confirmation
        if (password !== confirmPassword) {
            if (errorMsg) {
                errorMsg.textContent = "Passwords do not match.";
                errorMsg.classList.remove('hidden');
            }
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fa-solid fa-user-plus"></i> Create Account';
            }
            return;
        }

        const existingUser = await cloudGet('user-' + phone);
        if (existingUser && existingUser.password) {
            if (errorMsg) {
                const regTimestamp = existingUser.registeredAt || existingUser.lastUpdated;
                let timeStr = "";
                if (regTimestamp) {
                    timeStr = " on " + new Date(regTimestamp).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
                }
                errorMsg.textContent = "Phone number already registered" + timeStr + ". Please sign in.";
                errorMsg.classList.remove('hidden');
            }
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fa-solid fa-user-plus"></i> Create Account';
            }
            return;
        }

        const userGroups = existingUser ? existingUser.groups : [];
        const userTransactions = existingUser ? existingUser.transactions : [];
        const userLimits = (existingUser && existingUser.categoryLimits && Object.keys(existingUser.categoryLimits).length > 0) ? existingUser.categoryLimits : {
            Rent: 400.00,
            Groceries: 150.00,
            Utilities: 100.00,
            Leisure: 80.00,
            Travel: 200.00,
            Other: 50.00
        };
        const userBudget = existingUser ? (existingUser.budgetLimit || 350.00) : 350.00;

        const hashedPassword = await hashPassword(password);

        const newUser = {
            name: name,
            phone: phone,
            password: hashedPassword,
            groups: userGroups,
            transactions: userTransactions,
            categoryLimits: userLimits,
            budgetLimit: userBudget,
            profile: {
                name: name,
                college: "University of Malta",
                email: '',
                maltaPhone: phone,
                indiaPhone: '',
                address: 'Msida, Malta'
            },
            registeredAt: Date.now(),
            lastUpdated: Date.now()
        };

        const postResult = await cloudPost('user-' + phone, newUser);
        if (!postResult.ok) {
            if (errorMsg) {
                errorMsg.textContent = firebaseErrorMessage(postResult);
                errorMsg.classList.remove('hidden');
            }
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fa-solid fa-user-plus"></i> Create Account';
            }
            return;
        }

        state.currentUser = { name: name, phone: phone };
        state.profile = newUser.profile;
        state.transactions = newUser.transactions;
        state.categoryLimits = newUser.categoryLimits;
        state.budgetLimit = newUser.budgetLimit;
        state.lastUpdated = newUser.lastUpdated;
        state.groups = []; // Clear previous groups cache

        state.saveToStorage();
        await state.pullUserDataFromCloud();

        document.getElementById('auth-overlay').classList.add('hidden');
        renderAll();
    });

    // Profile & Sidebar Logout buttons
    const handleLogout = async () => {
        if (await showConfirm("Are you sure you want to log out?")) {
            localStorage.removeItem('currentUser');
            localStorage.removeItem('transactions');
            localStorage.removeItem('groups');
            localStorage.removeItem('profile');
            localStorage.removeItem('categoryLimits');
            localStorage.removeItem('lastUpdated');
            localStorage.removeItem('budgetLimit');
            window.location.reload();
        }
    };
    document.getElementById('logout-sidebar-btn')?.addEventListener('click', handleLogout);
    document.getElementById('logout-top-btn')?.addEventListener('click', handleLogout);
    document.getElementById('logout-profile-btn')?.addEventListener('click', handleLogout);
    document.getElementById('logout-admin-btn')?.addEventListener('click', handleLogout);

    // Profile page "Connect Sync" repurposed as Logout/Profile Info
    document.getElementById('connect-sync-btn')?.addEventListener('click', () => {
        if (state.currentUser) {
            handleLogout();
        } else {
            window.location.reload();
        }
    });

    // Manual Sync / Pull
    document.getElementById('manual-sync-btn')?.addEventListener('click', async () => {
        const syncIcon = document.querySelector('#manual-sync-btn i');
        if (syncIcon) syncIcon.classList.add('fa-spin');
        
        await state.pullUserDataFromCloud();
        
        setTimeout(() => {
            if (syncIcon) syncIcon.classList.remove('fa-spin');
        }, 800);
    });

    // Auto-pull updates from cloud every 15 seconds if logged in
    setInterval(() => {
        if (state.currentUser) {
            if (state.currentUser.isSuperAdmin) {
                loadSuperAdminData();
            } else {
                state.pullUserDataFromCloud();
            }
        }
    }, 15000);

    // Super Admin Search & Refresh Event Listeners
    document.getElementById('admin-users-search')?.addEventListener('input', renderAdminUsers);
    document.getElementById('admin-groups-search')?.addEventListener('input', renderAdminGroups);
    document.getElementById('admin-users-refresh-btn')?.addEventListener('click', loadSuperAdminData);
    document.getElementById('admin-groups-refresh-btn')?.addEventListener('click', loadSuperAdminData);
    document.getElementById('admin-dashboard-refresh-btn')?.addEventListener('click', loadSuperAdminData);

    // Super Admin Inner Dashboard Tabs Event Listeners
    document.getElementById('admin-dashboard-tab-users')?.addEventListener('click', () => {
        document.getElementById('admin-dashboard-tab-users')?.classList.add('active');
        document.getElementById('admin-dashboard-tab-groups')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-logs')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-announcements')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-profile')?.classList.remove('active');

        document.getElementById('admin-dashboard-users-sect')?.classList.remove('hidden');
        document.getElementById('admin-dashboard-groups-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-logs-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-announcements-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-profile-sect')?.classList.add('hidden');
    });
    document.getElementById('admin-dashboard-tab-groups')?.addEventListener('click', () => {
        document.getElementById('admin-dashboard-tab-groups')?.classList.add('active');
        document.getElementById('admin-dashboard-tab-users')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-logs')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-announcements')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-profile')?.classList.remove('active');

        document.getElementById('admin-dashboard-groups-sect')?.classList.remove('hidden');
        document.getElementById('admin-dashboard-users-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-logs-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-announcements-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-profile-sect')?.classList.add('hidden');
    });
    document.getElementById('admin-dashboard-tab-logs')?.addEventListener('click', () => {
        document.getElementById('admin-dashboard-tab-logs')?.classList.add('active');
        document.getElementById('admin-dashboard-tab-users')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-groups')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-announcements')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-profile')?.classList.remove('active');

        document.getElementById('admin-dashboard-logs-sect')?.classList.remove('hidden');
        document.getElementById('admin-dashboard-users-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-groups-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-announcements-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-profile-sect')?.classList.add('hidden');
        renderAdminLogs();
    });
    document.getElementById('admin-dashboard-tab-announcements')?.addEventListener('click', () => {
        document.getElementById('admin-dashboard-tab-announcements')?.classList.add('active');
        document.getElementById('admin-dashboard-tab-users')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-groups')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-logs')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-profile')?.classList.remove('active');

        document.getElementById('admin-dashboard-announcements-sect')?.classList.remove('hidden');
        document.getElementById('admin-dashboard-users-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-groups-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-logs-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-profile-sect')?.classList.add('hidden');
        loadCurrentAnnouncementIntoForm();
    });
    document.getElementById('admin-dashboard-tab-profile')?.addEventListener('click', () => {
        document.getElementById('admin-dashboard-tab-profile')?.classList.add('active');
        document.getElementById('admin-dashboard-tab-users')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-groups')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-logs')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-announcements')?.classList.remove('active');
        document.getElementById('admin-dashboard-tab-profile')?.classList.add('active');

        document.getElementById('admin-dashboard-profile-sect')?.classList.remove('hidden');
        document.getElementById('admin-dashboard-users-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-groups-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-logs-sect')?.classList.add('hidden');
        document.getElementById('admin-dashboard-announcements-sect')?.classList.add('hidden');
    });

    // Super Admin Profile Form submission
    document.getElementById('admin-own-profile-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('admin-profile-name').value.trim();
        const password = document.getElementById('admin-profile-password').value;
        const college = document.getElementById('admin-profile-college').value.trim();
        const email = document.getElementById('admin-profile-email').value.trim();
        const address = document.getElementById('admin-profile-address').value.trim();
        
        const submitBtn = e.target.querySelector('button[type="submit"]');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
        }
        
        try {
            const dbAdmin = await cloudGet('user-1234567890') || {};
            dbAdmin.name = name;
            dbAdmin.password = await hashPassword(password);
            if (!dbAdmin.profile) dbAdmin.profile = {};
            dbAdmin.profile.name = name;
            dbAdmin.profile.college = college;
            dbAdmin.profile.email = email;
            dbAdmin.profile.address = address;
            dbAdmin.lastUpdated = Date.now();
            
            const saveResult = await cloudPost('user-1234567890', dbAdmin);
            if (!saveResult.ok) throw new Error(firebaseErrorMessage(saveResult));
            
            // Sync local state
            state.currentUser.name = name;
            state.saveToStorage();
            
            // Refresh
            await loadSuperAdminData();
            
            showToast('Admin profile updated successfully.', 'success');
        } catch (err) {
            console.error("Failed to update Admin profile:", err);
            showToast(`Save failed: ${err.message}`, 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save Profile Changes';
            }
        }
    });

    // Database Reset & Wipe action
    document.getElementById('admin-db-reset-btn')?.addEventListener('click', async () => {
        const confirm1 = await showConfirm("⚠️ CRITICAL WARNING: This will permanently delete all student accounts and roommate groups from the database. Only your Super Admin account will be preserved. Are you sure you want to proceed?");
        if (!confirm1) return;
        
        const confirm2 = await showConfirm("🚨 FINAL CONFIRMATION: Double check! Are you absolutely sure you want to delete and wipe all user data and shared groups from the MaltaTab cloud bucket?");
        if (!confirm2) return;
        
        const btn = document.getElementById('admin-db-reset-btn');
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Wiping Database...';
        }
        
        try {
            // Fetch all keys from Firebase root
            const snapshot = await database.ref('/').once('value');
            const data = snapshot.val() || {};
            const keys = Object.keys(data);
            
            // Filter keys, excluding super admin key itself
            const keysToDelete = keys.filter(k => k !== 'user-1234567890');
            
            // Delete all in parallel
            const delPromises = keysToDelete.map(async k => {
                await cloudDelete(k);
            });
            
            await Promise.all(delPromises);
            
            showToast('Database successfully wiped! All student profiles and groups have been cleared. Super Admin credentials are preserved.', 'success');
            window.location.reload();
        } catch (err) {
            console.error("Database reset failed:", err);
            showToast(`Database reset failed: ${err.message}`, 'error');
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-trash-can"></i> Reset & Wipe Database';
            }
        }
    });

    // Setup Admin details modal tabs
    setupDetailsModalTabs();
    setupGroupDetailsModalTabs();

    // Admin Edit User form submission
    document.getElementById('admin-edit-user-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const origPhone = document.getElementById('admin-edit-user-orig-phone').value;
        const name = document.getElementById('admin-edit-user-name').value.trim();
        const password = document.getElementById('admin-edit-user-password').value;
        const college = document.getElementById('admin-edit-user-college').value.trim();
        const email = document.getElementById('admin-edit-user-email').value.trim();
        const maltaPhone = document.getElementById('admin-edit-user-malta-phone').value.trim();
        const indiaPhone = document.getElementById('admin-edit-user-india-phone').value.trim();
        const address = document.getElementById('admin-edit-user-address').value.trim();
        
        const submitBtn = e.target.querySelector('button[type="submit"]');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
        }
        
        try {
            // Fetch the latest full record from cloud first, to preserve non-form properties
            const dbUser = await cloudGet('user-' + origPhone) || {};
            
            dbUser.name = name;
            dbUser.password = password;
            if (!dbUser.profile) dbUser.profile = {};
            dbUser.profile.name = name;
            dbUser.profile.college = college;
            dbUser.profile.email = email;
            dbUser.profile.maltaPhone = maltaPhone;
            dbUser.profile.indiaPhone = indiaPhone;
            dbUser.profile.address = address;
            dbUser.lastUpdated = Date.now();
            
            const saveResult2 = await cloudPost('user-' + origPhone, dbUser);
            if (!saveResult2.ok) throw new Error(firebaseErrorMessage(saveResult2));
            
            // Refresh local cache
            await loadSuperAdminData();
            
            document.getElementById('admin-edit-user-modal').classList.add('hidden');
            showToast('User profile updated successfully.', 'success');
        } catch (err) {
            console.error("Failed to update user profile:", err);
            showToast(`Failed to save: ${err.message}`, 'error');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = 'Save Changes';
            }
        }
    });



    // Check login state on start
    if (state.currentUser) {
        document.getElementById('auth-overlay').classList.add('hidden');
        if (state.currentUser.isSuperAdmin) {
            document.body.classList.add('super-admin-mode');
            state.currentView = 'dashboard';
            loadSuperAdminData();
            document.getElementById('admin-dashboard-tab-users')?.click();
            document.querySelector('.nav-btn[data-view="dashboard"]')?.focus();
        } else {
            // Re-sync cloud data on every app launch for logged-in users
            state.pullUserDataFromCloud().catch(err => {
                console.warn('Background cloud sync on startup failed:', err);
            });
        }
    } else {
        document.getElementById('auth-overlay').classList.remove('hidden');
    }

    // Admin System Logs listeners
    document.getElementById('admin-logs-refresh-btn')?.addEventListener('click', renderAdminLogs);
    document.getElementById('admin-logs-clear-btn')?.addEventListener('click', clearAdminLogs);

    // Admin Announcements listeners
    document.getElementById('admin-announcement-form')?.addEventListener('submit', publishAnnouncement);
    document.getElementById('broadcast-clear-btn')?.addEventListener('click', clearAnnouncement);

    // Setup active announcement listener
    setupAnnouncementListener();

    // Trigger initial exchange rate load and draw UI
    fetchRealExchangeRate();
    renderAll();
    calculateARMSUtilities();
});
