import type { APIRoute } from 'astro';
import { absolute, route } from '../lib/blog';

export const GET: APIRoute = ({ site }) =>
  new Response('User-agent: *\nAllow: /\nSitemap: ' + absolute(route('sitemap.xml'), site) + '\n', {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
