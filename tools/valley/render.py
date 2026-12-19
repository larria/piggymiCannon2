"""Render one or more sets of frames, then publish the corresponding atlases."""

from pathlib import Path
import argparse
import os
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
FILM = HERE / "film"
ROLES = ("mimi", "dad", "fox", "fish")
POSES = ("focus", "blink", "laugh", "glee", "sob", "start", "wink", "pant", "tired", "dizzy", "rage", "look")
LANDS = ("valley", "coast", "moon", "sky", "factory", "temple", "egypt")
GROUPS = {
    "views": [("turn", "hd", "turn", name) for name in ROLES],
    "sweep": [("normals", "hd", "bald", "turn", "sweep", name) for name in ROLES],
    "cast": [("plush", name, "act", pose, "detail") for name in ROLES for pose in POSES]
    + [("wardrobe", name) for name in ROLES],
    "portraits": [("crew", "hd", "split", *smile, name) for name in ROLES for smile in ((), ("joy",))],
    "normals": [
        ("normals", "hd", "bald", *smile, name) for name in ROLES for smile in ((), ("joy",), ("turn",))
    ],
    "stage": [("trundle", "hd"), ("stage", "hd"), ("stage", "hd", "rotor"), ("goodies",)],
    "maps": [("landscapes", land, "hd") for land in LANDS],
    "icons": [("stickers", "stickers")],
}


def render(args, job):
    module, *params = job
    expr = f"import sys;sys.path.insert(0,{str(HERE)!r});import {module}"
    log = FILM / ("-".join(job) + ".log")
    with log.open("w") as output:
        result = subprocess.run(
            [
                args.blender,
                "-t",
                str(args.threads),
                "--background",
                "--factory-startup",
                "--python-exit-code",
                "2",
                "--python-expr",
                expr,
                "--",
                *params,
            ],
            cwd=ROOT,
            stdout=output,
            stderr=subprocess.STDOUT,
            check=False,
        )
    if result.returncode:
        print(log.read_text(errors="replace")[-2000:], file=sys.stderr)
        raise SystemExit(f"Blender exited with code {result.returncode}. See {log}.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("groups", choices=[*GROUPS, "all"], nargs="+", help="Sets of frames to build")
    parser.add_argument("--threads", type=int, default=6)
    parser.add_argument("--blender", default=os.environ.get("BLENDER", "blender"))
    parser.add_argument(
        "--render-only", action="store_true", help="Keep PNG frames without changing web assets"
    )
    parser.add_argument("--pack-only", action="store_true", help="Use previously rendered PNGs")
    args = parser.parse_args()
    if args.render_only and args.pack_only:
        parser.error("Choose one of --render-only and --pack-only.")
    FILM.mkdir(exist_ok=True)
    names = list(GROUPS) if "all" in args.groups else list(dict.fromkeys(args.groups))
    jobs = [job for group in names for job in GROUPS[group]]
    if not args.pack_only:
        for idx, job in enumerate(jobs):
            print(f"[{idx + 1}/{len(jobs)}]", *job, flush=True)
            render(args, job)
    if args.render_only:
        return
    # Both characters and scenery occupy the same home atlas.
    processors = {
        "views_pack": "views" in names,
        "angles": "views" in names,
        "sweep_pack": "sweep" in names,
        "cast": "cast" in names,
        "surfaces": "normals" in names,
        "horizon": "normals" in names,
        "grading": "maps" in names,
        "pack": bool({"portraits", "stage", "normals"}.intersection(names)),
        "title": "stage" in names,
        "badges": "portraits" in names or ("maps" in names and (FILM / "dad-face-joy.png").is_file()),
        "export_stickers": "icons" in names,
        "comparison": "portraits" in names or "maps" in names,
    }
    for module, active in processors.items():
        if active:
            print("Exporting", module, flush=True)
            subprocess.run([sys.executable, str(HERE / (module + ".py"))], cwd=ROOT, check=True)


if __name__ == "__main__":
    main()
