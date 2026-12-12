import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { getEmDashCollection } from 'emdash';
import { sortedCredits } from '../../lib/blog';

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const GET: APIRoute = async (context) => {
  const { entries: posts, error } = await getEmDashCollection('posts', {
    orderBy: { published_at: 'desc' },
    limit: 50,
  });
  if (error) throw error;

  return rss({
    title: 'Kogical blog',
    description: 'Build notes, release notes and small finds from Kogical.',
    site: context.site ?? context.url.origin,
    // RSS's own <author> wants an email address; bylines go in <dc:creator> instead
    xmlns: { dc: 'http://purl.org/dc/elements/1.1/' },
    items: posts.map((post) => ({
      title: post.data.title,
      link: `/blog/${post.id}/`,
      pubDate: post.data.publishedAt ?? undefined,
      description: post.data.excerpt ?? undefined,
      categories: [...(post.data.terms?.category ?? []), ...(post.data.terms?.tag ?? [])].map((t) => t.label),
      customData: sortedCredits(post.data.bylines)
        .map((c) => `<dc:creator>${escapeXml(c.byline.displayName)}</dc:creator>`)
        .join(''),
    })),
  });
};
