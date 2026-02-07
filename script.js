// Currency Converter Application
class CurrencyConverter {
    constructor() {
        // Using a reliable, free API endpoint
        this.apiUrl = 'https://api.exchangerate-api.com/v4/latest/USD';
        this.rates = {};
        this.lastUpdate = null;
        this.updateInterval = 300000; // Update rates every 5 minutes
        this.isLoading = false;
        this.conversionHistory = [];
        
        this.init();
    }

    async init() {
        this.setupEventListeners();
        this.loadThemePreference();
        this.loadStoredRates();
        this.loadConversionHistory();
        await this.fetchExchangeRates();
        this.startAutoUpdate();
        this.displayPopularRates();
        this.displayConversionHistory();
        this.setupRealTimeConversion();
        this.addKeyboardShortcuts();
    }

    setupEventListeners() {
        // Theme toggle
        const themeToggle = document.getElementById('theme-toggle');
        themeToggle.addEventListener('click', () => this.toggleTheme());

        // Refresh rates button
        const refreshBtn = document.getElementById('refresh-rates');
        refreshBtn.addEventListener('click', () => this.refreshRates());

        // Convert button
        const convertBtn = document.getElementById('convert-btn');
        convertBtn.addEventListener('click', () => this.convertCurrency());

        // Swap currencies button
        const swapBtn = document.getElementById('swap-btn');
        swapBtn.addEventListener('click', () => this.swapCurrencies());

        // Clear history button
        const clearHistoryBtn = document.getElementById('clear-history');
        clearHistoryBtn.addEventListener('click', () => this.clearHistory());

        // Amount input - convert on input change and Enter key
        const amountInput = document.getElementById('amount');
        amountInput.addEventListener('input', () => this.handleAmountInput());
        amountInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.convertCurrency();
            }
        });

        // Currency selectors - convert when changed
        const fromCurrency = document.getElementById('from-currency');
        const toCurrency = document.getElementById('to-currency');
        fromCurrency.addEventListener('change', () => this.handleCurrencyChange());
        toCurrency.addEventListener('change', () => this.handleCurrencyChange());

        // Add copy result functionality
        this.addCopyResultListener();
    }

    async refreshRates() {
        const refreshBtn = document.getElementById('refresh-rates');
        refreshBtn.classList.add('loading');
        refreshBtn.disabled = true;
        
        try {
            await this.fetchExchangeRates();
            this.showNotification('Exchange rates refreshed successfully!', 'success');
        } catch (error) {
            this.showNotification('Failed to refresh rates', 'error');
        } finally {
            refreshBtn.classList.remove('loading');
            refreshBtn.disabled = false;
        }
    }

    setupRealTimeConversion() {
        // Convert currency in real-time as user types
        const amountInput = document.getElementById('amount');
        let timeout;
        
        amountInput.addEventListener('input', () => {
            clearTimeout(timeout);
            timeout = setTimeout(() => {
                if (amountInput.value && parseFloat(amountInput.value) > 0) {
                    this.convertCurrency(true); // silent conversion
                }
            }, 500); // 500ms delay for better UX
        });
    }

    handleAmountInput() {
        const amount = document.getElementById('amount').value;
        if (amount && parseFloat(amount) > 0) {
            this.convertCurrency(true);
        }
    }

    handleCurrencyChange() {
        const amount = document.getElementById('amount').value;
        if (amount && parseFloat(amount) > 0) {
            this.convertCurrency(true);
        }
    }

    addCopyResultListener() {
        const result = document.getElementById('result');
        result.addEventListener('click', () => this.copyResult());
        result.style.cursor = 'pointer';
        result.title = 'Click to copy result';
    }

    copyResult() {
        const resultAmount = document.getElementById('result-amount').textContent;
        if (resultAmount && resultAmount !== '1 USD = 0.85 EUR') {
            navigator.clipboard.writeText(resultAmount).then(() => {
                this.showNotification('Result copied to clipboard!', 'success');
            }).catch(() => {
                this.showNotification('Failed to copy result', 'error');
            });
        }
    }

    addKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // Ctrl/Cmd + Enter to convert
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                this.convertCurrency();
            }
            // Ctrl/Cmd + S to swap currencies
            if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                e.preventDefault();
                this.swapCurrencies();
            }
            // Ctrl/Cmd + D to toggle theme
            if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
                e.preventDefault();
                this.toggleTheme();
            }
            // Ctrl/Cmd + R to refresh rates
            if ((e.ctrlKey || e.metaKey) && e.key === 'r') {
                e.preventDefault();
                this.refreshRates();
            }
        });
    }

    async fetchExchangeRates() {
        if (this.isLoading) return;
        
        this.isLoading = true;
        this.showLoadingState(true);
        
        try {
            console.log('Fetching exchange rates...');
            const response = await fetch(this.apiUrl);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            
            if (!data.rates || Object.keys(data.rates).length === 0) {
                throw new Error('No exchange rates received from API');
            }

            // Store the rates
            this.rates = data.rates;
            this.rates['USD'] = 1; // Base currency rate is always 1
            this.lastUpdate = new Date();
            
            // Store rates in localStorage
            this.storeRates();
            
            // Update display
            this.updateLastUpdated();
            this.displayPopularRates();
            
            console.log('Exchange rates loaded successfully:', this.rates);
            this.showNotification('Exchange rates updated successfully!', 'success');
            
        } catch (error) {
            console.error('Error fetching exchange rates:', error);
            
            // Try to use cached rates if available
            if (Object.keys(this.rates).length === 0) {
                this.loadStoredRates();
                if (Object.keys(this.rates).length === 0) {
                    this.showError('Failed to fetch exchange rates. Please check your internet connection and try again.');
                    return;
                }
            } else {
                this.showNotification('Using cached exchange rates', 'info');
            }
        } finally {
            this.isLoading = false;
            this.showLoadingState(false);
        }
    }

    convertCurrency(silent = false) {
        const amount = parseFloat(document.getElementById('amount').value);
        const fromCurrency = document.getElementById('from-currency').value;
        const toCurrency = document.getElementById('to-currency').value;

        if (!amount || amount <= 0) {
            if (!silent) {
                this.showError('Please enter a valid amount');
            }
            return;
        }

        if (fromCurrency === toCurrency) {
            this.displayResult(amount, amount, 1, fromCurrency, toCurrency);
            return;
        }

        // Check if we have the required exchange rates
        if (!this.rates[fromCurrency] || !this.rates[toCurrency]) {
            if (!silent) {
                this.showError(`Exchange rates not available for ${fromCurrency} or ${toCurrency}. Please refresh rates.`);
            }
            return;
        }

        try {
            // Convert using cross-rate calculation
            const fromRate = this.rates[fromCurrency];
            const toRate = this.rates[toCurrency];
            const crossRate = toRate / fromRate;
            const convertedAmount = amount * crossRate;

            this.displayResult(amount, convertedAmount, crossRate, fromCurrency, toCurrency);
            
            if (!silent) {
                this.showNotification(`Converted ${amount} ${fromCurrency} to ${convertedAmount.toFixed(2)} ${toCurrency}`, 'info');
            }
        } catch (error) {
            console.error('Conversion error:', error);
            if (!silent) {
                this.showError('Error during conversion. Please try again.');
            }
        }
    }

    displayResult(originalAmount, convertedAmount, rate, fromCurrency, toCurrency) {
        const resultAmount = document.getElementById('result-amount');
        const resultRate = document.getElementById('result-rate');

        // Format numbers with proper decimal places
        const formattedOriginal = this.formatNumber(originalAmount);
        const formattedConverted = this.formatNumber(convertedAmount);
        const formattedRate = this.formatNumber(rate, 4);

        resultAmount.textContent = `${formattedOriginal} ${fromCurrency} = ${formattedConverted} ${toCurrency}`;
        resultRate.textContent = `Exchange Rate: ${formattedRate}`;

        // Store conversion in localStorage
        this.storeConversion(originalAmount, convertedAmount, fromCurrency, toCurrency, rate);
        
        // Update conversion history display
        this.displayConversionHistory();
        
        // Add animation
        this.animateResult();
    }

    animateResult() {
        const result = document.getElementById('result');
        result.style.transform = 'scale(1.05)';
        setTimeout(() => {
            result.style.transform = 'scale(1)';
        }, 200);
    }

    formatNumber(num, decimals = 2) {
        if (num >= 1000000) {
            return (num / 1000000).toFixed(decimals) + 'M';
        } else if (num >= 1000) {
            return (num / 1000).toFixed(decimals) + 'K';
        } else {
            return num.toFixed(decimals);
        }
    }

    swapCurrencies() {
        const fromCurrency = document.getElementById('from-currency');
        const toCurrency = document.getElementById('to-currency');
        
        const tempValue = fromCurrency.value;
        fromCurrency.value = toCurrency.value;
        toCurrency.value = tempValue;
        
        // Trigger conversion if amount is present
        if (document.getElementById('amount').value) {
            this.convertCurrency(true);
        }
        
        this.showNotification('Currencies swapped!', 'info');
    }

    displayPopularRates() {
        const ratesGrid = document.getElementById('rates-grid');
        const popularPairs = [
            { from: 'USD', to: 'EUR' },
            { from: 'USD', to: 'GBP' },
            { from: 'USD', to: 'JPY' },
            { from: 'EUR', to: 'GBP' },
            { from: 'EUR', to: 'JPY' },
            { from: 'GBP', to: 'JPY' },
            { from: 'USD', to: 'CAD' },
            { from: 'USD', to: 'AUD' }
        ];

        ratesGrid.innerHTML = '';
        
        popularPairs.forEach((pair, index) => {
            if (this.rates[pair.from] && this.rates[pair.to]) {
                const rate = this.rates[pair.to] / this.rates[pair.from];
                const rateCard = this.createRateCard(pair.from, pair.to, rate, index);
                ratesGrid.appendChild(rateCard);
            }
        });
    }

    createRateCard(fromCurrency, toCurrency, rate, index) {
        const card = document.createElement('div');
        card.className = 'rate-card';
        card.style.setProperty('--animation-order', index);
        
        const formattedRate = this.formatNumber(rate, 4);
        
        card.innerHTML = `
            <div class="currency-pair">${fromCurrency} → ${toCurrency}</div>
            <div class="rate-value">${formattedRate}</div>
        `;
        
        // Add click to convert functionality
        card.addEventListener('click', () => {
            document.getElementById('from-currency').value = fromCurrency;
            document.getElementById('to-currency').value = toCurrency;
            if (document.getElementById('amount').value) {
                this.convertCurrency();
            }
        });
        
        card.style.cursor = 'pointer';
        card.title = `Click to set ${fromCurrency} → ${toCurrency}`;
        
        return card;
    }

    displayConversionHistory() {
        const historyList = document.getElementById('history-list');
        const clearHistoryBtn = document.getElementById('clear-history');
        
        if (this.conversionHistory.length === 0) {
            historyList.innerHTML = '';
            clearHistoryBtn.style.display = 'none';
            return;
        }
        
        clearHistoryBtn.style.display = 'block';
        historyList.innerHTML = '';
        
        this.conversionHistory.slice(0, 10).forEach((conversion, index) => {
            const historyItem = this.createHistoryItem(conversion, index);
            historyList.appendChild(historyItem);
        });
    }

    createHistoryItem(conversion, index) {
        const item = document.createElement('div');
        item.className = 'history-item';
        item.style.setProperty('--animation-order', index);
        
        const timeAgo = this.getTimeAgo(conversion.timestamp);
        const formattedOriginal = this.formatNumber(conversion.originalAmount);
        const formattedConverted = this.formatNumber(conversion.convertedAmount);
        
        item.innerHTML = `
            <div class="history-details">
                <div class="history-amount">${formattedOriginal} ${conversion.fromCurrency} → ${formattedConverted} ${conversion.toCurrency}</div>
                <div class="history-rate">Rate: ${conversion.rate.toFixed(4)}</div>
                <div class="history-time">${timeAgo}</div>
            </div>
            <button class="history-repeat" title="Repeat this conversion">
                <i class="fas fa-redo"></i>
            </button>
        `;
        
        // Add repeat conversion functionality
        const repeatBtn = item.querySelector('.history-repeat');
        repeatBtn.addEventListener('click', () => {
            document.getElementById('amount').value = conversion.originalAmount;
            document.getElementById('from-currency').value = conversion.fromCurrency;
            document.getElementById('to-currency').value = conversion.toCurrency;
            this.convertCurrency();
            this.showNotification('Conversion repeated!', 'info');
        });
        
        return item;
    }

    getTimeAgo(timestamp) {
        const now = new Date();
        const past = new Date(timestamp);
        const diff = now - past;
        
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);
        
        if (days > 0) {
            return `${days} day${days > 1 ? 's' : ''} ago`;
        } else if (hours > 0) {
            return `${hours} hour${hours > 1 ? 's' : ''} ago`;
        } else if (minutes > 0) {
            return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
        } else {
            return 'Just now';
        }
    }

    clearHistory() {
        if (confirm('Are you sure you want to clear all conversion history?')) {
            this.conversionHistory = [];
            localStorage.removeItem('conversions');
            this.displayConversionHistory();
            this.showNotification('Conversion history cleared!', 'success');
        }
    }

    toggleTheme() {
        const body = document.body;
        const themeToggle = document.getElementById('theme-toggle');
        const icon = themeToggle.querySelector('i');
        
        if (body.getAttribute('data-theme') === 'dark') {
            body.removeAttribute('data-theme');
            icon.className = 'fas fa-moon';
            localStorage.setItem('theme', 'light');
            this.showNotification('Switched to light theme', 'info');
        } else {
            body.setAttribute('data-theme', 'dark');
            icon.className = 'fas fa-sun';
            localStorage.setItem('theme', 'dark');
            this.showNotification('Switched to dark theme', 'info');
        }
    }

    loadThemePreference() {
        const savedTheme = localStorage.getItem('theme');
        const themeToggle = document.getElementById('theme-toggle');
        const icon = themeToggle.querySelector('i');
        
        if (savedTheme === 'dark') {
            document.body.setAttribute('data-theme', 'dark');
            icon.className = 'fas fa-sun';
        }
    }

    storeRates() {
        const ratesData = {
            rates: this.rates,
            timestamp: this.lastUpdate.getTime()
        };
        localStorage.setItem('currencyRates', JSON.stringify(ratesData));
    }

    loadStoredRates() {
        const stored = localStorage.getItem('currencyRates');
        if (stored) {
            try {
                const data = JSON.parse(stored);
                const age = Date.now() - data.timestamp;
                
                // Use stored rates if they're less than 1 hour old
                if (age < 3600000 && data.rates && Object.keys(data.rates).length > 0) {
                    this.rates = data.rates;
                    this.lastUpdate = new Date(data.timestamp);
                    this.updateLastUpdated();
                    this.displayPopularRates();
                    console.log('Loaded cached rates:', this.rates);
                }
            } catch (error) {
                console.error('Error loading stored rates:', error);
            }
        }
    }

    storeConversion(originalAmount, convertedAmount, fromCurrency, toCurrency, rate) {
        const conversion = {
            originalAmount,
            convertedAmount,
            fromCurrency,
            toCurrency,
            rate,
            timestamp: new Date().toISOString()
        };
        
        this.conversionHistory.unshift(conversion);
        
        // Keep only last 20 conversions
        if (this.conversionHistory.length > 20) {
            this.conversionHistory.pop();
        }
        
        localStorage.setItem('conversions', JSON.stringify(this.conversionHistory));
    }

    loadConversionHistory() {
        const stored = localStorage.getItem('conversions');
        if (stored) {
            try {
                this.conversionHistory = JSON.parse(stored);
            } catch (error) {
                console.error('Error loading conversion history:', error);
                this.conversionHistory = [];
            }
        }
    }

    updateLastUpdated() {
        const lastUpdated = document.getElementById('last-updated');
        if (this.lastUpdate) {
            const now = new Date();
            const diff = now - this.lastUpdate;
            const minutes = Math.floor(diff / 60000);
            
            if (minutes < 1) {
                lastUpdated.textContent = 'Last updated: Just now';
            } else if (minutes === 1) {
                lastUpdated.textContent = 'Last updated: 1 minute ago';
            } else {
                lastUpdated.textContent = `Last updated: ${minutes} minutes ago`;
            }
        }
    }

    startAutoUpdate() {
        setInterval(() => {
            this.fetchExchangeRates();
        }, this.updateInterval);
    }

    showError(message) {
        this.showNotification(message, 'error');
        
        const result = document.getElementById('result');
        result.innerHTML = `
            <div class="result-amount" style="color: #ef4444;">${message}</div>
        `;
        
        // Clear error after 5 seconds
        setTimeout(() => {
            if (document.getElementById('amount').value) {
                this.convertCurrency();
            } else {
                result.innerHTML = `
                    <div class="result-amount" id="result-amount">1 USD = 0.85 EUR</div>
                    <div class="result-rate" id="result-rate">Exchange Rate: 0.85</div>
                    <div class="last-updated" id="last-updated">Last updated: Just now</div>
                `;
            }
        }, 5000);
    }

    showNotification(message, type = 'info') {
        // Remove existing notifications
        const existingNotifications = document.querySelectorAll('.notification');
        existingNotifications.forEach(notification => notification.remove());

        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <span class="notification-message">${message}</span>
                <button class="notification-close">&times;</button>
            </div>
        `;

        // Add styles
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'error' ? '#ef4444' : type === 'success' ? '#10b981' : '#3b82f6'};
            color: white;
            padding: 1rem 1.5rem;
            border-radius: 0.5rem;
            box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
            z-index: 1000;
            transform: translateX(100%);
            transition: transform 0.3s ease;
            max-width: 300px;
        `;

        document.body.appendChild(notification);

        // Animate in
        setTimeout(() => {
            notification.style.transform = 'translateX(0)';
        }, 100);

        // Auto remove after 4 seconds
        setTimeout(() => {
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => notification.remove(), 300);
        }, 4000);

        // Close button functionality
        const closeBtn = notification.querySelector('.notification-close');
        closeBtn.addEventListener('click', () => {
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => notification.remove(), 300);
        });
    }

    showLoadingState(show) {
        const convertBtn = document.getElementById('convert-btn');
        if (show) {
            convertBtn.classList.add('loading');
            convertBtn.disabled = true;
        } else {
            convertBtn.classList.remove('loading');
            convertBtn.disabled = false;
        }
    }

    // Utility method to format currency amounts
    formatCurrency(amount, currency) {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency
        }).format(amount);
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new CurrencyConverter();
});

// Add some additional utility functions
window.addEventListener('load', () => {
    // Add loading animation to convert button
    const convertBtn = document.getElementById('convert-btn');
    convertBtn.addEventListener('click', function() {
        if (!this.classList.contains('loading')) {
            this.classList.add('loading');
            setTimeout(() => {
                this.classList.remove('loading');
            }, 1000);
        }
    });

    // Add smooth scrolling for better UX
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });

    // Add keyboard shortcuts info
    console.log(`
🎯 Currency Converter Keyboard Shortcuts:
• Ctrl/Cmd + Enter: Convert currency
• Ctrl/Cmd + S: Swap currencies
• Ctrl/Cmd + D: Toggle theme
• Ctrl/Cmd + R: Refresh rates
• Enter: Convert currency
• Click result to copy
• Click popular rates to set currencies
• Click history items to repeat conversions
    `);
});
