#!/usr/bin/env python3
"""Bundle the prototype into ONE self-contained HTML file (offline, shareable)."""
import re, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'Stylo_HR_Assistant_SingleFile.html')

html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()

def inline_css(m):
    path = os.path.join(ROOT, m.group(1))
    css = open(path, encoding='utf-8').read()
    return '<style>\n' + css + '\n</style>'

html = re.sub(r'<link rel="stylesheet" href="([^"]+)"\s*/?>', inline_css, html)

def inline_js(m):
    path = os.path.join(ROOT, m.group(1))
    js = open(path, encoding='utf-8').read()
    if '</script' in js.lower():
        js = js.replace('</script', '<\\/script')
    return '<script>\n/* ' + m.group(1) + ' */\n' + js + '\n</script>'

html = re.sub(r'<script src="([^"]+)"></script>', inline_js, html)

open(OUT, 'w', encoding='utf-8').write(html)
print('WROTE', OUT, len(html), 'bytes')
