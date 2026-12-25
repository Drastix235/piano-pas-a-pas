"""Rend un petit morceau avec le piano échantillonné de Windows (gm.dls), pour tester le micro sur PC.
Le résultat ne sert qu'aux tests locaux : rien de gm.dls n'est mis dans l'appli."""
import struct, numpy as np
SR = 22050

def chunks(b, p, end):
    while p + 8 <= end:
        cid, n = b[p:p+4], struct.unpack_from('<I', b, p+4)[0]
        yield cid, p+8, n
        p += 8 + n + (n & 1)

class Piano:
    def __init__(self, path=r'C:\Windows\System32\drivers\gm.dls', patch=0):
        b = self.b = open(path, 'rb').read()
        self.cache = {}
        top = {}
        for cid, p, n in chunks(b, 12, len(b)):
            key = b[p:p+4] if cid == b'LIST' else cid
            top[key] = (p, n)
        p, n = top[b'ptbl']
        cb, cnt = struct.unpack_from('<II', b, p)
        cues = struct.unpack_from('<%dI' % cnt, b, p + cb)
        wv = top[b'wvpl'][0] + 4
        self.regions = []
        lp, ln = top[b'lins']
        for cid, p, n in chunks(b, lp+4, lp+ln):
            sub = {(b[q:q+4] if c == b'LIST' else c): (q, m) for c, q, m in chunks(b, p+4, p+n)}
            _, bank, prog = struct.unpack_from('<III', b, sub[b'insh'][0])
            if prog != patch or bank != 0: continue
            q, m = sub[b'lrgn']
            for c, r, k in chunks(b, q+4, q+m):
                s = {cc: (a, z) for cc, a, z in chunks(b, r+4, r+k)}
                lo, hi = struct.unpack_from('<HH', b, s[b'rgnh'][0])
                idx = struct.unpack_from('<HHII', b, s[b'wlnk'][0])[3]
                self.regions.append((lo, hi, self.wave(wv + cues[idx]), self.wsmp(s.get(b'wsmp'))))
            break
    def wsmp(self, c):
        if not c: return None
        _, unity, fine, gain, _, loops = struct.unpack_from('<IHhiII', self.b, c[0])
        lp = struct.unpack_from('<IIII', self.b, c[0]+20)[2:] if loops else None
        return unity, fine, lp
    def wave(self, p):
        n = struct.unpack_from('<I', self.b, p+4)[0]
        s = {c: (q, m) for c, q, m in chunks(self.b, p+12, p+8+n)}
        rate, = struct.unpack_from('<I', self.b, s[b'fmt '][0]+4)
        bits, = struct.unpack_from('<H', self.b, s[b'fmt '][0]+14)
        q, m = s[b'data']
        d = np.frombuffer(self.b[q:q+m], '<i2').astype(np.float32)/32768 if bits == 16 else (np.frombuffer(self.b[q:q+m], np.uint8).astype(np.float32)-128)/128
        return d, rate, self.wsmp(s.get(b'wsmp'))
    def note(self, midi, dur, vel=0.7):
        for lo, hi, (d, rate, ws), rs in self.regions:
            if lo <= midi <= hi: break
        unity, fine, loop = rs or ws
        ratio = 2**((midi-unity+fine/100)/12)*rate/SR
        n = int((dur+0.25)*SR)
        pos = np.arange(n)*ratio
        if loop:
            a, l = loop
            pos = np.where(pos >= a+l, a+(pos-a) % l, pos)
        d2 = np.append(d, [0, 0])
        pos = np.minimum(pos, len(d))
        i = pos.astype(int); f = pos-i
        s = d2[i]*(1-f)+d2[np.minimum(i+1, len(d)+1)]*f
        t = np.arange(n)/SR
        s = s*np.exp(-t*(0.5+2**((midi-60)/12)*0.7))
        rel = np.clip((dur+0.12-t)/0.12, 0, 1)
        return (s*rel*vel).astype(np.float32)

def render(piano, events, tail=1.0, noise=0.0, reverb=0.0, phone=True, seed=1, cents=0, gain=1):
    """events : [(debut_s, duree_s, midi, velocite)]"""
    from scipy.signal import butter, lfilter, fftconvolve
    end = max(t+d for t, d, m, v in events)+tail
    out = np.zeros(int(end*SR)+SR, np.float32)
    for t, d, m, v in events:
        s = piano.note(m, d, v); i = int(t*SR); out[i:i+len(s)] += s
    rng = np.random.default_rng(seed)
    if cents: 
        r = 2**(cents/1200); idx = np.arange(0, len(out)-1, r); out = np.interp(idx, np.arange(len(out)), out).astype(np.float32)
    if reverb:
        n = int(SR*0.5); ir = rng.standard_normal(n)*np.exp(-np.arange(n)/SR*9); ir /= np.sqrt((ir**2).sum())
        out = out+reverb*fftconvolve(out, ir)[:len(out)].astype(np.float32)
    if phone:
        b, a = butter(2, 130/(SR/2), 'high'); out = lfilter(b, a, out).astype(np.float32)
    out *= 0.25/np.abs(out).max()
    out *= gain
    if noise:
        w = rng.standard_normal(len(out)); b, a = butter(1, 900/(SR/2)); w = lfilter(b, a, w); out = out+noise*w/np.sqrt((w**2).mean())
    return out.astype(np.float32)
