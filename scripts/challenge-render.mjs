// Renders 今日の発話チャレンジ cards from marketing/social/challenges.json to
// public/promo/challenge-<date>.png (1080x1080), ready to attach to a Facebook post.
//
//   pnpm challenge:render              # the newest entry (last in the file)
//   pnpm challenge:render 2026-12-03   # one date (several dates are fine)
//   pnpm challenge:render --all        # every entry
//
// Uses the same fonts as the promo cards (marketing/social/fonts) and the real logo mark
// from assets/brand/mark.svg.
import { Resvg } from '@resvg/resvg-js';
import fs from 'node:fs';
import path from 'node:path';

import { SIZE, challenge } from '../marketing/social/templates.mjs';

const root = process.cwd();
const socialDir = path.join(root, 'marketing', 'social');
const fontDir = path.join(socialDir, 'fonts');
const outDir = path.join(root, 'public', 'promo');

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(socialDir, name), 'utf8'));
}

function readMarkInner() {
  const svg = fs.readFileSync(path.join(root, 'assets', 'brand', 'mark.svg'), 'utf8');
  const match = /<svg[^>]*>([\s\S]*)<\/svg>/.exec(svg);
  if (!match) throw new Error('assets/brand/mark.svg: no <svg> root found');
  return match[1].replace(/<!--[\s\S]*?-->/g, '').trim();
}

function validate(item) {
  const where = `challenge ${item.date ?? '(no date)'}`;
  if (typeof item.instruction !== 'string' || !item.instruction.trim()) {
    throw new Error(`${where}: "instruction" is required`);
  }
  if (!Array.isArray(item.lines) || item.lines.length === 0 || item.lines.length > 4) {
    throw new Error(`${where}: "lines" must hold 1-4 lines`);
  }
  if (item.lines.some((line) => typeof line !== 'string' || !line.trim())) {
    throw new Error(`${where}: every line needs text`);
  }
}

function main() {
  for (const name of ['NotoSansCJKjp-Regular.otf', 'NotoSansCJKjp-Bold.otf']) {
    if (!fs.existsSync(path.join(fontDir, name))) {
      throw new Error(`missing font ${name}: run \`pnpm social:render\` once to download it`);
    }
  }
  const brand = readJson('brand.json');
  const { challenges } = readJson('challenges.json');
  const markInner = readMarkInner();

  const args = process.argv.slice(2);
  let selected;
  if (args.includes('--all')) {
    selected = challenges;
  } else if (args.length) {
    selected = args.map((date) => {
      const found = challenges.find((item) => item.date === date);
      if (!found) throw new Error(`no challenge for ${date} in challenges.json`);
      return found;
    });
  } else {
    selected = challenges.slice(-1);
  }
  if (selected.length === 0) throw new Error('challenges.json has no entries');

  fs.mkdirSync(outDir, { recursive: true });
  for (const item of selected) {
    validate(item);
    const svg = challenge(item, brand, markInner);
    const png = new Resvg(svg, {
      fitTo: { mode: 'width', value: SIZE },
      font: { fontDirs: [fontDir], loadSystemFonts: false, defaultFontFamily: 'Noto Sans CJK JP' },
    })
      .render()
      .asPng();
    const target = path.join(outDir, `challenge-${item.date}.png`);
    fs.writeFileSync(target, png);
    console.log(
      `[challenge-render] ${path.relative(root, target)} (${Math.round(png.length / 1024)} KB)`
    );
  }
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exit(1);
}
