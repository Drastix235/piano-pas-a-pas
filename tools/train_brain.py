"""Entraîne l'IA de niveau (GRU + petite couche) sur les pianistes simulés, puis écrit js/weights.js.
python train_brain.py valid.bin secondes train1.bin [train2.bin ...]      (numpy seul, rétropropagation écrite à la main)"""
import sys, time, base64, json, numpy as np
sys.stdout.reconfigure(encoding='utf-8')
NX, NC, T, H, J = 17, 10, 40, 24, 24; W = NX + 2*(NC+3); f = np.float32
def load(p): a = np.fromfile(p, f).reshape(-1, T*W+1); return a[:, :1], a[:, 1:].reshape(-1, T, W)
va = load(sys.argv[1]); limit = float(sys.argv[2]); tr = [load(p) for p in sys.argv[3:]]; tr = tuple(np.concatenate(x) for x in zip(*tr))
R = np.random.default_rng(0); g = lambda n, m, s=1.: (R.standard_normal((n, m))*s/np.sqrt(m)).astype(f)
P = {'I': g(H, 1), 'i': np.zeros(H, f), 'Z': g(H, NX+H), 'z': np.full(H, -1.5, f), 'R': g(H, NX+H), 'r': np.ones(H, f), 'C': g(H, NX+H), 'c': np.zeros(H, f), 'Q': g(J, H+NC), 'q': np.zeros(J, f), 'O': g(3, J, .3), 'o': np.zeros(3, f)}
sg = lambda x: 1/(1+np.exp(-x))
def run(P, s0, D, grad=True):
    B = len(D); h = np.tanh(s0@P['I'].T+P['i']); h0 = h; mem = []; loss = np.zeros((T, 2)); err = np.zeros((T, 2)); n = B*T*2
    for t in range(T):
        d = D[:, t]; qs = []
        for k in (0, 1):
            o = NX+k*(NC+3); u = np.concatenate([h, d[:, o:o+NC]], 1); j = np.tanh(u@P['Q'].T+P['q']); y = j@P['O'].T+P['o']; df = d[:, o+NC]*100; sp = d[:, o+NC+1]; a = d[:, o+NC+2]
            m = 50+50*y[:, 0]; th = np.tanh(y[:, 1]); S = 7*np.exp(.6*th); v = sg(y[:, 2]); e = df*(1-v+v*sp); l = (m-e)/S+1.4; p = sg(l)
            loss[t, k] = np.mean(np.logaddexp(0, l)-a*l); err[t, k] = np.mean(np.abs(p-a))
            if grad: b = (p-a)/n; qs.append((u, j, np.stack([b*50/S, -b*(m-e)/S*.6*(1-th*th), -b*df*(sp-1)/S*v*(1-v)], 1)))
        x = d[:, :NX]; xh = np.concatenate([x, h], 1); z = sg(xh@P['Z'].T+P['z']); r = sg(xh@P['R'].T+P['r']); xr = np.concatenate([x, h*r], 1); c = np.tanh(xr@P['C'].T+P['c']); mem.append((h, xh, z, r, xr, c, qs)); h = h+z*(c-h)
    if not grad: return loss, err
    G = {k: np.zeros_like(v) for k, v in P.items()}; dh = np.zeros_like(h)
    for t in range(T-1, -1, -1):
        h, xh, z, r, xr, c, qs = mem[t]; dz = dh*(c-h)*z*(1-z); dc = dh*z*(1-c*c); dn = dh*(1-z); bx = dc@P['C']; dn = dn+bx[:, NX:]*r; dr = bx[:, NX:]*h*r*(1-r)
        G['Z'] += dz.T@xh; G['z'] += dz.sum(0); G['R'] += dr.T@xh; G['r'] += dr.sum(0); G['C'] += dc.T@xr; G['c'] += dc.sum(0); dn += (dz@P['Z'])[:, NX:]+(dr@P['R'])[:, NX:]
        for u, j, dy in qs: G['O'] += dy.T@j; G['o'] += dy.sum(0); dj = dy@P['O']*(1-j*j); G['Q'] += dj.T@u; G['q'] += dj.sum(0); dn += (dj@P['Q'])[:, :H]
        dh = dn
    di = dh*(1-h0*h0); G['I'] += di.T@s0; G['i'] += di.sum(0); return loss, err, G
# contrôle du gradient
P6 = {k: v.astype('f8') for k, v in P.items()}; s, D = tr[0][:4].astype('f8'), tr[1][:4].astype('f8'); G = run(P6, s, D)[2]
for k in P6:
    ix = tuple(R.integers(0, n) for n in P6[k].shape); o = P6[k][ix]; v = []
    for e in (1e-5, -1e-5): P6[k][ix] = o+e; v.append(run(P6, s, D, False)[0].mean())
    P6[k][ix] = o; num = (v[0]-v[1])/2e-5; assert abs(num-G[k][ix]) < 1e-5*max(1e-3, abs(num))+1e-8, (k, num, G[k][ix])
print('gradient vérifié')
m = {k: 0*v for k, v in P.items()}; v2 = {k: 0*v for k, v in P.items()}; it = 0; t0 = time.time(); best = (9, None); bs = 200; ep = 0
while time.time()-t0 < limit:
    o = R.permutation(len(tr[0]))
    for b in range(0, len(o)-bs+1, bs):
        G = run(P, tr[0][o[b:b+bs]], tr[1][o[b:b+bs]])[2]; it += 1; nm = np.sqrt(sum((x**2).sum() for x in G.values())); c = min(1, 1/nm); lr = 4e-3*min(1, it/100)*max(.03, .5+.5*np.cos(np.pi*min(1, (time.time()-t0)/limit)))
        for k in P: q = G[k]*c; m[k] = .9*m[k]+.1*q; v2[k] = .999*v2[k]+.001*q*q; P[k] -= (lr*(m[k]/(1-.9**it))/(np.sqrt(v2[k]/(1-.999**it))+1e-8)).astype(f)
    ep += 1; l, e = run(P, *va, False)
    if l.mean() < best[0]: best = (l.mean(), {k: x.copy() for k, x in P.items()})
    if ep % 3 == 1: print(f'{ep:3} {time.time()-t0:4.0f}s perte {l.mean():.4f}, écart moyen {100*e[:, 1].mean():.1f} points, après 10 passages {100*e[10:, 1].mean():.1f}', flush=True)
P = best[1]; t = []; raw = b''
for k, x in P.items(): s = float(np.abs(x).max()/32767); raw += np.round(x/s).astype('<i2').tobytes(); t.append([k, int(x.size), s])
open('../android/assets/web/js/weights.js', 'w', encoding='utf-8', newline='\n').write("'use strict';\n/* Poids de l'IA de niveau, écrits par tools/train_brain.py. */\nconst BRAIN="+json.dumps({'H': H, 'J': J, 't': t, 'w': base64.b64encode(raw).decode()}, separators=(',', ':'))+';\n'); print('époques', ep, 'meilleure perte', best[0])
