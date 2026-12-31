"""Baut das Rovermodell der Animation aus dem neuesten Release des LuemmelBot-Repos: python3 rover.py

Benutzt tools/gazebo.py aus dem Repo, aber mit feineren Netzen als für die Simulation.
Braucht die Pakete aus dessen tools/requirements.txt.
"""
import io
import json
import shutil
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

REPO = 'DBG-Robots/LuemmelBot'
HERE = Path(__file__).resolve().parent
FINER = 12                      # so viel mehr Dreiecke als das Gazebo-Modell


def get(url):
    with urllib.request.urlopen(url) as answer:
        return answer.read()


def variant(release, tmp):
    """Das CAD-Modell des Release, eingelesen mit den Werkzeugen des Repos."""
    step = next(a['browser_download_url'] for a in release['assets'] if a['name'].endswith('W-Seminar.step'))
    with tarfile.open(fileobj=io.BytesIO(get(f'https://codeload.github.com/{REPO}/tar.gz/refs/heads/main'))) as archive:
        archive.extractall(tmp, filter='data')
    (tmp / 'modell.step').write_bytes(get(step))
    sys.path.insert(0, str(next(tmp.glob('LuemmelBot-*')) / 'tools'))
    import cascadio
    import gazebo

    convert, meshes = cascadio.step_to_glb, gazebo.Variant.meshes
    cascadio.step_to_glb = lambda a, b, **_: convert(a, b, tol_linear=0.1, tol_angular=0.25)
    gazebo.Variant.meshes = lambda self, label, parts, origin, faces: meshes(self, label, parts, origin, faces * FINER)
    return gazebo.Variant('w-seminar', tmp / 'modell.step', tmp)


def update(here, build):
    """Baut here/rover neu, wenn es ein neueres Release gibt. build(modell) schreibt nach modell.dir."""
    release = json.loads(get(f'https://api.github.com/repos/{REPO}/releases/latest'))
    tag = release['tag_name']
    stamp = here / 'rover-stand.txt'
    if '--neu' not in sys.argv and (here / 'rover').exists() and stamp.exists() and stamp.read_text().strip() == tag:
        print(f'Rover ist aktuell, Release {tag}')
        return
    with tempfile.TemporaryDirectory() as tmp:
        model = variant(release, Path(tmp))
        build(model)
        shutil.rmtree(here / 'rover', ignore_errors=True)
        shutil.move(model.dir, here / 'rover')
    stamp.write_text(tag + '\n')
    print(f'Rover aus Release {tag}')


if __name__ == '__main__':
    update(HERE, lambda model: model.build())
