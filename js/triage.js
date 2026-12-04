// Triage con teoría de conjuntos (entrega de Matemáticas Discretas). Igual que el paquete com.medset.triage.
// Catálogo educativo y simplificado: NO es información médica para diagnosticar.

/** U: universo de síntomas. */
export const UNIVERSO = [
  'fiebre', 'tos', 'dolor de cabeza', 'dolor de garganta', 'cansancio',
  'congestión nasal', 'estornudos', 'dolor muscular', 'escalofríos',
  'pérdida del olfato', 'dificultad para respirar', 'dolor de pecho',
  'náuseas', 'vómito', 'diarrea', 'dolor abdominal', 'sarpullido',
  'picazón en los ojos', 'dolor detrás de los ojos', 'confusión',
];

/** R: síntomas de alarma. */
export const SINTOMAS_DE_ALARMA = new Set(['dificultad para respirar', 'dolor de pecho', 'confusión']);

export const NIVELES = {
  BAJA: { orden: 0, etiqueta: 'Baja', indicacion: 'Puede esperar; control en consulta general.' },
  MEDIA: { orden: 1, etiqueta: 'Media', indicacion: 'Atención en las próximas horas.' },
  ALTA: { orden: 2, etiqueta: 'Alta', indicacion: 'Atención inmediata.' },
};

/** D: enfermedades del catálogo. Cada E ⊆ U. */
export const ENFERMEDADES = [
  ['Resfriado común', ['congestión nasal', 'estornudos', 'dolor de garganta', 'tos', 'cansancio'], 'BAJA'],
  ['Alergia estacional', ['estornudos', 'congestión nasal', 'picazón en los ojos'], 'BAJA'],
  ['Gripe (influenza)', ['fiebre', 'escalofríos', 'dolor muscular', 'dolor de cabeza', 'cansancio', 'tos'], 'MEDIA'],
  ['COVID-19', ['fiebre', 'tos', 'cansancio', 'pérdida del olfato', 'dificultad para respirar', 'dolor de cabeza'], 'MEDIA'],
  ['Gastroenteritis', ['náuseas', 'vómito', 'diarrea', 'dolor abdominal', 'fiebre'], 'MEDIA'],
  ['Dengue', ['fiebre', 'dolor de cabeza', 'dolor detrás de los ojos', 'dolor muscular', 'sarpullido', 'náuseas'], 'MEDIA'],
  ['Neumonía', ['fiebre', 'tos', 'dificultad para respirar', 'dolor de pecho', 'escalofríos', 'cansancio'], 'ALTA'],
].map(([nombre, sintomas, urgencia]) => ({ nombre, sintomas: new Set(sintomas), urgencia }));

export const UMBRAL_COINCIDENCIA = 0.5;

// ---------- Operaciones de conjuntos, "a mano" como en OperacionesConjuntos.java ----------

/** A ∪ B */
export function union(a, b) {
  const r = new Set();
  for (const x of a) r.add(x);
  for (const x of b) r.add(x);
  return r;
}

/** A ∩ B */
export function interseccion(a, b) {
  const r = new Set();
  for (const x of a) if (b.has(x)) r.add(x);
  return r;
}

/** A − B */
export function diferencia(a, b) {
  const r = new Set();
  for (const x of a) if (!b.has(x)) r.add(x);
  return r;
}

/** A ⊆ B */
export function esSubconjunto(a, b) {
  for (const x of a) if (!b.has(x)) return false;
  return true;
}

/** J(A, B) = |A ∩ B| / |A ∪ B| */
export function jaccard(a, b) {
  const u = union(a, b).size;
  return u === 0 ? 0 : interseccion(a, b).size / u;
}

// ---------- Motor de triage ----------

export function comparar(p, enfermedad) {
  const e = enfermedad.sintomas;
  const similitud = jaccard(p, e);
  return {
    enfermedad,
    coincidencias: interseccion(p, e),
    faltantes: diferencia(e, p),
    noExplicados: diferencia(p, e),
    similitud,
    porcentaje: Math.floor(similitud * 100 + 0.5),
    pSubconjuntoE: esSubconjunto(p, e),
    eSubconjuntoP: esSubconjunto(e, p),
  };
}

/** Enfermedades de mayor a menor similitud (empates por nombre). */
export function clasificar(p) {
  return ENFERMEDADES.map((e) => comparar(p, e))
    .sort((a, b) => b.similitud - a.similitud || (a.enfermedad.nombre < b.enfermedad.nombre ? -1 : 1));
}

export function alarmasPresentes(p) {
  return interseccion(p, SINTOMAS_DE_ALARMA);
}

export function nivelDeUrgencia(p) {
  if (alarmasPresentes(p).size > 0) return 'ALTA'; // Regla 1
  const ranking = clasificar(p);
  if (ranking.length && ranking[0].similitud >= UMBRAL_COINCIDENCIA) return ranking[0].enfermedad.urgencia; // Regla 2
  return 'BAJA'; // Regla 3
}

export function explicarUrgencia(p) {
  if (alarmasPresentes(p).size > 0) {
    return 'Regla 1: P ∩ R ≠ ∅ (síntomas de alarma presentes), así que la urgencia es ALTA.';
  }
  const mejor = clasificar(p)[0];
  if (mejor.similitud >= UMBRAL_COINCIDENCIA) {
    return `Regla 2: P ∩ R = ∅ y la mejor coincidencia (${mejor.enfermedad.nombre}, J = ${mejor.porcentaje}%) supera `
      + 'el umbral del 50%, así que se toma su urgencia.';
  }
  return 'Regla 3: P ∩ R = ∅ y ninguna enfermedad alcanza J ≥ 50%; el cuadro es inespecífico y la urgencia es BAJA.';
}

// ---------- Registro de pacientes (solo mientras la página está abierta) ----------

export class RegistroPacientes {
  constructor() {
    this.pacientes = [];
    this.siguiente = 1;
    this.oyentes = [];
  }

  registrar(nombre, sintomas) {
    if (!sintomas || sintomas.size === 0) throw new Error('Elige al menos un síntoma.');
    if (!nombre || !nombre.trim()) throw new Error('Completa el nombre del paciente y elige al menos un síntoma.');
    const nivel = nivelDeUrgencia(sintomas);
    const mejor = clasificar(sintomas)[0];
    const cuadro = mejor.similitud >= UMBRAL_COINCIDENCIA ? mejor.enfermedad.nombre : 'Cuadro inespecífico';
    const ahora = new Date();
    ahora.setSeconds(0, 0);
    const p = {
      codigo: `P${String(this.siguiente).padStart(3, '0')}`,
      nombre: nombre.trim(),
      sintomas: new Set(sintomas),
      urgencia: nivel,
      posibleCuadro: cuadro,
      horaRegistro: ahora,
      atendido: false,
    };
    this.pacientes.push(p);
    this.siguiente++;
    this.avisar();
    return p;
  }

  /** Primero los que esperan, de mayor a menor urgencia. */
  listar() {
    return [...this.pacientes].sort((a, b) => (a.atendido - b.atendido)
      || (NIVELES[b.urgencia].orden - NIVELES[a.urgencia].orden)
      || (a.codigo < b.codigo ? -1 : 1));
  }

  enEspera() {
    return this.pacientes.filter((p) => !p.atendido).length;
  }

  atendidos() {
    return this.pacientes.length - this.enEspera();
  }

  enEsperaConUrgencia(nivel) {
    return this.pacientes.filter((p) => !p.atendido && p.urgencia === nivel).length;
  }

  marcarAtendido(codigo) {
    const p = this.pacientes.find((x) => x.codigo === codigo && !x.atendido);
    if (!p) return false;
    p.atendido = true;
    this.avisar();
    return true;
  }

  limpiar() {
    this.pacientes = [];
    this.siguiente = 1;
    this.avisar();
  }

  alCambiar(f) {
    this.oyentes.push(f);
  }

  avisar() {
    this.oyentes.forEach((f) => f());
  }
}

/** Pacientes de ejemplo para la demostración. */
export const EJEMPLOS = [
  ['Ana Gómez', ['fiebre', 'tos', 'dificultad para respirar']],
  ['Luis Pérez', ['estornudos', 'congestión nasal', 'picazón en los ojos']],
  ['Marta Ruiz', ['fiebre', 'escalofríos', 'dolor muscular', 'dolor de cabeza']],
  ['Jorge Díaz', ['náuseas', 'vómito', 'diarrea', 'dolor abdominal']],
  ['Sofía León', ['dolor de pecho', 'cansancio']],
  ['Carlos Mora', ['fiebre', 'dolor detrás de los ojos', 'dolor muscular', 'sarpullido']],
  ['Elena Ríos', ['tos', 'dolor de garganta', 'congestión nasal']],
  ['Pedro Vega', ['dolor de cabeza', 'cansancio']],
];
