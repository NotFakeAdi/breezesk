/**
 * Prepares the character art for the site.
 *
 * The source is black linework on a white JPEG ground. Rather than hard-keying
 * the white (which leaves halos on antialiased strokes), alpha is derived from
 * darkness: white -> transparent, black -> opaque. That preserves every soft
 * edge, so the figure can overlap type cleanly on any background.
 *
 * Outputs two tinted variants so no CSS blend hacks are needed:
 *   public/breeze-ink.png    black lines, for paper surfaces
 *   public/breeze-paper.png  white lines, for ink surfaces
 *
 * Usage: node scripts/prep-art.js [pathToSource]
 */
const sharp = require("sharp");

const SRC =
  process.argv[2] ||
  "C:/Users/Aditya/Downloads/RustyArtist _ yuki _ yui _ hiki reprinted with______.jpg";
const SCALE = 4;

(async () => {
  const meta = await sharp(SRC).metadata();
  const tm = await sharp(SRC)
    .trim({ background: "#ffffff", threshold: 18 })
    .toBuffer({ resolveWithObject: true });
  const w = tm.info.width * SCALE;
  const h = tm.info.height * SCALE;

  // The JPEG carries a white margin around the drawing. Trim it first so the
  // figure reaches the frame edge — otherwise it floats with a hard cut that
  // no gradient can hide.
  const trimmed = await sharp(SRC)
    .trim({ background: "#ffffff", threshold: 18 })
    .toBuffer();

  const { data, info } = await sharp(trimmed)
    .resize(w, h, { kernel: "lanczos3", fit: "fill" })
    .greyscale()
    .normalise()
    .linear(1.25, -18)
    .sharpen({ sigma: 1.1 })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const px = info.width * info.height;

  const tint = (r, g, b) => {
    const out = Buffer.alloc(px * 4);
    for (let i = 0; i < px; i++) {
      const lum = data[i * info.channels];
      let a = 255 - lum;
      a = Math.round(255 * Math.pow(a / 255, 0.78)); // deepen mid alphas
      out[i * 4] = r;
      out[i * 4 + 1] = g;
      out[i * 4 + 2] = b;
      out[i * 4 + 3] = a;
    }
    return out;
  };

  const opts = { raw: { width: info.width, height: info.height, channels: 4 } };

  await sharp(tint(10, 10, 10), opts)
    .png({ compressionLevel: 9 })
    .toFile("public/breeze-ink.png");

  await sharp(tint(242, 241, 237), opts)
    .png({ compressionLevel: 9 })
    .toFile("public/breeze-paper.png");

  console.log(`source ${meta.width}x${meta.height} -> output ${info.width}x${info.height}`);
})();
