const KEYWORDS = [
  'Algoritmo', 'Proceso', 'FinAlgoritmo', 'FinProceso', 'Definir', 'Como', 'Entero',
  'Real', 'Logico', 'Caracter', 'Cadena', 'Dimension', 'Escribir', 'Leer', 'Si', 'Entonces',
  'Sino', 'FinSi', 'Mientras', 'Hacer', 'FinMientras', 'Para', 'Hasta', 'Con',
  'Paso', 'FinPara', 'Repetir', 'Hasta Que', 'Segun', 'FinSegun', 'De Otro Modo',
  'Borrar', 'Limpiar', 'Pantalla', 'Sin', 'Saltar', 'Bajar', 'Esperar', 'Tecla', 'Segundos', 'Milisegundos',
  'Verdadero', 'Falso', 'Y', 'O', 'No', 'Modulo'
];

const DEFAULT_MAX_STEPS = 10000;

const BUILTIN_FUNCTIONS = {
  abs: Math.abs,
  azar: (max) => Math.floor(Math.random() * Number(max)),
  aleatorio: (min, max) => Math.floor(Math.random() * (Number(max) - Number(min) + 1)) + Number(min),
  trunc: Math.trunc,
  redon: Math.round,
  raiz: Math.sqrt,
  sen: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asen: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  ln: Math.log,
  exp: Math.exp,
  log: Math.log10,
  longitud: (value) => String(value).length,
  subcadena: (value, from, to) => String(value).slice(Number(from) - 1, Number(to)),
  concatenar: (...values) => values.map((value) => String(value)).join(''),
  convertiratexto: (value) => String(value),
  convertiracadena: (value) => String(value),
  convertiranumero: (value) => Number(value),
  mayusculas: (value) => String(value).toUpperCase(),
  minusculas: (value) => String(value).toLowerCase()
};


function stripInlineComment(line) {
  let inString = false;
  let quote = '';

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if ((char === '"' || char === "'") && line[index - 1] !== '\\') {
      if (!inString) {
        inString = true;
        quote = char;
      } else if (quote === char) {
        inString = false;
        quote = '';
      }
    }

    if (!inString && char === '/' && next === '/') {
      return line.slice(0, index);
    }
  }

  return line;
}

function normalizeText(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function splitArguments(text) {
  const parts = [];
  let current = '';
  let inString = false;
  let quote = '';
  let depth = 0;
  let bracketDepth = 0;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if ((char === '"' || char === "'") && text[index - 1] !== '\\') {
      if (!inString) {
        inString = true;
        quote = char;
      } else if (quote === char) {
        inString = false;
        quote = '';
      }
    }

    if (!inString) {
      if (char === '(') depth += 1;
      if (char === ')') depth -= 1;
      if (char === '[') bracketDepth += 1;
      if (char === ']') bracketDepth -= 1;
      if (char === ',' && depth === 0 && bracketDepth === 0) {
        parts.push(current.trim());
        current = '';
        continue;
      }
    }

    current += char;
  }

  if (current.trim() !== '') {
    parts.push(current.trim());
  }

  return parts;
}

function tokenize(code) {
  return code
    .split(/\r?\n/)
    .map((raw, index) => ({
      number: index + 1,
      raw,
      text: stripInlineComment(raw).trim()
    }))
    .filter((line) => line.text !== '');
}

function findMatching(lines, startIndex, opener, middleTokens, closer) {
  let depth = 0;

  for (let index = startIndex + 1; index < lines.length; index += 1) {
    const normalized = normalizeText(lines[index].text);

    if (opener(normalized)) {
      depth += 1;
      continue;
    }

    if (closer(normalized)) {
      if (depth === 0) {
        return { end: index };
      }
      depth -= 1;
      continue;
    }

    if (depth === 0) {
      const middle = middleTokens.find((token) => token(normalized));
      if (middle) {
        return { middle: index, end: findMatching(lines, index - 1, opener, [], closer).end };
      }
    }
  }

  throw new Error(`No se encontró cierre para la línea ${lines[startIndex].number}: ${lines[startIndex].text}`);
}

function translateExpressionSegment(segment) {
  let output = segment;

  output = output.replace(/<>/g, '!=');
  output = output.replace(/\bmod\b|\bmodulo\b/gi, '%');
  output = output.replace(/(?<![<>=!])=(?![=>])/g, '==');
  output = output.replace(/\bverdadero\b/gi, 'true');
  output = output.replace(/\bfalso\b/gi, 'false');
  output = output.replace(/\by\b/gi, '&&');
  output = output.replace(/\bo\b/gi, '||');
  output = output.replace(/\bno\b/gi, '!');
  output = output.replace(/\^/g, '**');
  Object.keys(BUILTIN_FUNCTIONS).forEach((name) => {
    output = output.replace(new RegExp(`\\b${name}\\s*\\(`, 'gi'), `${name}(`);
  });
  output = output.replace(/\bconvertir\s*a\s*numero\s*\(/gi, 'convertiranumero(');
  output = output.replace(/\bconvertir\s*a\s*texto\s*\(/gi, 'convertiratexto(');
  output = output.replace(/\bconvertir\s*a\s*cadena\s*\(/gi, 'convertiracadena(');

  return output;
}

function pseintToJavaScriptExpression(expression) {
  let output = '';
  let current = '';
  let inString = false;
  let quote = '';

  for (let index = 0; index < expression.length; index += 1) {
    const char = expression[index];

    if ((char === '"' || char === "'") && expression[index - 1] !== '\\') {
      if (!inString) {
        output += translateExpressionSegment(current);
        current = char;
        inString = true;
        quote = char;
        continue;
      }

      if (quote === char) {
        current += char;
        output += current;
        current = '';
        inString = false;
        quote = '';
        continue;
      }
    }

    current += char;
  }

  output += inString ? current : translateExpressionSegment(current);
  return output.trim();
}

function evaluateExpression(expression, variables) {
  const translated = pseintToJavaScriptExpression(expression);
  const scope = { ...BUILTIN_FUNCTIONS, ...variables };
  const names = Object.keys(scope);
  const values = Object.values(scope);
function evaluateExpression(expression, variables) {
  const translated = pseintToJavaScriptExpression(expression);
  const names = Object.keys(variables);
  const values = Object.values(variables);

  try {
    // eslint-disable-next-line no-new-func
    return Function(...names, `"use strict"; return (${translated});`)(...values);
  } catch (error) {
    throw new Error(`No se pudo evaluar "${expression}": ${error.message}`);
  }
}

function parseValue(value) {
  const trimmed = String(value).trim();

  if (/^(verdadero|true)$/i.test(trimmed)) return true;
  if (/^(falso|false)$/i.test(trimmed)) return false;
  if (trimmed !== '' && !Number.isNaN(Number(trimmed))) return Number(trimmed);

  return value;
}

function stringify(value) {
  if (typeof value === 'boolean') {
    return value ? 'Verdadero' : 'Falso';
  }
  if (value === undefined || value === null) {
    return '';
  }
  return String(value);
}


function createArray(dimensions, depth = 0) {
  const size = Number(dimensions[depth]);
  return Array.from({ length: size + 1 }, () => (
    depth === dimensions.length - 1 ? 0 : createArray(dimensions, depth + 1)
  ));
}

function parseVariableReference(reference) {
  const match = reference.trim().match(/^([\p{L}_][\p{L}\p{N}_]*)(?:\[(.*)\])?$/u);
  if (!match) {
    throw new Error(`Referencia de variable no válida: ${reference}`);
  }

  return {
    name: match[1],
    indexes: match[2] ? splitArguments(match[2]) : []
  };
}

function assignReference(reference, value, runtime) {
  const { name, indexes } = parseVariableReference(reference);

  if (indexes.length === 0) {
    runtime.variables[name] = value;
    return;
  }

  if (!Array.isArray(runtime.variables[name])) {
    runtime.variables[name] = [];
  }

  let current = runtime.variables[name];
  indexes.forEach((indexExpression, position) => {
    const arrayIndex = Number(evaluateExpression(indexExpression, runtime.variables));
    if (position === indexes.length - 1) {
      current[arrayIndex] = value;
      return;
    }
    if (!Array.isArray(current[arrayIndex])) {
      current[arrayIndex] = [];
    }
    current = current[arrayIndex];
  });
}

function parseDimensionDeclaration(text, runtime) {
  splitArguments(text.replace(/^dimension\s+/i, '')).forEach((declaration) => {
    const match = declaration.match(/^([\p{L}_][\p{L}\p{N}_]*)\s*\[(.+)\]$/u);
    if (!match) {
      throw new Error(`Dimensión no válida: ${declaration}`);
    }
    const dimensions = splitArguments(match[2]).map((part) => Number(evaluateExpression(part, runtime.variables)));
    runtime.variables[match[1]] = createArray(dimensions);
  });
}

function isCaseLabel(text) {
  return /^(de\s+otro\s+modo|.+):\s*$/i.test(normalizeText(text));
}

function parseCaseValues(text) {
  const label = text.replace(/:\s*$/, '').trim();
  if (/^de\s+otro\s+modo$/i.test(normalizeText(label))) {
    return { defaultCase: true, values: [] };
  }
  return { defaultCase: false, values: splitArguments(label) };
}

function createRuntime(options = {}) {
  const output = [];
  const input = [...(options.input ?? [])];

  return {
    variables: {},
    output,
    input,
    maxSteps: options.maxSteps ?? DEFAULT_MAX_STEPS,
    steps: 0,
    write(value) {
      output.push(value);
    },
    read(variable, value) {
      assignReference(variable, parseValue(value), this);
    },
    tick(line) {
      this.steps += 1;
      if (this.steps > this.maxSteps) {
        throw new Error(`Se superó el límite de ${this.maxSteps} pasos cerca de la línea ${line.number}. Revisa posibles ciclos infinitos.`);
      }
    }
  };
}

function createStepEvent(type, line, runtime, extra = {}) {
  return {
    type,
    line: line.number,
    instruction: line.text,
    output: [...runtime.output],
    variables: { ...runtime.variables },
    steps: runtime.steps,
    ...extra
  };
}

function* readVariable(runtime, line, variable) {
  if (runtime.input.length > 0) {
    runtime.read(variable, runtime.input.shift());
  } else {
    const value = yield createStepEvent('input', line, runtime, { variable });
    runtime.read(variable, value ?? '');
  }
}

function* executeBlock(lines, start, end, runtime) {
  let index = start;

  while (index < end) {
    const line = lines[index];
    const text = line.text;
    const normalized = normalizeText(text);
    runtime.tick(line);

    if (/^(algoritmo|proceso|finalgoritmo|finproceso)\b/.test(normalized)) {
      yield createStepEvent('step', line, runtime);
      index += 1;
      continue;
    }

    if (/^definir\b/.test(normalized)) {
      const declaration = text.replace(/^definir\s+/i, '').split(/\s+como\s+/i)[0];
      splitArguments(declaration).forEach((name) => {
        if (name) runtime.variables[name] = 0;
      });
      yield createStepEvent('step', line, runtime);
      index += 1;
      continue;
    }

    if (/^dimension\b/.test(normalized)) {
      parseDimensionDeclaration(text, runtime);
      yield createStepEvent('step', line, runtime);
      index += 1;
      continue;
    }

    if (/^escribir\b/.test(normalized)) {
      let expressionText = text.replace(/^escribir\s*/i, '').trim();
      const sinSaltar = /\s+sin\s+(saltar|bajar)\s*$/i.test(expressionText);
      expressionText = expressionText.replace(/\s+sin\s+(saltar|bajar)\s*$/i, '').trim();
      const values = expressionText === ''
        ? ['']
        : splitArguments(expressionText).map((part) => stringify(evaluateExpression(part, runtime.variables)));
      if (sinSaltar && runtime.output.length > 0) {
        runtime.output[runtime.output.length - 1] += values.join('');
      } else {
        runtime.write(values.join(''));
      }
      yield createStepEvent('output', line, runtime, { value: values.join(''), sinSaltar });
      index += 1;
      continue;
    }

    if (/^leer\b/.test(normalized)) {
      const names = splitArguments(text.replace(/^leer\s*/i, ''));
      for (const name of names) {
        yield* readVariable(runtime, line, name);
      }
      yield createStepEvent('step', line, runtime);
      index += 1;
      continue;
    }

    if (/^si\b/.test(normalized)) {
      const condition = text.replace(/^si\s+/i, '').replace(/\s+entonces\s*$/i, '');
      const match = findMatching(
        lines,
        index,
        (value) => /^si\b/.test(value),
        [(value) => /^sino\b/.test(value)],
        (value) => /^finsi\b/.test(value)
      );
      const conditionIsTrue = Boolean(evaluateExpression(condition, runtime.variables));
      yield createStepEvent('step', line, runtime, { condition: conditionIsTrue });

      if (conditionIsTrue) {
        yield* executeBlock(lines, index + 1, match.middle ?? match.end, runtime);
      } else if (match.middle !== undefined) {
        yield* executeBlock(lines, match.middle + 1, match.end, runtime);
      }
      index = match.end + 1;
      continue;
    }

    if (/^mientras\b/.test(normalized)) {
      const condition = text.replace(/^mientras\s+/i, '').replace(/\s+hacer\s*$/i, '');
      const match = findMatching(
        lines,
        index,
        (value) => /^mientras\b/.test(value),
        [],
        (value) => /^finmientras\b/.test(value)
      );

      while (Boolean(evaluateExpression(condition, runtime.variables))) {
        yield createStepEvent('step', line, runtime, { condition: true });
        yield* executeBlock(lines, index + 1, match.end, runtime);
        runtime.tick(line);
      }
      yield createStepEvent('step', line, runtime, { condition: false });
      index = match.end + 1;
      continue;
    }

    if (/^repetir\b/.test(normalized)) {
      const match = findMatching(
        lines,
        index,
        (value) => /^repetir\b/.test(value),
        [],
        (value) => /^hasta que\b/.test(value)
      );
      const condition = lines[match.end].text.replace(/^hasta\s+que\s+/i, '');

      do {
        yield createStepEvent('step', line, runtime);
        yield* executeBlock(lines, index + 1, match.end, runtime);
        runtime.tick(line);
      } while (!Boolean(evaluateExpression(condition, runtime.variables)));

      yield createStepEvent('step', lines[match.end], runtime, { condition: true });
      index = match.end + 1;
      continue;
    }

    if (/^segun\b/.test(normalized)) {
      const selectorExpression = text.replace(/^segun\s+/i, '').replace(/\s+hacer\s*$/i, '');
      const selector = evaluateExpression(selectorExpression, runtime.variables);
      const match = findMatching(
        lines,
        index,
        (value) => /^segun\b/.test(value),
        [],
        (value) => /^finsegun\b/.test(value)
      );
      yield createStepEvent('step', line, runtime, { selector });

      const cases = [];
      let caseStart = index + 1;
      while (caseStart < match.end) {
        if (!isCaseLabel(lines[caseStart].text)) {
          caseStart += 1;
          continue;
        }
        let caseEnd = caseStart + 1;
        while (caseEnd < match.end && !isCaseLabel(lines[caseEnd].text)) {
          caseEnd += 1;
        }
        cases.push({ ...parseCaseValues(lines[caseStart].text), start: caseStart + 1, end: caseEnd });
        caseStart = caseEnd;
      }

      const selectedCase = cases.find((caseItem) => !caseItem.defaultCase
        && caseItem.values.some((value) => evaluateExpression(value, runtime.variables) === selector))
        ?? cases.find((caseItem) => caseItem.defaultCase);

      if (selectedCase) {
        yield* executeBlock(lines, selectedCase.start, selectedCase.end, runtime);
      }
      index = match.end + 1;
      continue;
    }

    if (/^para\b/.test(normalized)) {
      const matchFor = text.match(/^para\s+(\w+)\s*(?:<-|=)\s*(.*?)\s+hasta\s+(.*?)(?:\s+con\s+paso\s+(.*?))?\s+hacer\s*$/i);
      if (!matchFor) {
        throw new Error(`No se pudo interpretar el Para de la línea ${line.number}. Usa: Para i <- 1 Hasta 10 Con Paso 1 Hacer`);
      }
      const [, variable, fromExpression, toExpression, stepExpression] = matchFor;
      const match = findMatching(
        lines,
        index,
        (value) => /^para\b/.test(value),
        [],
        (value) => /^finpara\b/.test(value)
      );
      const step = stepExpression ? Number(evaluateExpression(stepExpression, runtime.variables)) : 1;
      runtime.variables[variable] = Number(evaluateExpression(fromExpression, runtime.variables));

      const shouldContinue = () => {
        const endValue = Number(evaluateExpression(toExpression, runtime.variables));
        return step >= 0 ? runtime.variables[variable] <= endValue : runtime.variables[variable] >= endValue;
      };

      while (shouldContinue()) {
        yield createStepEvent('step', line, runtime, { iterator: variable });
        yield* executeBlock(lines, index + 1, match.end, runtime);
        runtime.variables[variable] += step;
        runtime.tick(line);
      }
      yield createStepEvent('step', line, runtime, { iterator: variable, finished: true });
      index = match.end + 1;
      continue;
    }

    if (/^(sino|finsi|finmientras|finpara|hasta que|finsegun)\b/.test(normalized) || isCaseLabel(text)) {
      return;
    }

    if (/^(borrar|limpiar)\s+pantalla\b/.test(normalized)) {
      runtime.output.length = 0;
      yield createStepEvent('clear', line, runtime);
      index += 1;
      continue;
    }

    if (/^esperar\b/.test(normalized)) {
      yield createStepEvent('step', line, runtime);
      index += 1;
      continue;
    }

    const assignment = text.match(/^([\p{L}_][\p{L}\p{N}_]*(?:\s*\[.*\])?)\s*(?:<-|=)\s*(.+)$/u);
    if (assignment) {
      const [, variableName, expression] = assignment;
      assignReference(variableName, evaluateExpression(expression, runtime.variables), runtime);
      yield createStepEvent('step', line, runtime, { assigned: variableName });
      index += 1;
      continue;
    }

    throw new Error(`Instrucción no reconocida en línea ${line.number}: ${text}`);
  }
}

export function createPseintSession(code, options = {}) {
  const lines = tokenize(code);
  const runtime = createRuntime(options);
  const iterator = executeBlock(lines, 0, lines.length, runtime);
  let done = false;
  let lastEvent = null;

  return {
    next(inputValue) {
      if (done) {
        return {
          type: 'done',
          output: [...runtime.output],
          variables: { ...runtime.variables },
          steps: runtime.steps
        };
      }

      const result = iterator.next(inputValue);
      done = result.done;
      lastEvent = done
        ? {
            type: 'done',
            output: [...runtime.output],
            variables: { ...runtime.variables },
            steps: runtime.steps
          }
        : result.value;

      return lastEvent;
    },
    getSnapshot() {
      return {
        done,
        lastEvent,
        output: [...runtime.output],
        variables: { ...runtime.variables },
        steps: runtime.steps
      };
    }
  };
}

export function runPseint(code, options = {}) {
  const session = createPseintSession(code, options);
  let event = session.next();

  while (event.type !== 'done') {
    if (event.type === 'input') {
      throw new Error(`El programa pidió un valor para "${event.variable}", pero no hay más entradas cargadas.`);
    }
    event = session.next();
  }

  return {
    output: event.output,
    variables: event.variables,
    steps: event.steps
  };
}

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function highlightPlainText(value) {
  const keywordMatcher = new RegExp(`^(${KEYWORDS
    .sort((a, b) => b.length - a.length)
    .map((word) => word.replace(/ /g, '\\s+'))
    .join('|')})$`, 'i');
  const parts = value.split(/(<-|<=|>=|==|<>|[+\-*/^=]|\b\d+(?:\.\d+)?\b|\b[\p{L}_][\p{L}\p{N}_]*(?:\s+Que|\s+Otro\s+Modo)?\b)/gu);

  return parts.map((part) => {
    if (part === '') return '';
    const escaped = escapeHtml(part);
    if (keywordMatcher.test(part)) return `<span class="token-keyword">${escaped}</span>`;
    if (/^\d+(?:\.\d+)?$/.test(part)) return `<span class="token-number">${escaped}</span>`;
    if (/^(<-|<=|>=|==|<>|[+\-*/^=])$/.test(part)) return `<span class="token-operator">${escaped}</span>`;
    return escaped;
  }).join('');
}

export function highlightPseint(code) {
  const highlightedLines = code.split('\n').map((line) => {
    let html = '';
    let index = 0;

    while (index < line.length) {
      if (line[index] === '/' && line[index + 1] === '/') {
        html += `<span class="token-comment">${escapeHtml(line.slice(index))}</span>`;
        break;
      }

      if (line[index] === '"' || line[index] === "'") {
        const quote = line[index];
        let end = index + 1;
        while (end < line.length) {
          if (line[end] === quote && line[end - 1] !== '\\') {
            end += 1;
            break;
          }
          end += 1;
        }
        html += `<span class="token-string">${escapeHtml(line.slice(index, end))}</span>`;
        index = end;
        continue;
      }

      let nextSpecial = line.length;
      const commentIndex = line.indexOf('//', index);
      const doubleQuoteIndex = line.indexOf('"', index);
      const singleQuoteIndex = line.indexOf("'", index);
      [commentIndex, doubleQuoteIndex, singleQuoteIndex]
        .filter((position) => position !== -1)
        .forEach((position) => {
          nextSpecial = Math.min(nextSpecial, position);
        });

      html += highlightPlainText(line.slice(index, nextSpecial));
      index = nextSpecial;
    }

    return html;
  });

  return highlightedLines.join('\n');
}

export const exampleCode = `Algoritmo PromedioNotas
  Definir nombre Como Cadena
  Definir nota1, nota2, promedio Como Real

  Escribir "Nombre del estudiante:"
  Leer nombre
  Escribir "Primera nota:"
  Leer nota1
  Escribir "Segunda nota:"
  Leer nota2

  promedio <- (nota1 + nota2) / 2

  Si promedio >= 7 Entonces
    Escribir nombre, " aprobó con ", promedio
  Sino
    Escribir nombre, " debe reforzar. Promedio: ", promedio
  FinSi
FinAlgoritmo`;
