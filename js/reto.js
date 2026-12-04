// Reglas del juego "Jefe de urgencias" (com.medset.reto.JuegoReto).
import { analizar, conProfesionales, escenario, ESCENARIOS } from './modelo.js';

export const RONDAS = [
  { titulo: 'Ronda 1 · Mañana en la clínica',
    historia: 'Abres a las 6:00 a. m. La gente empieza a llegar más rápido hacia las 11:00 a. m.',
    escenario: escenario(3, 1, 10, 5, 3, 2, 20, 10, 6) },
  { titulo: 'Ronda 2 · Tarde congestionada',
    historia: 'Turno de mediodía a medianoche. Al final de la tarde llega mucha gente.',
    escenario: ESCENARIOS[0].escenario },
  { titulo: 'Ronda 3 · Brote de dengue',
    historia: 'Hay un brote en la ciudad: la sala ya tiene 8 personas a las 8:00 a. m.',
    escenario: escenario(8, 4, 16, 5, 5, 2, 30, 10, 8) },
];

export const PUNTOS_POR_PARTE = 100;
export const PUNTAJE_MAXIMO = RONDAS.length * 2 * PUNTOS_POR_PARTE;

export class JuegoReto {
  constructor() {
    this.indice = 0;
    this.puntaje = 0;
  }

  rondaActual() { return RONDAS[this.indice]; }

  numeroRonda() { return this.indice + 1; }

  esUltimaRonda() { return this.indice === RONDAS.length - 1; }

  analisisInicial() { return analizar(this.rondaActual().escenario); }

  analisisCon(medicos) { return analizar(conProfesionales(this.rondaActual().escenario, medicos)); }

  medicosMinimos() { return this.analisisInicial().profesionalesMinimos ?? 1; }

  /** 100 puntos si acierta la hora del peor momento; se pierden 30 por cada hora de error. */
  puntosPrediccion(horaElegida) {
    const error = Math.abs(horaElegida - this.analisisInicial().maximoCola.tiempo);
    return Math.max(0, Math.floor(PUNTOS_POR_PARTE - 30 * error + 0.5));
  }

  /** 100 con el mínimo exacto; 0 si la sala colapsa; −35 por cada médico de más (mínimo 20). */
  puntosMedicos(medicos) {
    const minimo = this.medicosMinimos();
    if (medicos < minimo) return 0;
    return Math.max(20, PUNTOS_POR_PARTE - 35 * (medicos - minimo));
  }

  sumar(p) { this.puntaje += p; }

  siguiente() {
    if (this.esUltimaRonda()) return false;
    this.indice++;
    return true;
  }

  reiniciar() {
    this.indice = 0;
    this.puntaje = 0;
  }

  estrellas() {
    const p = this.puntaje / PUNTAJE_MAXIMO;
    return p >= 0.8 ? 3 : (p >= 0.5 ? 2 : 1);
  }
}
