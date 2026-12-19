from pack_workers import *

for name in ["manual", "headset", "breaktime", "pennant", "trophy3", "film3", "sunny"]:
    save(scale(get(name), 242), name, 93)
