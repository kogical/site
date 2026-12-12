import { defineLiveCollection } from 'astro:content';
import { emdashLoader } from 'emdash/runtime';

// EmDash content (posts, pages) is read at request time through this live collection.
export const collections = {
  _emdash: defineLiveCollection({ loader: emdashLoader() }),
};
