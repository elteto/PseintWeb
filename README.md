# PSeInt Web

Aplicación web estática para escribir, cargar y ejecutar pseudocódigo con sintaxis inspirada en PSeInt.

## Funciones principales

- Editor con resaltado de palabras clave, cadenas, números, operadores y comentarios.
- Carga de archivos `.psc`, `.txt` o texto plano desde el navegador.
- Consola lateral interactiva para ejecutar el programa, visualizar la salida y responder instrucciones `Leer` cuando el programa las solicite.
- Ejecución completa o paso a paso para inspeccionar cada instrucción.
- Intérprete en JavaScript para instrucciones PSeInt frecuentes: `Definir`, `Dimension`, `Leer`, `Escribir`, asignaciones, `Si/Sino`, `Segun`, `Mientras`, `Repetir`, `Para`, `Limpiar/Borrar Pantalla`, `Esperar` y funciones predefinidas matemáticas/de cadenas.

## Uso local

```bash
npm start
```

Luego abre `http://localhost:4173` en el navegador.

## Pruebas

```bash
npm test
```
