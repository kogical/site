import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { getEmDashCollection } from 'emdash';

export const GET: APIRoute = async (context) => {
  const { entries: posts, error } = await getEmDashCollection('posts', {
    orderBy: { published_at: 'desc' },
    limit: 50,
  });
  if (error) throw error;

  return rss({
    title: 'Kogical blog',
    description: 'Notes and updates from Kogical.',
    site: context.site ?? context.url.origin,
    items: posts.map((post) => ({
      title: post.data.title,
      link: `/blog/${post.id}/`,
      pubDate: post.data.publishedAt ?? undefined,
      description: post.data.excerpt ?? undefined,
    })),
  });
};
