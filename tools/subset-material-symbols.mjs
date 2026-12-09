/**
 * Writes a copy of the Material Symbols Rounded font that holds only the icons the app can show.
 *
 * Material Symbols draws each icon from a ligature (the text "menu" becomes the menu icon), so the
 * full font carries all ~4,000 icons in 1.4 MB. That is too slow to load before the browser gives up
 * waiting and shows icon names as text. This script collects every lowercase word in the app's
 * source, content, and AtlasNG packages, keeps the words that spell an icon, and writes a font with
 * only those icons plus the characters that spell them.
 *
 * Collecting every word, not only known icon bindings, adds some unused icons but finds every icon
 * name written out in code or content. Names assembled at runtime (for example `'arrow_' + side`)
 * are not found.
 *
 * Usage: node tools/subset-material-symbols.mjs <output-dir>
 */
import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import fontverter from 'fontverter';
import * as hb from 'harfbuzzjs';
import subsetFont from 'subset-font';

const FONT_FILE =
  'node_modules/@fontsource-variable/material-symbols-rounded/files/material-symbols-rounded-latin-fill-normal.woff2';
const SOURCE_GLOBS = ['src/**/*.{ts,html}', 'public/**/*.{yaml,yml,json,md}', 'node_modules/@atlasng/*/fesm2022/*.mjs'];
const SPEC_FILE = /\.spec\.ts$/;
/** Characters that spell icon names. Keeping them lets the subset still form the ligatures. */
const NAME_CHARACTERS = 'abcdefghijklmnopqrstuvwxyz0123456789_';

const outputDir = process.argv[2];
if (!outputDir) {
  throw new Error('Usage: node tools/subset-material-symbols.mjs <output-dir>');
}

/**
 * Opens a font for shaping.
 *
 * @param {Buffer} bytes WOFF2 font data.
 * @returns {Promise<{ face: hb.Face, font: hb.Font, ligature: (word: string) => number | undefined }>}
 *   The font, with a `ligature` function that returns the glyph a word forms, if it forms exactly one.
 */
async function openFont(bytes) {
  const face = new hb.Face(new hb.Blob(await fontverter.convert(bytes, 'truetype')));
  const font = new hb.Font(face);
  const ligature = (word) => {
    const buffer = new hb.Buffer();
    buffer.addText(word);
    buffer.guessSegmentProperties();
    hb.shape(font, buffer);
    const glyphs = buffer.getGlyphInfos();
    return glyphs.length === 1 ? glyphs[0].codepoint : undefined;
  };
  return { face, font, ligature };
}

const fullBytes = readFileSync(FONT_FILE);
const full = await openFont(fullBytes);

/** Maps each icon glyph to its Private Use Area codepoint, which the subsetter keeps by codepoint. */
const codepointByGlyph = new Map();
for (const codepoint of full.face.collectUnicodes()) {
  const glyph = full.font.nominalGlyph(codepoint);
  if (glyph !== undefined && !codepointByGlyph.has(glyph)) {
    codepointByGlyph.set(glyph, codepoint);
  }
}

const words = new Set();
for (const file of globSync(SOURCE_GLOBS).filter((path) => !SPEC_FILE.test(path))) {
  for (const [word] of readFileSync(file, 'utf8').matchAll(/[a-z0-9_]{2,}/g)) {
    words.add(word);
  }
}

const codepointByName = new Map();
for (const word of words) {
  const codepoint = codepointByGlyph.get(full.ligature(word));
  if (codepoint !== undefined) {
    codepointByName.set(word, codepoint);
  }
}
const iconNames = [...codepointByName.keys()];
const codepoints = new Set(codepointByName.values());
const subsetBytes = await subsetFont(fullBytes, NAME_CHARACTERS + String.fromCodePoint(...codepoints), {
  targetFormat: 'woff2',
  noLayoutClosure: true,
});

const subset = await openFont(subsetBytes);
const broken = iconNames.filter((name) => subset.ligature(name) === undefined);
if (broken.length > 0) {
  throw new Error(`The subset font no longer forms these icons: ${broken.join(', ')}`);
}

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, basename(FONT_FILE)), subsetBytes);
process.stdout.write(
  `Material Symbols: kept ${codepoints.size} icons, ${Math.round(subsetBytes.length / 1024)} kB ` +
    `(full font ${Math.round(fullBytes.length / 1024)} kB)\n`,
);
