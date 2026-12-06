#!/usr/bin/env python3
"""按页面实际用字裁剪思源（Noto CJK SC）字体，生成 woff2 和 fonts.css。

用法：
    python3 tools/subset_fonts.py <noto-cjk 仓库目录>

noto-cjk 仓库只需取两个子目录：
    git clone --depth 1 --filter=blob:none --sparse https://github.com/notofonts/noto-cjk.git
    cd noto-cjk && git sparse-checkout set Serif/SubsetOTF/SC Sans/SubsetOTF/SC

需要 fonttools 与 brotli（pip install fonttools brotli）。
"""
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'fonts')


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def page_text():
    parts = [read(os.path.join(ROOT, 'index.html'))]
    jsdir = os.path.join(ROOT, 'assets', 'js')
    for name in sorted(os.listdir(jsdir)):
        if name.endswith('.js'):
            parts.append(read(os.path.join(jsdir, name)))
    return '\n'.join(parts)


def heading_text(html):
    """只有标题用到 Black 字重：h1、h2、章节号、品牌名。"""
    bits = re.findall(r'<h1[^>]*>(.*?)</h1>', html, re.S)
    bits += re.findall(r'<h2[^>]*>(.*?)</h2>', html, re.S)
    bits += re.findall(r'<span class="ch-num">(.*?)</span>', html, re.S)
    bits += re.findall(r'<a class="brand"[^>]*>(.*?)</a>', html, re.S)
    return re.sub(r'<[^>]+>', '', ''.join(bits))


def charset(text):
    ascii_ = ''.join(chr(c) for c in range(0x20, 0x7f))
    extra = '“”‘’—–…·、。，：；！？（）《》「」【】〇一二三四五六七八九十附←→↑↓×÷−＋＝％'
    chars = set(text) | set(ascii_) | set(extra)
    return ''.join(sorted(c for c in chars if c >= ' '))


FACES = [
    # (family, weight, source, output, which text)
    ('PD Serif', 400, 'Serif/SubsetOTF/SC/NotoSerifSC-Regular.otf', 'serif-400.woff2', 'all'),
    ('PD Serif', 700, 'Serif/SubsetOTF/SC/NotoSerifSC-Bold.otf', 'serif-700.woff2', 'all'),
    ('PD Serif', 900, 'Serif/SubsetOTF/SC/NotoSerifSC-Black.otf', 'serif-900.woff2', 'head'),
    ('PD Sans', 400, 'Sans/SubsetOTF/SC/NotoSansSC-Regular.otf', 'sans-400.woff2', 'all'),
    ('PD Sans', 500, 'Sans/SubsetOTF/SC/NotoSansSC-Medium.otf', 'sans-500.woff2', 'all'),
]


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    src = sys.argv[1]
    html = read(os.path.join(ROOT, 'index.html'))
    all_chars = charset(page_text())
    head_chars = charset(heading_text(html))
    css = ['/* 思源宋体、思源黑体（Noto Serif/Sans CJK SC）按页面用字裁剪。许可：SIL Open Font License 1.1，见 OFL.txt */']
    for fam, w, rel, out, which in FACES:
        text = all_chars if which == 'all' else head_chars
        with tempfile.NamedTemporaryFile('w', encoding='utf-8', suffix='.txt', delete=False) as t:
            t.write(text)
            tpath = t.name
        dst = os.path.join(OUT, out)
        subprocess.run([
            'pyftsubset', os.path.join(src, rel),
            '--text-file=' + tpath, '--flavor=woff2', "--layout-features=*",
            '--output-file=' + dst,
        ], check=True)
        os.unlink(tpath)
        css.append(
            '@font-face{font-family:"%s";font-weight:%d;font-style:normal;font-display:swap;'
            'src:url("%s") format("woff2");}' % (fam, w, out))
        print('%-16s %4d  %6d 字  %7.1f KB' % (out, w, len(text), os.path.getsize(dst) / 1024))
    with open(os.path.join(OUT, 'fonts.css'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(css) + '\n')


if __name__ == '__main__':
    main()
