import { getCollection } from 'astro:content';

export const name = '剑与魔法';
export const siteDescription = '记录技术、效率、思考与生活的探索，像一场缓慢而长久的冒险。';
const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export function route(path = '') {
  return [base, path.replace(/^\/+/, '')].join('/');
}

export function absolute(path: string, site: URL | undefined) {
  if (!site) throw new Error('Astro site must be configured');
  return new URL(path, site).href;
}

export function postPath(id: string) {
  return route(id.split('/').map(encodeURIComponent).join('/') + '/');
}

export function dateLabel(date: Date) {
  return date.toISOString().slice(0, 10);
}

export async function posts() {
  return (await getCollection('posts')).sort((a, b) =>
    b.data.date.valueOf() - a.data.date.valueOf() || a.id.localeCompare(b.id));
}

export function xml(value: string) {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
  return value.replace(/[&<>"']/g, char => entities[char]);
}
