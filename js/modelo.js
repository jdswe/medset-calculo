// Modelo matemático de MedSet: es el mismo de la app de escritorio (paquete com.medset.capacidad),
// pasado de Java a JavaScript. Las pruebas de test/ comparan los resultados con los de Java.
//
//   λ(t)  = λp − k·(t − tp)²                      llegadas por hora (parábola)
//   A(t)  = λp·t − (k/3)·[(t − tp)³ + tp³]        llegadas acumuladas;  A'(t) = λ(t)
//   Q̃(t) = Q0 + A(t) − n·r·t                      cola sin ajustar
//   Q(t)  = Q̃(t) − min(0, mínimo de Q̃ en [0, t])  cola real: nunca es negativa
//   Q'(t) = λ(t) − n·r                            razón de cambio de la cola

const EPS = 1e-9;
export const MAX_PROFESIONALES = 500;
export const UMBRAL_ALERTA = 0.9;

export class ErrorDeDatos extends Error {}

function exigir(condicion, mensaje) {
  if (!condicion) throw new ErrorDeDatos(mensaje);
}

function curvatura(inicio, pico, tp) {
  return pico === inicio ? 0 : (pico - inicio) / (tp * tp);
}

/** Datos de un turno en la sala de urgencias (record EscenarioUrgencias en Java). */
export function escenario(pacientesIniciales, llegadasInicio, llegadasPico, horaPico, profesionales,
                          atencionesPorProfesional, capacidadMaxima, duracionTurno, horaInicioTurno) {
  const f = Number.isFinite;
  exigir(pacientesIniciales >= 0, 'Los pacientes iniciales no pueden ser negativos.');
  exigir(f(llegadasInicio) && llegadasInicio >= 0, 'Las llegadas al inicio deben ser 0 o más.');
  exigir(f(llegadasPico) && llegadasPico >= llegadasInicio,
    'Las llegadas en la hora pico deben ser iguales o mayores que al inicio.');
  exigir(profesionales >= 1, 'Debe haber al menos un profesional.');
  exigir(f(atencionesPorProfesional) && atencionesPorProfesional > 0,
    'Cada profesional debe atender más de 0 pacientes por hora.');
  exigir(capacidadMaxima >= 1, 'La capacidad de la sala debe ser de al menos 1 persona.');
  exigir(f(duracionTurno) && duracionTurno > 0 && duracionTurno <= 24, 'El turno debe durar entre 0 y 24 horas.');
  exigir(horaInicioTurno >= 0 && horaInicioTurno <= 23, 'La hora de inicio debe estar entre 0 y 23.');
  exigir(f(horaPico) && horaPico >= 0 && horaPico <= duracionTurno, 'La hora pico debe estar dentro del turno.');
  exigir(llegadasPico === llegadasInicio || horaPico > 0,
    'Si las llegadas cambian, la hora pico no puede ser el inicio del turno.');
  const k = curvatura(llegadasInicio, llegadasPico, horaPico);
  const alFinal = llegadasPico - k * (duracionTurno - horaPico) ** 2;
  exigir(alFinal >= -1e-9, 'Con esos datos las llegadas serían negativas antes de terminar el turno: '
    + 'acorta el turno o mueve la hora pico más tarde.');
  return Object.freeze({
    pacientesIniciales, llegadasInicio, llegadasPico, horaPico, profesionales,
    atencionesPorProfesional, capacidadMaxima, duracionTurno, horaInicioTurno,
    curvaturaLlegadas: k,
  });
}

export function conProfesionales(e, n) {
  return escenario(e.pacientesIniciales, e.llegadasInicio, e.llegadasPico, e.horaPico, n,
    e.atencionesPorProfesional, e.capacidadMaxima, e.duracionTurno, e.horaInicioTurno);
}

/** Escenarios listos para la demostración. */
export const ESCENARIOS = [
  { id: 'tarde', nombre: 'Tarde congestionada',
    descripcion: 'Pocas llegadas al mediodía y un pico fuerte a las 6:00 p. m.',
    escenario: escenario(4, 2, 11, 6, 3, 2, 25, 12, 12) },
  { id: 'tranquilo', nombre: 'Día tranquilo',
    descripcion: 'Un martes cualquiera: las llegadas nunca superan lo que el equipo atiende.',
    escenario: escenario(3, 2, 6, 6, 3, 2, 25, 12, 12) },
  { id: 'dengue', nombre: 'Temporada de dengue',
    descripcion: 'Brote en la ciudad: llegan muchos pacientes desde temprano.',
    escenario: escenario(10, 6, 14, 7, 4, 2, 25, 12, 12) },
  { id: 'lineal', nombre: 'Modelo lineal (llegadas constantes)',
    descripcion: 'El caso de la primera entrega: 6 llegadas por hora durante 4 horas.',
    escenario: escenario(18, 6, 6, 0, 2, 2, 25, 4, 14) },
];

/** La sala de espera para una cantidad fija de médicos (clase ModeloCola en Java). */
export class ModeloCola {
  constructor(e, profesionales) {
    exigir(e && profesionales >= 1, 'Escenario o número de profesionales inválido.');
    this.e = e;
    this.profesionales = profesionales;
    this.k = e.curvaturaLlegadas;
    this.atencionTotal = profesionales * e.atencionesPorProfesional;
    if (this.k > 0 && e.llegadasPico > this.atencionTotal) {
      const d = Math.sqrt((e.llegadasPico - this.atencionTotal) / this.k);
      this.t1 = e.horaPico - d;
      this.t2 = e.horaPico + d;
    } else {
      this.t1 = NaN;
      this.t2 = NaN;
    }
  }

  /** λ(t): pacientes que llegan por hora en el instante t. */
  llegadas(t) {
    return this.e.llegadasPico - this.k * (t - this.e.horaPico) ** 2;
  }

  /** A(t): pacientes que han llegado en total desde el inicio. */
  llegadasAcumuladas(t) {
    const tp = this.e.horaPico;
    return this.e.llegadasPico * t - (this.k / 3) * ((t - tp) ** 3 + tp ** 3);
  }

  colaSinAjuste(t) {
    return this.e.pacientesIniciales + this.llegadasAcumuladas(t) - this.atencionTotal * t;
  }

  /** Q(t): personas esperando en el instante t (nunca negativo). */
  cola(t) {
    exigir(Number.isFinite(t) && t >= -EPS && t <= this.e.duracionTurno + EPS, 'El tiempo debe estar dentro del turno.');
    let minimo = Math.min(this.e.pacientesIniciales, this.colaSinAjuste(t));
    if (!Number.isNaN(this.t1) && this.t1 > 0 && this.t1 < t) {
      minimo = Math.min(minimo, this.colaSinAjuste(this.t1));
    }
    return Math.max(0, this.colaSinAjuste(t) - Math.min(0, minimo));
  }

  /** Q'(t): cuántas personas por hora crece (+) o baja (−) la cola. */
  razonCambio(t) {
    const derivada = this.llegadas(t) - this.atencionTotal;
    if (this.cola(t) <= EPS) return Math.max(0, derivada);
    return derivada;
  }

  /** Recta tangente a Q en t0: y = Q(t0) + Q'(t0)·(t − t0). */
  tangente(t0) {
    const m = this.razonCambio(t0);
    const b = this.cola(t0) - m * t0;
    return { pendiente: m, intercepto: b, valor: (t) => m * t + b };
  }

  puntosCriticos() {
    return [this.t1, this.t2].filter((t) => !Number.isNaN(t) && t > 0 && t < this.e.duracionTurno);
  }

  picoLlegadas() {
    const t = this.k === 0 ? 0 : this.e.horaPico;
    return { tiempo: t, valor: this.llegadas(t) };
  }

  /** Máximo absoluto de Q en [0, T]: en los extremos o en t2. */
  maximo() {
    let mejor = { tiempo: 0, valor: this.cola(0) };
    const candidatos = [this.e.duracionTurno];
    if (!Number.isNaN(this.t2) && this.t2 > 0 && this.t2 < this.e.duracionTurno) candidatos.push(this.t2);
    for (const t of candidatos) {
      const q = this.cola(t);
      if (q > mejor.valor + EPS) mejor = { tiempo: t, valor: q };
    }
    return mejor;
  }

  /** Inecuación Q(t) > C: intervalos en que la sala está desbordada (bisección en cada tramo). */
  intervalosSobre(limite) {
    const fronteras = [...new Set([0, this.e.duracionTurno, ...this.puntosCriticos()])].sort((a, b) => a - b);
    const intervalos = [];
    let inicio = this.cola(0) > limite + EPS ? 0 : null;
    for (let i = 0; i + 1 < fronteras.length; i++) {
      const a = fronteras[i];
      const b = fronteras[i + 1];
      const arribaA = this.cola(a) > limite + EPS;
      const arribaB = this.cola(b) > limite + EPS;
      if (arribaA !== arribaB) {
        const cruce = this.biseccion(a, b, limite);
        if (arribaB) {
          inicio = cruce;
        } else {
          intervalos.push({ inicio, fin: cruce });
          inicio = null;
        }
      }
    }
    if (inicio !== null) intervalos.push({ inicio, fin: this.e.duracionTurno });
    return intervalos;
  }

  curva(divisiones) {
    const puntos = [];
    for (let i = 0; i <= divisiones; i++) {
      const t = this.e.duracionTurno * i / divisiones;
      puntos.push({ tiempo: t, valor: this.cola(t) });
    }
    return puntos;
  }

  /** Teorema del valor intermedio + método de bisección. */
  biseccion(a, b, limite) {
    const arribaA = this.cola(a) > limite;
    for (let i = 0; i < 100; i++) {
      const medio = (a + b) / 2;
      if ((this.cola(medio) > limite) === arribaA) a = medio; else b = medio;
    }
    return (a + b) / 2;
  }
}

export const ESTADOS = {
  SUFICIENTE: { titulo: 'Capacidad suficiente', descripcion: 'La sala nunca se llena durante el turno.' },
  CERCA_DEL_LIMITE: { titulo: 'Cerca del límite', descripcion: 'La sala llega a más del 90 % de su capacidad.' },
  SATURACION: { titulo: 'Riesgo de saturación', descripcion: 'En algún momento hay más personas de las que caben.' },
  SATURADA_DESDE_INICIO: { titulo: 'Saturada desde el inicio', descripcion: 'El turno empieza con la sala desbordada.' },
};

/** Menor entero n ≥ 1 con máx Q(t) ≤ C; null si la sala ya empieza desbordada. */
export function profesionalesMinimos(e) {
  if (e.pacientesIniciales > e.capacidadMaxima) return null;
  for (let n = 1; n <= MAX_PROFESIONALES; n++) {
    if (new ModeloCola(e, n).maximo().valor <= e.capacidadMaxima + EPS) return n;
  }
  throw new ErrorDeDatos(`Se necesitarían más de ${MAX_PROFESIONALES} profesionales.`);
}

/** Junta todo lo que la interfaz necesita mostrar (AnalizadorCapacidad + ResultadoCapacidad). */
export function analizar(e) {
  const actual = new ModeloCola(e, e.profesionales);
  const maximo = actual.maximo();
  const capacidad = e.capacidadMaxima;
  const saturacion = actual.intervalosSobre(capacidad);
  const minimo = profesionalesMinimos(e);
  const adicionales = minimo === null ? null : Math.max(0, minimo - e.profesionales);
  const recomendado = minimo === null ? null : new ModeloCola(e, minimo);
  let estado;
  if (e.pacientesIniciales > capacidad) estado = 'SATURADA_DESDE_INICIO';
  else if (saturacion.length) estado = 'SATURACION';
  else if (maximo.valor >= UMBRAL_ALERTA * capacidad) estado = 'CERCA_DEL_LIMITE';
  else estado = 'SUFICIENTE';
  const pico = actual.picoLlegadas();
  return {
    escenario: e,
    actual,
    picoLlegadas: pico,
    maximoCola: maximo,
    saturacion,
    esperaMaximaHoras: maximo.valor / actual.atencionTotal,
    profesionalesMinimos: minimo,
    profesionalesAdicionales: adicionales,
    recomendado,
    estado,
    inicioSaturacion: saturacion.length ? saturacion[0].inicio : null,
    retrasoDelPico: maximo.tiempo - pico.tiempo,
  };
}

// ---------- Reloj ----------

/** Ejemplo: horaInicio = 12 y t = 7.92 → "7:55 p. m.". */
export function formatoHora(horaInicio, t) {
  const minutos = javaRound((horaInicio + t) * 60) % (24 * 60);
  const h24 = Math.floor(minutos / 60);
  const min = minutos % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${min < 10 ? '0' : ''}${min}${h24 < 12 ? ' a. m.' : ' p. m.'}`;
}

/** Ejemplo: 1.75 → "1 h 45 min"; 0.5 → "30 min". */
export function duracion(horas) {
  const total = javaRound(horas * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Math.round de Java (redondea .5 hacia arriba, igual que el de JS para positivos). */
export function javaRound(x) {
  return Math.floor(x + 0.5);
}

/** Número con máximo 2 decimales y coma decimal (como ExplicacionCalculo.n). */
export function n2(v) {
  if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
  return v.toFixed(2).replace('.', ',');
}

/** Número con 1 decimal si no es entero (como VistaAnalisis.decimal). */
export function n1(v) {
  if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
  return v.toFixed(1).replace('.', ',');
}

// ---------- "Ver el cálculo paso a paso" (ExplicacionCalculo) ----------

export function explicacion(r) {
  const e = r.escenario;
  const m = r.actual;
  const h0 = e.horaInicioTurno;
  const k = e.curvaturaLlegadas;
  const nr = m.atencionTotal;
  const pasos = [];
  const n = n2;
  if (k === 0) {
    pasos.push(['Funciones', 'Llegadas constantes',
      `λ(t) = ${n(e.llegadasInicio)} pacientes por hora durante todo el turno.\n`
      + `A(t) = ${n(e.llegadasInicio)}·t   (su derivada es A'(t) = λ(t)).`]);
  } else {
    pasos.push(['Funciones', 'Llegadas por hora: una parábola',
      `λ(t) = λp − k·(t − tp)²,  con k = (λp − λ0) / tp² = (${n(e.llegadasPico)} − ${n(e.llegadasInicio)}) / `
      + `${n(e.horaPico)}² = ${n(k)}\nλ(t) = ${n(e.llegadasPico)} − ${n(k)}·(t − ${n(e.horaPico)})²`]);
    pasos.push(['Derivadas', 'Pico de llegadas',
      `λ'(t) = −2·${n(k)}·(t − ${n(e.horaPico)}) = 0  ⇒  t = ${n(e.horaPico)} h  →  ${formatoHora(h0, e.horaPico)}, `
      + `con ${n(e.llegadasPico)} pacientes por hora.`]);
    pasos.push(['Derivadas', 'Llegadas acumuladas',
      `Buscamos A(t) con A'(t) = λ(t) y A(0) = 0:\nA(t) = ${n(e.llegadasPico)}·t − (${n(k)}/3)·[(t − ${n(e.horaPico)})³ + `
      + `${n(e.horaPico)}³]`]);
  }
  pasos.push(['Funciones', 'Personas en la sala de espera',
    `Q(t) = Q0 + A(t) − n·r·t = ${e.pacientesIniciales} + A(t) − ${m.profesionales}·${n(e.atencionesPorProfesional)}·t = `
    + `${e.pacientesIniciales} + A(t) − ${n(nr)}·t\nSi la sala se vacía, Q(t) se queda en 0: no existen pacientes `
    + 'negativos (función por partes).']);
  const criticos = m.puntosCriticos();
  let derivada = `Q'(t) = λ(t) − n·r = λ(t) − ${n(nr)}\n`;
  if (k > 0 && e.llegadasPico > nr) {
    const d = Math.sqrt((e.llegadasPico - nr) / k);
    derivada += `Q'(t) = 0  ⇒  (t − ${n(e.horaPico)})² = (${n(e.llegadasPico)} − ${n(nr)}) / ${n(k)}  ⇒  t = `
      + `${n(e.horaPico)} ± ${n(d)}\n`;
    if (!criticos.length) {
      derivada += 'Ninguna de esas soluciones cae dentro del turno.';
    } else {
      for (const t of criticos) derivada += `t = ${n(t)} h  →  ${formatoHora(h0, t)}\n`;
      derivada += "Antes del primero la sala se vacía (Q' < 0), entre ambos se llena (Q' > 0) y después vuelve a vaciarse.";
    }
  } else if (e.llegadasPico > nr) {
    derivada += `Q'(t) = ${n(e.llegadasPico - nr)} > 0 siempre: la sala se llena a ritmo constante.`;
  } else {
    derivada += `Las llegadas nunca superan las ${n(nr)} atenciones por hora, así que Q'(t) ≤ 0: la sala nunca crece.`;
  }
  pasos.push(['Derivadas', 'Razón de cambio y puntos críticos', derivada.trim()]);
  const max = r.maximoCola;
  pasos.push(['Máximos y mínimos', 'Momento más crítico',
    "Criterio de la primera derivada: comparamos Q en los extremos del turno y en el punto donde Q' pasa de + a −.\n"
    + `Máximo: Q(${n(max.tiempo)}) = ${n(max.valor)} personas a las ${formatoHora(h0, max.tiempo)}`
    + (k > 0 && r.retrasoDelPico > 0.01
      ? `\nOcurre ${duracion(r.retrasoDelPico)} después del pico de llegadas: la sala sigue llenándose mientras `
        + 'lleguen más pacientes de los que se atienden.'
      : '')]);
  let saturacion;
  if (!r.saturacion.length) {
    saturacion = `Q(t) ≤ ${e.capacidadMaxima} en todo el turno: la inecuación Q(t) > C no tiene solución.`;
  } else {
    saturacion = `Resolvemos Q(t) > ${e.capacidadMaxima}. Como Q es continua, el teorema del valor intermedio `
      + 'garantiza un cruce, y lo encontramos con el método de bisección:\n';
    for (const i of r.saturacion) {
      saturacion += `Sala desbordada de ${formatoHora(h0, i.inicio)} a ${formatoHora(h0, i.fin)} (${duracion(i.fin - i.inicio)}).\n`;
    }
    saturacion = saturacion.trim();
  }
  pasos.push(['Inecuaciones', '¿Cuándo se desborda la sala?', saturacion]);
  let recomendacion;
  if (r.profesionalesMinimos === null) {
    recomendacion = `La sala empieza con ${e.pacientesIniciales} personas y solo caben ${e.capacidadMaxima}: `
      + 'ningún número de médicos cumple Q(0) ≤ C.';
  } else {
    const nMin = r.profesionalesMinimos;
    recomendacion = `Buscamos el menor entero n con máx Q(t) ≤ ${e.capacidadMaxima} en todo el turno.\n`
      + `n = ${nMin}  →  máximo de ${n(r.recomendado.maximo().valor)} personas.`;
    if (nMin > 1) {
      recomendacion += `\nn = ${nMin - 1}  →  máximo de ${n(new ModeloCola(e, nMin - 1).maximo().valor)} personas (no alcanza).`;
    }
  }
  pasos.push(['Optimización', 'Médicos mínimos', recomendacion]);
  return pasos.map(([tema, titulo, desarrollo]) => ({ tema, titulo, desarrollo }));
}
