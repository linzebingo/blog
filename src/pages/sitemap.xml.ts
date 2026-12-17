import type { APIRoute } from 'astro';
import { absolute, postPath, posts, route, xml } from '../lib/blog';

export const GET: APIRoute = async ({ site }) => {
  const entries = await posts();
  const paths = [route(), route('archive/'), route('about/'), ...entries.map(post => postPath(post.id))];
  const urls = paths.map(path => '<url><loc>' + xml(absolute(path, site)) + '</loc></url>').join('');
  return new Response('<?xml version="1.0" encoding="utf-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls + '</urlset>',
    { headers: { 'content-type': 'application/xml; charset=utf-8' } });
};
