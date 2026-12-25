"""Renders the rooms. Run with:  python render.py <output folder> [room ...] [--draft | --half | --geometry]
Needs Blender's Python module: pip install bpy pillow"""
import sys
from kit import os, reset, shoot
from modern import ROOMS

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; draft = '--draft' in sys.argv
    out, names = os.path.abspath(args[0]), args[1:]
    known = [f.__name__.replace('_', '-') for f in ROOMS]
    if set(names) - set(known): sys.exit(f'Unknown room. Rooms: {" ".join(known)}')
    for f, name in zip(ROOMS, known):
        if names and name not in names: continue
        reset(); k = f()
        shoot(name, out=out, width=1152 if draft else 2048 if '--half' in sys.argv else 4096, samples=14 if draft else 20, only_light=draft, only_geometry='--geometry' in sys.argv, **k)
