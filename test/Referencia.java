import com.medset.capacidad.*;
import com.medset.triage.*;
import com.medset.reto.*;
import java.util.*;
public class Referencia {
  static void imprimir(String id, EscenarioUrgencias e) {
    ResultadoCapacidad r = new AnalizadorCapacidad().analizar(e);
    StringBuilder s = new StringBuilder(id);
    s.append("|max=").append(String.format(Locale.ROOT,"%.6f@%.6f", r.maximoCola().valor(), r.maximoCola().tiempo()));
    s.append("|pico=").append(String.format(Locale.ROOT,"%.6f@%.6f", r.picoLlegadas().valor(), r.picoLlegadas().tiempo()));
    for (Intervalo i : r.saturacion()) s.append(String.format(Locale.ROOT,"|sat=%.6f-%.6f", i.inicio(), i.fin()));
    s.append("|min=").append(r.profesionalesMinimos().isPresent()? r.profesionalesMinimos().getAsInt() : -1);
    s.append("|estado=").append(r.estado().name());
    s.append("|espera=").append(String.format(Locale.ROOT,"%.6f", r.esperaMaximaHoras()));
    for (int i = 0; i <= 12; i++) { double t = e.duracionTurno()*i/12; s.append(String.format(Locale.ROOT,"|q%d=%.6f,%.6f", i, r.actual().cola(t), r.actual().razonCambio(t))); }
    System.out.println(s);
    for (ExplicacionCalculo.Paso p : ExplicacionCalculo.generar(r)) System.out.println(id + "#" + p.tema() + "#" + p.titulo() + "#" + p.desarrollo().replace("\n","\\n"));
  }
  public static void main(String[] a) {
    for (EscenarioPredefinido p : EscenarioPredefinido.values()) imprimir(p.name(), p.escenario());
    for (int i = 0; i < JuegoReto.RONDAS.size(); i++) imprimir("RONDA"+i, JuegoReto.RONDAS.get(i).escenario());
    int[][] extra = {{0,1,8,6},{30,2,20,8},{5,4,15,7}};
    for (int[] x : extra) for (int n = 1; n <= 9; n += 2) imprimir("X"+x[0]+"_"+x[2]+"_"+n, new EscenarioUrgencias(x[0], x[1], x[2], x[3], n, 2, 25, 12, 7));
    MotorTriage m = new MotorTriage();
    List<String> u = new ArrayList<>(CatalogoClinico.UNIVERSO);
    Random rnd = new Random(7);
    for (int i = 0; i < 300; i++) { Set<String> p = new LinkedHashSet<>(); int k = 1 + rnd.nextInt(5); while (p.size() < k) p.add(u.get(rnd.nextInt(u.size())));
      System.out.println("T|" + String.join(",", p) + "|" + m.nivelDeUrgencia(p) + "|" + m.clasificar(p).get(0).enfermedad().nombre() + "|" + m.explicarUrgencia(p)); }
    JuegoReto j = new JuegoReto();
    for (int r = 0; r < 3; r++) { StringBuilder s = new StringBuilder("J"+r); for (double h = 0; h <= 10; h += 0.7) s.append("|").append(j.puntosPrediccion(h)); for (int n = 1; n < 10; n++) s.append("|m").append(j.puntosMedicos(n)); System.out.println(s); j.siguiente(); }
    for (double h = 0; h < 30; h += 0.37) System.out.println("R|" + Reloj.formato(7, h % 24) + "|" + Reloj.duracion(h));
  }
}
