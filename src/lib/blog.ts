import { getEmDashCollection, type ContentBylineCredit, type PortableTextBlock } from 'emdash';

/** Dates are stored in UTC; show them as a calendar date, not a local time. */
export const longDate = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });
export const listDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

type AnyBlock = Record<string, unknown> & { _type?: string };

function spansText(block: AnyBlock): string {
  const children = block.children as Array<{ text?: string }> | undefined;
  return children?.map((c) => c.text ?? '').join('') ?? '';
}

/** Plain text of a Portable Text body: paragraphs, headings, lists and code. */
function plainText(value: PortableTextBlock[] | undefined | null): string {
  if (!value) return '';
  return (value as AnyBlock[])
    .map((b) => (b._type === 'block' ? spansText(b) : b._type === 'code' ? String(b.code ?? '') : ''))
    .join(' ');
}

/** Minutes to read at 230 words a minute, never less than 1. */
export function readingMinutes(value: PortableTextBlock[] | undefined | null): number {
  const words = plainText(value).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}

/** URL-safe id for a heading. Stable across renders: same text, same id. */
export function headingId(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'section'
  );
}

export interface PostHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

/**
 * The post's h2/h3 outline. Ids are de-duplicated in document order, and `Heading.astro`
 * looks them up by block `_key`, so the table of contents and the rendered ids always agree.
 */
export function postOutline(value: PortableTextBlock[] | undefined | null): {
  headings: PostHeading[];
  idsByKey: Map<string, string>;
} {
  const headings: PostHeading[] = [];
  const idsByKey = new Map<string, string>();
  const seen = new Map<string, number>();
  for (const b of (value ?? []) as AnyBlock[]) {
    if (b._type !== 'block' || (b.style !== 'h2' && b.style !== 'h3')) continue;
    const text = spansText(b).trim();
    if (!text) continue;
    const base = headingId(text);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    const id = n === 0 ? base : `${base}-${n + 1}`;
    headings.push({ id, text, level: b.style === 'h2' ? 2 : 3 });
    if (typeof b._key === 'string') idsByKey.set(b._key, id);
  }
  return { headings, idsByKey };
}

/** Credits in display order. Only byline records are public; CMS user accounts never are. */
export function sortedCredits(credits: ContentBylineCredit[] | undefined): ContentBylineCredit[] {
  return [...(credits ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
}

/** "arcultus", "arcultus and Claude", "A, B and C" */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Initials for an avatar placeholder: "arcultus" -> "a", "Jane Doe" -> "JD". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return Array.from(parts[0])[0] ?? '?';
  return (Array.from(parts[0])[0] ?? '') + (Array.from(parts[parts.length - 1])[0] ?? '');
}

/** Public URL for a byline avatar stored in EmDash media. */
export function avatarUrl(storageKey: string | null | undefined): string | null {
  return storageKey ? `/_emdash/api/media/file/${storageKey}` : null;
}

/** Public URL for a media field value (local EmDash items carry `meta.storageKey` without `src`). */
export function mediaUrl(
  media: { id?: string; src?: string; meta?: Record<string, unknown> } | null | undefined,
): string | null {
  if (!media) return null;
  if (media.src) return media.src;
  const key = typeof media.meta?.storageKey === 'string' ? media.meta.storageKey : null;
  return key ? `/_emdash/api/media/file/${key}` : null;
}

/**
 * Posts about a Kogical project borrow its colors, like the project sections on the landing page:
 * the wash behind the header, the gear's ink, text selection and the focus ring. A post belongs
 * to a project when it has the project's tag or category.
 */
export interface PostProject {
  slug: 'charon' | 'fluctus';
  label: string;
  icon: string;
  /** Landing page section class: wash, ::selection and :focus-visible colors */
  sectionClass: string;
  /** CSS color for the gear and small accents */
  color: string;
}

const PROJECTS: PostProject[] = [
  { slug: 'charon', label: 'Charon', icon: '/projects/charon.svg', sectionClass: 'project-section-charon', color: 'var(--color-charon)' },
  { slug: 'fluctus', label: 'Fluctus', icon: '/projects/fluctus-small.svg', sectionClass: 'project-section-fluctus', color: 'var(--color-fluctus)' },
];

export function postProject(terms: Record<string, Array<{ slug: string }>> | undefined): PostProject | undefined {
  const slugs = new Set(Object.values(terms ?? {}).flatMap((list) => list.map((t) => t.slug)));
  return PROJECTS.find((p) => slugs.has(p.slug));
}

/** "No. 007": a post's place in the log, counting from the first post */
export function entryNumber(n: number): string {
  return `No. ${String(n).padStart(3, '0')}`;
}

/**
 * Every published post's place in the log (1 = the first post), keyed by id. Archive pages show a
 * subset of posts, so the numbers come from the whole log rather than the list being rendered.
 */
export async function entryNumbers(): Promise<Map<string, number>> {
  const { entries, error } = await getEmDashCollection('posts', { orderBy: { published_at: 'asc' } });
  if (error) throw error;
  return new Map(entries.map((p, i) => [p.id, i + 1]));
}

/** Anchor id of a post's entry in a list; the Kog dial uses one section per entry */
export const entryAnchor = (postId: string) => `entry-${postId}`;

/** Kog dial sections for a post list: every entry, newest first, labelled by title */
export function listSections(posts: Array<{ id: string; data: { title: string } }>) {
  return posts.map((p) => ({ id: entryAnchor(p.id), label: p.data.title, shortTitle: '' }));
}
