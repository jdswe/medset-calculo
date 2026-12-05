# MedSet Web · Cálculo I

MedSet simula la capacidad de una sala de urgencias y muestra cómo aplicar derivadas al análisis de la ocupación. Proyecto académico de Jala University.

- [Abrir MedSet Web](https://jdswe.github.io/medset-calculo/)
- [Descargar MedSet para Windows o Linux](https://github.com/jdswe/medset-calculo/releases/latest)

## Probar localmente

Desde esta carpeta, ejecuta `python3 -m http.server 8000` y abre [MedSet en localhost](http://localhost:8000/).

En Windows, extrae el ZIP y abre `MedSet.exe`. En Linux, extrae el archivo TAR.GZ y ejecuta `MedSet/bin/MedSet`.

## Créditos

Cálculo I · Jala University

- **Profesor:** Rafael Pastor Martínez Vargas
- **Estudiantes:** Jose David Carranza Angarita, Dayana Lucia Posada Narváez, Laura Marquez Alarcon y Dario Agustin Stacul

## Mismo cálculo que la app de escritorio

El modelo matemático (`js/modelo.js`, `js/triage.js` y `js/reto.js`) es una traducción directa del código Java de la app de escritorio. Para comprobar que da exactamente los mismos resultados:

```bash
node test/comparar.mjs "$PWD" > /tmp/medset-js.txt
diff test/referencia-java.txt /tmp/medset-js.txt && echo "Iguales"
```

`test/referencia-java.txt` sale de `test/Referencia.java`, que usa las clases de la app de escritorio. Compara 21 escenarios con sus explicaciones paso a paso, 300 pacientes de triage, los puntajes del reto y el formato de las horas.

> Herramienta educativa. No sirve para diagnóstico ni para decisiones clínicas reales.
