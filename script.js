// App State
const STATE_KEY = 'smokefree_data_v1';
let appState = {
    logs: [], // Array of timestamps (ISO strings)
    settings: {
        notificationsEnabled: false,
        dailyResetHour: 0 // 0 = Midnight
    }
};

// DOM Elements
const els = {
    dailyCount: document.getElementById('dailyCount'),
    avgInterval: document.getElementById('avgInterval'),
    timeSinceTimer: document.getElementById('timeSinceTimer'),
    lastLogTime: document.getElementById('lastLogTime'),
    currentDate: document.getElementById('currentDate'),
    logButton: document.getElementById('logButton'),
    historyList: document.getElementById('historyList'),
    mainContent: document.getElementById('mainContent'),
    navItems: document.querySelectorAll('.nav-item'),
    sections: document.querySelectorAll('section'),
    resetBtn: document.getElementById('resetBtn'),
    exportBtn: document.getElementById('exportBtn'),
    notifToggle: document.getElementById('notifToggle')
};

// Initialization
function init() {
    loadState();
    setupEventListeners();
    startTimer();
    render();
}

// State Management
function loadState() {
    const saved = localStorage.getItem(STATE_KEY);
    if (saved) {
        try {
            appState = JSON.parse(saved);
            // Ensure logs are sorted
            appState.logs.sort((a, b) => new Date(a) - new Date(b));
        } catch (e) {
            console.error('Failed to load state', e);
        }
    }
}

function saveState() {
    localStorage.setItem(STATE_KEY, JSON.stringify(appState));
    render();
}

// Core Logic
function logCigarette() {
    const now = new Date().toISOString();
    appState.logs.push(now);

    // Haptic feedback if available
    if (navigator.vibrate) {
        navigator.vibrate(50);
    }

    saveState();
}

function getTodayLogs() {
    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(appState.settings.dailyResetHour, 0, 0, 0);

    // If currently before reset hour (e.g. 2AM and reset is 4AM), count belongs to previous day logic?
    // For simplicity, we'll stick to standard midnight reset for now unless complex logic is needed.
    // Standard midnight reset:
    startOfDay.setHours(0, 0, 0, 0);

    return appState.logs.filter(log => new Date(log) >= startOfDay);
}

function calculateDailyStats() {
    const todayLogs = getTodayLogs();
    const count = todayLogs.length;

    let avgMinutes = 0;
    if (count > 1) {
        // Calculate intervals between consecutive logs today
        let totalIntervalMs = 0;
        for (let i = 1; i < count; i++) {
            const prev = new Date(todayLogs[i - 1]);
            const curr = new Date(todayLogs[i]);
            totalIntervalMs += (curr - prev);
        }
        avgMinutes = Math.round((totalIntervalMs / (count - 1)) / 1000 / 60);
    }

    return { count, avgMinutes };
}

function getLastLog() {
    if (appState.logs.length === 0) return null;
    return new Date(appState.logs[appState.logs.length - 1]);
}

// UI Rendering
function render() {
    renderDashboard();
    renderHistory();
    updateDateDisplay();
}

function renderDashboard() {
    const stats = calculateDailyStats();
    const lastLog = getLastLog();

    // Animate numbers (simple implementation)
    els.dailyCount.textContent = stats.count;
    els.avgInterval.textContent = stats.count > 1 ? stats.avgMinutes : '--';

    if (lastLog) {
        const timeString = lastLog.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        els.lastLogTime.textContent = timeString;
    } else {
        els.lastLogTime.textContent = 'Never';
    }
}

function renderHistory() {
    // Group logs by date
    const history = {};
    appState.logs.forEach(log => {
        const date = new Date(log).toLocaleDateString();
        if (!history[date]) history[date] = [];
        history[date].push(log);
    });

    // Sort dates descending
    const sortedDates = Object.keys(history).sort((a, b) => new Date(b) - new Date(a));

    // Remove today from history view to avoid duplication/confusion? 
    // Usually history implies "past days". Let's keep all for now but maybe mark today.

    els.historyList.innerHTML = '';

    if (sortedDates.length === 0) {
        els.historyList.innerHTML = '<div class="empty-state" style="text-align:center; padding:20px; color:var(--text-secondary)">No history yet.</div>';
        return;
    }

    sortedDates.forEach(date => {
        const logs = history[date];
        const count = logs.length;

        // Calculate avg for that day
        let avg = 0;
        if (count > 1) {
            let total = 0;
            for (let i = 1; i < count; i++) {
                total += (new Date(logs[i]) - new Date(logs[i - 1]));
            }
            avg = Math.round((total / (count - 1)) / 1000 / 60);
        }

        const item = document.createElement('div');
        item.className = 'history-item';
        item.innerHTML = `
            <div class="history-date">${date}</div>
            <div class="history-stats">
                <div class="history-count">${count} cigs</div>
                <div class="history-avg">${count > 1 ? avg + ' min avg' : '-'}</div>
            </div>
        `;
        els.historyList.appendChild(item);
    });
}

function updateDateDisplay() {
    const options = { weekday: 'long', month: 'short', day: 'numeric' };
    els.currentDate.textContent = new Date().toLocaleDateString('en-US', options);
}

// Timer Logic
function startTimer() {
    setInterval(() => {
        const lastLog = getLastLog();
        if (!lastLog) {
            els.timeSinceTimer.textContent = '00:00:00';
            return;
        }

        const now = new Date();
        const diff = now - lastLog;

        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);

        els.timeSinceTimer.textContent =
            `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

    }, 1000);
}

// Event Listeners
function setupEventListeners() {
    // Log Button
    els.logButton.addEventListener('click', (e) => {
        // Ripple effect
        const ripple = document.createElement('div');
        ripple.className = 'ripple';
        const rect = els.logButton.getBoundingClientRect();
        ripple.style.left = `${e.clientX - rect.left}px`;
        ripple.style.top = `${e.clientY - rect.top}px`;
        els.logButton.querySelector('.ripple-container').appendChild(ripple);
        setTimeout(() => ripple.remove(), 600);

        logCigarette();
    });

    // Navigation
    els.navItems.forEach(item => {
        item.addEventListener('click', () => {
            const targetId = item.dataset.target;

            // Update Nav UI
            els.navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');

            // Switch Section
            els.sections.forEach(sec => sec.classList.remove('active-section'));
            els.sections.forEach(sec => {
                if (sec.id === targetId) return; // handled below
                // small delay or just direct switch? Direct for now.
                sec.style.display = 'none';
            });

            const targetSection = document.getElementById(targetId);
            targetSection.style.display = 'block';
            // Trigger reflow for animation
            void targetSection.offsetWidth;
            targetSection.classList.add('active-section');
        });
    });

    // Settings
    els.resetBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to delete all data? This cannot be undone.')) {
            appState.logs = [];
            saveState();
        }
    });

    els.exportBtn.addEventListener('click', () => {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(appState));
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", "smokefree_data.json");
        document.body.appendChild(downloadAnchorNode); // required for firefox
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
    });
}

// Add Ripple CSS dynamically or in CSS file (Adding here for completeness if missed in CSS)
const style = document.createElement('style');
style.innerHTML = `
    .ripple {
        position: absolute;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.4);
        transform: scale(0);
        animation: ripple 0.6s linear;
        pointer-events: none;
        width: 100px;
        height: 100px;
        margin-left: -50px;
        margin-top: -50px;
    }
    @keyframes ripple {
        to {
            transform: scale(4);
            opacity: 0;
        }
    }
    .ripple-container {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        overflow: hidden;
        border-radius: 24px;
        pointer-events: none;
    }
`;
document.head.appendChild(style);

// Run
init();
