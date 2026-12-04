// Gráficas dibujadas a mano en <canvas>, igual que GraficaCola, GraficaPortada y el reto de la app de escritorio.
import { formatoHora } from './modelo.js';

/** Colores del tema actual, leídos de las variables CSS. */
export function colores() {
  const s = getComputedStyle(document.documentElement);
  const v = (n) => s.getPropertyValue(n).trim();
  return {
    superficie: v('--superficie'), texto: v('--texto'), textoMedio: v('--texto-2'), textoSuave: v('--texto-3'),
    acento: v('--g-acento'), secundario: v('--g-secundario'), rojo: v('--rojo'), ambar: v('--ambar'),
    morado: v('--g-morado'), cuadricula: v('--g-cuadricula'), guia: v('--g-guia'), silla: v('--g-silla'),
    caja: v('--g-caja'), cajaBorde: v('--g-caja-borde'), rojoSuave: v('--g-rojo-suave'), sobreAcento: '#FFFFFF',
  };
}

export const fuente = (px) => `400 ${px}px Inter, system-ui, sans-serif`;
export const fuenteFuerte = (px) => `600 ${px}px Inter, system-ui, sans-serif`;

/** Color con transparencia (acepta #RRGGBB). */
export function alfa(color, a) {
  if (!color.startsWith('#')) return color;
  const n = parseInt(color.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/**
 * Lienzo que se ajusta a su contenedor (y a la densidad de la pantalla) y se redibuja al cambiar de tamaño.
 * dibujar(g, ancho, alto, c) recibe el contexto 2D, el tamaño en píxeles CSS y los colores del tema.
 */
export class Lienzo {
  constructor(contenedor, dibujar) {
    this.contenedor = contenedor;
    this.dibujar = dibujar;
    this.canvas = document.createElement('canvas');
    contenedor.appendChild(this.canvas);
    new ResizeObserver(() => this.redibujar()).observe(contenedor);
    document.addEventListener('cambio-tema', () => this.redibujar());
  }

  get ancho() { return this.contenedor.clientWidth; }

  get alto() { return this.contenedor.clientHeight; }

  redibujar() {
    const w = this.ancho;
    const h = this.alto;
    if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    const g = this.canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (w > 50 && h > 50) this.dibujar(g, w, h, colores());
  }

  /** Coordenada x del evento relativa al lienzo. */
  xDe(evento) {
    return evento.clientX - this.canvas.getBoundingClientRect().left;
  }
}

function linea(g, x1, y1, x2, y2) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function circulo(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
}

function cajaRedondeada(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** Paso "redondo" (1, 2, 5, 10, 20, 50...) para las marcas del eje Y. */
function pasoBonito(aproximado) {
  const potencia = 10 ** Math.floor(Math.log10(Math.max(aproximado, 1e-9)));
  const r = aproximado / potencia;
  const base = r <= 1 ? 1 : (r <= 2 ? 2 : (r <= 5 ? 5 : 10));
  return Math.max(1, base * potencia);
}

const uno = (v) => v.toFixed(1).replace('.', ',');

// =====================================================================
// Gráfica del análisis: Q(t), capacidad, desborde y la lupa de la derivada
// =====================================================================

export class GraficaCola {
  constructor(contenedor) {
    this.resultado = null;
    this.mostrarRecomendado = true;
    this.tRaton = NaN;
    this.mensajeVacio = 'Ajusta los datos para ver la gráfica.';
    this.lienzo = new Lienzo(contenedor, (g, w, h, c) => this.dibujar(g, w, h, c));
    const mover = (ev) => {
      this.tRaton = this.aTiempo(this.lienzo.xDe(ev));
      this.lienzo.redibujar();
    };
    this.lienzo.canvas.addEventListener('pointermove', mover);
    this.lienzo.canvas.addEventListener('pointerdown', mover);
    this.lienzo.canvas.addEventListener('pointerleave', () => {
      this.tRaton = NaN;
      this.lienzo.redibujar();
    });
  }

  static IZQ = 52;
  static DER = 24;
  static ARRIBA = 18;
  static ABAJO = 40;

  setResultado(r) { this.resultado = r; this.lienzo.redibujar(); }

  setMensajeVacio(m) { this.mensajeVacio = m; this.resultado = null; this.lienzo.redibujar(); }

  setMostrarRecomendado(v) { this.mostrarRecomendado = v; this.lienzo.redibujar(); }

  anchoUtil() { return Math.max(1, this.lienzo.ancho - GraficaCola.IZQ - GraficaCola.DER); }

  altoUtil() { return Math.max(1, this.lienzo.alto - GraficaCola.ARRIBA - GraficaCola.ABAJO); }

  aTiempo(px) {
    const { IZQ } = GraficaCola;
    if (!this.resultado || px < IZQ || px > IZQ + this.anchoUtil()) return NaN;
    return (px - IZQ) / this.anchoUtil() * this.resultado.escenario.duracionTurno;
  }

  dibujar(g, w, h, c) {
    const { IZQ, ARRIBA } = GraficaCola;
    if (!this.resultado) {
      g.fillStyle = c.textoSuave;
      g.font = fuente(14);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(this.mensajeVacio, w / 2, h / 2);
      return;
    }
    const r = this.resultado;
    const e = r.escenario;
    const ancho = this.anchoUtil();
    const alto = this.altoUtil();
    const T = e.duracionTurno;
    const x = (t) => IZQ + t / T * ancho;
    const maximo = Math.max(e.capacidadMaxima, r.maximoCola.valor);
    const paso = pasoBonito(maximo * 1.15 / 5);
    const yMax = Math.ceil(maximo * 1.15 / paso) * paso;
    const y = (q) => ARRIBA + alto - q / yMax * alto;
    const recomendado = this.mostrarRecomendado && r.recomendado && r.recomendado.profesionales !== r.actual.profesionales
      ? r.recomendado : null;

    // Cuadrícula
    g.lineWidth = 1;
    g.setLineDash([]);
    g.font = fuente(11);
    g.fillStyle = c.textoSuave;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    for (let q = 0; q <= yMax + 1e-9; q += paso) {
      g.strokeStyle = c.cuadricula;
      linea(g, IZQ, y(q), IZQ + ancho, y(q));
      g.fillText(String(Math.round(q)), IZQ - 8, y(q));
    }
    let salto = T <= 8 ? 1 : (T <= 16 ? 2 : 3);
    while (ancho / (T / salto) < 46) salto++; // que las horas no se encimen en pantallas angostas
    g.textAlign = 'center';
    g.textBaseline = 'top';
    for (let t = 0; t <= T + 1e-9; t += salto) {
      g.strokeStyle = c.cuadricula;
      linea(g, x(t), ARRIBA + alto, x(t), ARRIBA + alto + 4);
      g.fillText(formatoHora(e.horaInicioTurno, t).replace(':00', ''), x(t), ARRIBA + alto + 8);
    }
    g.save();
    g.translate(14, ARRIBA + alto / 2);
    g.rotate(-Math.PI / 2);
    g.textBaseline = 'middle';
    g.fillText('Personas en espera', 0, 0);
    g.restore();

    // Saturación
    g.fillStyle = c.rojoSuave;
    for (const i of r.saturacion) g.fillRect(x(i.inicio), ARRIBA, x(i.fin) - x(i.inicio), alto);

    // Pico de llegadas
    if (e.curvaturaLlegadas !== 0) {
      const px = x(r.picoLlegadas.tiempo);
      g.strokeStyle = c.guia;
      g.lineWidth = 1.2;
      g.setLineDash([3, 4]);
      linea(g, px, ARRIBA + 14, px, ARRIBA + alto);
      g.setLineDash([]);
      g.fillStyle = c.textoSuave;
      g.font = fuenteFuerte(11);
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText('Pico de llegadas', px, ARRIBA);
    }

    // Capacidad
    const yc = y(e.capacidadMaxima);
    g.strokeStyle = c.rojo;
    g.lineWidth = 1.8;
    g.setLineDash([8, 6]);
    linea(g, IZQ, yc, IZQ + ancho, yc);
    g.setLineDash([]);
    g.fillStyle = c.rojo;
    g.font = fuenteFuerte(11);
    g.textAlign = 'right';
    g.textBaseline = 'bottom';
    g.fillText(`Capacidad máxima (${e.capacidadMaxima})`, IZQ + ancho, yc - 4);

    const curva = (modelo, color, grosor) => {
      g.strokeStyle = color;
      g.lineWidth = grosor;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      for (let i = 0; i <= 240; i++) {
        const t = T * i / 240;
        if (i === 0) g.moveTo(x(t), y(modelo.cola(t))); else g.lineTo(x(t), y(modelo.cola(t)));
      }
      g.stroke();
    };
    if (recomendado) curva(recomendado, c.secundario, 2.5);
    curva(r.actual, alfa(c.acento, 0.16), 10);
    curva(r.actual, c.acento, 3);

    // Peor momento
    const max = r.maximoCola;
    const mx = x(max.tiempo);
    const my = y(max.valor);
    g.fillStyle = c.superficie;
    circulo(g, mx, my, 7);
    g.fill();
    g.strokeStyle = c.acento;
    g.lineWidth = 3;
    g.stroke();
    g.font = fuenteFuerte(12);
    g.fillStyle = c.acento;
    const derecha = mx < IZQ + ancho * 0.7;
    g.textAlign = derecha ? 'left' : 'right';
    g.textBaseline = 'bottom';
    g.fillText(`Peor momento: ${formatoHora(e.horaInicioTurno, max.tiempo)}`, derecha ? mx + 10 : mx - 10,
      Math.max(ARRIBA + 14, my - 10));

    if (!Number.isNaN(this.tRaton)) this.dibujarTangente(g, c, x, y, ancho, alto);
  }

  dibujarTangente(g, c, x, y, ancho, alto) {
    const { IZQ, ARRIBA } = GraficaCola;
    const r = this.resultado;
    const m = r.actual;
    const t = this.tRaton;
    const T = r.escenario.duracionTurno;
    const q = m.cola(t);
    const derivada = m.razonCambio(t);
    const tangente = m.tangente(t);
    const px = x(t);
    g.strokeStyle = c.guia;
    g.lineWidth = 1;
    g.setLineDash([2, 3]);
    linea(g, px, ARRIBA, px, ARRIBA + alto);
    g.setLineDash([]);
    const delta = T * 0.12;
    const t1 = Math.max(0, t - delta);
    const t2 = Math.min(T, t + delta);
    g.strokeStyle = c.ambar;
    g.lineWidth = 2.5;
    linea(g, x(t1), y(tangente.valor(t1)), x(t2), y(tangente.valor(t2)));
    const py = y(q);
    g.fillStyle = c.ambar;
    circulo(g, px, py, 5);
    g.fill();
    const lineas = [
      formatoHora(r.escenario.horaInicioTurno, t),
      `En espera: ${uno(q)} personas`,
      `Q'(t) = ${derivada > 0 ? '+' : ''}${uno(derivada)} personas/h`,
      Math.abs(derivada) < 0.05 ? 'Se mantiene estable'
        : (derivada > 0 ? 'La sala se está llenando' : 'La sala se está vaciando'),
    ];
    const cw = 200;
    const ch = 84;
    const cx = px + 14 + cw > IZQ + ancho ? px - 14 - cw : px + 14;
    const cy = Math.min(Math.max(ARRIBA, py - ch - 10), ARRIBA + alto - ch);
    g.fillStyle = c.caja;
    g.strokeStyle = c.cajaBorde;
    g.lineWidth = 1;
    cajaRedondeada(g, cx, cy, cw, ch, 6);
    g.fill();
    g.stroke();
    g.textAlign = 'left';
    g.textBaseline = 'top';
    lineas.forEach((texto, i) => {
      g.font = i === 0 ? fuenteFuerte(13) : fuente(12);
      g.fillStyle = i === 2 ? c.ambar : (i === 0 ? c.texto : c.textoMedio);
      g.fillText(texto, cx + 12, cy + 8 + i * 18);
    });
  }
}

// =====================================================================
// Gráfica de la portada: se dibuja sola de izquierda a derecha
// =====================================================================

export class GraficaPortada {
  constructor(contenedor, resultado) {
    this.r = resultado;
    this.cola = resultado.actual.curva(240);
    this.progreso = 1;
    this.lienzo = new Lienzo(contenedor, (g, w, h, c) => this.dibujar(g, w, h, c));
  }

  animar() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.progreso = 1;
      this.lienzo.redibujar();
      return;
    }
    const inicio = performance.now();
    const duracionMs = 1700;
    // Curva de aceleración parecida a SPLINE(0.4, 0, 0.2, 1)
    const suave = (p) => 1 - (1 - p) ** 3;
    const cuadro = (ahora) => {
      const p = Math.min(1, (ahora - inicio) / duracionMs);
      this.progreso = suave(p);
      this.lienzo.redibujar();
      if (p < 1) requestAnimationFrame(cuadro);
    };
    requestAnimationFrame(cuadro);
  }

  dibujar(g, w, h, c) {
    if (w < 120 || h < 120) return;
    const IZQ = 14; const DER = 14; const ARRIBA = 56; const ABAJO = 30;
    const r = this.r;
    const e = r.escenario;
    const m = r.actual;
    const h0 = e.horaInicioTurno;
    const T = e.duracionTurno;
    const ancho = w - IZQ - DER;
    const alto = h - ARRIBA - ABAJO;
    const x = (t) => IZQ + t / T * ancho;
    const yMax = Math.max(e.capacidadMaxima, r.maximoCola.valor) * 1.18;
    const y = (q) => ARRIBA + alto - q / yMax * alto;
    const tFin = T * this.progreso;

    g.lineWidth = 1;
    g.strokeStyle = c.cuadricula;
    for (let i = 0; i <= 4; i++) linea(g, IZQ, ARRIBA + alto * i / 4, IZQ + ancho, ARRIBA + alto * i / 4);
    g.font = fuente(11);
    g.fillStyle = c.textoSuave;
    g.textBaseline = 'top';
    for (let i = 0; i <= 4; i++) {
      if (ancho < 420 && i % 2 === 1) continue; // en pantallas angostas, solo inicio, mitad y fin
      const t = T * i / 4;
      g.textAlign = i === 0 ? 'left' : (i === 4 ? 'right' : 'center');
      g.fillText(formatoHora(h0, t), x(t), ARRIBA + alto + 10);
    }

    // Llegadas λ(t), tenue y en su propia escala
    const lMax = r.picoLlegadas.valor * 1.25;
    g.strokeStyle = alfa(c.ambar, 0.5);
    g.lineWidth = 1.6;
    g.setLineDash([4, 4]);
    g.beginPath();
    for (let i = 0; i <= 120; i++) {
      const t = T * i / 120;
      const py = ARRIBA + alto - m.llegadas(t) / lMax * alto;
      if (i === 0) g.moveTo(x(t), py); else g.lineTo(x(t), py);
    }
    g.stroke();
    g.setLineDash([]);

    // Capacidad
    const yc = y(e.capacidadMaxima);
    g.strokeStyle = alfa(c.rojo, 0.75);
    g.lineWidth = 1.2;
    g.setLineDash([6, 5]);
    linea(g, IZQ, yc, IZQ + ancho, yc);
    g.setLineDash([]);
    g.fillStyle = c.rojo;
    g.font = fuenteFuerte(11);
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    g.fillText(`Capacidad C = ${e.capacidadMaxima}`, IZQ, yc - 4);

    // Zona desbordada
    g.fillStyle = c.rojoSuave;
    g.beginPath();
    let abierta = false;
    for (const p of this.cola) {
      if (p.tiempo > tFin) break;
      if (!abierta) { g.moveTo(x(p.tiempo), yc); abierta = true; }
      g.lineTo(x(p.tiempo), y(Math.max(p.valor, e.capacidadMaxima)));
    }
    if (abierta) {
      g.lineTo(x(Math.min(tFin, T)), yc);
      g.closePath();
      g.fill();
    }

    // Q(t)
    g.strokeStyle = c.acento;
    g.lineWidth = 2.6;
    g.lineJoin = 'round';
    g.beginPath();
    let primero = true;
    for (const p of this.cola) {
      if (p.tiempo > tFin) break;
      if (primero) { g.moveTo(x(p.tiempo), y(p.valor)); primero = false; } else g.lineTo(x(p.tiempo), y(p.valor));
    }
    g.stroke();

    const etiqueta = (px, py, titulo, detalle, color) => {
      const margen = 95;
      let alineacion = 'center';
      if (px > IZQ + ancho - margen) { alineacion = 'right'; px = IZQ + ancho; }
      else if (px < IZQ + margen) { alineacion = 'left'; px = IZQ; }
      g.textAlign = alineacion;
      g.textBaseline = 'top';
      g.fillStyle = color;
      g.font = fuenteFuerte(12);
      g.fillText(titulo, px, py);
      g.fillStyle = c.textoMedio;
      g.font = fuente(11.5);
      g.fillText(detalle, px, py + 17);
    };

    const tp = r.picoLlegadas.tiempo;
    if (tFin >= tp) {
      const px = x(tp);
      g.strokeStyle = alfa(c.ambar, 0.5);
      g.lineWidth = 1;
      linea(g, px, ARRIBA - 6, px, ARRIBA + alto);
      etiqueta(px, ARRIBA - 40, 'Pico de llegadas',
        `${formatoHora(h0, tp)}  ·  λ = ${Math.round(r.picoLlegadas.valor)}/h`, c.ambar);
    }
    const max = r.maximoCola;
    if (tFin >= max.tiempo) {
      const px = x(max.tiempo);
      const py = y(max.valor);
      g.strokeStyle = alfa(c.texto, 0.6);
      g.lineWidth = 1.4;
      linea(g, px - 46, py, px + 46, py);
      g.fillStyle = c.superficie;
      circulo(g, px, py, 6);
      g.fill();
      g.strokeStyle = c.texto;
      g.lineWidth = 2.4;
      g.stroke();
      etiqueta(px, py - 46, 'Peor momento  ·  Q′(t) = 0',
        `${formatoHora(h0, max.tiempo)}  ·  ${Math.round(max.valor)} personas`, c.texto);
    }
  }
}

// =====================================================================
// Reto: gráfica (llegadas o sala) y sala de espera con sillas
// =====================================================================

export const RETO = { IZQ: 50, DER: 20, ARRIBA: 22, ABAJO: 38 };

/** estado: { escenario, base (ModeloCola), fase, jugada, tActual, prediccion } */
export function dibujarGraficaReto(g, w, h, c, s) {
  const { IZQ, DER, ARRIBA, ABAJO } = RETO;
  const e = s.escenario;
  const ancho = w - IZQ - DER;
  const alto = h - ARRIBA - ABAJO;
  const T = e.duracionTurno;
  const modoLlegadas = s.fase === 'PREDICCION' || s.fase === 'MEDICOS';
  let yMax;
  let etiquetaY;
  if (modoLlegadas) {
    yMax = Math.ceil(e.llegadasPico * 1.25 / 2) * 2;
    etiquetaY = 'Llegadas por hora';
  } else {
    const maxQ = Math.max(e.capacidadMaxima, s.jugada ? s.jugada.maximoCola.valor : 0);
    yMax = Math.ceil(maxQ * 1.2 / 5) * 5;
    etiquetaY = 'Personas en espera';
  }
  const yDe = (v) => ARRIBA + alto - v / yMax * alto;
  g.font = fuente(11);
  g.lineWidth = 1;
  g.setLineDash([]);
  for (let i = 0; i <= 5; i++) {
    const v = yMax * i / 5;
    g.strokeStyle = c.cuadricula;
    linea(g, IZQ, yDe(v), IZQ + ancho, yDe(v));
    g.fillStyle = c.textoSuave;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.fillText(String(Math.round(v)), IZQ - 8, yDe(v));
  }
  g.textAlign = 'center';
  g.textBaseline = 'top';
  let saltoReto = 2;
  while (ancho / (T / saltoReto) < 46) saltoReto++;
  for (let t = 0; t <= T + 1e-9; t += saltoReto) {
    g.fillText(formatoHora(e.horaInicioTurno, t).replace(':00', ''), IZQ + t / T * ancho, ARRIBA + alto + 8);
  }
  g.textAlign = 'left';
  g.textBaseline = 'bottom';
  g.font = fuenteFuerte(12);
  g.fillText(etiquetaY, IZQ, ARRIBA - 6);

  const trazar = (f, hasta, anchoTramo, color) => {
    g.strokeStyle = color;
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i <= 200; i++) {
      const t = hasta * i / 200;
      const px = IZQ + anchoTramo * i / 200;
      if (i === 0) g.moveTo(px, yDe(f(t))); else g.lineTo(px, yDe(f(t)));
    }
    g.stroke();
  };

  if (modoLlegadas) {
    trazar((t) => s.base.llegadas(t), T, ancho, c.ambar);
  } else {
    const pyC = yDe(e.capacidadMaxima);
    g.strokeStyle = c.rojo;
    g.lineWidth = 1.8;
    g.setLineDash([8, 6]);
    linea(g, IZQ, pyC, IZQ + ancho, pyC);
    g.setLineDash([]);
    g.fillStyle = c.rojo;
    g.textAlign = 'right';
    g.fillText(`Capacidad (${e.capacidadMaxima})`, IZQ + ancho, pyC - 4);
    const m = s.jugada.actual;
    const hasta = Math.max(s.tActual, 1e-6);
    trazar((t) => m.cola(t), hasta, ancho * hasta / T, c.acento);
    if (s.fase === 'RESULTADO' || s.fase === 'FINAL') {
      const max = m.maximo();
      const px = IZQ + max.tiempo / T * ancho;
      const py = yDe(max.valor);
      g.strokeStyle = c.ambar;
      g.lineWidth = 2.5;
      linea(g, px - 50, py, px + 50, py);
      g.fillStyle = c.superficie;
      circulo(g, px, py, 7);
      g.fill();
      g.strokeStyle = c.acento;
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = c.acento;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText(`Peor momento: ${formatoHora(e.horaInicioTurno, max.tiempo)} (Q' = 0)`,
        Math.min(Math.max(px, IZQ + 110), IZQ + ancho - 110), py - 12);
    }
  }

  if (!Number.isNaN(s.prediccion)) {
    const px = IZQ + s.prediccion / T * ancho;
    g.strokeStyle = c.morado;
    g.lineWidth = 2;
    g.setLineDash([6, 5]);
    linea(g, px, ARRIBA, px, ARRIBA + alto);
    g.setLineDash([]);
    g.fillStyle = c.morado;
    g.font = fuenteFuerte(12);
    const izquierda = px > IZQ + ancho * 0.7;
    g.textAlign = izquierda ? 'right' : 'left';
    g.textBaseline = 'top';
    g.fillText(' Tu predicción ', px + (izquierda ? -2 : 2), ARRIBA + 4);
  }
  if (s.fase === 'PREDICCION' && Number.isNaN(s.prediccion)) {
    g.fillStyle = c.textoMedio;
    g.font = fuente(13);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Haz clic aquí en la hora que elijas', IZQ + ancho / 2, ARRIBA + alto * 0.85);
  }
}

export function dibujarSala(g, w, h, c, capacidad, personas) {
  const columnas = 6;
  const lado = Math.min(36, (w - 10) / columnas - 8);
  const paso = lado + 8;
  const filas = Math.ceil(capacidad / columnas);
  for (let i = 0; i < capacidad; i++) {
    const x = 5 + (i % columnas) * paso;
    const y = 5 + Math.floor(i / columnas) * paso;
    const ocupada = i < personas;
    g.fillStyle = ocupada ? c.acento : c.silla;
    cajaRedondeada(g, x, y, lado, lado, 5);
    g.fill();
    if (ocupada) {
      g.fillStyle = c.sobreAcento;
      g.beginPath();
      g.ellipse(x + lado * 0.5, y + lado * 0.31, lado * 0.15, lado * 0.15, 0, 0, Math.PI * 2);
      g.fill();
      cajaRedondeada(g, x + lado * 0.24, y + lado * 0.5, lado * 0.52, lado * 0.36, 4);
      g.fill();
    }
  }
  const dePie = Math.max(0, personas - capacidad);
  if (dePie > 0) {
    const y0 = 10 + filas * paso;
    g.fillStyle = c.rojo;
    g.font = fuenteFuerte(12);
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText('De pie en el pasillo:', 5, y0);
    const r = 7;
    for (let i = 0; i < dePie; i++) {
      const x = 5 + (i % 16) * (r * 2 + 3);
      const y = y0 + 20 + Math.floor(i / 16) * (r * 2 + 3);
      if (y + r * 2 > h) break;
      circulo(g, x + r, y + r, r);
      g.fill();
    }
  }
}
