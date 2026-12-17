import type { APIRoute } from 'astro';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { dateLabel, name, posts, xml } from '../../lib/blog';

export async function getStaticPaths() {
  const entries = await posts();
  return entries.map(post => ({
    params: { slug: post.id },
    props: { post },
  }));
}

const travelerB64 = readFileSync(join(process.cwd(), 'public/art/traveler.png')).toString('base64');

function wrapText(input: string, maxUnits: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  let units = 0;
  for (const ch of input.trim()) {
    const w = /[\u2e80-\u9fff\uff00-\uffef「」《》【】、。，！？：；]/.test(ch) ? 1 : 0.56;
    if (units + w > maxUnits && line) {
      lines.push(line.trim());
      if (lines.length === maxLines) {
        const last = lines[maxLines - 1];
        lines[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…';
        return lines;
      }
      line = ch;
      units = w;
    } else {
      line += ch;
      units += w;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

export const GET: APIRoute = async ({ props }) => {
  const { post } = props as { post: Awaited<ReturnType<typeof posts>>[number] };
  const titleLines = wrapText(post.data.title, 16, 3);
  const descLines = post.data.description ? wrapText(post.data.description, 30, 2) : [];
  const tags = post.data.tags.slice(0, 4).map(t => `#${t}`).join('   ');
  const date = dateLabel(post.data.date);

  const titleSize = titleLines.length >= 3 ? 50 : 56;
  const titleLineHeight = titleLines.length >= 3 ? 68 : 76;
  const titleStartY = titleLines.length === 1 ? 292 : titleLines.length === 2 ? 256 : 228;
  const descStartY = titleStartY + titleLines.length * titleLineHeight + 24;

  const titleSvg = titleLines
    .map((line, i) => `<text x="84" y="${titleStartY + i * titleLineHeight}" font-size="${titleSize}" font-weight="700" fill="#292521">${xml(line)}</text>`)
    .join('\n  ');

  const descSvg = descLines
    .map((line, i) => `<text x="84" y="${descStartY + i * 38}" font-size="25" font-weight="400" fill="#665a50">${xml(line)}</text>`)
    .join('\n  ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="glow" cx="80%" cy="22%" r="65%">
      <stop offset="0%" stop-color="#f3dfc0" stop-opacity="0.72" />
      <stop offset="100%" stop-color="#f8f4ea" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="accent-line" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#8a492a" stop-opacity="0.85" />
      <stop offset="100%" stop-color="#8a492a" stop-opacity="0.15" />
    </linearGradient>
  </defs>
  <style>
    text { font-family: "PingFang SC", "Noto Sans CJK SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif; }
  </style>
  <rect width="1200" height="630" fill="#f8f4ea" />
  <rect width="1200" height="630" fill="url(#glow)" />
  <rect x="34" y="34" width="1132" height="562" rx="18" fill="none" stroke="#3e3024" stroke-opacity="0.12" stroke-width="1.5" />

  <image href="data:image/png;base64,${travelerB64}" x="84" y="74" width="44" height="44" image-rendering="pixelated" />
  <text x="142" y="105" font-size="26" font-weight="600" fill="#292521" letter-spacing="2">${xml(name)}</text>
  <text x="1116" y="104" text-anchor="end" font-size="22" fill="#665a50">${xml(date)}</text>
  <line x1="84" y1="142" x2="1116" y2="142" stroke="#3e3024" stroke-opacity="0.11" stroke-width="1" />

  ${titleSvg}
  ${descSvg}

  <rect x="84" y="514" width="110" height="3" rx="1.5" fill="url(#accent-line)" />
  <text x="84" y="556" font-size="22" font-weight="500" fill="#8a492a">${xml(tags)}</text>
  <text x="1116" y="556" text-anchor="end" font-size="20" fill="#665a50">linzebingo.github.io/blog</text>
</svg>`;

  const png = await sharp(Buffer.from(svg)).png({ palette: true, compressionLevel: 9 }).toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png' },
  });
};
