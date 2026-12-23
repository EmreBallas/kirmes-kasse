#!/usr/bin/env python3
"""Schneidet die gerenderten Einstellungen zum fertigen Film.
  compose.py film lang|kurz [--shots DIR] [--out DIR]   Film mit Text und Ton (Master + WhatsApp)
  compose.py text lang|kurz [--shots DIR] [--out DIR]   nur Standbilder mit Text zur Kontrolle"""
import argparse, json, os, re, subprocess, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); W, H, FPS, X = 1080, 1920, 30, 0.5
F = lambda n, s: ImageFont.truetype(os.path.join(ROOT, 'fonts', n + '.ttf'), s)
CREAM, GOLD, SOFT = (255, 247, 232, 255), (240, 199, 124, 255), (240, 231, 212, 225)
TOP = 236                                     # oberhalb liegt die Leiste von WhatsApp Status und Reels
up = lambda t: t.replace('i', 'İ').upper()    # tuerkische Grossschreibung
fix = lambda t: t.replace("'", '’')

def tracked(d, x, y, text, font, fill, tr, center=True):
    w = sum(d.textlength(c, font=font) for c in text) + tr * (len(text) - 1); cx = x - w / 2 if center else x
    for c in text: d.text((cx, y), c, font=font, fill=fill); cx += d.textlength(c, font=font) + tr
def scrim(h0, h1, a, bottom=False):
    y = np.arange(H, dtype=np.float32); p = np.clip((y - h0) / (h1 - h0), 0, 1); p = p * p * (3 - 2 * p); p = p if bottom else 1 - p
    al = Image.fromarray((np.repeat(p[:, None], W, 1) * a * 255).astype(np.uint8)); im = Image.new('RGBA', (W, H), (6, 7, 18, 0)); im.putalpha(al); return im
def with_shadow(layer, r=9, k=.85):
    a = layer.split()[3].filter(ImageFilter.GaussianBlur(r)).point(lambda v: min(255, int(v * k * 1.5))); sh = Image.new('RGBA', (W, H), (4, 5, 14, 0)); sh.putalpha(a); out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); out.alpha_composite(sh, (0, 3)); out.alpha_composite(layer); return out
def size_for(texts, name, maxw, start):
    d = ImageDraw.Draw(Image.new('L', (8, 8))); s = start
    while s > 40 and max(d.textlength(l, font=F(name, s)) for t in texts for l in t.split('\n')) > maxw: s -= 1
    return s
def caption(c, size):
    big = c['id'] in ('hook', 'yours', 'yours2'); s = round(size * 1.16) if big and all(len(l) < 19 for l in c['tr'].split('\n')) else size; f = F('Fraunces-600', s); L = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(L); y = TOP
    if c['kicker']: k = c['kicker'] if c['kicker'].isupper() else c['kicker']; tracked(d, W / 2, y, k, F('Figtree-600', 36), GOLD, 5 if k.isupper() else 1.5); y += 78
    for l in fix(c['tr']).split('\n'): d.text((W / 2, y), l, font=f, fill=CREAM, anchor='ma'); y += round(s * 1.20)
    return with_shadow(L), scrim(TOP - 40, y + 330, .60 if c.get('shot') not in ('rows', 'glide', 'lamps', 'dua') else .34)
def card(c, det, size):
    L = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(L); f = F('Fraunces-600', size); y = TOP; tracked(d, W / 2, y, 'MİRAÇ KANDİLİ · 4 OCAK · ÇAD', F('Figtree-600', 34), GOLD, 4); y += 74
    for l in fix(c['tr']).split('\n'): d.text((W / 2, y), l, font=f, fill=CREAM, anchor='ma'); y += round(size * 1.2)
    y += 34
    for l in fix(det['satz']).split('\n'): d.text((W / 2, y), l, font=F('Figtree-500', 44), fill=CREAM, anchor='ma'); y += 60
    y += 40; x0, x1 = 66, W - 66; ph = 420; navy = (18, 26, 58, 255); pan = Image.new('RGBA', (W, H), (0, 0, 0, 0)); pd = ImageDraw.Draw(pan)
    pd.rounded_rectangle([x0, y, x1, y + ph], 34, fill=(253, 244, 224, 255)); pd.rounded_rectangle([x0 + 14, y + 14, x1 - 14, y + ph - 14], 24, outline=(196, 146, 66, 255), width=3)
    pd.text((W / 2, y + 44), det['name'], font=F('Fraunces-600', 66), fill=navy, anchor='ma'); pd.text((W / 2, y + 132), fix(det['rolle']), font=F('Figtree-500', 38), fill=(92, 70, 40, 255), anchor='ma')
    pd.line([W / 2 - 150, y + 200, W / 2 + 150, y + 200], fill=(196, 146, 66, 255), width=3); s = 96
    while pd.textlength(det['nummer'], font=F('Figtree-700', s)) > x1 - x0 - 90: s -= 1
    pd.text((W / 2, y + 266), det['nummer'], font=F('Figtree-700', s), fill=navy, anchor='mm'); pd.text((W / 2, y + 330), det['wege'], font=F('Figtree-600', 36), fill=(92, 70, 40, 255), anchor='ma')
    if c.get('unter_karte'): d.text((W / 2, y + ph + 34), fix(c['unter_karte']), font=F('Fraunces-500', 50), fill=CREAM, anchor='ma')
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); out.alpha_composite(with_shadow(pan, 22, .6)); out.alpha_composite(with_shadow(L)); return out, None
def closing(c, det, size):
    L = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(L); f = F('Fraunces-600', size); y = 560
    for l in fix(c['tr']).split('\n'): d.text((W / 2, y), l, font=f, fill=CREAM, anchor='ma'); y += round(size * 1.24)
    if det.get('end_link'): d.text((W / 2, y + 60), det['end_link'], font=F('Figtree-600', 40), fill=GOLD, anchor='ma')
    return with_shadow(L), None
def label(t):
    L = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(L); f = F('Figtree-600', 34); w = d.textlength(t, font=f); d.rounded_rectangle([W / 2 - w / 2 - 28, H - 186, W / 2 + w / 2 + 28, H - 124], 31, fill=(6, 7, 18, 185)); d.text((W / 2, H - 155), t, font=f, fill=(255, 247, 232, 240), anchor='mm'); return L

# ---------------------------------------------------------------- Ton, vollstaendig erzeugt, keine Musik
SR = 48000
def smooth_noise(n, step, rng): k = n // step + 3; v = rng.standard_normal(k); x = np.arange(n) / step; i = x.astype(int); t = x - i; t = t * t * (3 - 2 * t); return v[i] * (1 - t) + v[i + 1] * t
def band(n, lo, hi, rng): S_ = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); S_ *= 1 / (1 + (f / hi) ** 4) * (1 - 1 / (1 + (np.maximum(f, 1e-3) / lo) ** 4)); y = np.fft.irfft(S_, n); return y / (np.std(y) + 1e-9)
def sound(total, ev, path):
    rng = np.random.default_rng(27); n = int(total * SR); m = np.zeros((n, 2)); t = np.arange(n) / SR
    for ch in (0, 1): m[:, ch] += band(n, 60, 420, rng) * .0034 * np.clip(1 + .22 * smooth_noise(n, SR * 3, rng), .6, 1.5) + band(n, 300, 2600, rng) * .0009
    for i in range(6):                                                       # Grillen: jede mit eigener Tonhoehe, eigenem Takt, eigener Stelle
        fc, per, pan, g = rng.uniform(3900, 5000), rng.uniform(.62, 1.25), rng.uniform(.15, .85), rng.uniform(.0060, .0150); at = rng.uniform(0, per)
        while at < total - .3:
            for p in range(int(rng.integers(3, 5))):
                a = int((at + p * .034) * SR); l = int(.021 * SR)
                if a + l < n: s_ = np.sin(2 * np.pi * fc * (1 + rng.normal(0, .002)) * np.arange(l) / SR) * np.hanning(l) * g * rng.uniform(.75, 1.1); m[a:a + l, 0] += s_ * (1 - pan); m[a:a + l, 1] += s_ * pan
            at += per * rng.uniform(.88, 1.18)
            if rng.random() < .06: at += rng.uniform(1, 2.4)
    def put(at, y, g, pan=.5):
        a = int(at * SR); y = y[:max(0, n - a)]; m[a:a + len(y), 0] += y * g * (1.25 - pan) / .75 * .8; m[a:a + len(y), 1] += y * g * (.25 + pan) / .75 * .8
    def clink(base, dec, seed): r = np.random.default_rng(seed); q = np.arange(int(.7 * SR)) / SR; y = sum(a * np.sin(2 * np.pi * base * k * q + r.uniform(0, 6)) * np.exp(-q / (dec * d)) for k, a, d in [(1, .55, 1), (1.72, .45, .8), (2.63, .30, .55), (3.9, .18, .38), (5.3, .10, .25)]); y *= 1 - np.exp(-q * 2200); th = band(len(q), 90, 420, r) * np.exp(-q / .030) * .28; return (y + th) * .5
    def thud(seed): r = np.random.default_rng(seed); q = np.arange(int(.4 * SR)) / SR; return band(len(q), 70, 520, r) * np.exp(-q / .055) * (1 - np.exp(-q * 700)) * .5
    for kind, at in ev:
        if kind == 'plate': put(at, clink(1180, .16, 1), .060)
        if kind == 'cup': put(at, clink(1720, .12, 2), .048, .62)
        if kind == 'bread': put(at, thud(3), .08, .4)
        if kind == 'lamp': q = np.arange(int(.5 * SR)) / SR; put(at, band(len(q), 180, 1500, np.random.default_rng(int(at * 97))) * np.exp(-q / .13) * (1 - np.exp(-q * 60)), .018)
        if kind == 'salt': q = np.arange(int(2.9 * SR)) / SR; r = np.random.default_rng(5); y = band(len(q), 3800, 11000, r) * np.clip(1 + .5 * smooth_noise(len(q), 900, r), 0, 2) * np.minimum(1, q / .35) * np.minimum(1, (2.9 - q) / .5); put(at, y, .012)
    m *= (np.minimum(1, t / .25) * np.minimum(1, (total - t) / 1.4))[:, None]; m = np.tanh(m / .5) * .5
    with wave.open(path, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(m, -1, 1) * 32767).astype('<i2').tobytes())
def loud(path): return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', subprocess.run(['ffmpeg', '-nostats', '-i', path, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr)[-1])
def mix(bed, voices, out):
    """bed: erzeugte Nachtgeraeusche; voices: Liste (datei, ab_sekunde, laenge, start_im_film) mit Originalton."""
    rd = lambda p: np.frombuffer(wave.open(p).readframes(10 ** 9), '<i2').reshape(-1, 2) / 32768
    b = rd(bed) * 10 ** ((-27 - loud(bed)) / 20); n = len(b); t = np.arange(n) / SR; duck = np.ones(n); v = np.zeros((n, 2))
    for f, ss, ln, at in voices:
        tmp = out + '.stimme.wav'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(ss), '-t', str(ln), '-i', f, '-vn', '-af', 'highpass=f=80', '-ac', '2', '-ar', str(SR), tmp], check=True); g = 10 ** ((-16 - loud(tmp)) / 20); y = rd(tmp) * g; os.remove(tmp)
        k = min(int(.12 * SR), len(y) // 4); r = np.linspace(0, 1, k)[:, None]; y[:k] *= r; y[-k:] *= r[::-1]; i = int(at * SR); y = y[:n - i]; v[i:i + len(y)] += y; e = at + len(y) / SR
        duck = np.minimum(duck, 1 - .75 * np.clip(np.minimum((t - at + .4) / .4, (e + .6 - t) / .6), 0, 1))
    m = b * duck[:, None] + v; m = np.where(np.abs(m) > .6, np.sign(m) * (.6 + .29 * np.tanh((np.abs(m) - .6) / .29)), m)
    with wave.open(out, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((m * 32767).astype('<i2').tobytes())
EVENTS = {'place': [('plate', 1.40), ('bread', 1.95), ('cup', 2.50)], 'yours': [('plate', 1.76), ('cup', 2.22)], 'bite': [('bread', 1.52)], 'salt': [('salt', .35)], 'lamps': [('lamp', .35 + .22 * i) for i in range(8)], 'dua': [('lamp', .4)]}

def segments(cut):
    """Fasst aufeinanderfolgende Texte derselben Einstellung zusammen und legt Zeiten fest."""
    segs = []; t = 0.
    for c in cut:
        src = c.get('clip') or c['shot']
        if segs and segs[-1]['src'] == src: segs[-1]['caps'].append((c, t)); segs[-1]['len'] += c['sec']
        else: segs.append(dict(src=src, start=t, len=c['sec'], caps=[(c, t)], clip='clip' in c, c=c))
        t += c['sec']
    return segs, t
def main():
    a = argparse.ArgumentParser(); a.add_argument('cmd', choices=['film', 'text']); a.add_argument('cut', choices=['lang', 'kurz']); a.add_argument('--shots', default=os.path.join(ROOT, 'shots')); a.add_argument('--out', default=os.path.join(ROOT, 'out')); a = a.parse_args(); os.makedirs(a.out, exist_ok=True)
    cut = json.load(open(os.path.join(ROOT, 'cut.json')))[a.cut]; det = json.load(open(os.path.join(ROOT, 'details.json'))); segs, total = segments(cut); size = size_for([fix(c['tr']) for c in cut], 'Fraunces-600', 936, 88); tmp = os.path.join(a.out, 'overlays_' + a.cut); os.makedirs(tmp, exist_ok=True)
    print('Laenge %.1f s, Schriftgrad %d' % (total, size)); ov = []
    for s in segs:
        for c, t in s['caps']:
            txt, sc = (card if c['id'] == 'cta' else closing if c['id'] == 'end' else caption)(c, det, size) if c['id'] in ('cta', 'end') else caption(c, size); p = os.path.join(tmp, c['id'] + '.png'); txt.save(p); q = None
            if sc is not None: q = os.path.join(tmp, c['id'] + '_s.png'); sc.save(q)
            ov.append((c, t, p, q))
    lb = os.path.join(tmp, 'label.png'); label('Temsilî 3D görüntü').save(lb)
    path = lambda s: os.path.join(ROOT, 'src', s['src']) if s['clip'] else os.path.join(a.shots, s['src'] + '.mp4')
    if a.cmd == 'text':
        tiles = []
        for c, t, p, q in ov:
            s = next(s for s in segs if any(k[0] is c for k in s['caps'])); at = min(t - s['start'] + c['sec'] * .6, 99); g = os.path.join(tmp, '_g.png'); r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '%.2f' % at, '-i', path(s), '-frames:v', '1', g]); im = Image.open(g).convert('RGBA') if r.returncode == 0 and os.path.exists(path(s)) else Image.new('RGBA', (W, H), (20, 22, 50, 255))
            for o in (q, p, lb): im.alpha_composite(Image.open(o)) if o and not (o == lb and s['clip']) else None
            im.convert('RGB').save(os.path.join(tmp, 'vorschau_' + c['id'] + '.jpg'), quality=92); tiles.append(im.convert('RGB').resize((360, 640), Image.LANCZOS))
        n = min(6, len(tiles)); sh = Image.new('RGB', (n * 360, -(-len(tiles) // n) * 640)); [sh.paste(x, ((i % n) * 360, (i // n) * 640)) for i, x in enumerate(tiles)]; sh.save(os.path.join(a.out, 'bogen_' + a.cut + '.jpg'), quality=90); return
    inp, fl = [], []
    for i, s in enumerate(segs):
        L = s['len'] + (X if i < len(segs) - 1 else 0); inp += (['-ss', str(s['c'].get('ss', 0))] if s['clip'] else []) + ['-i', path(s)]
        fl.append(f'[{i}:v]' + (f'scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},' if s['clip'] else '') + f'fps={FPS},tpad=stop_mode=clone:stop_duration=1,trim=duration={L:.3f},setpts=PTS-STARTPTS,settb=AVTB,format=yuv420p[s{i}]')
    prev = 's0'
    for i in range(1, len(segs)): fl.append(f'[{prev}][s{i}]xfade=transition=fade:duration={X}:offset={segs[i]["start"]:.3f}[x{i}]'); prev = f'x{i}'
    k = len(segs)
    for j, (c, t, p, q) in enumerate(ov):
        last = j == len(ov) - 1; same = j > 0 and any(k_[0] is c for s_ in segs for k_ in s_['caps'][1:]); A = t + (0 if j == 0 else .12 if same else .42); B = t + c['sec'] + (0 if last else .10)
        for o, rise in ((q, 0), (p, 22)):
            if not o: continue
            D = B - A; fade = ('' if j == 0 else 'fade=t=in:st=0:d=0.45:alpha=1,') + ('' if last else f'fade=t=out:st={D - .35:.3f}:d=0.35:alpha=1,')
            inp += ['-loop', '1', '-framerate', str(FPS), '-t', f'{D:.3f}', '-i', o]; fl.append(f'[{k}:v]format=rgba,{fade}setpts=PTS-STARTPTS+{A:.3f}/TB[o{k}]')
            y = '0' if j == 0 or not rise else f"'{rise}*(1-min(1,max(0,(t-{A:.3f})/0.45)))'"; fl.append(f"[{prev}][o{k}]overlay=0:{y}:eof_action=pass:enable='between(t,{A:.3f},{B:.3f})'[v{k}]"); prev = f'v{k}'; k += 1
    three = [(s['start'], s['start'] + s['len']) for s in segs if not s['clip']]; inp += ['-loop', '1', '-framerate', str(FPS), '-t', f'{total:.3f}', '-i', lb]; fl.append(f"[{prev}][{k}:v]overlay=0:0:enable='{'+'.join('between(t,%.2f,%.2f)' % x for x in three)}'[lab]"); k += 1
    end = '' if cut[-1]['id'] == 'cta' else f'fade=t=out:st={total - .9:.3f}:d=0.9,'   # endet der Film auf der Karte, bleibt sie bis zum Schluss stehen
    fl.append(f'[lab]noise=alls=3:allf=t,{end}format=yuv420p[vout]')
    ev = [(kd, s['start'] + at) for s in segs if not s['clip'] for kd, at in EVENTS.get(s['src'], []) if at < s['len']]; bed = os.path.join(a.out, f'bett_{a.cut}.wav'); wav = os.path.join(a.out, f'ton_{a.cut}.wav'); sound(total, ev, bed); src = lambda f: os.path.join(ROOT, 'src', f)
    voices = [(src(s['src']), s['c'].get('ss', 0), s['len'], s['start']) for s in segs if s['clip'] and s['c'].get('ton')] + [(src(c['stimme']['datei']), c['stimme'].get('ss', 0), c['stimme'].get('len', c['sec']), t + c['stimme'].get('versatz', .3)) for s in segs for c, t in s['caps'] if c.get('stimme')]
    mix(bed, voices, wav); inp += ['-i', wav]
    m = os.path.join(a.out, f'mirac_{a.cut}.mp4'); subprocess.run(['ffmpeg', '-v', 'error', '-y', *inp, '-filter_complex', ';'.join(fl), '-map', '[vout]', '-map', f'{k}:a', '-t', f'{total:.3f}', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', m], check=True)
    w = m.replace('.mp4', '_whatsapp.mp4'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', m, '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-maxrate', '3200k', '-bufsize', '6400k', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', w], check=True); print(m, w, 'Ton %.1f LUFS, Stimmen: %d' % (loud(wav), len(voices)))
if __name__ == '__main__': main()
