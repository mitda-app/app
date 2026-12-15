# Renders the wave from scene.rml into the frame sheets the app plays (src/components/waving-hand.tsx):
# assets/images/brand/wave.webp and wave-dark.webp, FRAMES frames at 60 fps in a grid of COLS, each CELL px.
# The app plays the sheet instead of the .riv, so it needs no Rive runtime and the wave updates over the air.
# Run after scene.rml changes: python docs/design/logo/rive/sheet.py   (needs the `rive` CLI and Pillow)
# If FRAMES or COLS change, change `handWave` in src/constants/theme.ts with them.
import os, subprocess, tempfile
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..", "..", "..")
FRAMES, COLS, CELL = 116, 11, 240                       # as many as ../rive-wordmark/build.py prints for the hand's wave
BACKDROP, INK = 29, 253                                 # blue channel of the capture's backdrop and of the hand (#004AFD)

with tempfile.TemporaryDirectory() as tmp:
    cmds = "".join(f"screenshot {tmp}/{i:03d}.png\nadvance 1\n" for i in range(FRAMES)) + "quit\n"
    subprocess.run(["rive", HERE, "--commands"], input=cmds, text=True, check=True, capture_output=True, shell=os.name == "nt")
    rows = -(-FRAMES // COLS); alpha = Image.new("L", (COLS * CELL, rows * CELL))
    for i in range(FRAMES):
        # The capture has no alpha: the hand's coverage is how far the blue channel is from the backdrop's.
        blue = Image.open(f"{tmp}/{i:03d}.png").convert("RGB").getchannel("B").resize((CELL, CELL), Image.LANCZOS)   # captured at the artboard's 640
        alpha.paste(blue.point(lambda v: max(0, min(255, round((v - BACKDROP) * 255 / (INK - BACKDROP))))), ((i % COLS) * CELL, (i // COLS) * CELL))
for name, rgb in (("wave", (0x00, 0x4A, 0xFD)), ("wave-dark", (0x3A, 0x67, 0xFF))):
    sheet = Image.new("RGBA", alpha.size, rgb + (0,)); sheet.putalpha(alpha)
    out = os.path.join(ROOT, "assets", "images", "brand", name + ".webp"); sheet.save(out, lossless=True, method=6, exact=True)
    print("wrote", os.path.normpath(out), sheet.size, os.path.getsize(out) // 1024, "kB")
