export class FormulaError extends Error {
  constructor(code, index, message) {
    super(`${message} at ${index}`);
    this.name = "FormulaError";
    this.code = code;
    this.index = index;
  }
}

function tokenize(source) {
  const tokens = [];
  const pattern = /\s+|(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(\|\||&&|[=!<>]=|[-+*/%^!<>?:(),])|([\s\S])/g;
  for (const match of source.matchAll(pattern)) {
    const [text, number, name, op, bad] = match;
    if (number !== undefined) tokens.push({ kind: "number", value: Number(number), index: match.index });
    else if (name !== undefined) tokens.push({ kind: name === "true" || name === "false" ? "boolean" : "name", value: name === "true" ? true : name === "false" ? false : name, index: match.index });
    else if (op !== undefined) tokens.push({ kind: op, index: match.index });
    else if (bad !== undefined) tokens.push({ kind: "bad", index: match.index });
    void text;
  }
  tokens.push({ kind: "end", index: source.length });
  return tokens;
}

function parse(source) {
  const tokens = tokenize(source);
  let at = 0;
  const peek = () => tokens[at];
  const stop = () => { throw new FormulaError("syntax", peek().index, "Unexpected input"); };
  const take = (kind) => (peek().kind === kind ? tokens[at++] : stop());
  const left = (ops, next) => () => {
    let node = next();
    while (ops.includes(peek().kind)) { const op = tokens[at++]; node = { op: op.kind, index: op.index, a: node, b: next() }; }
    return node;
  };
  const once = (ops, next) => () => {
    let node = next();
    if (ops.includes(peek().kind)) { const op = tokens[at++]; node = { op: op.kind, index: op.index, a: node, b: next() }; }
    if (ops.includes(peek().kind)) stop();
    return node;
  };
  const primary = () => {
    const token = peek();
    if (token.kind === "number" || token.kind === "boolean") { at += 1; return { op: "value", value: token.value }; }
    if (token.kind === "(") { at += 1; const node = ternary(); take(")"); return node; }
    if (token.kind !== "name") stop();
    at += 1;
    if (peek().kind !== "(") return { op: "name", name: token.value, index: token.index };
    at += 1;
    const args = [];
    if (peek().kind !== ")") {
      args.push(ternary());
      while (peek().kind === ",") { at += 1; args.push(ternary()); }
    }
    take(")");
    return { op: "call", name: token.value, index: token.index, args };
  };
  const power = () => {
    const base = primary();
    if (peek().kind !== "^") return base;
    const op = tokens[at++];
    return { op: "^", index: op.index, a: base, b: unary() };
  };
  const unary = () => {
    if (peek().kind !== "-" && peek().kind !== "!") return power();
    const op = tokens[at++];
    return { op: op.kind === "-" ? "neg" : "!", index: op.index, a: unary() };
  };
  const product = left(["*", "/", "%"], unary);
  const sum = left(["+", "-"], product);
  const order = once(["<", "<=", ">", ">="], sum);
  const equality = once(["==", "!="], order);
  const and = left(["&&"], equality);
  const or = left(["||"], and);
  function ternary() {
    const test = or();
    if (peek().kind !== "?") return test;
    const op = tokens[at++];
    const yes = ternary();
    take(":");
    return { op: "?", index: op.index, a: test, b: yes, c: ternary() };
  }
  const node = ternary();
  take("end");
  return node;
}

function round(x, digits = 0) {
  const [mantissa, exponent = "0"] = String(Math.abs(x)).split("e");
  const scaled = Math.round(Number(`${mantissa}e${Number(exponent) + digits}`));
  const [m, e = "0"] = String(scaled).split("e");
  return Math.sign(x) * Number(`${m}e${Number(e) - digits}`);
}

const FUNCTIONS = {
  min: [1, Infinity, Math.min], max: [1, Infinity, Math.max], abs: [1, 1, Math.abs], sqrt: [1, 1, Math.sqrt],
  floor: [1, 1, Math.floor], ceil: [1, 1, Math.ceil], round: [1, 2, round],
};
const MATH = {
  "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => a / b, "^": (a, b) => a ** b,
  "%": (a, b) => { const r = a % b; return r !== 0 && (r < 0) !== (b < 0) ? r + b : r; },
};
const ORDER = { "<": (a, b) => a < b, "<=": (a, b) => a <= b, ">": (a, b) => a > b, ">=": (a, b) => a >= b };

export function evaluate(source, scope = {}) {
  const fail = (code, index, message) => { throw new FormulaError(code, index, message); };
  const need = (value, type, index) => (typeof value === type ? value : fail("type", index, `Expected a ${type}`));
  const finite = (value, index) => (Number.isFinite(value) ? value : fail("math", index, "Not a finite number"));
  const run = (node) => {
    const { op, index } = node;
    if (op === "value") return node.value;
    if (op === "name") return Object.hasOwn(scope, node.name) && !Object.hasOwn(FUNCTIONS, node.name) ? scope[node.name] : fail("unknown", index, "Unknown name");
    if (op === "call") {
      if (!Object.hasOwn(FUNCTIONS, node.name)) fail("unknown", index, "Unknown function");
      const [least, most, apply] = FUNCTIONS[node.name];
      const args = node.args.map(run);
      if (args.length < least || args.length > most) fail("arguments", index, "Wrong number of arguments");
      args.forEach((arg) => need(arg, "number", index));
      if (node.name === "round" && args.length > 1 && !(Number.isInteger(args[1]) && args[1] >= 0 && args[1] <= 10)) fail("arguments", index, "Bad digits");
      return finite(apply(...args), index);
    }
    const a = run(node.a);
    if (op === "neg") return -need(a, "number", index);
    if (op === "!") return !need(a, "boolean", index);
    if (op === "?") return need(a, "boolean", index) ? run(node.b) : run(node.c);
    if (op === "&&") return need(a, "boolean", index) && need(run(node.b), "boolean", index);
    if (op === "||") return need(a, "boolean", index) || need(run(node.b), "boolean", index);
    const b = run(node.b);
    if (op === "==" || op === "!=") {
      if (typeof a !== typeof b) fail("type", index, "Different types");
      return (a === b) === (op === "==");
    }
    need(a, "number", index);
    need(b, "number", index);
    if (ORDER[op]) return ORDER[op](a, b);
    if ((op === "/" || op === "%") && b === 0) fail("math", index, "Division by zero");
    return finite(MATH[op](a, b), index);
  };
  return run(parse(source));
}
