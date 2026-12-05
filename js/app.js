// MedSet · versión web. Arma la barra lateral, la barra superior y las seis pantallas de la app de escritorio.
import {
  analizar, ESCENARIOS, ESTADOS, ErrorDeDatos, escenario, explicacion, formatoHora, duracion, n1, ModeloCola,
} from './modelo.js';
import {
  UNIVERSO, SINTOMAS_DE_ALARMA, NIVELES, RegistroPacientes, clasificar, explicarUrgencia, EJEMPLOS,
} from './triage.js';
import { JuegoReto, RONDAS, PUNTAJE_MAXIMO } from './reto.js';
import { GraficaCola, GraficaPortada, Lienzo, RETO, dibujarGraficaReto, dibujarSala } from './graficas.js';

// Descargas de la app de escritorio (Release de GitHub del mismo repositorio).
const RELEASES = 'https://github.com/jdswe/medset-calculo/releases/latest/download/';

// ---------- Créditos ----------
const CURSO = 'Cálculo I';
const UNIVERSIDAD = 'Jala University';
const PROFESOR = { nombre: 'Rafael Pastor Martínez Vargas', iniciales: 'RM', rol: 'Profesor del curso' };
const EQUIPO = [
  { nombre: 'Jose David Carranza Angarita', iniciales: 'JC', rol: 'Estudiante' },
  { nombre: 'Dayana Lucia Posada Narváez', iniciales: 'DP', rol: 'Estudiante' },
  { nombre: 'Laura Marquez Alarcon', iniciales: 'LM', rol: 'Estudiante' },
  { nombre: 'Dario Agustin Stacul', iniciales: 'DS', rol: 'Estudiante' },
];

// =====================================================================
// Utilidades para crear elementos
// =====================================================================

/** h('div.clase#id', {atributos}, hijos...) */
function h(selector, atributos, ...hijos) {
  const [etiqueta, ...resto] = selector.split(/(?=[.#])/);
  const el = document.createElement(etiqueta || 'div');
  for (const parte of resto) {
    if (parte[0] === '.') el.classList.add(parte.slice(1)); else el.id = parte.slice(1);
  }
  if (atributos && (typeof atributos !== 'object' || atributos instanceof Node || Array.isArray(atributos))) {
    hijos.unshift(atributos);
    atributos = null;
  }
  for (const [k, v] of Object.entries(atributos || {})) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'texto') el.textContent = v;
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  agregar(el, hijos);
  return el;
}

function agregar(el, hijos) {
  for (const hijo of hijos.flat()) {
    if (hijo == null || hijo === false) continue;
    el.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
  }
}

const SVGNS = 'http://www.w3.org/2000/svg';
function svg(nombre, attrs = {}, ...hijos) {
  const el = document.createElementNS(SVGNS, nombre);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  hijos.flat().forEach((x) => x && el.append(x));
  return el;
}

const tarjeta = (...hijos) => h('div.tarjeta', ...hijos);
const titulo = (texto) => h('div.tarjeta-titulo', { texto });
const texto = (t) => h('p.texto', { texto: t });
const suave = (t) => h('p.texto-suave', { texto: t });

function boton(textoBoton, clase, accion) {
  const b = h(`button.boton.${clase.trim().split(/\s+/).join('.')}`, { type: 'button', texto: textoBoton });
  b.addEventListener('click', accion);
  return b;
}

function encabezado(capitulo, tituloPagina, subtitulo, ...conceptos) {
  return h('div.encabezado',
    h('div.textos', h('div.capitulo', { texto: capitulo }), h('h1.titulo-pagina', { texto: tituloPagina }),
      h('p.subtitulo', { texto: subtitulo })),
    h('div.conceptos', conceptos.map((c) => h('span.concepto', { texto: c }))));
}

function kpi(icono, nombre) {
  const valor = h('div.kpi-valor', { texto: '—' });
  const detalle = h('div.kpi-detalle');
  const nodo = tarjeta(h('div.kpi-icono', { texto: icono }), valor, h('div.kpi-etiqueta', { texto: nombre }), detalle);
  nodo.classList.add('kpi');
  return {
    nodo,
    mostrar(v, d) { valor.textContent = v; detalle.textContent = d; },
  };
}

function vacio(icono, t, detalle) {
  return h('div.vacio', h('div.vacio-icono', iconoNav(icono)), h('div.tarjeta-titulo', { texto: t }), suave(detalle));
}

function insigniaUrgencia(nivel) {
  return h(`span.insignia.${nivel.toLowerCase()}`, { texto: NIVELES[nivel].etiqueta });
}

// =====================================================================
// Logo e íconos (los mismos trazos de Marca.java)
// =====================================================================

let idLogo = 0;
function logo(tamano) {
  const id = `l${idLogo++}`;
  const c = (cx, cy, r, fill) => svg('circle', { cx, cy, r, fill });
  const cruz = 'M42 30.5 H58 Q61 30.5 61 33.5 V44 H71.5 Q74.5 44 74.5 47 V63 Q74.5 66 71.5 66 H61 V76.5 '
    + 'Q61 79.5 58 79.5 H42 Q39 79.5 39 76.5 V66 H28.5 Q25.5 66 25.5 63 V47 Q25.5 44 28.5 44 H39 V33.5 Q39 30.5 42 30.5 Z';
  const nodos = [[50, 39.5], [38.8, 49.5], [61.2, 49.5], [38.8, 61.5], [61.2, 61.5], [50, 71]];
  const aristas = [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 5]];
  const celeste = '#0BBCEB';
  const ln = (a, b) => svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: celeste, 'stroke-width': 1.5, 'stroke-linecap': 'round' });
  return svg('svg', { viewBox: '0 0 100 100', width: tamano, height: tamano, role: 'img', 'aria-label': 'Logo de MedSet' },
    svg('defs', {},
      svg('clipPath', { id: `${id}a` }, svg('circle', { cx: 50, cy: 33, r: 31 })),
      svg('clipPath', { id: `${id}i` }, svg('circle', { cx: 32, cy: 64, r: 31 }))),
    c(50, 33, 31, '#1A5BE0'), c(32, 64, 31, '#06A9D2'), c(68, 64, 31, '#08B0A0'),
    svg('g', { 'clip-path': `url(#${id}a)` }, c(32, 64, 31, '#0B469F'), c(68, 64, 31, '#0B469F')),
    svg('g', { 'clip-path': `url(#${id}i)` }, c(68, 64, 31, '#03838F')),
    // Las tres se cruzan en el centro: ahí manda la de arriba.
    svg('g', { 'clip-path': `url(#${id}a)` }, svg('g', { 'clip-path': `url(#${id}i)` }, c(68, 64, 31, '#0B469F'))),
    svg('path', { d: cruz, fill: '#C3D5E2', stroke: '#C3D5E2', 'stroke-width': 12, 'stroke-linejoin': 'round' }),
    c(50, 55, 23, '#C3D5E2'),
    svg('path', { d: cruz, fill: '#06244F' }),
    aristas.map(([a, b]) => ln(nodos[a], nodos[b])),
    nodos.map((p) => ln([50, 55.5], p)),
    nodos.map((p) => c(p[0], p[1], 3.2, celeste)),
    c(50, 55.5, 4.6, celeste));
}

const ICONOS = {
  inicio: 'M3 8.5 L9 3.5 L15 8.5 V15 H11 V11 H7 V15 H3 Z',
  analisis: 'M3 15 H15 M4 12 C6.5 12 7 5 9.5 5 C12 5 12.5 10 15 11',
  reto: 'M9 2.5 A6.5 6.5 0 1 0 9 15.5 A6.5 6.5 0 1 0 9 2.5 M9 6 A3 3 0 1 0 9 12 A3 3 0 1 0 9 6',
  triage: 'M6 3 H12 V5 H6 Z M5 4 H4 V15.5 H14 V4 H13 M9 8 V13 M6.5 10.5 H11.5',
  pacientes: 'M7 8.5 A2.5 2.5 0 1 0 7 3.5 A2.5 2.5 0 1 0 7 8.5 M2.5 15 C2.5 11.5 11.5 11.5 11.5 15 '
    + 'M12 8 A2 2 0 1 0 12 4 M13 11 C14.8 11.3 15.5 12.6 15.5 15',
  creditos: 'M9 2.5 A6.5 6.5 0 1 0 9 15.5 A6.5 6.5 0 1 0 9 2.5 M9 8.5 V12.5 M9 5.6 V5.7',
  descarga: 'M9 3 V11.5 M5.5 8 L9 11.5 L12.5 8 M3.5 14.5 H14.5',
  menu: 'M3 5 H15 M3 9 H15 M3 13 H15',
};

function iconoNav(nombre) {
  return svg('svg', { viewBox: '0 0 18 18', 'aria-hidden': 'true' }, svg('path', { d: ICONOS[nombre] }));
}

function logoJala(alto) {
  return h('span',
    h('img.logo-jala.color', { src: 'img/jala-color.png', alt: 'Jala University', height: alto }),
    h('img.logo-jala.blanco', { src: 'img/jala-blanco.png', alt: 'Jala University', height: alto }));
}

// =====================================================================
// Tema claro / oscuro
// =====================================================================

const tema = {
  esOscuro: () => document.documentElement.dataset.tema !== 'claro',
  poner(oscuro) {
    if (oscuro) delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = 'claro';
    document.querySelector('meta[name="theme-color"]').content = oscuro ? '#09090B' : '#FAFAFA';
    try { localStorage.setItem('medset-tema', oscuro ? 'oscuro' : 'claro'); } catch (e) { /* sin almacenamiento */ }
    document.dispatchEvent(new Event('cambio-tema'));
  },
};

// =====================================================================
// Pantallas
// =====================================================================

const registro = new RegistroPacientes();
const PANTALLAS = ['inicio', 'analisis', 'reto', 'triage', 'pacientes', 'creditos'];
const paginas = {};
const alMostrar = {};

function ir(nombre) {
  location.hash = nombre;
}

function mostrar(nombre) {
  if (!PANTALLAS.includes(nombre)) nombre = 'inicio';
  for (const p of PANTALLAS) paginas[p].hidden = p !== nombre;
  const pagina = paginas[nombre];
  pagina.classList.remove('entra');
  void pagina.offsetWidth; // reinicia la animación de entrada
  pagina.classList.add('entra');
  document.querySelectorAll('.nav-item').forEach((a) => a.classList.toggle('activo', a.dataset.pantalla === nombre));
  document.getElementById('contenido').scrollTop = 0;
  document.getElementById('app').classList.remove('menu-abierto');
  alMostrar[nombre]?.();
}

// ---------- Barra lateral ----------

function construirLateral() {
  const contador = h('span.nav-contador', { texto: '0' });
  registro.alCambiar(() => { contador.textContent = registro.enEspera(); });
  const item = (pantalla, nombre, extra) => h('a.nav-item', { href: `#${pantalla}`, 'data-pantalla': pantalla },
    iconoNav(pantalla), h('span', { texto: nombre }), extra && h('span.extra', extra));

  const oscuro = h('button.segmento', { type: 'button', texto: 'Oscuro' });
  const claro = h('button.segmento', { type: 'button', texto: 'Claro' });
  const marcar = () => {
    oscuro.classList.toggle('activo', tema.esOscuro());
    claro.classList.toggle('activo', !tema.esOscuro());
  };
  oscuro.addEventListener('click', () => tema.poner(true));
  claro.addEventListener('click', () => tema.poner(false));
  document.addEventListener('cambio-tema', marcar);
  marcar();

  agregar(document.getElementById('lateral'), [
    h('div.marca', logo(34), h('div', h('div.marca-nombre', { texto: 'MedSet' }), h('div.marca-sub', { texto: 'Capacity Analyzer' }))),
    h('div.segmentos', { role: 'group', 'aria-label': 'Tema' }, oscuro, claro),
    item('inicio', 'Inicio'),
    h('div.lateral-seccion', { texto: 'CÁLCULO' }),
    item('analisis', 'Análisis'),
    item('reto', 'Reto', h('span.insignia.juego', { texto: 'Juego' })),
    h('div.lateral-seccion', { texto: 'CLÍNICA' }),
    item('triage', 'Triage'),
    item('pacientes', 'Pacientes', contador),
    h('div.relleno'),
    item('creditos', 'Créditos'),
    h('div.perfil', h('div.perfil-avatar', { texto: '∂' }),
      h('div', h('div.perfil-nombre', { texto: CURSO }), suave('Prof. Rafael Martínez'))),
  ]);
}

// ---------- Barra superior ----------

function construirBarra() {
  const fecha = h('span');
  const hora = h('span.fecha-hora');
  const actualizar = () => {
    const ahora = new Date();
    const dia = ahora.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
    fecha.textContent = `${dia.charAt(0).toUpperCase()}${dia.slice(1).replace(',', '')} · `;
    hora.textContent = ahora.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false });
  };
  actualizar();
  setInterval(actualizar, 15000);
  const menu = h('button.menu-boton', { type: 'button', 'aria-label': 'Abrir el menú' }, iconoNav('menu'));
  const app = document.getElementById('app');
  menu.addEventListener('click', () => app.classList.toggle('menu-abierto'));
  document.getElementById('velo').addEventListener('click', () => app.classList.remove('menu-abierto'));
  agregar(document.getElementById('barra'), [
    menu,
    h('div.cuando', fecha, hora),
    h('div.espaciador'),
    h('span.punto-vivo'),
    h('div.pastilla', h('span.formula', { texto: 'Q′(t) = λ(t) − n·r' }), h('span.tecla', { texto: CURSO })),
    boton('▶  Jugar el reto', 'primario pequeno', () => ir('reto')),
  ]);
}

// ---------- Inicio ----------

function pantallaInicio() {
  const e = ESCENARIOS[0].escenario;
  const r = analizar(e);
  const h0 = e.horaInicioTurno;
  const horaActual = new Date().getHours();
  const saludo = horaActual < 12 ? 'Buenos días' : (horaActual < 19 ? 'Buenas tardes' : 'Buenas noches');

  const cabecera = h('div.encabezado',
    h('div.textos', h('h1.saludo', { texto: '¿Cuándo colapsa una sala de urgencias?' }),
      h('p.subtitulo', { texto: `${saludo} · MedSet usa la derivada de Q(t) para predecir el peor momento del turno y cuántos médicos evitan el desborde.` })),
    boton('↗  Abrir el análisis', 'primario', () => ir('analisis')));

  const lienzo = h('div.lienzo.portada-grafica');
  const grafica = new GraficaPortada(lienzo, r);
  const tarjetaGrafica = tarjeta(
    h('div.fila.centrado', { style: 'flex-direction:row' }, titulo('La sala de espera a lo largo del turno'),
      h('div', { style: 'flex:none' }, h('span.etiqueta-chip', { texto: 'Tarde congestionada' }))),
    lienzo,
    h('div.leyendas',
      h('span.leyenda', h('i', { style: 'background:var(--g-acento)' }), 'Q(t) · personas en la sala'),
      h('span.leyenda', h('i', { style: 'background:var(--ambar)' }), 'λ(t) · llegadas por hora')));
  tarjetaGrafica.classList.add('tarjeta-brillo');

  const tarjetaReto = h('div.tarjeta-calida',
    h('div.calida-icono', { texto: '▶' }),
    h('div', { style: 'flex:1' }, h('div.calida-titulo', { texto: 'Reto: Jefe de urgencias' }),
      h('div.calida-texto', { texto: '¿Puedes adivinar a qué hora estará más llena la sala? Casi todos fallan.' })),
    h('button.boton-calido', { type: 'button', texto: 'Jugar ahora', onclick: () => ir('reto') }));

  const cifra = (icono, valor, nombre, detalle, alerta) => {
    const k = kpi(icono, nombre);
    k.mostrar(valor, detalle);
    const v = k.nodo.querySelector('.kpi-valor');
    if (valor.length > 6) v.style.fontSize = '22px';
    if (alerta) v.classList.add('alerta');
    return k.nodo;
  };
  const cifras = h('div.cifras',
    cifra('λ', `${Math.round(r.picoLlegadas.valor)}/h`, 'Pico de llegadas', `A las ${formatoHora(h0, r.picoLlegadas.tiempo)}`),
    cifra('▲', formatoHora(h0, r.maximoCola.tiempo), 'Peor momento', `${duracion(r.retrasoDelPico)} después del pico`),
    cifra('Q', String(Math.round(r.maximoCola.valor)), 'Personas en espera', `Solo caben ${e.capacidadMaxima}`, true),
    cifra('+', `+${r.profesionalesAdicionales ?? 0}`, 'Médico más', 'Y la sala nunca colapsa'));

  const paso = (numero, t, detalle, formula, destino) => {
    const p = tarjeta(h('div.paso-numero', { texto: numero }), titulo(t), texto(detalle), h('div.relleno'),
      h('div.paso-formula', { texto: formula }));
    p.classList.add('paso');
    p.tabIndex = 0;
    p.addEventListener('click', () => ir(destino));
    p.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') ir(destino); });
    return p;
  };

  const pagina = h('section.pagina', { style: 'gap:24px' },
    cabecera,
    h('div', { style: 'display:flex;flex-direction:column;gap:10px' },
      h('div.portada', h('div', { style: 'display:flex;flex-direction:column;gap:14px;min-width:0' }, tarjetaGrafica, tarjetaReto), cifras),
      suave(`Escenario de ejemplo: turno de 12:00 m. a 12:00 a. m. con ${e.profesionales} médicos. La sala sigue creciendo mientras Q′(t) > 0, aunque las llegadas ya vayan bajando.`)),
    h('div', { style: 'display:flex;flex-direction:column;gap:12px' },
      h('h2.seccion-titulo', { texto: 'Cómo funciona' }),
      h('div.pasos',
        paso('01', 'Triage', 'Clasificamos a cada paciente con teoría de conjuntos y entra a la sala de espera.', 'P ∩ R ≠ ∅', 'triage'),
        paso('02', 'La sala como función', 'Q(t) cuenta las personas que esperan. Las llegadas λ(t) forman una parábola con un pico en la tarde.', 'Q(t) = Q₀ + A(t) − n·r·t', 'analisis'),
        paso('03', 'Derivadas', 'Q′(t) dice si la sala se llena o se vacía. Donde vale cero está el peor momento.', 'Q′(t) = λ(t) − n·r', 'analisis'),
        paso('04', 'Decisión', 'Una inecuación dice cuándo se desborda la sala y cuántos médicos evitan el colapso.', 'máx Q(t) ≤ C', 'analisis'))),
    h('div', { style: 'display:flex;flex-direction:column;gap:16px' },
      h('div.separador-h'),
      h('div.pie', logoJala(22), h('div.separador-v', { style: 'height:22px' }),
        suave(`Proyecto de ${CURSO} · ${PROFESOR.nombre} · Herramienta educativa, no apta para decisiones clínicas reales.`),
        h('a.enlace', { href: '#creditos', texto: 'Ver créditos →' }))));
  alMostrar.inicio = () => grafica.animar();
  return pagina;
}

// ---------- Análisis ----------

function pantallaAnalisis() {
  const deslizador = (min, max, paso, clase) => h(`input${clase ? `.${clase}` : ''}`, { type: 'range', min, max, step: paso, value: min });
  const s = {
    pacientes: deslizador(0, 60, 1), medicos: deslizador(1, 15, 1, 'medicos'), atenciones: deslizador(0.5, 6, 0.5),
    llegadasInicio: deslizador(0, 20, 0.5), llegadasPico: deslizador(0, 30, 0.5), horaPico: deslizador(0, 12, 0.25),
    capacidad: deslizador(5, 80, 1), inicioTurno: deslizador(5, 23, 1), duracion: deslizador(2, 24, 1),
  };
  s.inicioTurno.min = 0;
  const val = (d) => Number(d.value);
  const entero = (v) => String(Math.round(v));

  const selector = h('select', { 'aria-label': 'Escenario' }, ESCENARIOS.map((p) => h('option', { value: p.id, texto: p.nombre })));
  const descripcion = suave('');
  const usarTriage = h('input', { type: 'checkbox' });
  const textoTriage = h('span');
  const etiquetaTriage = h('label.casilla', usarTriage, textoTriage);

  const campos = [];
  const campo = (nombre, d, formato) => {
    const valor = h('span.valor-campo');
    const pintar = () => {
      valor.textContent = formato(val(d));
      const rango = Number(d.max) - Number(d.min);
      d.style.setProperty('--p', `${rango > 0 ? (val(d) - Number(d.min)) / rango * 100 : 0}%`);
    };
    d.addEventListener('input', pintar);
    campos.push(pintar);
    return h('div', h('div.campo-cabecera', h('span.etiqueta-campo', { texto: nombre }), valor), d);
  };
  const parametros = tarjeta(titulo('Datos del turno'),
    h('span.etiqueta-campo', { texto: 'Escenario' }), selector, descripcion, etiquetaTriage,
    h('div', { style: 'height:4px' }),
    campo('Personas esperando al inicio (Q₀)', s.pacientes, entero),
    campo('Médicos de turno (n)', s.medicos, entero),
    campo('Pacientes por médico cada hora (r)', s.atenciones, n1),
    campo('Llegadas por hora al inicio (λ₀)', s.llegadasInicio, n1),
    campo('Llegadas por hora en el pico (λp)', s.llegadasPico, n1),
    campo('Hora del pico de llegadas', s.horaPico, (v) => formatoHora(Math.round(val(s.inicioTurno)), v)),
    campo('Capacidad de la sala (C)', s.capacidad, entero),
    campo('Inicio del turno', s.inicioTurno, (v) => formatoHora(Math.round(v), 0)),
    campo('Duración del turno (T)', s.duracion, (v) => `${entero(v)} h`));
  parametros.classList.add('parametros');

  const kEspera = kpi('Q₀', 'Esperando al inicio');
  const kPeor = kpi('▲', 'Peor momento');
  const kDesborde = kpi('C', 'La sala se desborda');
  const kTiempo = kpi('W', 'Espera en el peor momento');

  const lienzo = h('div.lienzo.alto');
  const grafica = new GraficaCola(lienzo);
  const leyendaActual = h('span');
  const leyendaReco = h('span');
  const itemReco = h('span.leyenda', h('i', { style: 'background:var(--g-secundario)' }), leyendaReco);
  const tarjetaGrafica = tarjeta(titulo('Evolución de la sala de espera'),
    h('div.leyendas',
      h('span.leyenda', h('i', { style: 'background:var(--g-acento)' }), leyendaActual),
      itemReco,
      h('span.leyenda', h('i', { style: 'background:var(--rojo)' }), 'Capacidad máxima'),
      h('span.leyenda', h('i', { style: 'background:var(--ambar)' }), 'Tangente (pasa el mouse o toca la gráfica)')),
    lienzo);

  const estadoIcono = h('div.estado-icono');
  const estadoTitulo = h('div.estado-titulo');
  const estadoTexto = texto('');
  const tarjetaEstado = tarjeta(h('div.estado-cabecera', estadoIcono, estadoTitulo), estadoTexto);
  tarjetaEstado.classList.add('estado');

  const recoMinimos = h('span.kpi-valor', { texto: '—' });
  const recoTexto = texto('');
  const recoAplicar = boton('', 'secundario', () => {
    if (ultimo?.profesionalesMinimos != null) {
      s.medicos.value = ultimo.profesionalesMinimos;
      s.medicos.dispatchEvent(new Event('input'));
    }
  });
  recoAplicar.style.alignSelf = 'flex-start';
  const recoComparar = h('input', { type: 'checkbox', checked: true });
  recoComparar.addEventListener('change', () => { grafica.setMostrarRecomendado(recoComparar.checked); recalcular(); });
  const tarjetaReco = tarjeta(titulo('Recomendación'), h('div.reco-minimos', texto('Médicos mínimos:'), recoMinimos),
    recoTexto, recoAplicar, h('label.casilla', recoComparar, 'Comparar en la gráfica'));

  const pasos = h('div.pasos-calculo', { hidden: true });
  const verCalculo = boton('Ver el cálculo paso a paso', 'primario', () => {
    pasos.hidden = !pasos.hidden;
    verCalculo.textContent = pasos.hidden ? 'Ver el cálculo paso a paso' : 'Ocultar el cálculo';
    if (!pasos.hidden) llenarPasos();
  });
  const calculo = tarjeta(
    h('div.encabezado', { style: 'align-items:center' }, h('div.textos', titulo('¿Cómo lo calculamos?'),
      suave('Funciones, derivadas, máximos e inecuaciones con los números de este turno.')), verCalculo),
    pasos);

  let ultimo = null;
  let cargando = false;

  function llenarPasos() {
    pasos.replaceChildren();
    if (!ultimo) return;
    explicacion(ultimo).forEach((p, i) => {
      pasos.append(h('div', { style: 'display:flex;flex-direction:column;gap:6px' },
        h('div', { style: 'display:flex;align-items:center;gap:10px;flex-wrap:wrap' },
          titulo(`${i + 1}. ${p.titulo}`), h('span.paso-tema', { texto: p.tema })),
        h('div.paso-formula', { texto: p.desarrollo })));
    });
  }

  function actualizarTextoTriage() {
    textoTriage.textContent = `Usar los pacientes registrados en el triage (${registro.enEspera()} en espera)`;
  }

  function sincronizarTriage() {
    if (usarTriage.checked) {
      s.pacientes.value = registro.enEspera();
      campos.forEach((f) => f());
    }
  }

  function cargar(id) {
    const p = ESCENARIOS.find((x) => x.id === id);
    const e = p.escenario;
    cargando = true;
    s.duracion.value = e.duracionTurno;
    s.horaPico.max = e.duracionTurno;
    s.inicioTurno.value = e.horaInicioTurno;
    s.llegadasPico.value = e.llegadasPico;
    s.llegadasInicio.value = e.llegadasInicio;
    s.horaPico.value = e.horaPico;
    s.atenciones.value = e.atencionesPorProfesional;
    s.capacidad.value = e.capacidadMaxima;
    s.medicos.value = e.profesionales;
    if (!usarTriage.checked) s.pacientes.value = e.pacientesIniciales;
    descripcion.textContent = p.descripcion;
    campos.forEach((f) => f());
    cargando = false;
    recalcular();
  }

  function mostrarError(mensaje) {
    grafica.setMensajeVacio('Ajusta los datos para ver la gráfica.');
    tarjetaEstado.className = 'tarjeta estado error';
    estadoIcono.textContent = '?';
    estadoTitulo.textContent = 'Datos fuera del modelo';
    estadoTexto.textContent = mensaje;
    [kPeor, kDesborde, kTiempo].forEach((k) => k.mostrar('—', ''));
    recoMinimos.textContent = '—';
    recoTexto.textContent = '';
    recoAplicar.hidden = true;
    pasos.replaceChildren();
  }

  function recalcular() {
    if (cargando) return;
    const h0 = Math.round(val(s.inicioTurno));
    let r;
    try {
      const e = escenario(Math.round(val(s.pacientes)), val(s.llegadasInicio), val(s.llegadasPico),
        Math.min(val(s.horaPico), val(s.duracion)), Math.round(val(s.medicos)), val(s.atenciones),
        Math.round(val(s.capacidad)), val(s.duracion), h0);
      r = analizar(e);
    } catch (ex) {
      if (!(ex instanceof ErrorDeDatos)) throw ex;
      ultimo = null;
      mostrarError(ex.message);
      return;
    }
    ultimo = r;
    const e = r.escenario;
    kEspera.mostrar(String(e.pacientesIniciales), usarTriage.checked ? 'Tomado del triage' : `Capacidad: ${e.capacidadMaxima}`);
    kPeor.mostrar(formatoHora(h0, r.maximoCola.tiempo), `${n1(r.maximoCola.valor)} personas`);
    if (r.inicioSaturacion !== null) kDesborde.mostrar(formatoHora(h0, r.inicioSaturacion), `Más de ${e.capacidadMaxima} personas`);
    else kDesborde.mostrar('Nunca', `No pasa de ${e.capacidadMaxima} personas`);
    kTiempo.mostrar(duracion(r.esperaMaximaHoras), 'Para quien llega a esa hora');
    leyendaActual.textContent = `Personal actual (${e.profesionales})`;
    const hayReco = r.recomendado && r.recomendado.profesionales !== e.profesionales;
    itemReco.hidden = !(hayReco && recoComparar.checked);
    if (r.profesionalesMinimos != null) leyendaReco.textContent = `Personal propuesto (${r.profesionalesMinimos})`;
    grafica.setResultado(r);

    // Semáforo
    let clase; let icono; let t;
    if (r.estado === 'SUFICIENTE') {
      clase = 'verde'; icono = '✓';
      t = `Con ${e.profesionales} médicos la sala nunca pasa de ${n1(r.maximoCola.valor)} personas.`;
    } else if (r.estado === 'CERCA_DEL_LIMITE') {
      clase = 'amarillo'; icono = '!';
      t = `La sala llega a ${n1(r.maximoCola.valor)} de ${e.capacidadMaxima} personas a las ${formatoHora(h0, r.maximoCola.tiempo)}. Cualquier imprevisto la desborda.`;
    } else if (r.estado === 'SATURACION') {
      clase = 'rojo'; icono = '!';
      t = `La sala se desborda a las ${formatoHora(h0, r.inicioSaturacion)} y llega a ${n1(r.maximoCola.valor)} personas a las ${formatoHora(h0, r.maximoCola.tiempo)}.`;
      if (e.curvaturaLlegadas > 0 && r.retrasoDelPico > 0.25) {
        t += ` Eso es ${duracion(r.retrasoDelPico)} después del pico de llegadas: la derivada explica por qué.`;
      }
    } else {
      clase = 'rojo'; icono = '!';
      t = `El turno empieza con ${e.pacientesIniciales} personas y solo caben ${e.capacidadMaxima}. Hace falta abrir más espacio, no solo más médicos.`;
    }
    tarjetaEstado.className = `tarjeta estado ${clase}`;
    estadoIcono.textContent = icono;
    estadoTitulo.textContent = ESTADOS[r.estado].titulo;
    estadoTexto.textContent = t.replaceAll('m..', 'm.');

    // Recomendación
    if (r.profesionalesMinimos == null) {
      recoMinimos.textContent = '—';
      recoTexto.textContent = 'Ningún número de médicos evita el desborde: la sala ya empieza llena.';
      recoAplicar.hidden = true;
    } else {
      const minimos = r.profesionalesMinimos;
      const extra = minimos - e.profesionales;
      recoMinimos.textContent = String(minimos);
      if (extra > 0) {
        recoTexto.textContent = `Faltan ${extra}${extra === 1 ? ' médico' : ' médicos'}. Con ${minimos} la sala llega como máximo a ${n1(r.recomendado.maximo().valor)} personas.`;
      } else if (extra === 0) {
        recoTexto.textContent = 'El equipo actual es justo el necesario.';
      } else {
        recoTexto.textContent = `El equipo actual alcanza. Con ${minimos}${minimos === 1 ? ' médico' : ' médicos'} también bastaría.`;
      }
      recoAplicar.textContent = `Probar con ${minimos}${minimos === 1 ? ' médico' : ' médicos'}`;
      recoAplicar.hidden = extra === 0;
    }
    if (!pasos.hidden) llenarPasos();
  }

  // Eventos
  selector.addEventListener('change', () => cargar(selector.value));
  s.duracion.addEventListener('input', () => { s.horaPico.max = s.duracion.value; campos.forEach((f) => f()); });
  s.llegadasInicio.addEventListener('input', () => {
    if (val(s.llegadasPico) < val(s.llegadasInicio)) { s.llegadasPico.value = s.llegadasInicio.value; campos.forEach((f) => f()); }
  });
  s.llegadasPico.addEventListener('input', () => {
    if (val(s.llegadasInicio) > val(s.llegadasPico)) { s.llegadasInicio.value = s.llegadasPico.value; campos.forEach((f) => f()); }
  });
  s.inicioTurno.addEventListener('input', () => campos.forEach((f) => f()));
  Object.values(s).forEach((d) => d.addEventListener('input', recalcular));
  usarTriage.addEventListener('change', () => {
    s.pacientes.disabled = usarTriage.checked;
    sincronizarTriage();
    recalcular();
  });
  registro.alCambiar(() => {
    actualizarTextoTriage();
    if (usarTriage.checked) { sincronizarTriage(); recalcular(); }
  });
  actualizarTextoTriage();
  cargar('tarde');

  return h('section.pagina',
    encabezado('Capítulo 2 · Derivadas', 'Análisis de capacidad',
      '¿Cuándo se llena la sala de urgencias y cuántos médicos hacen falta?',
      'Función por partes', 'Q′(t)', 'Puntos críticos', 'Máximo absoluto', 'Recta tangente', 'TVI · Bisección', 'Inecuaciones'),
    h('div.kpis', kEspera.nodo, kPeor.nodo, kDesborde.nodo, kTiempo.nodo),
    h('div.analisis', parametros, h('div.derecha', tarjetaGrafica, h('div.fila', tarjetaEstado, tarjetaReco))),
    calculo,
    suave('Modelo matemático simplificado. Resultados orientativos: no sirve para decisiones clínicas reales.'));
}

// ---------- Reto ----------

function pantallaReto() {
  const SEGUNDOS_POR_TURNO = 8;
  const juego = new JuegoReto();
  const st = { fase: 'PREDICCION', prediccion: NaN, medicos: 0, tActual: 0, jugada: null, escenario: null, base: null };
  let animacion = null;

  const ronda = h('span.pildora');
  const puntaje = h('span.kpi-valor', { style: 'font-size:24px' });
  const tituloRonda = titulo('');
  const historia = texto('');
  const instruccion = texto('');
  const controles = h('div.controles');
  const relojSala = h('span.kpi-valor', { style: 'font-size:22px' });
  const ocupacion = h('p.texto.ocupacion');
  const resultado = tarjeta();
  resultado.hidden = true;

  const contGrafica = h('div.lienzo.clic', { style: 'height:360px;flex:none' });
  const contSala = h('div.lienzo.sala');
  const grafica = new Lienzo(contGrafica, (g, w, hh, c) => dibujarGraficaReto(g, w, hh, c, st));
  const sala = new Lienzo(contSala, (g, w, hh, c) => dibujarSala(g, w, hh, c, st.escenario.capacidadMaxima,
    Math.round(personasAhora())));

  grafica.canvas.addEventListener('click', (ev) => {
    if (st.fase !== 'PREDICCION') return;
    const x = grafica.xDe(ev);
    const ancho = grafica.ancho - RETO.IZQ - RETO.DER;
    if (x < RETO.IZQ || x > RETO.IZQ + ancho) return;
    st.prediccion = (x - RETO.IZQ) / ancho * st.escenario.duracionTurno;
    mostrarControles();
    grafica.redibujar();
  });

  function personasAhora() {
    return st.jugada ? st.jugada.actual.cola(st.tActual) : st.escenario.pacientesIniciales;
  }

  function actualizarSala() {
    const e = st.escenario;
    relojSala.textContent = formatoHora(e.horaInicioTurno, st.tActual);
    const personas = Math.round(personasAhora());
    const cap = e.capacidadMaxima;
    ocupacion.textContent = `${personas} de ${cap} sillas ocupadas${personas > cap ? ` · ¡${personas - cap} personas de pie!` : ''}`;
    ocupacion.classList.toggle('alerta', personas > cap);
    sala.redibujar();
  }

  function detener() {
    if (animacion) cancelAnimationFrame(animacion);
    animacion = null;
  }

  function empezarRonda() {
    detener();
    st.escenario = juego.rondaActual().escenario;
    st.base = new ModeloCola(st.escenario, st.escenario.profesionales);
    st.fase = 'PREDICCION';
    st.prediccion = NaN;
    st.medicos = st.escenario.profesionales;
    st.tActual = 0;
    st.jugada = null;
    resultado.hidden = true;
    ronda.textContent = `Ronda ${juego.numeroRonda()} de ${RONDAS.length}`;
    puntaje.textContent = String(juego.puntaje);
    tituloRonda.textContent = juego.rondaActual().titulo;
    historia.textContent = `${juego.rondaActual().historia} Hay ${st.escenario.profesionales} médicos de turno y caben ${st.escenario.capacidadMaxima} personas en la sala.`;
    mostrarControles();
    actualizarSala();
    grafica.redibujar();
  }

  function mostrarControles() {
    controles.replaceChildren();
    const e = st.escenario;
    if (st.fase === 'PREDICCION') {
      instruccion.textContent = 'Paso 1 de 2 · La curva naranja muestra cuántas personas llegan por hora. Haz clic en la gráfica a la hora en que crees que la sala estará MÁS llena.';
      const confirmar = boton('Confirmar predicción', 'primario', () => {
        st.fase = 'MEDICOS';
        mostrarControles();
        grafica.redibujar();
      });
      confirmar.disabled = Number.isNaN(st.prediccion);
      controles.append(confirmar, suave(Number.isNaN(st.prediccion) ? 'Aún no has elegido una hora.'
        : `Tu predicción: ${formatoHora(e.horaInicioTurno, st.prediccion)}`));
    } else if (st.fase === 'MEDICOS') {
      instruccion.textContent = `Paso 2 de 2 · ¿Cuántos médicos pones de turno? Cada uno atiende ${e.atencionesPorProfesional} pacientes por hora. Si pones pocos, la sala colapsa; si pones de más, gastas de más.`;
      const cambiar = (d) => { st.medicos = Math.max(1, Math.min(20, st.medicos + d)); mostrarControles(); };
      const menos = boton('−', 'secundario', () => cambiar(-1));
      menos.disabled = st.medicos <= 1;
      controles.append(menos, h('span.kpi-valor.contador-medicos', { texto: String(st.medicos) }),
        boton('+', 'secundario', () => cambiar(1)), texto('médicos'), h('span.espaciador'),
        boton('▶  Comenzar turno', 'primario', comenzarTurno));
    } else if (st.fase === 'SIMULANDO') {
      instruccion.textContent = 'Turno en curso… mira cómo se llena la sala.';
      controles.append(boton('Saltar al final', 'secundario', terminarTurno));
    } else if (st.fase === 'RESULTADO') {
      instruccion.textContent = '¡Turno terminado! Revisa tu resultado abajo.';
      controles.append(boton(juego.esUltimaRonda() ? 'Ver resultado final' : 'Siguiente ronda →', 'primario', () => {
        if (juego.siguiente()) empezarRonda(); else mostrarFinal();
      }));
    } else {
      instruccion.textContent = '¡Completaste el reto!';
      controles.append(boton('Jugar de nuevo', 'primario', () => { juego.reiniciar(); empezarRonda(); }));
    }
  }

  function comenzarTurno() {
    st.jugada = juego.analisisCon(st.medicos);
    st.fase = 'SIMULANDO';
    mostrarControles();
    const T = st.escenario.duracionTurno;
    // El reloj arranca en el primer cuadro: el tiempo de requestAnimationFrame puede ser un poco anterior
    // a performance.now(), y un tiempo negativo hacía que Q(t) fallara y la animación se detuviera.
    let inicio = null;
    const cuadro = (ahora) => {
      if (inicio === null) inicio = ahora;
      st.tActual = Math.min(T, Math.max(0, (ahora - inicio) / 1000 / SEGUNDOS_POR_TURNO * T));
      actualizarSala();
      grafica.redibujar();
      if (st.tActual >= T) terminarTurno(); else animacion = requestAnimationFrame(cuadro);
    };
    animacion = requestAnimationFrame(cuadro);
  }

  function terminarTurno() {
    detener();
    st.tActual = st.escenario.duracionTurno;
    st.fase = 'RESULTADO';
    actualizarSala();
    grafica.redibujar();
    mostrarResultado();
    mostrarControles();
  }

  const fila = (nombre, puntos, t) => h('div.resultado-fila',
    h('div', { style: 'display:flex;gap:10px;align-items:center' }, titulo(nombre),
      h(`span.insignia.${puntos >= 70 ? 'baja' : (puntos >= 30 ? 'media' : 'alta')}`, { texto: `+${puntos}` })),
    texto(t));

  function mostrarResultado() {
    const inicial = juego.analisisInicial();
    const e = st.escenario;
    const h0 = e.horaInicioTurno;
    const ptsP = juego.puntosPrediccion(st.prediccion);
    const ptsM = juego.puntosMedicos(st.medicos);
    juego.sumar(ptsP + ptsM);
    puntaje.textContent = String(juego.puntaje);
    const max = inicial.maximoCola;
    const sobrePrediccion = `Elegiste las ${formatoHora(h0, st.prediccion)}. El peor momento con ${e.profesionales} médicos fue a las ${formatoHora(h0, max.tiempo)}, aunque la gente llegaba más rápido a las ${formatoHora(h0, inicial.picoLlegadas.tiempo)}. La sala crece mientras Q'(t) > 0 y solo deja de crecer cuando las llegadas bajan a n·r = ${inicial.actual.atencionTotal} por hora: ahí Q'(t) = 0.`;
    const minimo = juego.medicosMinimos();
    const maxJugada = Math.round(st.jugada.maximoCola.valor);
    let sobreMedicos;
    if (st.medicos < minimo) sobreMedicos = `Con ${st.medicos} médicos la sala colapsó: llegó a ${maxJugada} personas. Necesitabas al menos ${minimo}.`;
    else if (st.medicos === minimo) sobreMedicos = `¡Perfecto! ${st.medicos} médicos es justo el mínimo: la sala no pasó de ${maxJugada} personas.`;
    else sobreMedicos = `La sala no colapsó, pero con ${minimo} médicos también alcanzaba. Pusiste ${st.medicos - minimo} de más.`;
    resultado.replaceChildren(titulo(`Resultado de la ronda: +${ptsP + ptsM} puntos`),
      fila('Predicción', ptsP, sobrePrediccion.replaceAll('m..', 'm.')),
      fila('Médicos', ptsM, sobreMedicos.replaceAll('m..', 'm.')));
    resultado.hidden = false;
  }

  function mostrarFinal() {
    st.fase = 'FINAL';
    const estrellas = juego.estrellas();
    const mensaje = estrellas === 3 ? '¡Eres un gran jefe de urgencias!'
      : estrellas === 2 ? '¡Buen trabajo! La derivada ya es tu aliada.'
        : 'La próxima vez piensa en la derivada: el peor momento no es el pico de llegadas.';
    resultado.replaceChildren(titulo(`Puntaje final: ${juego.puntaje} de ${PUNTAJE_MAXIMO}`),
      h('div.estrellas', { texto: '★'.repeat(estrellas) + '☆'.repeat(3 - estrellas) }), texto(mensaje));
    resultado.hidden = false;
    mostrarControles();
  }

  const pagina = h('section.pagina',
    encabezado('Capítulo 3 · Juego', 'Reto: Jefe de urgencias',
      'Predice el peor momento del turno y decide cuántos médicos necesitas', 'Q′(t) = 0', 'Primera derivada', 'Optimización entera'),
    tarjeta(h('div', { style: 'display:flex;align-items:center;gap:12px' }, ronda, h('span.espaciador'),
      h('span.kpi-etiqueta', { texto: 'Puntaje' }), puntaje), tituloRonda, historia, instruccion, controles),
    h('div.reto-cuerpo', tarjeta(contGrafica),
      tarjeta(h('div', { style: 'display:flex;align-items:center' }, titulo('Sala de espera'), h('span.espaciador'), relojSala),
        ocupacion, contSala)),
    resultado);
  empezarRonda();
  return pagina;
}

// ---------- Triage ----------

function pantallaTriage() {
  const nombre = h('input.campo-texto', { type: 'text', placeholder: 'Ej.: Paciente de prueba 1', 'aria-label': 'Nombre o código de prueba' });
  const chips = UNIVERSO.map((sintoma) => {
    const c = h(`button.chip${SINTOMAS_DE_ALARMA.has(sintoma) ? '.alarma' : ''}`, { type: 'button', texto: sintoma, 'aria-pressed': 'false' });
    c.addEventListener('click', () => {
      c.classList.toggle('elegido');
      c.setAttribute('aria-pressed', String(c.classList.contains('elegido')));
    });
    return c;
  });
  const error = h('p.texto.error-texto');
  const resultado = h('div', { style: 'display:flex;flex-direction:column;gap:10px' },
    vacio('triage', 'Aún no hay resultado', 'Escribe un nombre, elige los síntomas y presiona «Clasificar y registrar».'));

  const limpiar = () => {
    nombre.value = '';
    chips.forEach((c) => { c.classList.remove('elegido'); c.setAttribute('aria-pressed', 'false'); });
    error.textContent = '';
  };

  const registrar = () => {
    const elegidos = new Set(chips.filter((c) => c.classList.contains('elegido')).map((c) => c.textContent));
    if (!nombre.value.trim()) { error.textContent = 'Escribe un nombre o código de prueba.'; return; }
    if (!elegidos.size) { error.textContent = 'Elige al menos un síntoma.'; return; }
    error.textContent = '';
    const p = registro.registrar(nombre.value, elegidos);
    const mejor = clasificar(elegidos)[0];
    const espera = registro.enEspera();
    resultado.replaceChildren(
      h('div', { style: 'display:flex;align-items:center;gap:10px' }, titulo(`${p.codigo} · ${p.nombre}`), h('span.espaciador'), insigniaUrgencia(p.urgencia)),
      texto(`Urgencia ${NIVELES[p.urgencia].etiqueta}: ${NIVELES[p.urgencia].indicacion}`),
      texto(`Posible cuadro: ${p.posibleCuadro} (J = ${mejor.porcentaje} % con ${mejor.enfermedad.nombre})`),
      suave(explicarUrgencia(elegidos)),
      texto(`Agregado a la sala de espera. Ahora hay ${espera}${espera === 1 ? ' persona esperando.' : ' personas esperando.'}`),
      h('div', boton('Ver el impacto en la sala →', 'secundario', () => ir('analisis'))));
    limpiar();
  };
  nombre.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') registrar(); });

  return h('section.pagina',
    encabezado('Capítulo 4 · Matemáticas Discretas', 'Triage',
      'Clasificación de pacientes con teoría de conjuntos (entrega de Matemáticas Discretas)', 'P ∩ R', 'Índice de Jaccard', '|P ∪ E|'),
    h('div.triage',
      tarjeta(titulo('Nuevo paciente'), h('span.etiqueta-campo', { texto: 'Nombre o código de prueba' }), nombre,
        h('span.etiqueta-campo', { texto: 'Síntomas (los de borde rojo son síntomas de alarma)' }), h('div.chips', chips),
        h('div.botones', { style: 'margin-top:6px' }, boton('Clasificar y registrar', 'primario', registrar), boton('Limpiar', 'secundario', limpiar)),
        error),
      tarjeta(titulo('Resultado del triage'), resultado)),
    tarjeta(titulo('¿Cómo se clasifica?'),
      texto('1. Si P ∩ R ≠ ∅ (hay un síntoma de alarma), la urgencia es ALTA.'),
      texto('2. Si no, se compara P con cada enfermedad usando el índice de Jaccard J = |P ∩ E| / |P ∪ E|. Si la mejor coincidencia tiene J ≥ 50 %, se toma su urgencia.'),
      texto('3. Si ninguna llega al 50 %, la urgencia es BAJA.'),
      suave('Cada paciente registrado entra a la sala de espera, y esa sala es la que analizamos con cálculo.')));
}

// ---------- Pacientes ----------

function pantallaPacientes() {
  const kEspera = kpi('Q₀', 'En espera');
  const kAlta = kpi('!', 'Urgencia alta');
  const kMedia = kpi('~', 'Urgencia media');
  const kAtendidos = kpi('✓', 'Atendidos');
  const aviso = suave('');
  const cuerpo = h('tbody');
  const tabla = h('div.tabla-contenedor', h('table',
    h('thead', h('tr', ['Código', 'Nombre', 'Urgencia', 'Posible cuadro', 'Llegada', 'Estado'].map((t) => h('th', { texto: t })))),
    cuerpo));
  const vacioTabla = vacio('pacientes', 'La sala de espera está vacía', 'Registra pacientes en Triage o carga los 8 de ejemplo.');
  let elegido = null;

  const horaCorta = (d) => d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', hour12: true });

  function actualizar() {
    const lista = registro.listar();
    tabla.hidden = lista.length === 0;
    vacioTabla.hidden = lista.length !== 0;
    cuerpo.replaceChildren(...lista.map((p) => {
      const tr = h(`tr${p.atendido ? '.atendido' : ''}${p.codigo === elegido ? '.elegido' : ''}`,
        h('td.codigo', { texto: p.codigo }), h('td', { texto: p.nombre }), h('td', insigniaUrgencia(p.urgencia)),
        h('td', { texto: p.posibleCuadro }), h('td', { texto: horaCorta(p.horaRegistro) }),
        h('td', { texto: p.atendido ? 'Atendido' : 'En espera' }));
      tr.addEventListener('click', () => { elegido = p.codigo; actualizar(); });
      return tr;
    }));
    kEspera.mostrar(String(registro.enEspera()), 'Personas en la sala');
    kAlta.mostrar(String(registro.enEsperaConUrgencia('ALTA')), 'Atención inmediata');
    kMedia.mostrar(String(registro.enEsperaConUrgencia('MEDIA')), 'Próximas horas');
    kAtendidos.mostrar(String(registro.atendidos()), 'Ya salieron de la sala');
  }
  registro.alCambiar(actualizar);
  actualizar();

  const atender = () => {
    const p = registro.pacientes.find((x) => x.codigo === elegido);
    if (!p) aviso.textContent = 'Selecciona un paciente de la tabla.';
    else if (!registro.marcarAtendido(p.codigo)) aviso.textContent = `${p.nombre} ya había sido atendido.`;
    else aviso.textContent = `${p.nombre} fue atendido y salió de la sala de espera.`;
  };
  const cargarEjemplos = () => {
    EJEMPLOS.forEach(([n, sintomas]) => registro.registrar(n, new Set(sintomas)));
    aviso.textContent = `Se agregaron ${EJEMPLOS.length} pacientes de ejemplo.`;
  };
  const vaciar = () => {
    if (!registro.pacientes.length) { aviso.textContent = 'La sala ya está vacía.'; return; }
    if (confirm('¿Borrar todos los pacientes de esta sesión?')) {
      registro.limpiar();
      elegido = null;
      aviso.textContent = 'La sala quedó vacía.';
    }
  };

  return h('section.pagina',
    encabezado('Capítulo 5 · Datos', 'Pacientes', 'Sala de espera: las personas en espera son Q₀ en el análisis', 'Q₀ = Q(0)', 'Conteo por nivel'),
    h('div.kpis', kEspera.nodo, kAlta.nodo, kMedia.nodo, kAtendidos.nodo),
    tarjeta(h('div.botones', boton('Marcar como atendido', 'primario', atender),
      boton('Cargar 8 pacientes de ejemplo', 'secundario', cargarEjemplos), h('span.espaciador'),
      boton('Vaciar sala', 'peligro', vaciar)), tabla, vacioTabla, aviso),
    suave('Los registros solo existen mientras la página está abierta.'));
}

// ---------- Créditos ----------

function pantallaCreditos() {
  const persona = (p, profesor) => h(`div.persona${profesor ? '.profesor' : ''}`,
    h(`div.avatar${profesor ? '.profesor' : ''}`, { texto: p.iniciales }),
    h('div', h('div.persona-nombre', { texto: p.nombre }), suave(p.rol)));
  const descarga = (archivo, sistema, detalle) => h('a.descarga', { href: RELEASES + archivo },
    iconoNav('descarga'), h('span', h('b', { texto: sistema }), suave(detalle)));
  const t = tarjeta(
    h('div.logos', logo(56), h('div.separador-v', { style: 'height:44px' }), logoJala(44)),
    h('div.centro', h('div.creditos-curso', { texto: CURSO }), h('p.subtitulo', { texto: 'MedSet · Emergency Capacity Analyzer' })),
    h('div.separador-h'),
    h('div', h('div.creditos-rotulo', { texto: 'PROFESOR' }), persona(PROFESOR, true)),
    h('div', h('div.creditos-rotulo', { texto: 'ESTUDIANTES' }), h('div.equipo', EQUIPO.map((p) => persona(p, false)))),
    h('div', h('div.creditos-rotulo', { texto: 'APP DE ESCRITORIO' }),
      h('div.descargas',
        descarga('MedSet-Windows.zip', 'Windows', 'Descomprimir y abrir MedSet.exe'),
        descarga('MedSet-Linux.tar.gz', 'Linux', 'Descomprimir y abrir bin/MedSet'))),
    h('div.separador-h'),
    h('p.texto-suave.centro', { texto: `${UNIVERSIDAD} · 2026 · Herramienta educativa, no apta para decisiones clínicas reales.` }),
    h('div', { style: 'display:flex;justify-content:center' }, boton('Volver al inicio', 'secundario', () => ir('inicio'))));
  t.classList.add('creditos');
  return h('section.pagina', { style: 'padding-top:44px' }, t);
}

// =====================================================================
// Arranque
// =====================================================================

construirLateral();
construirBarra();
const contenido = document.getElementById('contenido');
const constructores = {
  inicio: pantallaInicio, analisis: pantallaAnalisis, reto: pantallaReto,
  triage: pantallaTriage, pacientes: pantallaPacientes, creditos: pantallaCreditos,
};
for (const nombre of PANTALLAS) {
  paginas[nombre] = constructores[nombre]();
  paginas[nombre].hidden = true;
  contenido.append(paginas[nombre]);
}
window.addEventListener('hashchange', () => mostrar(location.hash.slice(1)));
document.fonts?.ready.then(() => document.dispatchEvent(new Event('cambio-tema')));
mostrar(location.hash.slice(1) || 'inicio');
