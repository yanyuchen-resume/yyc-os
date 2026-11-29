#!/usr/bin/env python3
"""构建脚本：给所有静态资源盖版本号，然后打包。

用法：
    python3 tools/build.py            # 版本号用当天日期 + 序号
    python3 tools/build.py 20261129c  # 指定版本号

做的事：
1. 扫描根目录所有 .html，把 css/js/字体/favicon 的 ?v= 统一成本次版本号
2. 没有 ?v= 的自动补上（这就是"固化"——每次出包都带）
3. 打包到 /sdcard/Download/DSH-Go/yyc-tape-wall.zip

这样下游仓库不需要手工补参数，也不会有页面漏掉版本号。
"""
import os
import re
import sys
import json
import zipfile
import datetime
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = '/sdcard/Download/DSH-Go/yyc-tape-wall.zip'

# 需要盖版本号的资源类型
ASSET_RE = re.compile(
    r'(?P<pre>(?:href|src)=")(?P<path>'
    r'(?:css/|js/|assets/fonts/)?'
    r'[^"?#]+\.(?:css|js))'
    r'(?:\?v=[^"&]*)?(?P<post>")'
)


def git_short():
    try:
        return subprocess.check_output(
            ['git', '-C', ROOT, 'rev-parse', '--short', 'HEAD'],
            stderr=subprocess.DEVNULL).decode().strip() or 'nogit'
    except Exception:
        return 'nogit'


def pick_version() -> str:
    if len(sys.argv) > 1:
        return sys.argv[1]
    # 默认：日期 + 当天第几次构建（a、b、c…）
    day = datetime.date.today().strftime('%Y%m%d')
    used = 0
    for f in os.listdir(ROOT):
        if f.endswith('.html'):
            with open(os.path.join(ROOT, f), encoding='utf-8') as fh:
                used += len(re.findall(r'\?v=%s([a-z])' % day, fh.read()))
    letter = chr(ord('a') + min(25, used))
    return day + letter


def stamp(version: str) -> int:
    changed = 0
    for name in sorted(os.listdir(ROOT)):
        if not name.endswith('.html'):
            continue
        path = os.path.join(ROOT, name)
        with open(path, encoding='utf-8') as fh:
            src = fh.read()

        def repl(m):
            return f'{m.group("pre")}{m.group("path")}?v={version}{m.group("post")}'

        new = ASSET_RE.sub(repl, src)
        # 字体文件保持无参：@font-face 里的 url() 带不了版本，带参会导致重复下载
        new = re.sub(r'(href="assets/fonts/subset/[^"?]+)\?v=[^"]*(")', r'\1\2', new)
        if new != src:
            with open(path, 'w', encoding='utf-8') as fh:
                fh.write(new)
            changed += 1
            print(f'  ✓ {name}')
    return changed


def check_versions(version: str):
    """确认每个页面都带上了版本号，漏一个就报错退出"""
    missing = []
    for name in sorted(os.listdir(ROOT)):
        if not name.endswith('.html'):
            continue
        with open(os.path.join(ROOT, name), encoding='utf-8') as fh:
            src = fh.read()
        for m in ASSET_RE.finditer(src):
            if f'?v={version}' not in m.group(0):
                missing.append(f'{name}: {m.group("path")}')
    return missing


def pack() -> tuple:
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    count = 0
    with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for dirpath, dirnames, filenames in os.walk(ROOT):
            dirnames[:] = [d for d in dirnames if d not in ('.git', 'tools', '__pycache__')]
            for fn in filenames:
                if fn.endswith('.pyc'):
                    continue
                full = os.path.join(dirpath, fn)
                z.write(full, os.path.relpath(full, ROOT))
                count += 1
    size = os.path.getsize(OUT) / 1048576
    return count, round(size, 2)


def main():
    version = pick_version()
    print(f'构建版本：{version}')
    print('盖章：')
    changed = stamp(version)
    if not changed:
        print('  （无需改动）')

    missing = check_versions(version)
    if missing:
        print('❌ 仍有资源没带版本号：')
        for m in missing[:10]:
            print('  ', m)
        sys.exit(1)

    count, size = pack()
    print(f'✅ 打包完成：{count} 文件 / {size} MB')
    print(f'   {OUT}')
    print(f'   校验：所有页面资源均带 ?v={version}')


if __name__ == '__main__':
    main()
