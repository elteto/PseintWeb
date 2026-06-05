import { createPseintSession, exampleCode, highlightPseint } from './pseintInterpreter.js';

const editor = document.querySelector('#codeEditor');
const highlighted = document.querySelector('#highlightedCode');
const lineNumbers = document.querySelector('#lineNumbers');
const fileInput = document.querySelector('#fileInput');
const fileName = document.querySelector('#fileName');
const runButton = document.querySelector('#runButton');
const stepButton = document.querySelector('#stepButton');
const exampleButton = document.querySelector('#exampleButton');
const inputPrompt = document.querySelector('#inputPrompt');
const promptVariable = document.querySelector('#promptVariable');
const consoleInput = document.querySelector('#consoleInput');
const sendInputButton = document.querySelector('#sendInputButton');
const outputConsole = document.querySelector('#outputConsole');
const clearOutputButton = document.querySelector('#clearOutputButton');
const statusBadge = document.querySelector('#statusBadge');
const stepCounter = document.querySelector('#stepCounter');

let session = null;
let waitingInput = null;
let executionMode = 'run';
let currentCode = '';
let consoleLines = [];
let lastOutputCount = 0;

function updateHighlight() {
  const code = editor.value;
  highlighted.innerHTML = `${highlightPseint(code)}\n`;
  const lines = Math.max(code.split('\n').length, 1);
  lineNumbers.textContent = Array.from({ length: lines }, (_, index) => index + 1).join('\n');
}

function syncScroll() {
  highlighted.parentElement.scrollTop = editor.scrollTop;
  highlighted.parentElement.scrollLeft = editor.scrollLeft;
  lineNumbers.scrollTop = editor.scrollTop;
}

function setStatus(label, state) {
  statusBadge.textContent = label;
  statusBadge.className = `badge badge--${state}`;
}

function resetSession() {
  session = null;
  waitingInput = null;
  currentCode = '';
  inputPrompt.hidden = true;
  consoleInput.value = '';
  consoleLines = [];
  lastOutputCount = 0;
}

function appendConsoleLine(message) {
  consoleLines.push(message);
  outputConsole.textContent = consoleLines.join('\n');
}

function appendProgramOutput(output) {
  output.slice(lastOutputCount).forEach((line) => appendConsoleLine(line));
  lastOutputCount = output.length;
}

function renderEvent(event) {
  stepCounter.textContent = `${event.steps ?? 0} pasos`;

  if (event.type === 'output') {
    appendProgramOutput(event.output);
    setStatus('Ejecutando', 'running');
    return;
  }

  if (event.type === 'clear') {
    consoleLines = [];
    lastOutputCount = 0;
    outputConsole.textContent = '';
    setStatus('Consola limpia', 'running');
    return;
  }

  if (event.type === 'input') {
    waitingInput = event;
    promptVariable.textContent = event.variable;
    inputPrompt.hidden = false;
    consoleInput.focus();
    appendConsoleLine(`? ${event.variable}:`);
    setStatus('Esperando entrada', 'waiting');
    return;
  }

  if (event.type === 'done') {
    appendProgramOutput(event.output);
    if (consoleLines.length === 0) {
      outputConsole.textContent = 'El programa terminó sin escribir salida.';
    }
    inputPrompt.hidden = true;
    waitingInput = null;
    setStatus('Finalizado', 'success');
    return;
  }

  if (event.type === 'step') {
    if (executionMode === 'step') {
      appendConsoleLine(`→ Línea ${event.line}: ${event.instruction}`);
    }
    setStatus(`Línea ${event.line}`, 'running');
  }
}

function ensureSession(mode) {
  if (session && currentCode === editor.value) return;

  executionMode = mode;
  currentCode = editor.value;
  session = createPseintSession(currentCode);
  waitingInput = null;
  inputPrompt.hidden = true;
  outputConsole.textContent = '';
  consoleLines = [];
  lastOutputCount = 0;
  stepCounter.textContent = '0 pasos';
}

function advanceSession(inputValue) {
  try {
    const event = session.next(inputValue);
    renderEvent(event);
    return event;
  } catch (error) {
    inputPrompt.hidden = true;
    waitingInput = null;
    outputConsole.textContent = error.message;
    setStatus('Error', 'error');
    return { type: 'error', error };
  }
}

function runUntilPause() {
  let event = advanceSession();

  while (event.type !== 'done' && event.type !== 'input' && event.type !== 'error') {
    event = advanceSession();
  }
}

function runCurrentCode() {
  resetSession();
  executionMode = 'run';
  ensureSession('run');
  setStatus('Ejecutando', 'running');
  runUntilPause();
}

function stepCurrentCode() {
  if (waitingInput) {
    consoleInput.focus();
    return;
  }

  ensureSession('step');
  executionMode = 'step';
  advanceSession();
}

function submitConsoleInput() {
  if (!waitingInput || !session) return;

  const value = consoleInput.value;
  appendConsoleLine(value);
  consoleInput.value = '';
  inputPrompt.hidden = true;
  waitingInput = null;

  const event = advanceSession(value);
  if (executionMode === 'run' && event.type !== 'done' && event.type !== 'input' && event.type !== 'error') {
    runUntilPause();
  }
}

function loadExample() {
  editor.value = exampleCode;
  fileName.textContent = 'ejemplo.psc';
  updateHighlight();
  syncScroll();
  resetSession();
  setStatus('Listo', 'ready');
  stepCounter.textContent = '0 pasos';
  outputConsole.textContent = 'Pulsa “Ejecutar” para iniciar.';
}

editor.addEventListener('input', () => {
  updateHighlight();
  resetSession();
  setStatus('Editando', 'ready');
});
editor.addEventListener('scroll', syncScroll);
editor.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    runCurrentCode();
  }

  if (event.key === 'Tab') {
    event.preventDefault();
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    editor.value = `${editor.value.slice(0, start)}  ${editor.value.slice(end)}`;
    editor.selectionStart = editor.selectionEnd = start + 2;
    updateHighlight();
  }
});

fileInput.addEventListener('change', async (event) => {
  const [file] = event.target.files;
  if (!file) return;

  editor.value = await file.text();
  fileName.textContent = file.name;
  updateHighlight();
  syncScroll();
  resetSession();
  setStatus('Cargado', 'ready');
});

runButton.addEventListener('click', runCurrentCode);
stepButton.addEventListener('click', stepCurrentCode);
exampleButton.addEventListener('click', loadExample);
sendInputButton.addEventListener('click', submitConsoleInput);
consoleInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    submitConsoleInput();
  }
});
clearOutputButton.addEventListener('click', () => {
  outputConsole.textContent = '';
  consoleLines = [];
  lastOutputCount = 0;
  stepCounter.textContent = '0 pasos';
  inputPrompt.hidden = true;
  waitingInput = null;
  setStatus('Listo', 'ready');
});

loadExample();
