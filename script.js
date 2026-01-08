'use strict';

/////////////////////////////////////////////////
/////////////////////////////////////////////////
// OPENTELEMETRY-STYLE TRACING SETUP
// Lightweight implementation that logs spans to console in OpenTelemetry format

const SpanStatusCode = { OK: 0, ERROR: 1, UNSET: 2 };

class ConsoleSpanExporter {
  constructor(serviceName = 'bankist-app', serviceVersion = '1.0.0') {
    this.serviceName = serviceName;
    this.serviceVersion = serviceVersion;
  }

  createSpan(name, options = {}) {
    const span = {
      name,
      traceId: this.generateId(32),
      spanId: this.generateId(16),
      startTime: Date.now(),
      attributes: { ...options.attributes },
      status: { code: SpanStatusCode.UNSET },
      events: [],

      setAttribute: (key, value) => {
        span.attributes[key] = value;
      },

      setStatus: (status) => {
        span.status = status;
      },

      recordException: (error) => {
        span.events.push({
          name: 'exception',
          time: Date.now(),
          attributes: {
            'exception.type': error.name || 'Error',
            'exception.message': error.message,
          },
        });
      },

      end: () => {
        span.endTime = Date.now();
        span.duration = span.endTime - span.startTime;
        this.exportSpan(span);
      },
    };

    return span;
  }

  exportSpan(span) {
    const logEntry = {
      resource: {
        'service.name': this.serviceName,
        'service.version': this.serviceVersion,
      },
      traceId: span.traceId,
      spanId: span.spanId,
      name: span.name,
      startTime: new Date(span.startTime).toISOString(),
      endTime: new Date(span.endTime).toISOString(),
      duration: `${span.duration}ms`,
      status: span.status.code === SpanStatusCode.OK ? 'OK' : 
              span.status.code === SpanStatusCode.ERROR ? 'ERROR' : 'UNSET',
      statusMessage: span.status.message || '',
      attributes: span.attributes,
      events: span.events,
    };

    console.log(
      `%c[OTEL SPAN] ${span.name}`,
      'color: #4CAF50; font-weight: bold;',
      logEntry
    );
  }

  generateId(length) {
    const chars = '0123456789abcdef';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars[Math.floor(Math.random() * chars.length)];
    }
    return result;
  }
}

const exporter = new ConsoleSpanExporter('bankist-app', '1.0.0');
const tracer = {
  startSpan: (name, options) => exporter.createSpan(name, options),
};

console.log('%c[OTEL] OpenTelemetry tracing initialized for Bankist App', 'color: #2196F3; font-weight: bold;');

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
  const span = tracer.startSpan('updateUI', {
    attributes: {
      'user.username': acc.username,
      'user.owner': acc.owner,
      'account.type': acc.type,
      'account.movements_count': acc.movements.length,
    },
  });

  try {
    // Display movements
    displayMovements(acc.movements);

    // Display balance
    calcDisplayBalance(acc);

    // Display summary
    calcDisplaySummary(acc);

    span.setStatus({ code: SpanStatusCode.OK });
  } catch (error) {
    span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
    span.recordException(error);
    throw error;
  } finally {
    span.end();
  }
};

///////////////////////////////////////
// Event handlers
let currentAccount;

btnLogin.addEventListener('click', function (e) {
  // Prevent form from submitting
  e.preventDefault();

  const attemptedUsername = inputLoginUsername.value;
  const span = tracer.startSpan('user.login', {
    attributes: {
      'login.username_attempted': attemptedUsername,
    },
  });

  try {
    currentAccount = accounts.find(
      acc => acc.username === attemptedUsername
    );

    if (currentAccount?.pin === Number(inputLoginPin.value)) {
      span.setAttribute('login.success', true);
      span.setAttribute('login.user_owner', currentAccount.owner);
      span.setAttribute('login.account_type', currentAccount.type);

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

      span.setStatus({ code: SpanStatusCode.OK });
    } else {
      span.setAttribute('login.success', false);
      span.setAttribute('login.failure_reason', currentAccount ? 'invalid_pin' : 'user_not_found');
      span.setStatus({ code: SpanStatusCode.ERROR, message: 'Login failed' });
    }
  } catch (error) {
    span.setAttribute('login.success', false);
    span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
    span.recordException(error);
    throw error;
  } finally {
    span.end();
  }
});

btnTransfer.addEventListener('click', function (e) {
  e.preventDefault();

  const amount = Number(inputTransferAmount.value);
  const receiverUsername = inputTransferTo.value;
  const span = tracer.startSpan('transaction.transfer', {
    attributes: {
      'transfer.sender_username': currentAccount?.username,
      'transfer.receiver_username': receiverUsername,
      'transfer.amount': amount,
    },
  });

  try {
    const receiverAcc = accounts.find(
      acc => acc.username === receiverUsername
    );
    inputTransferAmount.value = inputTransferTo.value = '';

    if (
      amount > 0 &&
      receiverAcc &&
      currentAccount.balance >= amount &&
      receiverAcc?.username !== currentAccount.username
    ) {
      span.setAttribute('transfer.success', true);
      span.setAttribute('transfer.sender_balance_before', currentAccount.balance);
      span.setAttribute('transfer.receiver_owner', receiverAcc.owner);

      // Doing the transfer
      currentAccount.movements.push(-amount);
      receiverAcc.movements.push(amount);

      // Update UI
      updateUI(currentAccount);

      span.setAttribute('transfer.sender_balance_after', currentAccount.balance);
      span.setStatus({ code: SpanStatusCode.OK });
    } else {
      span.setAttribute('transfer.success', false);
      let failureReason = 'unknown';
      if (amount <= 0) failureReason = 'invalid_amount';
      else if (!receiverAcc) failureReason = 'receiver_not_found';
      else if (currentAccount.balance < amount) failureReason = 'insufficient_funds';
      else if (receiverAcc?.username === currentAccount.username) failureReason = 'self_transfer';
      span.setAttribute('transfer.failure_reason', failureReason);
      span.setStatus({ code: SpanStatusCode.ERROR, message: 'Transfer failed: ' + failureReason });
    }
  } catch (error) {
    span.setAttribute('transfer.success', false);
    span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
    span.recordException(error);
    throw error;
  } finally {
    span.end();
  }
});

btnLoan.addEventListener('click', function (e) {
  e.preventDefault();

  const amount = Number(inputLoanAmount.value);
  const span = tracer.startSpan('transaction.loan_request', {
    attributes: {
      'loan.username': currentAccount?.username,
      'loan.amount_requested': amount,
    },
  });

  try {
    const meetsRequirement = currentAccount.movements.some(mov => mov >= amount * 0.1);
    span.setAttribute('loan.meets_10_percent_rule', meetsRequirement);

    if (amount > 0 && meetsRequirement) {
      span.setAttribute('loan.approved', true);
      span.setAttribute('loan.balance_before', currentAccount.balance);

      // Add movement
      currentAccount.movements.push(amount);

      // Update UI
      updateUI(currentAccount);

      span.setAttribute('loan.balance_after', currentAccount.balance);
      span.setStatus({ code: SpanStatusCode.OK });
    } else {
      span.setAttribute('loan.approved', false);
      const failureReason = amount <= 0 ? 'invalid_amount' : 'does_not_meet_10_percent_rule';
      span.setAttribute('loan.failure_reason', failureReason);
      span.setStatus({ code: SpanStatusCode.ERROR, message: 'Loan denied: ' + failureReason });
    }
  } catch (error) {
    span.setAttribute('loan.approved', false);
    span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
    span.recordException(error);
    throw error;
  } finally {
    span.end();
  }

  inputLoanAmount.value = '';
});

btnClose.addEventListener('click', function (e) {
  e.preventDefault();

  const attemptedUsername = inputCloseUsername.value;
  const span = tracer.startSpan('account.close', {
    attributes: {
      'close.current_username': currentAccount?.username,
      'close.attempted_username': attemptedUsername,
    },
  });

  try {
    if (
      attemptedUsername === currentAccount.username &&
      Number(inputClosePin.value) === currentAccount.pin
    ) {
      span.setAttribute('close.success', true);
      span.setAttribute('close.account_owner', currentAccount.owner);
      span.setAttribute('close.account_type', currentAccount.type);

      const index = accounts.findIndex(
        acc => acc.username === currentAccount.username
      );

      // Delete account
      accounts.splice(index, 1);

      // Hide UI
      containerApp.style.opacity = 0;

      span.setStatus({ code: SpanStatusCode.OK });
    } else {
      span.setAttribute('close.success', false);
      const failureReason = attemptedUsername !== currentAccount.username ? 'username_mismatch' : 'invalid_pin';
      span.setAttribute('close.failure_reason', failureReason);
      span.setStatus({ code: SpanStatusCode.ERROR, message: 'Account closure failed: ' + failureReason });
    }
  } catch (error) {
    span.setAttribute('close.success', false);
    span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
    span.recordException(error);
    throw error;
  } finally {
    span.end();
  }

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
