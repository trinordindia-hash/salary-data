import jsep from 'jsep';

const numericFunctions = {
  abs: Math.abs,
  ceil: Math.ceil,
  floor: Math.floor,
  max: Math.max,
  min: Math.min,
  round: Math.round,
  sqrt: Math.sqrt,
  pow: Math.pow,
};

const evaluateNode = (node, context, usedVariables) => {
  if (node.type === 'Literal') {
    if (typeof node.value !== 'number' && typeof node.value !== 'boolean') {
      throw new Error('Only numeric and boolean literals are allowed.');
    }
    return node.value;
  }
  if (node.type === 'Identifier') {
    if (!Object.hasOwn(context, node.name)) throw new Error(`Unknown formula variable: ${node.name}`);
    usedVariables?.add(node.name);
    const value = context[node.name];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error(`Formula variable "${node.name}" must be a finite number.`);
    }
    return value;
  }
  if (node.type === 'UnaryExpression') {
    const value = evaluateNode(node.argument, context, usedVariables);
    if (node.operator === '+') return +value;
    if (node.operator === '-') return -value;
    if (node.operator === '!') return !value;
    throw new Error(`Unsupported unary operator: ${node.operator}`);
  }
  if (node.type === 'ConditionalExpression') {
    return evaluateNode(node.test, context, usedVariables)
      ? evaluateNode(node.consequent, context, usedVariables)
      : evaluateNode(node.alternate, context, usedVariables);
  }
  if (node.type === 'BinaryExpression' || node.type === 'LogicalExpression') {
    const left = evaluateNode(node.left, context, usedVariables);
    if (node.operator === '&&') return left && evaluateNode(node.right, context, usedVariables);
    if (node.operator === '||') return left || evaluateNode(node.right, context, usedVariables);
    const right = evaluateNode(node.right, context, usedVariables);
    switch (node.operator) {
      case '+': return left + right;
      case '-': return left - right;
      case '*': return left * right;
      case '/': return left / right;
      case '%': return left % right;
      case '**': return left ** right;
      case '>': return left > right;
      case '>=': return left >= right;
      case '<': return left < right;
      case '<=': return left <= right;
      case '==':
      case '===': return left === right;
      case '!=':
      case '!==': return left !== right;
      default: throw new Error(`Unsupported binary operator: ${node.operator}`);
    }
  }
  if (node.type === 'CallExpression' && node.callee.type === 'Identifier') {
    if (node.callee.name === 'if') {
      if (node.arguments.length !== 3) throw new Error('if() requires a condition and two values.');
      return evaluateNode(node.arguments[0], context, usedVariables)
        ? evaluateNode(node.arguments[1], context, usedVariables)
        : evaluateNode(node.arguments[2], context, usedVariables);
    }
    const fn = numericFunctions[node.callee.name];
    if (!fn) throw new Error(`Unsupported formula function: ${node.callee.name}`);
    const args = node.arguments.map((argument) => evaluateNode(argument, context, usedVariables));
    if (args.some((argument) => typeof argument !== 'number')) {
      throw new Error(`${node.callee.name}() only accepts numeric arguments.`);
    }
    return fn(...args);
  }
  if (node.type === 'Compound' && node.body.length === 1) return evaluateNode(node.body[0], context, usedVariables);
  throw new Error(`Unsupported formula expression: ${node.type}`);
};

const evaluateFormula = (expression, context, usedVariables) => {
  if (typeof expression !== 'string' || expression.trim().length === 0 || expression.length > 500) {
    throw new Error('Formula must contain 1 to 500 characters.');
  }
  try {
    const result = evaluateNode(jsep(expression), context, usedVariables);
    if (typeof result !== 'number' || !Number.isFinite(result)) {
      throw new Error('Formula must evaluate to a finite number.');
    }
    return result;
  } catch (error) {
    throw new Error(`Invalid payroll formula: ${error.message}`);
  }
};

export const evaluatePayrollFormula = (expression, context = {}) => evaluateFormula(expression, context);

export const evaluatePayrollFormulaWithUsage = (expression, context = {}) => {
  const usedVariables = new Set();
  const result = evaluateFormula(expression, context, usedVariables);
  return { result, usedVariables };
};
