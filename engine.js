/* Numera — expression engine
   A small, safe recursive-descent evaluator. No eval(), no dependencies. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CalcEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  class CalcError extends Error {
    constructor(message) {
      super(message);
      this.name = 'CalcError';
    }
  }

  const CONSTANTS = {
    pi: Math.PI,
    e: Math.E,
    tau: Math.PI * 2
  };

  const FUNCTIONS = new Set([
    'sin', 'cos', 'tan', 'asin', 'acos', 'atan',
    'sinh', 'cosh', 'tanh',
    'sqrt', 'cbrt', 'abs', 'exp', 'ln', 'log',
    'floor', 'ceil', 'round', 'fact'
  ]);

  const TRIG = new Set(['sin', 'cos', 'tan']);
  const INVERSE_TRIG = new Set(['asin', 'acos', 'atan']);

  function normalize(input) {
    return String(input)
      .replace(/\*\*/g, '^')
      .replace(/[−–—]/g, '-')
      .replace(/[×·]/g, '*')
      .replace(/÷/g, '/')
      .replace(/π/g, 'pi')
      .replace(/√/g, 'sqrt')
      .replace(/²/g, '^2')
      .replace(/³/g, '^3')
      .replace(/,/g, '');
  }

  function tokenize(input) {
    const source = normalize(input);
    const tokens = [];
    let i = 0;

    while (i < source.length) {
      const ch = source[i];

      if (/\s/.test(ch)) {
        i += 1;
        continue;
      }

      if (/[0-9.]/.test(ch)) {
        const start = i;
        let seenDigit = false;
        let seenDot = false;

        while (i < source.length) {
          if (/[0-9]/.test(source[i])) {
            seenDigit = true;
            i += 1;
          } else if (source[i] === '.' && !seenDot) {
            seenDot = true;
            i += 1;
          } else {
            break;
          }
        }

        if (!seenDigit) throw new CalcError('That number looks incomplete.');

        // Scientific notation, e.g. 1.5e-3
        if ((source[i] === 'e' || source[i] === 'E') && /[0-9]/.test(source[i + 1] || '')) {
          i += 1;
          if (source[i] === '+' || source[i] === '-') i += 1;
          while (/[0-9]/.test(source[i] || '')) i += 1;
        } else if (
          (source[i] === 'e' || source[i] === 'E') &&
          (source[i + 1] === '+' || source[i + 1] === '-') &&
          /[0-9]/.test(source[i + 2] || '')
        ) {
          i += 2;
          while (/[0-9]/.test(source[i] || '')) i += 1;
        }

        const raw = source.slice(start, i);
        const value = Number(raw);
        if (!Number.isFinite(value)) throw new CalcError('That number is out of range.');
        tokens.push({ type: 'number', value, raw });
        continue;
      }

      if (/[a-zA-Z]/.test(ch)) {
        const start = i;
        while (/[a-zA-Z]/.test(source[i] || '')) i += 1;
        tokens.push({ type: 'ident', value: source.slice(start, i).toLowerCase() });
        continue;
      }

      if ('+-*/^!%()'.includes(ch)) {
        tokens.push({ type: ch });
        i += 1;
        continue;
      }

      throw new CalcError(`“${ch}” isn’t something I can calculate.`);
    }

    tokens.push({ type: 'eof' });
    return tokens;
  }

  class Parser {
    constructor(tokens) {
      this.tokens = tokens;
      this.pos = 0;
    }

    peek() {
      return this.tokens[this.pos];
    }

    next() {
      return this.tokens[this.pos++];
    }

    match(type) {
      if (this.peek().type === type) {
        this.pos += 1;
        return true;
      }
      return false;
    }

    expect(type, message) {
      if (!this.match(type)) throw new CalcError(message);
    }

    parse() {
      const node = this.parseAdditive();
      if (this.peek().type !== 'eof') {
        throw new CalcError('That expression has a little extra at the end.');
      }
      return node;
    }

    parseAdditive() {
      let left = this.parseMultiplicative();
      while (this.peek().type === '+' || this.peek().type === '-') {
        const op = this.next().type;
        const right = this.parseMultiplicative();
        left = { type: 'binary', op, left, right };
      }
      return left;
    }

    parseMultiplicative() {
      let left = this.parseUnary();

      while (true) {
        const token = this.peek();

        if (token.type === '*' || token.type === '/') {
          this.next();
          left = { type: 'binary', op: token.type, left, right: this.parseUnary() };
          continue;
        }

        if (token.type === 'ident' && token.value === 'mod') {
          this.next();
          left = { type: 'binary', op: 'mod', left, right: this.parseUnary() };
          continue;
        }

        if (token.type === 'ident' && token.value === 'of') {
          this.next();
          left = { type: 'binary', op: '*', left, right: this.parseUnary() };
          continue;
        }

        // Implicit multiplication: 2π, 3(4+5), (2)(3), 2sin(30)
        if (this.startsValue(token)) {
          left = { type: 'binary', op: '*', left, right: this.parseUnary() };
          continue;
        }

        break;
      }

      return left;
    }

    parseUnary() {
      if (this.match('+')) return this.parseUnary();
      if (this.match('-')) return { type: 'unary', op: '-', value: this.parseUnary() };
      return this.parsePower();
    }

    parsePower() {
      const base = this.parsePostfix();
      if (this.match('^')) {
        return { type: 'binary', op: '^', left: base, right: this.parseUnary() };
      }
      return base;
    }

    parsePostfix() {
      let node = this.parsePrimary();
      while (true) {
        if (this.match('!')) {
          node = { type: 'factorial', value: node };
          continue;
        }
        if (this.match('%')) {
          node = { type: 'percent', value: node };
          continue;
        }
        break;
      }
      return node;
    }

    parsePrimary() {
      const token = this.peek();

      if (token.type === 'number') {
        this.next();
        return { type: 'number', value: token.value };
      }

      if (token.type === '(') {
        this.next();
        const node = this.parseAdditive();
        this.expect(')', 'A parenthesis is still open.');
        return node;
      }

      if (token.type === 'ident') {
        const name = token.value;
        this.next();

        if (name === 'ans') return { type: 'constant', name: 'ans' };
        if (Object.prototype.hasOwnProperty.call(CONSTANTS, name)) {
          return { type: 'constant', name };
        }

        if (FUNCTIONS.has(name)) {
          let arg;
          if (this.match('(')) {
            arg = this.parseAdditive();
            this.expect(')', `Close the ${name}( … ) expression.`);
          } else {
            // Bare function syntax: sqrt 144, sin 30
            if (this.peek().type === 'eof') {
              throw new CalcError(`${name} needs a value.`);
            }
            arg = this.parseUnary();
          }
          return { type: 'function', name, arg };
        }

        throw new CalcError(`I don’t recognize “${name}”.`);
      }

      if (token.type === 'eof') throw new CalcError('The expression is incomplete.');
      throw new CalcError('There’s a symbol here I can’t use.');
    }

    startsValue(token) {
      if (token.type === 'number' || token.type === '(') return true;
      if (token.type === 'ident') {
        return token.value !== 'mod' && token.value !== 'of';
      }
      return false;
    }
  }

  function fact(n) {
    if (!Number.isInteger(n) || n < 0) {
      throw new CalcError('Factorials only work on whole numbers ≥ 0.');
    }
    if (n > 170) throw new CalcError('That factorial is too large.');
    let result = 1;
    for (let i = 2; i <= n; i += 1) result *= i;
    return result;
  }

  function applyFunction(name, x, angleMode) {
    const toRad = (value) => (angleMode === 'rad' ? value : (value * Math.PI) / 180);
    const fromRad = (value) => (angleMode === 'rad' ? value : (value * 180) / Math.PI);

    if ((TRIG.has(name) || INVERSE_TRIG.has(name)) && angleMode !== 'rad' && angleMode !== 'deg') {
      throw new CalcError('Unknown angle mode.');
    }

    let result;
    switch (name) {
      case 'sin': result = Math.sin(toRad(x)); break;
      case 'cos': result = Math.cos(toRad(x)); break;
      case 'tan': result = Math.tan(toRad(x)); break;
      case 'asin':
        if (x < -1 || x > 1) throw new CalcError('asin expects a value between −1 and 1.');
        result = fromRad(Math.asin(x));
        break;
      case 'acos':
        if (x < -1 || x > 1) throw new CalcError('acos expects a value between −1 and 1.');
        result = fromRad(Math.acos(x));
        break;
      case 'atan': result = fromRad(Math.atan(x)); break;
      case 'sinh': result = Math.sinh(x); break;
      case 'cosh': result = Math.cosh(x); break;
      case 'tanh': result = Math.tanh(x); break;
      case 'sqrt':
        if (x < 0) throw new CalcError('Square roots of negative numbers aren’t supported yet.');
        result = Math.sqrt(x);
        break;
      case 'cbrt': result = Math.cbrt(x); break;
      case 'abs': result = Math.abs(x); break;
      case 'exp': result = Math.exp(x); break;
      case 'ln':
        if (x <= 0) throw new CalcError('ln needs a positive number.');
        result = Math.log(x);
        break;
      case 'log':
        if (x <= 0) throw new CalcError('log needs a positive number.');
        result = Math.log10(x);
        break;
      case 'floor': result = Math.floor(x); break;
      case 'ceil': result = Math.ceil(x); break;
      case 'round': result = Math.round(x); break;
      case 'fact': result = fact(x); break;
      default: throw new CalcError(`Function “${name}” isn’t available.`);
    }

    if (Number.isNaN(result)) throw new CalcError('That calculation doesn’t have a real answer.');
    return result;
  }

  function evaluateNode(node, context) {
    switch (node.type) {
      case 'number':
        return node.value;

      case 'constant':
        if (node.name === 'ans') return context.ans || 0;
        return CONSTANTS[node.name];

      case 'unary':
        return -evaluateNode(node.value, context);

      case 'factorial':
        return fact(evaluateNode(node.value, context));

      case 'percent':
        return evaluateNode(node.value, context) / 100;

      case 'function':
        return applyFunction(node.name, evaluateNode(node.arg, context), context.angleMode);

      case 'binary': {
        const left = evaluateNode(node.left, context);

        if (node.op === '+' || node.op === '-') {
          // Contextual percentages: 200 + 10% = 220, 200 − 10% = 180
          const right = node.right.type === 'percent'
            ? (left * evaluateNode(node.right.value, context)) / 100
            : evaluateNode(node.right, context);
          return node.op === '+' ? left + right : left - right;
        }

        const right = evaluateNode(node.right, context);

        switch (node.op) {
          case '*':
            return left * right;
          case '/':
            if (right === 0) throw new CalcError('You can’t divide by zero.');
            return left / right;
          case 'mod':
            if (right === 0) throw new CalcError('You can’t divide by zero.');
            return left % right;
          case '^':
            return Math.pow(left, right);
          default:
            throw new CalcError('Unknown operation.');
        }
      }

      default:
        throw new CalcError('I couldn’t read that calculation.');
    }
  }

  function evaluate(expression, options) {
    const opts = options || {};
    const angleMode = opts.angleMode === 'rad' ? 'rad' : 'deg';
    const tokens = tokenize(expression);
    const tree = new Parser(tokens).parse();
    const value = evaluateNode(tree, {
      angleMode,
      ans: Number.isFinite(opts.ans) ? opts.ans : 0
    });

    if (!Number.isFinite(value)) {
      if (Number.isNaN(value)) throw new CalcError('That calculation doesn’t have a real answer.');
      throw new CalcError('The result is too large to display.');
    }

    return Object.is(value, -0) ? 0 : value;
  }

  /** Append any missing closing parentheses. */
  function balance(expression) {
    let open = 0;
    for (const ch of String(expression)) {
      if (ch === '(') open += 1;
      if (ch === ')') open = Math.max(0, open - 1);
    }
    return String(expression) + ')'.repeat(open);
  }

  function formatNumber(value) {
    if (!Number.isFinite(value)) return 'Error';
    if (Object.is(value, -0)) value = 0;

    const abs = Math.abs(value);
    if (abs !== 0 && (abs >= 1e15 || abs < 1e-9)) {
      return value
        .toExponential(8)
        .replace(/\.?0+e/, 'e')
        .replace('e+', 'e');
    }

    const rounded = Number(value.toPrecision(12));
    return new Intl.NumberFormat('en-US', {
      maximumFractionDigits: 10,
      useGrouping: true
    }).format(rounded);
  }

  /** A plain, re-enterable representation (no thousands separators). */
  function toPlain(value) {
    if (!Number.isFinite(value)) return '';
    if (Object.is(value, -0)) return '0';
    const abs = Math.abs(value);
    if (abs !== 0 && (abs >= 1e15 || abs < 1e-9)) {
      return value.toExponential(12).replace(/\.?0+e/, 'e').replace('e+', 'e');
    }
    return String(Number(value.toPrecision(15)));
  }

  return {
    CalcError,
    tokenize,
    evaluate,
    balance,
    formatNumber,
    toPlain
  };
});
