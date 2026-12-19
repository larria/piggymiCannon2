from pack_workers import *

poses = ["focus", "blink", "laugh", "glee", "sob", "start", "wink", "pant", "tired", "dizzy", "rage", "look"]
faces = ["mimi", "dad", "fox", "fish"]
tile = 236
sheet = Image.new("RGBA", (tile * 8, tile * 8))
preview = Image.new("RGB", (12 * 119, 4 * 117), "#E7F5F1")


def keyline(image):
    a = image.getchannel("A").point(lambda v: 255 if v > 142 else 0)
    stroke = Image.new("RGBA", image.size, "#391D18")
    stroke.putalpha(
        a.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(0.53)).point(lambda v: 0.58 * v)
    )
    stroke.alpha_composite(image)
    return stroke


for n, id in enumerate(faces):
    for m, act in enumerate(poses):
        name = "actor-" + id + "-" + act
        shot = get(name)
        im = grade(scale(shot, tile), 1.132, 1.083, 1.027)
        im = keyline(im)
        i = n * len(poses) + m
        sheet.paste(im, (tile * (i % 8), tile * (i // 8)))
        tiny = scale(im, 115)
        preview.paste(tiny, (m * 119, n * 117), tiny)
for n, role in enumerate(faces):
    for col, feature in enumerate(("vest", "cuff", "paw", "tail")):
        if col == 3 and n < 2:
            continue
        i = 48 + n * 4 + col
        im = grade(scale(get("wardrobe-" + role + "-" + feature), tile), 1.106, 1.039, 1.018)
        sheet.paste(keyline(im), (tile * (i % 8), tile * (i // 8)))
save(sheet, "players", 92)
preview.save("emotes.png")
