"""Turn the camera around the actual crew model, keeping the lighting fixed."""

from hashlib import sha256
from crew import *

scene.render.use_persistent_data = True
scene.render.resolution_x = scene.render.resolution_y = 768
# A render can take a while. Reuse completed frames only for identical sources.
build = sha256(repr((b.app.version, params)).encode())
for source in ("turn", "crew", "plush", "kit", "fur"):
    build.update((base / (source + ".py")).read_bytes())
revision = build.hexdigest()
# Finish the front atlas first to make previews usable during production.
for index in sorted(range(63), key=lambda n: (abs(n // 9 - 3), n)):
    name = f"view-{who}-{index:02}"
    marker = dest / (name + ".sha256")
    file = dest / (name + ".png")
    if marker.exists() and file.is_file() and marker.read_text() == revision:
        continue
    angle = radians((index - 31) * 1.25)
    portrait_camera(angle)
    render(name + "-partial", 21)
    (dest / (name + "-partial.png")).replace(file)
    marker.write_text(revision)
