/* Numera — interface behaviour */
(function () {
  'use strict';

  const Engine = window.CalcEngine;
  if (!Engine) {
    console.error('Numera: calculation engine failed to load.');
    return;
  }

  const STORAGE = {
    history: 'numera:history:v1',
    memory: 'numera:memory:v1',
    theme: 'numera:theme',
    angle: 'numera:angle',
    sci: 'numera:sci'
  };

  const BINARY_OPERATORS = new Set(['+', '−', '×', '÷', '^']);
  const CONTINUATIONS = /^[+\-−×÷^%!]$/;
  const PURE_NUMBER = /^[−-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  const FUNCTION_PREFIX = /(asin|acos|atan|sin|cos|tan|sqrt|cbrt|floor|ceil|round|fact|abs|exp|ln|log)\($/;

  const BASIC_KEYS = [
    { label: 'AC', action: 'clear', tone: 'clear', aria: 'Clear calculation', kbd: 'Escape' },
    { label: '( )', action: 'paren', tone: 'fn', aria: 'Open or close a parenthesis' },
    { label: '%', insert: '%', tone: 'fn', aria: 'Percent', kbd: '%' },
    { label: '÷', insert: '÷', tone: 'operator', aria: 'Divide', kbd: '/' },
    { label: '7', insert: '7', kbd: '7' },
    { label: '8', insert: '8', kbd: '8' },
    { label: '9', insert: '9', kbd: '9' },
    { label: '×', insert: '×', tone: 'operator', aria: 'Multiply', kbd: '*' },
    { label: '4', insert: '4', kbd: '4' },
    { label: '5', insert: '5', kbd: '5' },
    { label: '6', insert: '6', kbd: '6' },
    { label: '−', insert: '−', tone: 'operator', aria: 'Subtract', kbd: '-' },
    { label: '1', insert: '1', kbd: '1' },
    { label: '2', insert: '2', kbd: '2' },
    { label: '3', insert: '3', kbd: '3' },
    { label: '+', insert: '+', tone: 'operator', aria: 'Add', kbd: '+' },
    { label: '⌫', action: 'backspace', tone: 'fn', aria: 'Backspace', kbd: 'Backspace' },
    { label: '0', insert: '0', kbd: '0' },
    { label: '.', insert: '.', aria: 'Decimal point', kbd: '.' },
    { label: '=', action: 'equals', tone: 'equals', aria: 'Calculate', kbd: 'Enter' }
  ];

  const SCI_KEYS = [
    { label: 'sin', insert: 'sin(', tone: 'sci', aria: 'Sine', title: 'Sine' },
    { label: 'cos', insert: 'cos(', tone: 'sci', aria: 'Cosine', title: 'Cosine' },
    { label: 'tan', insert: 'tan(', tone: 'sci', aria: 'Tangent', title: 'Tangent' },
    { label: 'π', insert: 'π', tone: 'sci', aria: 'Pi', title: 'Pi' },
    { label: 'ln', insert: 'ln(', tone: 'sci', aria: 'Natural logarithm', title: 'Natural log' },
    { label: 'log', insert: 'log(', tone: 'sci', aria: 'Logarithm base 10', title: 'Log base 10' },
    { label: '√', insert: 'sqrt(', tone: 'sci', aria: 'Square root', title: 'Square root' },
    { label: 'xʸ', insert: '^', tone: 'sci', aria: 'Power', title: 'Power' },
    { label: 'e', insert: 'e', tone: 'sci', aria: "Euler's number", title: "Euler's number" },
    { label: 'x²', action: 'square', tone: 'sci', aria: 'Square the current value', title: 'Square' },
    { label: 'n!', insert: '!', tone: 'sci', aria: 'Factorial', title: 'Factorial' },
    { label: '1/x', action: 'reciprocal', tone: 'sci', aria: 'Reciprocal', title: 'Reciprocal' }
  ];

  const ICONS = {
    copy: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" stroke="currentColor" stroke-width="1.7"/><path d="M15.5 5.5v-.2A2.3 2.3 0 0 0 13.2 3H6.3A2.3 2.3 0 0 0 4 5.3v6.9a2.3 2.3 0 0 0 2.3 2.3h.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.6"/><path d="M12 7.7V12l3 1.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  const dom = {
    display: document.getElementById('display'),
    angleToggle: document.getElementById('angleToggle'),
    angleLabel: document.getElementById('angleLabel'),
    memoryFlag: document.getElementById('memoryFlag'),
    copyResult: document.getElementById('copyResult'),
    backspace: document.getElementById('backspace'),
    contextLine: document.getElementById('contextLine'),
    expressionLine: document.getElementById('expressionLine'),
    expressionText: document.getElementById('expressionText'),
    caret: document.getElementById('caret'),
    previewLine: document.getElementById('previewLine'),
    sciToggle: document.getElementById('sciToggle'),
    sciWrap: document.getElementById('sciWrap'),
    sciPad: document.getElementById('sciPad'),
    basicPad: document.getElementById('basicPad'),
    themeToggle: document.getElementById('themeToggle'),
    clearHistory: document.getElementById('clearHistory'),
    historyList: document.getElementById('historyList'),
    memoryValue: document.getElementById('memoryValue'),
    toast: document.getElementById('toast')
  };

  const state = {
    expression: '',
    phase: 'typing',
    resultValue: null,
    context: '',
    lastAnswer: 0,
    liveValue: null,
    error: '',
    history: [],
    memory: 0,
    angleMode: 'deg',
    sciOpen: true,
    theme: document.documentElement.dataset.theme || 'light'
  };

  const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  let toastTimer = null;

  /* ---------- Persistence ---------- */

  function storageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch (error) {
      /* Private browsing can refuse storage; the app still works in-session. */
    }
  }

  function loadHistory() {
    try {
      const parsed = JSON.parse(storageGet(STORAGE.history) || '[]');
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((entry) =>
          entry &&
          typeof entry.expr === 'string' &&
          Number.isFinite(entry.value) &&
          Number.isFinite(entry.time)
        )
        .slice(0, 50);
    } catch (error) {
      return [];
    }
  }

  function saveHistory() {
    try {
      storageSet(STORAGE.history, JSON.stringify(state.history));
    } catch (error) {
      /* Ignore. */
    }
  }

  function loadPreferences() {
    state.history = loadHistory();

    const memory = Number(storageGet(STORAGE.memory));
    state.memory = Number.isFinite(memory) ? memory : 0;

    state.angleMode = storageGet(STORAGE.angle) === 'rad' ? 'rad' : 'deg';

    const savedSci = storageGet(STORAGE.sci);
    if (savedSci === 'open' || savedSci === 'closed') {
      state.sciOpen = savedSci === 'open';
    } else {
      state.sciOpen = window.innerWidth >= 700 && window.innerHeight >= 850;
    }
  }

  /* ---------- Small helpers ---------- */

  function formatTime(timestamp) {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return '';
    const today = new Date();
    const sameDay =
      date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate();
    return sameDay ? timeFormat.format(date) : dateFormat.format(date);
  }

  function parenBalance(expression) {
    let balance = 0;
    for (const character of expression) {
      if (character === '(') balance += 1;
      if (character === ')') balance -= 1;
    }
    return balance;
  }

  function endsWithValue(expression) {
    if (/[0-9.πe)%!]$/.test(expression)) return true;
    // Word constants typed on a physical keyboard, e.g. pi, tau, ans.
    return /(?:pi|tau|ans)$/.test(expression);
  }

  function isRedundantPreview(expression) {
    return PURE_NUMBER.test(expression);
  }

  function currentValue() {
    if (state.phase === 'result') return state.resultValue;
    return state.liveValue;
  }

  function evaluateSilently(expression) {
    try {
      return Engine.evaluate(Engine.balance(expression), {
        angleMode: state.angleMode,
        ans: state.lastAnswer
      });
    } catch (error) {
      return null;
    }
  }

  function truncateContext(expression) {
    const clean = expression.trim();
    return clean.length > 46 ? `…${clean.slice(-45)}` : clean;
  }

  function prettifyExpression(expression) {
    return expression
      .replace(/(^|[^a-zA-Z])(of|mod)(?=$|[^a-zA-Z])/gi, function (match, before, word) {
        return `${before} ${word} `;
      })
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ---------- Toasts ---------- */

  function hideToast() {
    if (toastTimer) {
      window.clearTimeout(toastTimer);
      toastTimer = null;
    }
    dom.toast.classList.remove('is-visible');
  }

  function showToast(message, options) {
    const opts = options || {};
    if (toastTimer) window.clearTimeout(toastTimer);

    dom.toast.className = 'toast';
    dom.toast.replaceChildren();

    const text = document.createElement('span');
    text.textContent = message;
    dom.toast.appendChild(text);

    if (opts.action && typeof opts.action.onClick === 'function') {
      const action = document.createElement('button');
      action.type = 'button';
      action.className = 'toast__action';
      action.textContent = opts.action.label || 'Undo';
      action.addEventListener('click', function () {
        hideToast();
        opts.action.onClick();
      });
      dom.toast.appendChild(action);
    }

    if (opts.error) dom.toast.classList.add('is-error');
    dom.toast.classList.add('is-visible');

    toastTimer = window.setTimeout(function () {
      dom.toast.classList.remove('is-visible');
      toastTimer = null;
    }, opts.duration || (opts.error ? 4200 : 2600));
  }

  async function copyText(text, successMessage) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      try {
        document.execCommand('copy');
      } catch (fallbackError) {
        showToast('Copying isn’t available here.', { error: true });
        helper.remove();
        return;
      }
      helper.remove();
    }
    showToast(successMessage || 'Copied to clipboard');
  }

  /* ---------- Keypad construction ---------- */

  function buildKey(config) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `key key--${config.tone || 'number'}`;
    button.textContent = config.label;
    button.setAttribute('aria-label', config.aria || config.label);
    if (config.title) button.title = config.title;
    if (config.insert !== undefined) button.dataset.insert = config.insert;
    if (config.action) button.dataset.action = config.action;
    if (config.kbd) button.dataset.kbd = config.kbd;
    return button;
  }

  function buildKeypads() {
    const sciFragment = document.createDocumentFragment();
    SCI_KEYS.forEach(function (key) {
      sciFragment.appendChild(buildKey(key));
    });
    dom.sciPad.replaceChildren(sciFragment);

    const basicFragment = document.createDocumentFragment();
    BASIC_KEYS.forEach(function (key) {
      basicFragment.appendChild(buildKey(key));
    });
    dom.basicPad.replaceChildren(basicFragment);
  }

  /* ---------- Expression input ---------- */

  function commitExpression(expression) {
    state.expression = expression;
    state.phase = 'typing';
    state.resultValue = null;
    state.context = '';
    state.error = '';
    updateCalculator();
  }

  function insertToken(text) {
    if (typeof text !== 'string' || !text) return;

    const fromResult = state.phase === 'result';
    let expression = fromResult
      ? (CONTINUATIONS.test(text) ? Engine.toPlain(state.resultValue) : '')
      : state.expression;

    const last = expression.slice(-1);
    let inserted = false;

    if (text.length === 1 && BINARY_OPERATORS.has(text)) {
      if (!expression) {
        if (text === '−') {
          expression += '−';
          inserted = true;
        }
      } else if (BINARY_OPERATORS.has(last)) {
        if (text === '−' && (last === '×' || last === '÷' || last === '^')) {
          expression += '−';
        } else {
          expression = `${expression.slice(0, -1)}${text}`;
        }
        inserted = true;
      } else if (last === '(') {
        if (text === '−') {
          expression += '−';
          inserted = true;
        }
      } else if (last === '.') {
        expression += text;
        inserted = true;
      } else if (endsWithValue(expression)) {
        expression += text;
        inserted = true;
      }
    } else if (text === '%') {
      if (endsWithValue(expression) && last !== '%') {
        expression += '%';
        inserted = true;
      }
    } else if (text === '!') {
      if (endsWithValue(expression) && last !== '!') {
        expression += '!';
        inserted = true;
      }
    } else if (text === '(') {
      if (endsWithValue(expression)) {
        expression += '×(';
      } else {
        expression += '(';
      }
      inserted = true;
    } else if (text === ')') {
      if (parenBalance(expression) > 0 && endsWithValue(expression) && last !== '(') {
        expression += ')';
        inserted = true;
      }
    } else if (text === '.') {
      const numericTail = expression.split(/[+\-−×÷^()%!]/).pop() || '';
      if (!numericTail.includes('.')) {
        if (!expression || /[+\-−×÷^(]$/.test(last)) {
          expression += '0.';
        } else if (endsWithValue(expression) && !/[0-9]$/.test(last)) {
          expression += '×0.';
        } else {
          expression += '.';
        }
        inserted = true;
      }
    } else if (/^[0-9]$/.test(text)) {
      expression += text;
      inserted = true;
    } else if (text === 'π' || text === 'e') {
      expression += text;
      inserted = true;
    } else if (/^[a-z]+\($/i.test(text) || text.endsWith('(')) {
      expression += text;
      inserted = true;
    } else {
      expression += text;
      inserted = true;
    }

    if (!inserted) return;
    commitExpression(expression);
  }

  function smartParen() {
    if (state.phase === 'result') {
      insertToken('(');
      return;
    }

    const expression = state.expression;
    if (!expression) {
      insertToken('(');
      return;
    }

    if (endsWithValue(expression) && parenBalance(expression) > 0) {
      insertToken(')');
    } else if (endsWithValue(expression)) {
      insertToken('×(');
    } else {
      insertToken('(');
    }
  }

  function backspace() {
    if (state.phase === 'result') {
      state.expression = Engine.toPlain(state.resultValue);
      state.phase = 'typing';
      state.resultValue = null;
      state.context = '';
    }

    if (!state.expression) return;

    const functionAtEnd = state.expression.match(FUNCTION_PREFIX);
    if (functionAtEnd) {
      state.expression = state.expression.slice(0, -functionAtEnd[0].length);
    } else {
      state.expression = state.expression.slice(0, -1);
    }

    state.error = '';
    updateCalculator();

    if (!state.expression) {
      state.context = '';
      state.liveValue = null;
      syncControls();
    }
  }

  function squareCurrent() {
    let expression = state.phase === 'result'
      ? Engine.toPlain(state.resultValue)
      : state.expression;

    if (!expression || !endsWithValue(expression)) {
      showToast('Enter a value to square first.');
      return;
    }

    commitExpression(`${expression}^2`);
  }

  function reciprocalCurrent() {
    let expression = state.phase === 'result'
      ? Engine.toPlain(state.resultValue)
      : state.expression;

    if (expression && endsWithValue(expression)) {
      commitExpression(`1/(${expression})`);
    } else {
      commitExpression(`${expression}1/(`);
    }
  }

  function clearCalculation() {
    state.expression = '';
    state.phase = 'typing';
    state.resultValue = null;
    state.context = '';
    state.error = '';
    state.liveValue = null;
    updateCalculator();
  }

  /* ---------- Calculate ---------- */

  function shakeDisplay() {
    dom.display.classList.remove('is-shaking');
    // Restart the CSS animation even on repeated errors.
    void dom.display.offsetWidth;
    dom.display.classList.add('is-shaking');
    window.setTimeout(function () {
      dom.display.classList.remove('is-shaking');
    }, 380);
  }

  function calculate() {
    if (state.phase === 'result') return;

    const raw = state.expression.trim();
    if (!raw) return;

    const balanced = Engine.balance(raw);
    let value;

    try {
      value = Engine.evaluate(balanced, {
        angleMode: state.angleMode,
        ans: state.lastAnswer
      });
    } catch (error) {
      state.error = error && error.message ? error.message : 'That expression doesn’t compute.';
      updateCalculator();
      shakeDisplay();
      showToast(state.error, { error: true });
      return;
    }

    state.phase = 'result';
    state.resultValue = value;
    state.lastAnswer = value;
    const readableExpression = prettifyExpression(balanced);
    state.context = `${truncateContext(readableExpression)} =`;
    state.error = '';
    state.liveValue = null;

    const entry = {
      expr: readableExpression,
      value,
      time: Date.now()
    };

    state.history.unshift(entry);
    state.history = state.history.slice(0, 50);
    saveHistory();
    renderHistory();

    updateCalculator({ animate: true });
  }

  /* ---------- Rendering ---------- */

  function renderPreview() {
    dom.previewLine.replaceChildren();
    dom.previewLine.classList.remove('is-error', 'is-hidden');

    if (state.phase === 'result') {
      dom.previewLine.classList.add('is-hidden');
      return;
    }

    if (state.error) {
      dom.previewLine.textContent = state.error;
      dom.previewLine.classList.add('is-error');
      return;
    }

    if (
      !state.expression ||
      isRedundantPreview(state.expression) ||
      state.liveValue === null
    ) {
      dom.previewLine.classList.add('is-hidden');
      return;
    }

    const equals = document.createElement('span');
    equals.className = 'display__preview-equals';
    equals.textContent = '=';
    const number = document.createElement('span');
    number.textContent = Engine.formatNumber(state.liveValue);
    dom.previewLine.append(equals, number);
  }

  function updateCalculator(options) {
    const opts = options || {};
    const isResult = state.phase === 'result';

    if (!isResult && state.expression) {
      state.liveValue = evaluateSilently(state.expression);
    } else if (!isResult) {
      state.liveValue = null;
    }

    const mainText = isResult
      ? Engine.formatNumber(state.resultValue)
      : (state.expression || '0');

    dom.expressionText.textContent = mainText;
    dom.expressionLine.classList.toggle('is-empty', !isResult && !state.expression);
    dom.expressionLine.classList.toggle('is-result', isResult);
    dom.expressionLine.classList.toggle('is-compact', mainText.length > 15 && mainText.length <= 24);
    dom.expressionLine.classList.toggle('is-tiny', mainText.length > 24);

    dom.contextLine.textContent = isResult ? state.context : '';
    dom.caret.hidden = isResult;
    dom.contextLine.title = isResult ? state.context : '';

    renderPreview();
    syncControls();

    window.requestAnimationFrame(function () {
      dom.expressionLine.scrollLeft = dom.expressionLine.scrollWidth;
      dom.contextLine.scrollLeft = dom.contextLine.scrollWidth;
    });

    if (opts.animate) {
      dom.expressionLine.classList.remove('is-solved');
      void dom.expressionLine.offsetWidth;
      dom.expressionLine.classList.add('is-solved');
      window.setTimeout(function () {
        dom.expressionLine.classList.remove('is-solved');
      }, 360);
    }
  }

  function syncControls() {
    dom.angleLabel.textContent = state.angleMode === 'deg' ? 'DEG' : 'RAD';
    dom.angleToggle.setAttribute(
      'aria-label',
      state.angleMode === 'deg'
        ? 'Angle mode: degrees. Switch to radians.'
        : 'Angle mode: radians. Switch to degrees.'
    );
    dom.angleToggle.title = state.angleMode === 'deg'
      ? 'Degrees — click for radians'
      : 'Radians — click for degrees';

    dom.memoryValue.textContent = Engine.formatNumber(state.memory);
    dom.memoryValue.title = Engine.formatNumber(state.memory);
    dom.memoryFlag.hidden = state.memory === 0;

    dom.copyResult.disabled = currentValue() === null;
    dom.backspace.disabled = state.phase !== 'result' && !state.expression;
    dom.clearHistory.disabled = state.history.length === 0;

    dom.sciToggle.setAttribute('aria-expanded', String(state.sciOpen));
    dom.sciWrap.dataset.open = String(state.sciOpen);
  }

  function renderHistory() {
    dom.historyList.replaceChildren();
    dom.clearHistory.disabled = state.history.length === 0;

    if (!state.history.length) {
      const empty = document.createElement('div');
      empty.className = 'history-empty';

      const icon = document.createElement('span');
      icon.className = 'history-empty__icon';
      icon.innerHTML = ICONS.clock;

      const title = document.createElement('p');
      title.className = 'history-empty__title';
      title.textContent = 'A clean slate.';

      const copy = document.createElement('p');
      copy.className = 'history-empty__copy';
      copy.textContent = 'Finished calculations land here, ready to reuse.';

      empty.append(icon, title, copy);
      dom.historyList.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();

    state.history.forEach(function (entry) {
      const item = document.createElement('div');
      item.className = 'history-item';

      const main = document.createElement('button');
      main.type = 'button';
      main.className = 'history-item__main';
      main.title = 'Reuse this calculation';
      main.setAttribute('aria-label', `Reuse ${entry.expr}, which equals ${Engine.formatNumber(entry.value)}`);

      const expression = document.createElement('span');
      expression.className = 'history-item__expression';
      expression.textContent = entry.expr;

      const resultRow = document.createElement('span');
      resultRow.className = 'history-item__result-row';

      const result = document.createElement('span');
      result.className = 'history-item__result';
      result.textContent = Engine.formatNumber(entry.value);

      const time = document.createElement('time');
      time.className = 'history-item__time';
      time.dateTime = new Date(entry.time).toISOString();
      time.textContent = formatTime(entry.time);
      time.title = new Date(entry.time).toLocaleString();

      resultRow.append(result, time);
      main.append(expression, resultRow);
      main.addEventListener('click', function () {
        recallCalculation(entry);
      });

      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'history-item__copy';
      copy.innerHTML = ICONS.copy;
      copy.setAttribute('aria-label', 'Copy this result');
      copy.title = 'Copy result';
      copy.addEventListener('click', function () {
        copyText(Engine.toPlain(entry.value), 'Result copied');
      });

      item.append(main, copy);
      fragment.appendChild(item);
    });

    dom.historyList.appendChild(fragment);
  }

  function recallCalculation(entry) {
    state.expression = entry.expr;
    state.phase = 'typing';
    state.resultValue = null;
    state.context = '';
    state.error = '';
    hideToast();
    updateCalculator();

    if (window.innerWidth <= 930) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.querySelector('.calculator').scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'start'
      });
    }
  }

  /* ---------- Actions ---------- */

  function toggleAngle() {
    state.angleMode = state.angleMode === 'deg' ? 'rad' : 'deg';
    storageSet(STORAGE.angle, state.angleMode);
    state.error = '';
    updateCalculator();
  }

  function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = state.theme;
    storageSet(STORAGE.theme, state.theme);
    syncThemeChrome();
  }

  function syncThemeChrome() {
    const isDark = state.theme === 'dark';
    dom.themeToggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    dom.themeToggle.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#0D0F0C' : '#F1EFE8');
  }

  function toggleScientific() {
    state.sciOpen = !state.sciOpen;
    storageSet(STORAGE.sci, state.sciOpen ? 'open' : 'closed');
    syncControls();
  }

  function handleMemory(action) {
    if (action === 'clear') {
      const hadValue = state.memory !== 0;
      state.memory = 0;
      storageSet(STORAGE.memory, '0');
      syncControls();
      if (hadValue) showToast('Memory cleared');
      return;
    }

    if (action === 'recall') {
      const plain = Engine.toPlain(state.memory);
      commitExpression(plain);
      return;
    }

    const value = currentValue();
    if (value === null) {
      showToast('Nothing to save yet.', { error: true });
      return;
    }

    state.memory += action === 'subtract' ? -value : value;
    if (Object.is(state.memory, -0)) state.memory = 0;
    storageSet(STORAGE.memory, String(state.memory));
    syncControls();
    showToast(action === 'subtract' ? 'Subtracted from memory' : 'Added to memory');
  }

  function copyCurrentResult() {
    const value = currentValue();
    if (value === null) {
      showToast('Nothing to copy yet.');
      return;
    }
    copyText(Engine.toPlain(value), 'Result copied');
  }

  function clearHistory() {
    if (!state.history.length) return;
    const previous = state.history.slice();
    state.history = [];
    saveHistory();
    renderHistory();
    showToast('History cleared', {
      action: {
        label: 'Undo',
        onClick: function () {
          state.history = previous;
          saveHistory();
          renderHistory();
          showToast('History restored');
        }
      },
      duration: 5000
    });
  }

  /* ---------- Events ---------- */

  function handlePadClick(event) {
    const button = event.target.closest('button.key');
    if (!button) return;

    if (button.dataset.insert !== undefined) {
      insertToken(button.dataset.insert);
      return;
    }

    switch (button.dataset.action) {
      case 'clear':
        clearCalculation();
        break;
      case 'backspace':
        backspace();
        break;
      case 'equals':
        calculate();
        break;
      case 'paren':
        smartParen();
        break;
      case 'square':
        squareCurrent();
        break;
      case 'reciprocal':
        reciprocalCurrent();
        break;
      default:
        break;
    }
  }

  function flashKeyboardKey(key) {
    const buttons = document.querySelectorAll('[data-kbd]');
    let match = null;
    buttons.forEach(function (button) {
      if (!match && button.dataset.kbd === key) match = button;
    });
    if (!match) return;
    match.classList.add('is-pressed');
    window.setTimeout(function () {
      match.classList.remove('is-pressed');
    }, 110);
  }

  function handleKeydown(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;

    const target = event.target;
    if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]')) {
      return;
    }

    const key = event.key;

    // Let Enter activate a focused control natively (theme, memory, history, etc.).
    if (
      (key === 'Enter' || key === '=') &&
      target instanceof Element &&
      target.closest('button, a, [role="button"]')
    ) {
      return;
    }

    if (key === 'Enter' || key === '=') {
      event.preventDefault();
      calculate();
      flashKeyboardKey('Enter');
      return;
    }

    if (key === 'Backspace') {
      event.preventDefault();
      backspace();
      flashKeyboardKey('Backspace');
      return;
    }

    if (key === 'Escape' || key === 'Delete') {
      event.preventDefault();
      clearCalculation();
      flashKeyboardKey('Escape');
      return;
    }

    // Keep spaces from scrolling the page while an expression is being typed.
    if (key === ' ') {
      if (target instanceof Element && target.closest('button, a, [role="button"]')) return;
      if (state.expression || state.phase === 'result') event.preventDefault();
      return;
    }

    const insertMap = {
      '*': '×',
      '/': '÷',
      '-': '−',
      '+': '+',
      '^': '^',
      '%': '%',
      '!': '!',
      '(': '(',
      ')': ')',
      '.': '.',
      ',': '.'
    };

    let insertValue = insertMap[key];
    if (!insertValue && /^[0-9]$/.test(key)) insertValue = key;
    if (!insertValue && /^[a-zA-Z]$/.test(key)) insertValue = key.toLowerCase();
    if (!insertValue) return;

    event.preventDefault();
    insertToken(insertValue);
    flashKeyboardKey(key);
  }

  function handleDocumentClick(event) {
    const example = event.target.closest('[data-example]');
    if (!example) return;
    state.expression = example.dataset.example || '';
    state.phase = 'typing';
    state.resultValue = null;
    state.context = '';
    state.error = '';
    hideToast();
    updateCalculator();

    if (window.innerWidth <= 930) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.querySelector('.calculator').scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'start'
      });
    }
  }

  /* ---------- Init ---------- */

  loadPreferences();
  buildKeypads();
  renderHistory();
  syncThemeChrome();
  syncControls();
  updateCalculator();

  dom.basicPad.addEventListener('click', handlePadClick);
  dom.sciPad.addEventListener('click', handlePadClick);
  dom.themeToggle.addEventListener('click', toggleTheme);
  dom.angleToggle.addEventListener('click', toggleAngle);
  dom.sciToggle.addEventListener('click', toggleScientific);
  dom.copyResult.addEventListener('click', copyCurrentResult);
  dom.backspace.addEventListener('click', backspace);
  dom.clearHistory.addEventListener('click', clearHistory);

  document.querySelectorAll('[data-memory]').forEach(function (button) {
    button.addEventListener('click', function () {
      handleMemory(button.dataset.memory);
    });
  });

  document.addEventListener('keydown', handleKeydown);
  document.addEventListener('click', handleDocumentClick);

  // Pointer clicks shouldn't leave a button "armed" for Enter. Keyboard focus is untouched.
  document.addEventListener('click', function (event) {
    if (event.detail === 0) return;
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (button) button.blur();
  });

  // Tidy up orphaned toasts if the page becomes hidden.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) hideToast();
  });
})();
