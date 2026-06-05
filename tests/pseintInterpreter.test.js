import test from 'node:test';
import assert from 'node:assert/strict';
import { createPseintSession, highlightPseint, runPseint } from '../src/pseintInterpreter.js';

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


test('pausa la ejecución para pedir entradas en el momento de Leer', () => {
  const session = createPseintSession(`Algoritmo Entrada
Escribir "Nombre:"
Leer nombre
Escribir "Hola ", nombre
FinAlgoritmo`);

  assert.equal(session.next().type, 'step');
  assert.equal(session.next().type, 'output');
  const inputEvent = session.next();

  assert.equal(inputEvent.type, 'input');
  assert.equal(inputEvent.variable, 'nombre');

  const readEvent = session.next('Grace');
  assert.equal(readEvent.type, 'step');
  const outputEvent = session.next();

  assert.equal(outputEvent.type, 'output');
  assert.deepEqual(outputEvent.output, ['Nombre:', 'Hola Grace']);
});

test('permite avanzar la ejecución por pasos', () => {
  const session = createPseintSession(`Algoritmo Pasos
Definir x Como Entero
x <- 2
Escribir x
FinAlgoritmo`);

  assert.equal(session.next().line, 1);
  assert.equal(session.next().line, 2);
  const assignment = session.next();

  assert.equal(assignment.line, 3);
  assert.equal(assignment.variables.x, 2);

  const output = session.next();
  assert.equal(output.type, 'output');
  assert.deepEqual(output.output, ['2']);
});

test('soporta Repetir Hasta Que', () => {
  const result = runPseint(`Algoritmo RepetirDemo
Definir n Como Entero
n <- 0
Repetir
  n <- n + 1
Hasta Que n = 3
Escribir n
FinAlgoritmo`);

  assert.deepEqual(result.output, ['3']);
  assert.equal(result.variables.n, 3);
});

test('soporta Segun con De Otro Modo', () => {
  const result = runPseint(`Algoritmo SegunDemo
Definir opcion Como Entero
opcion <- 2
Segun opcion Hacer
  1:
    Escribir "uno"
  2, 3:
    Escribir "dos o tres"
  De Otro Modo:
    Escribir "otro"
FinSegun
FinAlgoritmo`);

  assert.deepEqual(result.output, ['dos o tres']);
});

test('soporta Dimension, acceso a arreglos y funciones predefinidas', () => {
  const result = runPseint(`Algoritmo Arreglos
Dimension valores[3]
valores[1] <- Aleatorio(1, 1)
valores[2] <- Longitud("hola")
valores[3] <- Redon(2.6)
Escribir valores[1] + valores[2] + valores[3]
FinAlgoritmo`);

  assert.deepEqual(result.output, ['8']);
});

test('soporta Escribir Sin Saltar y Limpiar Pantalla', () => {
  const result = runPseint(`Algoritmo Consola
Escribir "hola" Sin Saltar
Escribir " mundo"
Limpiar Pantalla
Escribir "final"
FinAlgoritmo`);

  assert.deepEqual(result.output, ['final']);
});
