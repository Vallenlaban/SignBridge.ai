import re
from pathlib import Path


def remove_html_comments(text):
    return re.sub(r'<!--([\s\S]*?)-->', '', text)


def remove_css_comments(text):
    return re.sub(r'/\*([\s\S]*?)\*/', '', text)


def remove_js_comments(text):
    out = []
    i = 0
    n = len(text)
    state = 'NORMAL'
    while i < n:
        c = text[i]
        if state == 'NORMAL':
            if c == '/' and i + 1 < n:
                nxt = text[i + 1]
                if nxt == '/':
                    i += 2
                    while i < n and text[i] != '\n':
                        i += 1
                    continue
                if nxt == '*':
                    i += 2
                    while i + 1 < n and not (text[i] == '*' and text[i + 1] == '/'):
                        i += 1
                    i += 2
                    continue
            if c == '"':
                state = 'DQUOTE'
                out.append(c)
                i += 1
                continue
            if c == "'":
                state = 'SQUOTE'
                out.append(c)
                i += 1
                continue
            if c == '`':
                state = 'TEMPLATE'
                out.append(c)
                i += 1
                continue
            out.append(c)
            i += 1
            continue
        if state == 'DQUOTE':
            out.append(c)
            if c == '\\' and i + 1 < n:
                out.append(text[i + 1])
                i += 2
                continue
            if c == '"':
                state = 'NORMAL'
            i += 1
            continue
        if state == 'SQUOTE':
            out.append(c)
            if c == '\\' and i + 1 < n:
                out.append(text[i + 1])
                i += 2
                continue
            if c == "'":
                state = 'NORMAL'
            i += 1
            continue
        if state == 'TEMPLATE':
            out.append(c)
            if c == '\\' and i + 1 < n:
                out.append(text[i + 1])
                i += 2
                continue
            if c == '`':
                state = 'NORMAL'
            i += 1
            continue
        out.append(c)
        i += 1
    return ''.join(out)

root = Path('.').resolve()
count = 0
files = list(root.rglob('*.html')) + list(root.rglob('*.css')) + list(root.rglob('*.js')) + list(root.rglob('*.ts'))
for path in files:
    text = path.read_text(encoding='utf-8')
    if path.suffix == '.html':
        newtext = remove_html_comments(text)
    elif path.suffix == '.css':
        newtext = remove_css_comments(text)
    else:
        newtext = remove_js_comments(text)
    if newtext != text:
        path.write_text(newtext, encoding='utf-8')
        print(f'Cleaned {path.name}')
        count += 1
print(f'Finished: {count} files updated')
