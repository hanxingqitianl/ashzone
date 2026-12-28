#!/usr/bin/env python3
"""sprite_pack.py - 把 PNG 打包成游戏用的 rows+pal 像素数据（Pillow + numpy）。

用法:
  python sprite_pack.py tile  <png> --key grass  --out tiles.json  [--size 16] [--colors 6]
  python sprite_pack.py prop  <png> --key crate  --out props.json  --w 22 --h 20 [--rot 45] [--thr 30] [--colors 14]
  python sprite_pack.py chars <png> --key player --out chars.json  [--cw 48] [--ch 72] [--colors 16]

输出 JSON 是 {key: {pal:[[r,g,b]...], rows:["....", ...]}}（chars 则是 {key:{F:[..],S:[..],B:[..]}}）。
"""
import sys, json, argparse
from collections import deque
import numpy as np
from PIL import Image

def bg_mode(arr):
    q = (arr[..., :3] >> 4).astype(np.int32)
    key = (q[..., 0] << 8) | (q[..., 1] << 4) | q[..., 2]
    key = key[arr[..., 3] > 40]
    if key.size == 0:
        return np.array([0, 0, 0])
    vals, counts = np.unique(key, return_counts=True)
    k = int(vals[counts.argmax()])
    return np.array([((k >> 8) & 15) * 16 + 8, ((k >> 4) & 15) * 16 + 8, (k & 15) * 16 + 8])

def bg_mask(arr, thr):
    """从四边洪泛：颜色离背景众数 < thr 的连通块算背景。"""
    h, w = arr.shape[:2]
    rgb = arr[..., :3].astype(np.int32)
    bg = bg_mode(arr)
    d = np.sqrt(((rgb - bg) ** 2).sum(2))
    near = (d < thr) | (arr[..., 3] < 40)
    vis = np.zeros((h, w), bool)
    dq = deque()
    for x in range(w):
        for y in (0, h - 1):
            if near[y, x] and not vis[y, x]:
                vis[y, x] = True; dq.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if near[y, x] and not vis[y, x]:
                vis[y, x] = True; dq.append((y, x))
    while dq:
        y, x = dq.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and near[ny, nx] and not vis[ny, nx]:
                vis[ny, nx] = True; dq.append((ny, nx))
    return vis

def rotate(arr, deg):
    if not deg:
        return arr
    im = Image.fromarray(arr, 'RGBA').rotate(deg, expand=True, resample=Image.BICUBIC)
    return np.array(im)

def trim(arr, vis):
    fg = ~vis
    ys, xs = np.where(fg)
    if len(ys) == 0:
        raise SystemExit('no foreground')
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return arr[y0:y1, x0:x1], fg[y0:y1, x0:x1]

def fit(arr, mask, tw, th, bottom=True):
    h, w = arr.shape[:2]
    sc = min(tw / w, th / h)
    dw, dh = max(1, round(w * sc)), max(1, round(h * sc))
    rgba = np.zeros((h, w, 4), np.uint8)
    rgba[..., :3] = arr[..., :3]
    rgba[..., 3] = np.where(mask, 255, 0)
    im = Image.fromarray(rgba, 'RGBA').resize((dw, dh), Image.LANCZOS)
    out = Image.new('RGBA', (tw, th), (0, 0, 0, 0))
    out.paste(im, (round((tw - dw) / 2), th - dh if bottom else round((th - dh) / 2)))
    return out

def pack(im, colors):
    a = np.array(im.convert('RGBA'))
    fg = a[..., 3] > 110
    if fg.sum() == 0:
        raise SystemExit('empty sprite')
    rgb = a[..., :3][fg]
    pil = Image.fromarray(rgb.reshape(-1, 1, 3), 'RGB').quantize(colors=colors, method=Image.MEDIANCUT)
    pal = np.array(pil.getpalette()[:colors * 3], np.uint8).reshape(-1, 3)
    full = a[..., :3].astype(np.int32)
    dist = ((full[:, :, None, :] - pal[None, None, :, :].astype(np.int32)) ** 2).sum(3)
    nearest = dist.argmin(2)
    chars = '0123456789abcdef'
    rows = [''.join(chars[nearest[y, x]] if fg[y, x] else '.' for x in range(a.shape[1])) for y in range(a.shape[0])]
    return {'pal': [[int(v) for v in c] for c in pal], 'rows': rows}

def cmd_tile(a):
    im = Image.open(a.png).convert('RGB').resize((a.size, a.size), Image.LANCZOS).convert('RGBA')
    return pack(im, a.colors)

def cmd_prop(a):
    arr = np.array(Image.open(a.png).convert('RGBA'))
    H0, W0 = arr.shape[:2]
    arr[:int(H0 * 0.10), :int(W0 * 0.24)] = 0          # 抹掉左上角「AI生成」水印
    arr = rotate(arr, a.rot)
    vis = bg_mask(arr, a.thr)
    arr, m = trim(arr, vis)
    return pack(fit(arr, m, a.w, a.h), a.colors)

def cmd_chars(a):
    arr = np.array(Image.open(a.png).convert('RGBA'))
    H, W = arr.shape[:2]
    cells = []
    for r in range(2):
        for c in range(3):
            cell = arr[round(H * r / 2):round(H * (r + 1) / 2), round(W * c / 3):round(W * (c + 1) / 3)].copy()
            if r == 0 and c == 0:
                cell[:110, :240] = 0          # 抹掉左上角「AI生成」水印
            vis = bg_mask(cell, a.thr)
            cr, m = trim(cell, vis)
            cells.append(pack(fit(cr, m, a.cw, a.ch), a.colors))
    return {'F': [cells[0], cells[3]], 'S': [cells[1], cells[4]], 'B': [cells[2], cells[5]]}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('mode', choices=['tile', 'prop', 'chars'])
    ap.add_argument('png')
    ap.add_argument('--key', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--size', type=int, default=16)
    ap.add_argument('--colors', type=int, default=14)
    ap.add_argument('--w', type=int, default=24)
    ap.add_argument('--h', type=int, default=24)
    ap.add_argument('--cw', type=int, default=48)
    ap.add_argument('--ch', type=int, default=72)
    ap.add_argument('--rot', type=float, default=0)
    ap.add_argument('--thr', type=float, default=30)
    a = ap.parse_args()
    out = {'tile': cmd_tile, 'prop': cmd_prop, 'chars': cmd_chars}[a.mode](a)
    try:
        data = json.load(open(a.out, encoding='utf-8'))
    except Exception:
        data = {}
    data[a.key] = out
    json.dump(data, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('packed', a.key, a.mode, '->', a.out, (str(len(out['rows'][0])) + 'x' + str(len(out['rows']))) if a.mode != 'chars' else '6 cells')

if __name__ == '__main__':
    main()
