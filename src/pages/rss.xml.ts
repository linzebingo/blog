import type { APIRoute } from 'astro';
import { absolute, name, postPath, posts, route, siteDescription, xml } from '../lib/blog';

export const GET: APIRoute = async ({ site }) => {
  const items = (await posts()).map(({ id, data }) => {
    const url = xml(absolute(postPath(id), site));
    return '<item><title>' + xml(data.title) + '</title><link>' + url + '</link><guid>' + url +
      '</guid><pubDate>' + data.date.toUTCString() + '</pubDate><description>' + xml(data.description ?? data.title) + '</description></item>';
  }).join('');
  const siteUrl = xml(absolute(route(), site));
  const feedUrl = xml(absolute(route('rss.xml'), site));
  return new Response('<?xml version="1.0" encoding="utf-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>' +
    xml(name) + '</title><link>' + siteUrl + '</link><atom:link href="' + feedUrl + '" rel="self" type="application/rss+xml"/><description>' + xml(siteDescription) +
    '</description><language>zh-CN</language>' + items + '</channel></rss>', { headers: { 'content-type': 'application/rss+xml; charset=utf-8' } });
};
