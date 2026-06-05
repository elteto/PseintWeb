import test from 'node:test';
import assert from 'node:assert/strict';
import { highlightPseint, runPseint } from '../src/pseintInterpreter.js';

test('ejecuta lectura, asignaciones y condicionales', () => {
  const code = `Algoritmo Demo
Definir nombre Como Cadena
Definir nota Como Real
Leer nombre
Leer nota
Si nota >= 7 Entonces
  Escribir nombre, " aprobó"
Sino
  Escribir nombre, " reprobó"
FinSi
FinAlgoritmo`;

  const result = runPseint(code, { input: ['Ada', '8'] });

  assert.deepEqual(result.output, ['Ada aprobó']);
  assert.equal(result.variables.nombre, 'Ada');
  assert.equal(result.variables.nota, 8);
});

test('ejecuta ciclos Para y Mientras', () => {
  const code = `Algoritmo Ciclos
Definir i, suma Como Entero
suma <- 0
Para i <- 1 Hasta 3 Hacer
  suma <- suma + i
FinPara
Mientras suma < 10 Hacer
  suma <- suma + 1
FinMientras
Escribir suma
FinAlgoritmo`;

  const result = runPseint(code);

  assert.deepEqual(result.output, ['10']);
  assert.equal(result.variables.suma, 10);
});

test('resalta palabras clave, cadenas y comentarios', () => {
  const html = highlightPseint('Escribir "hola" // comentario');

  assert.match(html, /token-keyword/);
  assert.match(html, /token-string/);
  assert.match(html, /token-comment/);
});
