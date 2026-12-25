"""Mesure la reconnaissance : python test_detector.py [-v]"""
import sys, io, os, glob, shutil, subprocess, random, numpy as np
from dls_piano import Piano, render, SR
sys.stdout.reconfigure(encoding='utf-8'); D = 'tmp_det'; shutil.rmtree(D, ignore_errors=True); os.makedirs(D)
P = Piano(); R = random.Random(7); truth = {}
def add(name, ev, expected=None, **kw):
    x = render(P, ev, **kw); k = 2**(kw.get('cents', 0)/1200); ev = [(t/k, d, m, v) for t, d, m, v in ev]; x.astype('<f4').tofile(f'{D}/{name}.f32')
    exp = expected or [(t, m) for t, d, m, v in ev]
    open(f'{D}/{name}.txt', 'w').write('\n'.join(f'{t};{m}' for t, m in exp))
    truth[name] = (sorted((t, m) for t, d, m, v in ev), exp if expected else None)
def seq(notes, step, dur=None, vel=.7, t0=.6):
    ev = []; t = t0
    for n in notes:
        for m in (n if isinstance(n, (list, tuple)) else [n]):
            if m: ev.append((t, dur or step*.95, m, vel*R.uniform(.7, 1.2)))
        t += step
    return ev
CMAJ = [0, 2, 4, 5, 7, 9, 11]
diat = lambda lo, hi: [m for m in range(lo, hi) if m % 12 in CMAJ]
def melody(n, lo=60, hi=80):
    d = diat(lo, hi); i = len(d)//2; o = []
    for _ in range(n): i = max(0, min(len(d)-1, i+R.choice([-2, -1, -1, 1, 1, 2, 3, -3]))); o.append(d[i])
    return o
add('01_chromatique', seq(range(36, 97), .45))
add('02_repetees', seq([m for m in (60, 64, 67, 72, 48) for _ in range(6)], .35))
add('03_melodie', seq(melody(40), .4))
add('04_melodie_rapide', seq(melody(50), .16))
add('05_melodie_bruit', seq(melody(40), .35), noise=.012, reverb=.35)
ch = [[60, 64, 67], [59, 62, 67], [60, 65, 69], [57, 60, 64], [55, 59, 62], [60, 64, 67, 72], [62, 65, 69], [52, 56, 59]]
add('06_accords', seq(ch*2, .9), reverb=.25)
two = seq(melody(32, 64, 84), .4)+seq([[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48]]*2, 1.6, vel=.5)
add('07_deux_mains', two, reverb=.25)
arp = seq([48, 55, 52, 55, 43, 50, 47, 50, 45, 52, 48, 52, 41, 48, 45, 48]*2, .25, vel=.5)+seq(melody(16, 67, 84), .5)
add('08_arpeges', arp, reverb=.25, noise=.005)
add('09_octaves', seq([[60, 72], [62, 74], [48, 60], [55, 67], [64, 76]]*2, .7))
add('09b_niveau_bas', seq(melody(30), .45), gain=.04, noise=.001)
add('10_desaccorde', seq(melody(40), .4), cents=18, reverb=.2)
add('11_faible', [(t, d, m, v) for t, d, m, v in seq(melody(30), .45)], noise=.03)
# mauvaises touches : l'appli attend autre chose que ce qui est joué
pl = melody(80, 55, 84); wrong = [m+R.choice([-7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7]) for m in pl]
ev = seq(pl, .5); add('12_fausses', ev, [(e[0], w) for e, w in zip(ev, wrong)], reverb=.2)
x = np.random.default_rng(3).standard_normal(SR*20)
b = np.cumsum(x); b -= np.convolve(b, np.ones(200)/200, 'same'); (0.02*b/np.std(b)).astype('<f4').tofile(f'{D}/13_silence_bruit.f32')
open(f'{D}/13_silence_bruit.txt', 'w').write('\n'.join(f'{t};{60+t}' for t in range(1, 19))); truth['13_silence_bruit'] = ([], [(t, 60+t) for t in range(1, 19)])
src = '../android/src/fr/pianopasapas/'
subprocess.run(['javac', '-d', 'tmp_cls', src+'Fft.java', src+'NoteDetector.java', 'DetectorTest.java'], check=True)
subprocess.run(['java', '-cp', 'tmp_cls', 'DetectorTest', D], check=True)
print(f"{'':20}{'LIBRE rappel préc.':>22}{'GUIDÉ rappel préc.':>22}  retard médian décision")
tot = {}
for name, (tr, exp) in truth.items():
    out = [l.split(';') for l in open(f'{D}/{name}.out').read().split()]
    line = f'{name:20}'
    for mode in '01':
        det = [(float(t), int(m), float(td)) for mo, t, m, c, td in out if mo == mode]; used = set(); hit = 0; off = []; dl = []; miss = []
        for t, m in tr:
            k = [i for i, d in enumerate(det) if i not in used and d[1] == m and -.12 < d[0]-t < .25]
            if k: used.add(k[0]); hit += 1; off.append(det[k[0]][0]-t); dl.append(det[k[0]][2]-t)
            else: miss.append((round(t, 2), m))
        fp = [d for i, d in enumerate(det) if i not in used]
        line += f'{100*hit/max(1,len(tr)):12.0f}%{100*hit/max(1,len(det)):8.0f}%'
        if mode == '1':
            if exp: line += f'  attendues acceptées à tort : {sum(any(d[1]==m and -.1<d[0]-t<.35 for d in det) for t,m in exp)}/{len(exp)}'
            elif off: line += f'  {1000*np.median(off):4.0f} ms  {1000*np.median(dl):4.0f} ms'
        if '-v' in sys.argv: line += f'\n   ratées {miss[:14]}\n   en trop {[(round(d[0],2),d[1]) for d in fp][:14]}\n'
    if exp is None or not tr:
        w = [(float(t), int(m), float(td)) for mo, t, m, c, td in out if mo == '2' and float(c) > 0]; early = [d for d in w if not any(m == d[1] and -.1 < d[0]-t < .6 for t, m in tr)]
        if tr: line += f'   ATTENTE validées {len(w)}/{len(tr)}, sans avoir été jouées {len(early)}'
    print(line)
