"""Tema luminoasă (decembrie 2026, la cererea utilizatorului): build.py o generează din CSS-ul temei închise din src/pagina.html.
Pentru fiecare regulă cu culori se scrie o copie sub `html.lt` doar cu declarațiile de culoare, recolorate (fundal închis → deschis,
text deschis → închis, contururi închise → deschise; culorile de accent rămân). Nu edita CSS-ul luminos de mână: schimbă CSS-ul închis
sau tabelele de mai jos (EXP, EXTRA) și rulează din nou python3 build.py."""
import re, colorsys

EXP = {  # culori închise ale temei → echivalentul luminos, pe categorii
 'bg': {
  '070b1f':'f3f5fb','111836':'ffffff','18204a':'eef1f8','050816':'e6eaf4','0d1330':'ffffff','0f1636':'ffffff','141c42':'f6f8fc',
  '1b2452':'e8ecf6','2a3466':'dfe4f1','253070':'dde3f2','060a1c':'ffffff','070b1f':'f3f5fb','0e1538':'ffffff','06091a':'ffffff',
  '0f4a33':'dcf3e6','4d1628':'fde2e6','0b3346':'dcf1f8','151b3d':'eef0f6','1d2550':'e2e6f1','0f3a2b':'dcf3e6','3d1424':'fde2e6',
  '30280e':'f8ebc0','142650':'e3ecfb','2a2412':'f8ebc0','3f310b':'f8ebc0','23262c':'ffffff','1d2654':'e8ecf6','36407a':'c9d0e3',
 },
 'fg': {
  'eef1ff':'141a3c','ffffff':None,'8d96c7':'5d6690','a3abd8':'4c557f','ff6b7a':'c0261c','ff8a95':'b3261e','6fe0a0':'1d7a44',
  '5fd69a':'1d7a44','f5c84b':'8a6200','4fdcef':'0a7d90','22d3ee':'0a7d90','00d8f2':'0a8fa3','d9f7e6':'0f4d2b','8089b8':'7a82a8',
  '7c86c4':'5b64a0','ecE6da'.lower():'141a3c','d7dcf5':'141a3c',
 },
 'line': {
  '28315f':'dde2ef','36407a':'c9d0e3','3a4580':'c3cae0','5a6496':'a8b0cc','3a4478':'c3cae0',
 },
}
HEX = re.compile(r'#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b')
RGBA = re.compile(r'rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)')

def cat(p):
    p = p.strip().lower()
    if p.startswith('--'):
        if p in ('--ink','--mut','--red','--ok','--nink','--nmute'): return 'fg'
        if p in ('--line','--nline'): return 'line'
        if p in ('--bg','--soft','--card','--main','--sec','--nbg','--ncard'): return 'bg'
        return None
    if p.startswith('background') or p in ('fill',): return 'bg'
    if p in ('color','-webkit-text-fill-color','stroke','text-decoration-color','caret-color'): return 'fg'
    if p.startswith('border') or p.startswith('outline'): return 'line'
    return None

def h6(h):
    return ''.join(c*2 for c in h) if len(h) == 3 else h

def conv(r, g, b, c, keepfg):
    h, l, s = colorsys.rgb_to_hls(r/255, g/255, b/255)
    if c == 'bg':
        if l > .22 and s > .4: return None   # culori de accent (verde, roșu, turcoaz…) rămân
        if l < .34: l2 = .985 - l*.5; s2 = min(s, .25)
        else: return None
    elif c == 'fg':
        if keepfg: return None
        if l > .6: l2 = .16 + (1-l)*.55; s2 = min(s, .55)
        else: return None
    else:
        if l < .45: l2 = .87 - l*.3; s2 = min(s, .35)
        else: return None
    r2, g2, b2 = colorsys.hls_to_rgb(h, l2, s2)
    return '%02x%02x%02x' % (round(r2*255), round(g2*255), round(b2*255))

def remap(v, c, keepfg):
    def fh(m):
        x = h6(m.group(1)).lower()
        if c == 'fg' and keepfg: return m.group(0)
        if x in EXP[c]:
            y = EXP[c][x]
            return m.group(0) if y is None else '#'+y
        r, g, b = int(x[0:2],16), int(x[2:4],16), int(x[4:6],16)
        y = conv(r, g, b, c, keepfg)
        return '#'+y if y else m.group(0)
    def fr(m):
        r, g, b = int(m.group(1)), int(m.group(2)), int(m.group(3)); a = m.group(4)
        if c == 'fg' and keepfg: return m.group(0)
        y = conv(r, g, b, c, keepfg)
        if not y: return m.group(0)
        rr, gg, bb = int(y[0:2],16), int(y[2:4],16), int(y[4:6],16)
        return f'rgba({rr},{gg},{bb},{a})' if a is not None else f'rgb({rr},{gg},{bb})'
    return RGBA.sub(fr, HEX.sub(fh, v))

SAT = re.compile(r'#(00d8f2|22d3ee|0a8fa3|ffc21a|ffd21f|fbbf24|e5a400|f4df92|3ecf7a|2e7d32|b3261e|c0261c|ff6b7a|7c4dff|3b82f6|8b5cf6|a78bfa|fb923c|f472b6|34d399|60a5fa|facc15)|linear-gradient|var\(--(acc|yel)\)', re.I)

def body(decls, sel):
    bright = False
    for d in decls.split(';'):
        if ':' in d:
            k, v = d.split(':', 1)
            if k.strip().lower().startswith('background') and SAT.search(v): bright = True
    out = []
    for d in decls.split(';'):
        if ':' not in d: continue
        k, v = d.split(':', 1)
        if k.strip().lower() == 'color-scheme':
            out.append(k+':light'); continue
        c = cat(k)
        if c == 'bg' and k.strip().lower() == 'fill' and re.search(r'\btext\b', sel): c = 'fg'
        if not c: continue
        if re.search(r'mask', k, re.I): continue
        v2 = remap(v, c, bright)
        if c == 'fg' and not bright and 'var(--acc)' in v2: v2 = v2.replace('var(--acc)', '#0a7d90')
        if v2 != v: out.append(k+':'+v2)
    return ';'.join(out)

def scope(sel):
    parts = []
    for s in sel.split(','):
        s = s.strip()
        if not s: continue
        if s.startswith(':root'): s = 'html.lt' + s[5:]
        elif re.match(r'html(?=[.\s:\[]|$)', s): s = 'html.lt' + s[4:]
        else: s = 'html.lt ' + s
        parts.append(s)
    return ','.join(parts)

def walk(css):
    out = []; i = 0; n = len(css)
    while i < n:
        j = css.find('{', i)
        if j < 0: break
        head = css[i:j].strip()
        # găsește acolada pereche
        d = 1; k = j+1
        while k < n and d:
            if css[k] == '{': d += 1
            elif css[k] == '}': d -= 1
            k += 1
        inner = css[j+1:k-1]
        head = re.sub(r'/\*.*?\*/', '', head, flags=re.S).strip()
        if head.startswith('@media') or head.startswith('@supports') or head.startswith('@container'):
            sub = walk(inner)
            if sub: out.append(head+'{'+sub+'}')
        elif head.startswith('@'):
            pass  # keyframes, font-face
        else:
            b = body(re.sub(r'/\*.*?\*/', '', inner, flags=re.S), head)
            if b: out.append(scope(head)+'{'+b+'}')
        i = k
    return '\n'.join(out)

def make(html):
    h = html[:html.index('const BASE=__LOCATII__')]
    css = ''
    for m in re.finditer(r'<style([^>]*)>(.*?)</style>', h, re.S):
        if 'luminos:manual' in m.group(2): continue  # bloc cu culorile luminoase scrise de mână (panoul de pe Acasă)
        css += m.group(2) + '\n'
    return walk(css) + '\n' + EXTRA

EXTRA = '''/* siglele: bleumarin pe fundal deschis; pe Acasă discul siglei e alb, cu sigla bleumarin (cerut de utilizator) */
html.lt .logo{background:#141a3c}
html.lt .hlogo .hring{fill:#ffffff}
html.lt #hlogo feFlood:first-child{flood-color:#141a3c}
/* cifra de la Conversii din Dashboard: portocaliu curat (inversarea automată dădea maro) */
html.lt #dBody .kpi.cvkpi:not(.zero) b{color:#d9570b}
@media(max-width:699px){html.lt #dBody .kpi.cvkpi b{color:#d9570b}}
'''
