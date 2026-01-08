'use strict';

/////////////////////////////////////////////////
/////////////////////////////////////////////////
// OPENTELEMETRY TRACING

/**
 * Self-contained OpenTelemetry-compatible tracing implementation
 * Outputs spans to console in OpenTelemetry-compliant JSON format
 */
const OTelTracer = (function () {
  const SERVICE_NAME = 'bankist-app';
  const SERVICE_VERSION = '1.0.0';

  // Generate random hex string of specified length
  function generateHexId(length) {
    const chars = '0123456789abcdef';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars[Math.floor(Math.random() * 16)];
    }
    return result;
  }

  // Generate 32-character trace ID
  function generateTraceId() {
    return generateHexId(32);
  }

  // Generate 16-character span ID
  function generateSpanId() {
    return generateHexId(16);
  }

  // Current trace context for correlation
  let currentTraceId = null;

  class Span {
    constructor(name, traceId = null) {
      this.name = name;
      this.traceId = traceId || generateTraceId();
      this.spanId = generateSpanId();
      this.startTime = new Date();
      this.endTime = null;
      this.status = 'UNSET';
      this.statusMessage = '';
      this.attributes = {};
      this.events = [];
      this.exception = null;
    }

    setAttribute(key, value) {
      this.attributes[key] = value;
      return this;
    }

    setAttributes(attrs) {
      Object.assign(this.attributes, attrs);
      return this;
    }

    addEvent(name, attributes = {}) {
      this.events.push({
        name,
        timestamp: new Date().toISOString(),
        attributes,
      });
      return this;
    }

    setStatus(code, message = '') {
      this.status = code;
      this.statusMessage = message;
      return this;
    }

    recordException(error) {
      this.exception = {
        type: error.name || 'Error',
        message: error.message || String(error),
        stack: error.stack || '',
      };
      this.setStatus('ERROR', error.message || String(error));
      return this;
    }

    end() {
      this.endTime = new Date();
      const duration = this.endTime.getTime() - this.startTime.getTime();

      const spanData = {
        traceId: this.traceId,
        spanId: this.spanId,
        name: this.name,
        kind: 'INTERNAL',
        startTime: this.startTime.toISOString(),
        endTime: this.endTime.toISOString(),
        duration: `${duration}ms`,
        status: this.status,
        statusMessage: this.statusMessage,
        attributes: {
          'service.name': SERVICE_NAME,
          'service.version': SERVICE_VERSION,
          ...this.attributes,
        },
        events: this.events,
      };

      if (this.exception) {
        spanData.exception = this.exception;
      }

      // Output to console with colored prefix
      console.log(
        '%c[OTEL SPAN]%c ' + this.name,
        'color: #00ff00; font-weight: bold;',
        'color: inherit;',
        spanData
      );

      return this;
    }
  }

  return {
    startSpan(name, useCurrentTrace = false) {
      const traceId = useCurrentTrace && currentTraceId ? currentTraceId : null;
      const span = new Span(name, traceId);
      if (!useCurrentTrace) {
        currentTraceId = span.traceId;
      }
      return span;
    },

    getCurrentTraceId() {
      return currentTraceId;
    },

    setCurrentTraceId(traceId) {
      currentTraceId = traceId;
    },
  };
})();

/////////////////////////////////////////////////
/////////////////////////////////////////////////
// BANKIST APP

/////////////////////////////////////////////////
// Data
const account1 = {
  owner: 'Jonas Schmedtmann',
  movements: [200, 450, -400, 3000, -650, -130, 70, 1300],
  interestRate: 1.2, // %
  pin: 1111,
  type: 'premium',
};

const account2 = {
  owner: 'Jessica Davis',
  movements: [5000, 3400, -150, -790, -3210, -1000, 8500, -30],
  interestRate: 1.5,
  pin: 2222,
  type: 'standard',
};

const account3 = {
  owner: 'Steven Thomas Williams',
  movements: [200, -200, 340, -300, -20, 50, 400, -460],
  interestRate: 0.7,
  pin: 3333,
  type: 'premium',
};

const account4 = {
  owner: 'Sarah Smith',
  movements: [430, 1000, 700, 50, 90],
  interestRate: 1,
  pin: 4444,
  type: 'basic',
};

const accounts = [account1, account2, account3, account4];

/////////////////////////////////////////////////
// Elements
const labelWelcome = document.querySelector('.welcome');
const labelDate = document.querySelector('.date');
const labelBalance = document.querySelector('.balance__value');
const labelSumIn = document.querySelector('.summary__value--in');
const labelSumOut = document.querySelector('.summary__value--out');
const labelSumInterest = document.querySelector('.summary__value--interest');
const labelTimer = document.querySelector('.timer');

const containerApp = document.querySelector('.app');
const containerMovements = document.querySelector('.movements');

const btnLogin = document.querySelector('.login__btn');
const btnTransfer = document.querySelector('.form__btn--transfer');
const btnLoan = document.querySelector('.form__btn--loan');
const btnClose = document.querySelector('.form__btn--close');
const btnSort = document.querySelector('.btn--sort');

const inputLoginUsername = document.querySelector('.login__input--user');
const inputLoginPin = document.querySelector('.login__input--pin');
const inputTransferTo = document.querySelector('.form__input--to');
const inputTransferAmount = document.querySelector('.form__input--amount');
const inputLoanAmount = document.querySelector('.form__input--loan-amount');
const inputCloseUsername = document.querySelector('.form__input--user');
const inputClosePin = document.querySelector('.form__input--pin');

/////////////////////////////////////////////////
// Functions

const displayMovements = function (movements, sort = false) {
  containerMovements.innerHTML = '';

  const movs = sort ? movements.slice().sort((a, b) => a - b) : movements;

  movs.forEach(function (mov, i) {
    const type = mov > 0 ? 'deposit' : 'withdrawal';

    const html = `
      <div class="movements__row">
        <div class="movements__type movements__type--${type}">${
      i + 1
    } ${type}</div>
        <div class="movements__value">${mov}€</div>
      </div>
    `;

    containerMovements.insertAdjacentHTML('afterbegin', html);
  });
};

const calcDisplayBalance = function (acc) {
  acc.balance = acc.movements.reduce((acc, mov) => acc + mov, 0);
  labelBalance.textContent = `${acc.balance}€`;
};

const calcDisplaySummary = function (acc) {
  const incomes = acc.movements
    .filter(mov => mov > 0)
    .reduce((acc, mov) => acc + mov, 0);
  labelSumIn.textContent = `${incomes}€`;

  const out = acc.movements
    .filter(mov => mov < 0)
    .reduce((acc, mov) => acc + mov, 0);
  labelSumOut.textContent = `${Math.abs(out)}€`;

  const interest = acc.movements
    .filter(mov => mov > 0)
    .map(deposit => (deposit * acc.interestRate) / 100)
    .filter((int, i, arr) => {
      // console.log(arr);
      return int >= 1;
    })
    .reduce((acc, int) => acc + int, 0);
  labelSumInterest.textContent = `${interest}€`;
};

const createUsernames = function (accs) {
  accs.forEach(function (acc) {
    acc.username = acc.owner
      .toLowerCase()
      .split(' ')
      .map(name => name[0])
      .join('');
  });
};
createUsernames(accounts);

const updateUI = function (acc) {
  // Start UI update span
  const uiSpan = OTelTracer.startSpan('ui.update', true);

  uiSpan.setAttributes({
    'ui.account_owner': acc.owner,
    'ui.movements_count': acc.movements.length,
  });
  uiSpan.addEvent('ui_update_started', { owner: acc.owner });

  try {
    // Display movements
    displayMovements(acc.movements);
    uiSpan.addEvent('movements_displayed', { count: acc.movements.length });

    // Display balance
    calcDisplayBalance(acc);
    uiSpan.addEvent('balance_calculated', { balance: acc.balance });

    // Display summary
    calcDisplaySummary(acc);
    uiSpan.addEvent('summary_calculated');

    // UI update successful
    uiSpan.setAttributes({
      'ui.success': true,
      'ui.final_balance': acc.balance,
      'ui.total_deposits': acc.movements.filter(m => m > 0).length,
      'ui.total_withdrawals': acc.movements.filter(m => m < 0).length,
    });
    uiSpan.setStatus('OK', 'UI updated successfully');
  } catch (error) {
    uiSpan.recordException(error);
    uiSpan.setAttributes({
      'ui.success': false,
      'ui.error': error.message,
    });
  }

  uiSpan.end();
};

///////////////////////////////////////
// Event handlers
let currentAccount;

btnLogin.addEventListener('click', function (e) {
  // Prevent form from submitting
  e.preventDefault();

  // Start login span
  const loginSpan = OTelTracer.startSpan('user.login');
  const attemptedUsername = inputLoginUsername.value;
  loginSpan.setAttribute('user.username', attemptedUsername);
  loginSpan.addEvent('login_attempt_started', { username: attemptedUsername });

  currentAccount = accounts.find(
    acc => acc.username === inputLoginUsername.value
  );

  if (currentAccount?.pin === Number(inputLoginPin.value)) {
    // Display UI and message
    labelWelcome.textContent = `Welcome back, ${
      currentAccount.owner.split(' ')[0]
    }`;
    containerApp.style.opacity = 1;

    // Clear input fields
    inputLoginUsername.value = inputLoginPin.value = '';
    inputLoginPin.blur();

    // Update UI
    updateUI(currentAccount);

    // Login successful
    loginSpan.setAttributes({
      'user.owner': currentAccount.owner,
      'user.account_type': currentAccount.type,
      'login.success': true,
    });
    loginSpan.addEvent('login_successful', { owner: currentAccount.owner });
    loginSpan.setStatus('OK', 'Login successful');
  } else {
    // Login failed
    loginSpan.setAttributes({
      'login.success': false,
      'login.failure_reason': currentAccount
        ? 'Invalid PIN'
        : 'User not found',
    });
    loginSpan.addEvent('login_failed', {
      reason: currentAccount ? 'Invalid PIN' : 'User not found',
    });
    loginSpan.setStatus(
      'ERROR',
      currentAccount ? 'Invalid PIN' : 'User not found'
    );
  }

  loginSpan.end();
});

btnTransfer.addEventListener('click', function (e) {
  e.preventDefault();

  // Start transfer span
  const transferSpan = OTelTracer.startSpan('transaction.transfer');
  const amount = Number(inputTransferAmount.value);
  const receiverUsername = inputTransferTo.value;
  const receiverAcc = accounts.find(acc => acc.username === receiverUsername);

  transferSpan.setAttributes({
    'transfer.amount': amount,
    'transfer.sender': currentAccount?.username || 'unknown',
    'transfer.receiver': receiverUsername,
    'transfer.sender_balance_before': currentAccount?.balance || 0,
  });
  transferSpan.addEvent('transfer_initiated', {
    amount,
    receiver: receiverUsername,
  });

  inputTransferAmount.value = inputTransferTo.value = '';

  if (
    amount > 0 &&
    receiverAcc &&
    currentAccount.balance >= amount &&
    receiverAcc?.username !== currentAccount.username
  ) {
    // Doing the transfer
    currentAccount.movements.push(-amount);
    receiverAcc.movements.push(amount);

    // Update UI
    updateUI(currentAccount);

    // Transfer successful
    transferSpan.setAttributes({
      'transfer.success': true,
      'transfer.sender_balance_after': currentAccount.balance,
    });
    transferSpan.addEvent('transfer_completed', {
      sender_new_balance: currentAccount.balance,
    });
    transferSpan.setStatus('OK', 'Transfer completed successfully');
  } else {
    // Transfer failed - determine reason
    let failureReason = 'Unknown error';
    if (amount <= 0) {
      failureReason = 'Invalid amount';
    } else if (!receiverAcc) {
      failureReason = 'Receiver not found';
    } else if (currentAccount.balance < amount) {
      failureReason = 'Insufficient balance';
    } else if (receiverAcc?.username === currentAccount.username) {
      failureReason = 'Cannot transfer to self';
    }

    transferSpan.setAttributes({
      'transfer.success': false,
      'transfer.failure_reason': failureReason,
    });
    transferSpan.addEvent('transfer_failed', { reason: failureReason });
    transferSpan.setStatus('ERROR', failureReason);
  }

  transferSpan.end();
});

btnLoan.addEventListener('click', function (e) {
  e.preventDefault();

  // Start loan span
  const loanSpan = OTelTracer.startSpan('transaction.loan');
  const amount = Number(inputLoanAmount.value);
  const requiredDeposit = amount * 0.1;
  const hasQualifyingDeposit = currentAccount.movements.some(
    mov => mov >= requiredDeposit
  );
  const maxDeposit = Math.max(...currentAccount.movements.filter(m => m > 0));

  loanSpan.setAttributes({
    'loan.amount_requested': amount,
    'loan.account_owner': currentAccount?.owner || 'unknown',
    'loan.required_deposit_10_percent': requiredDeposit,
    'loan.max_existing_deposit': maxDeposit,
    'loan.has_qualifying_deposit': hasQualifyingDeposit,
  });
  loanSpan.addEvent('loan_request_initiated', {
    amount,
    required_deposit: requiredDeposit,
  });

  if (amount > 0 && hasQualifyingDeposit) {
    // Add movement
    currentAccount.movements.push(amount);

    // Update UI
    updateUI(currentAccount);

    // Loan approved
    loanSpan.setAttributes({
      'loan.approved': true,
      'loan.new_balance': currentAccount.balance,
    });
    loanSpan.addEvent('loan_approved', {
      new_balance: currentAccount.balance,
    });
    loanSpan.setStatus('OK', 'Loan approved');
  } else {
    // Loan rejected
    let rejectionReason = 'Unknown error';
    if (amount <= 0) {
      rejectionReason = 'Invalid loan amount';
    } else if (!hasQualifyingDeposit) {
      rejectionReason = `No deposit >= 10% of loan amount (need ${requiredDeposit}, max deposit is ${maxDeposit})`;
    }

    loanSpan.setAttributes({
      'loan.approved': false,
      'loan.rejection_reason': rejectionReason,
    });
    loanSpan.addEvent('loan_rejected', { reason: rejectionReason });
    loanSpan.setStatus('ERROR', rejectionReason);
  }

  loanSpan.end();
  inputLoanAmount.value = '';
});

btnClose.addEventListener('click', function (e) {
  e.preventDefault();

  // Start close account span
  const closeSpan = OTelTracer.startSpan('account.close');
  const attemptedUsername = inputCloseUsername.value;
  const accountOwner = currentAccount?.owner || 'unknown';

  closeSpan.setAttributes({
    'close.attempted_username': attemptedUsername,
    'close.account_owner': accountOwner,
    'close.current_balance': currentAccount?.balance || 0,
  });
  closeSpan.addEvent('close_account_initiated', {
    username: attemptedUsername,
  });

  if (
    inputCloseUsername.value === currentAccount.username &&
    Number(inputClosePin.value) === currentAccount.pin
  ) {
    const index = accounts.findIndex(
      acc => acc.username === currentAccount.username
    );

    // Delete account
    accounts.splice(index, 1);

    // Hide UI
    containerApp.style.opacity = 0;

    // Account closed successfully
    closeSpan.setAttributes({
      'close.success': true,
      'close.reauthentication_passed': true,
    });
    closeSpan.addEvent('account_closed', { owner: accountOwner });
    closeSpan.setStatus('OK', 'Account closed successfully');
  } else {
    // Re-authentication failed
    let failureReason = 'Re-authentication failed';
    if (inputCloseUsername.value !== currentAccount.username) {
      failureReason = 'Username does not match';
    } else if (Number(inputClosePin.value) !== currentAccount.pin) {
      failureReason = 'PIN does not match';
    }

    closeSpan.setAttributes({
      'close.success': false,
      'close.reauthentication_passed': false,
      'close.failure_reason': failureReason,
    });
    closeSpan.addEvent('close_account_failed', { reason: failureReason });
    closeSpan.setStatus('ERROR', failureReason);
  }

  closeSpan.end();
  inputCloseUsername.value = inputClosePin.value = '';
});

let sorted = false;
btnSort.addEventListener('click', function (e) {
  e.preventDefault();
  displayMovements(currentAccount.movements, !sorted);
  sorted = !sorted;
});

/////////////////////////////////////////////////
/////////////////////////////////////////////////
// LECTURES

const movements = [200, 450, -400, 3000, -650, -130, 70, 1300];
