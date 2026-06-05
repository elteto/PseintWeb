const KEYWORDS = [
  'Algoritmo', 'Proceso', 'FinAlgoritmo', 'FinProceso', 'Definir', 'Como', 'Entero',
  'Real', 'Logico', 'Caracter', 'Cadena', 'Escribir', 'Leer', 'Si', 'Entonces',
  'Sino', 'FinSi', 'Mientras', 'Hacer', 'FinMientras', 'Para', 'Hasta', 'Con',
  'Paso', 'FinPara', 'Repetir', 'Hasta Que', 'Segun', 'FinSegun', 'De Otro Modo',
  'Verdadero', 'Falso', 'Y', 'O', 'No', 'Modulo'
];

const DEFAULT_MAX_STEPS = 10000;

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
      if (char === ',' && depth === 0) {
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

function pseintToJavaScriptExpression(expression) {
  let output = expression.trim();

  output = output.replace(/<>/g, '!=');
  output = output.replace(/\bmod\b|\bmodulo\b/gi, '%');
  output = output.replace(/(?<![<>=!])=(?![=>])/g, '==');
  output = output.replace(/\bverdadero\b/gi, 'true');
  output = output.replace(/\bfalso\b/gi, 'false');
  output = output.replace(/\by\b/gi, '&&');
  output = output.replace(/\bo\b/gi, '||');
  output = output.replace(/\bno\b/gi, '!');
  output = output.replace(/\^/g, '**');

  return output;
}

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
    read(variable) {
      if (input.length === 0) {
        throw new Error(`El programa pidió un valor para "${variable}", pero no hay más entradas cargadas.`);
      }
      this.variables[variable] = parseValue(input.shift());
    },
    tick(line) {
      this.steps += 1;
      if (this.steps > this.maxSteps) {
        throw new Error(`Se superó el límite de ${this.maxSteps} pasos cerca de la línea ${line.number}. Revisa posibles ciclos infinitos.`);
      }
    }
  };
}

function executeBlock(lines, start, end, runtime) {
  let index = start;

  while (index < end) {
    const line = lines[index];
    const text = line.text;
    const normalized = normalizeText(text);
    runtime.tick(line);

    if (/^(algoritmo|proceso|finalgoritmo|finproceso)\b/.test(normalized)) {
      index += 1;
      continue;
    }

    if (/^definir\b/.test(normalized)) {
      const declaration = text.replace(/^definir\s+/i, '').split(/\s+como\s+/i)[0];
      splitArguments(declaration).forEach((name) => {
        if (name) runtime.variables[name] = 0;
      });
      index += 1;
      continue;
    }

    if (/^escribir\b/.test(normalized)) {
      const expressionText = text.replace(/^escribir\s*/i, '').trim();
      const values = expressionText === ''
        ? ['']
        : splitArguments(expressionText).map((part) => stringify(evaluateExpression(part, runtime.variables)));
      runtime.write(values.join(''));
      index += 1;
      continue;
    }

    if (/^leer\b/.test(normalized)) {
      const names = splitArguments(text.replace(/^leer\s*/i, ''));
      names.forEach((name) => runtime.read(name));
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

      if (conditionIsTrue) {
        executeBlock(lines, index + 1, match.middle ?? match.end, runtime);
      } else if (match.middle !== undefined) {
        executeBlock(lines, match.middle + 1, match.end, runtime);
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
        runtime.tick(line);
        executeBlock(lines, index + 1, match.end, runtime);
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
        runtime.tick(line);
        executeBlock(lines, index + 1, match.end, runtime);
        runtime.variables[variable] += step;
      }
      index = match.end + 1;
      continue;
    }

    if (/^(sino|finsi|finmientras|finpara)\b/.test(normalized)) {
      return;
    }

    const assignment = text.match(/^([\p{L}_][\p{L}\p{N}_]*)\s*(?:<-|=)\s*(.+)$/u);
    if (assignment) {
      const [, variableName, expression] = assignment;
      runtime.variables[variableName] = evaluateExpression(expression, runtime.variables);
      index += 1;
      continue;
    }

    throw new Error(`Instrucción no reconocida en línea ${line.number}: ${text}`);
  }
}

export function runPseint(code, options = {}) {
  const lines = tokenize(code);
  const runtime = createRuntime(options);
  executeBlock(lines, 0, lines.length, runtime);

  return {
    output: runtime.output,
    variables: runtime.variables,
    steps: runtime.steps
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
