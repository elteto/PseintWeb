import { exampleCode, highlightPseint, runPseint } from './pseintInterpreter.js';

const editor = document.querySelector('#codeEditor');
const highlighted = document.querySelector('#highlightedCode');
const lineNumbers = document.querySelector('#lineNumbers');
const fileInput = document.querySelector('#fileInput');
const fileName = document.querySelector('#fileName');
const runButton = document.querySelector('#runButton');
const exampleButton = document.querySelector('#exampleButton');
const inputData = document.querySelector('#inputData');
const outputConsole = document.querySelector('#outputConsole');
const clearOutputButton = document.querySelector('#clearOutputButton');
const statusBadge = document.querySelector('#statusBadge');
const stepCounter = document.querySelector('#stepCounter');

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

function runCurrentCode() {
  setStatus('Ejecutando', 'running');
  outputConsole.textContent = '';

  try {
    const input = inputData.value.split(/\r?\n/).filter((line) => line.trim() !== '');
    const result = runPseint(editor.value, { input });
    outputConsole.textContent = result.output.length > 0 ? result.output.join('\n') : 'El programa terminó sin escribir salida.';
    stepCounter.textContent = `${result.steps} pasos`;
    setStatus('Finalizado', 'success');
  } catch (error) {
    outputConsole.textContent = error.message;
    setStatus('Error', 'error');
  }
}

function loadExample() {
  editor.value = exampleCode;
  fileName.textContent = 'ejemplo.psc';
  updateHighlight();
  syncScroll();
  setStatus('Listo', 'ready');
  stepCounter.textContent = '0 pasos';
  outputConsole.textContent = 'Pulsa “Ejecutar” para iniciar.';
}

editor.addEventListener('input', updateHighlight);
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
  setStatus('Cargado', 'ready');
});

runButton.addEventListener('click', runCurrentCode);
exampleButton.addEventListener('click', loadExample);
clearOutputButton.addEventListener('click', () => {
  outputConsole.textContent = '';
  stepCounter.textContent = '0 pasos';
  setStatus('Listo', 'ready');
});

loadExample();
