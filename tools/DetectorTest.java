import fr.pianopasapas.*;
import java.io.*; import java.nio.*; import java.nio.file.*; import java.util.*;
/** java DetectorTest dossier : lit *.f32 + *.txt (debut;midi attendu), écrit *.out (mode;t;midi;conf) */
public class DetectorTest {
  public static void main(String[] a) throws Exception {
    File[] fs = new File(a[0]).listFiles((d,n)->n.endsWith(".f32")); Arrays.sort(fs);
    long ns=0; double secs=0;
    for (File f: fs) {
      String base=f.getPath().replace(".f32","");
      byte[] b=Files.readAllBytes(f.toPath()); FloatBuffer fb=ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer();
      float[] x=new float[fb.remaining()]; fb.get(x);
      List<double[]> ev=new ArrayList<>();
      for (String l: Files.readAllLines(Paths.get(base+".txt"))) { String[] p=l.split(";"); ev.add(new double[]{Double.parseDouble(p[0]),Double.parseDouble(p[1])}); }
      try(PrintWriter o=new PrintWriter(base+".out")) {
        for (int mode=0; mode<3; mode++) {
          NoteDetector d=new NoteDetector(); int p=0; boolean[] asked=new boolean[ev.size()]; long t0=System.nanoTime();
          int k=0; List<double[]> gr=new ArrayList<>(ev); gr.sort(Comparator.comparingDouble(v->v[0])); Set<Integer> need=new HashSet<>(); int upTo=0; double cur=0;
          while (p<x.length) {
            double t=p/(double)NoteDetector.RATE;
            if (mode==1) { int[] e=ev.stream().filter(v->v[0]>t-0.4&&v[0]<t+0.25).mapToInt(v->(int)v[1]).toArray(); d.setExpected(e);
              for (int q=0;q<asked.length;q++) if (!asked[q] && t>=ev.get(q)[0]+0.42) { asked[q]=true; o.printf(Locale.US,"3;%.4f;%d;%d;0%n",ev.get(q)[0],(int)ev.get(q)[1],d.heard((int)ev.get(q)[1])?1:0); } }
            if (mode==2) { if (!need.isEmpty() && (t>cur+.5 || upTo<gr.size() && t>gr.get(upTo)[0])) need.clear(); if (need.isEmpty() && upTo<gr.size()) { double g0=gr.get(upTo)[0]; cur=g0; while (upTo<gr.size() && gr.get(upTo)[0]-g0<.03) need.add((int)gr.get(upTo++)[1]); d.setExpected(need.stream().mapToInt(v->v).toArray()); } }
            p+=d.feed(x,p,x.length-p);
            for (int i=0;i<d.outCount;i++) if (mode==2) { boolean w=need.remove((Integer)d.outNote[i]); o.printf(Locale.US,"2;%.4f;%d;%.3f;%.4f%n",p/(double)NoteDetector.RATE-d.outAgeMs[i]/1000.0,d.outNote[i],w?1.0:0.0,p/(double)NoteDetector.RATE); if (w) d.setExpected(need.stream().mapToInt(v->v).toArray()); } else o.printf(Locale.US,"%d;%.4f;%d;%.3f;%.4f%n",mode,p/(double)NoteDetector.RATE-d.outAgeMs[i]/1000.0,d.outNote[i],d.outConf[i],p/(double)NoteDetector.RATE);
          }
          ns+=System.nanoTime()-t0; secs+=x.length/(double)NoteDetector.RATE;
        }
      }
    }
    System.out.printf(Locale.US,"calcul : %.1f %% du temps reel%n", ns/1e9/secs*100);
  }
}
