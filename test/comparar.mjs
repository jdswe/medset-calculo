const W = process.argv[2];
const M = await import(W + '/js/modelo.js');
const T = await import(W + '/js/triage.js');
const J = await import(W + '/js/reto.js');
const f6 = (x) => x.toFixed(6);
const out = [];
function imprimir(id, e) {
  const r = M.analizar(e);
  let s = id + `|max=${f6(r.maximoCola.valor)}@${f6(r.maximoCola.tiempo)}|pico=${f6(r.picoLlegadas.valor)}@${f6(r.picoLlegadas.tiempo)}`;
  for (const i of r.saturacion) s += `|sat=${f6(i.inicio)}-${f6(i.fin)}`;
  s += `|min=${r.profesionalesMinimos ?? -1}|estado=${r.estado}|espera=${f6(r.esperaMaximaHoras)}`;
  for (let i = 0; i <= 12; i++) { const t = e.duracionTurno * i / 12; s += `|q${i}=${f6(r.actual.cola(t))},${f6(r.actual.razonCambio(t))}`; }
  out.push(s);
  for (const p of M.explicacion(r)) out.push(`${id}#${p.tema}#${p.titulo}#${p.desarrollo.replaceAll('\n', '\\n')}`);
}
const ids = ['TARDE_CONGESTIONADA', 'DIA_TRANQUILO', 'TEMPORADA_DENGUE', 'MODELO_LINEAL'];
M.ESCENARIOS.forEach((p, i) => imprimir(ids[i], p.escenario));
J.RONDAS.forEach((r, i) => imprimir('RONDA' + i, r.escenario));
for (const x of [[0,1,8,6],[30,2,20,8],[5,4,15,7]]) for (let n = 1; n <= 9; n += 2) imprimir(`X${x[0]}_${x[2]}_${n}`, M.escenario(x[0], x[1], x[2], x[3], n, 2, 25, 12, 7));
// Random de Java (LCG) para generar los mismos pacientes
let seed = (7n ^ 0x5DEECE66Dn) & ((1n << 48n) - 1n);
function next(bits) { seed = (seed * 0x5DEECE66Dn + 0xBn) & ((1n << 48n) - 1n); return Number(BigInt.asIntN(32, seed >> BigInt(48 - bits))); }
function nextInt(bound) { if ((bound & -bound) === bound) return Number((BigInt(bound) * BigInt(next(31))) >> 31n); let bits, val; do { bits = next(31); val = bits % bound; } while (bits - val + (bound - 1) < 0 || bits - val + (bound-1) > 2147483647); return val; }
for (let i = 0; i < 300; i++) { const p = new Set(); const k = 1 + nextInt(5); while (p.size < k) p.add(T.UNIVERSO[nextInt(T.UNIVERSO.length)]);
  out.push(`T|${[...p].join(',')}|${T.nivelDeUrgencia(p)}|${T.clasificar(p)[0].enfermedad.nombre}|${T.explicarUrgencia(p)}`); }
const j = new J.JuegoReto();
for (let r = 0; r < 3; r++) { let s = 'J' + r; for (let h = 0; h <= 10; h += 0.7) s += '|' + j.puntosPrediccion(h); for (let n = 1; n < 10; n++) s += '|m' + j.puntosMedicos(n); out.push(s); j.siguiente(); }
for (let h = 0; h < 30; h += 0.37) out.push(`R|${M.formatoHora(7, h % 24)}|${M.duracion(h)}`);
console.log(out.join('\n'));
