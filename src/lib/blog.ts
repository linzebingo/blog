import { getCollection, type CollectionEntry } from 'astro:content';

export const name = '剑与星光';
export const siteDescription = '把每一次思考、每一次与世界碰撞的火花都留在这里。去触碰、去连接，这就是我的冒险！';
const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export function route(path = '') {
  return [base, path.replace(/^\/+/, '')].join('/');
}

export const aboutPath = route('#about');

export function absolute(path: string, site: URL | undefined) {
  if (!site) throw new Error('Astro site must be configured');
  return new URL(path, site).href;
}

export function postPath(id: string) {
  return route(id.split('/').map(encodeURIComponent).join('/') + '/');
}

export function postTagPath(tag: string) {
  return route('posts/tag/' + encodeURIComponent(tag) + '/');
}

export function postTags(entries: readonly CollectionEntry<'posts'>[]) {
  return [...new Set(entries.flatMap(post => post.data.tags))];
}

export function dateLabel(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function readingMinutes(body = '') {
  const plain = body.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ').replace(/[#>*_\-\[\]()!]/g, ' ');
  const cjk = (plain.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const latin = (plain.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9]+/g) ?? []).length;
  return Math.max(1, Math.round(cjk / 380 + latin / 200));
}

export async function posts() {
  return (await getCollection('posts')).sort((a, b) =>
    b.data.date.valueOf() - a.data.date.valueOf() || a.id.localeCompare(b.id));
}

export function xml(value: string) {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
  return value.replace(/[&<>"']/g, char => entities[char]);
}
