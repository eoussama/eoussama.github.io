import type { CollectionEntry } from "astro:content";

import type { Lang } from "~/i18n/langs";

import { getCollection } from "astro:content";

import { DEFAULT_LANG } from "~/i18n/langs";



export type Post = {
  slug: string;
  /** The language the post is written in: the page's, or English when it has no version in it. */
  lang: Lang;
  entry: CollectionEntry<"posts">;
  minutes: number;
};

/** Japanese characters, counted one by one rather than as words. */
const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/gu;

/**
 * About how long a text takes to read (a post, a project's story): 200 words a minute, or 400 characters for
 * Japanese.
 *
 * @param body - The post's Markdown
 * @returns Minutes, at least one
 */
export function readingTime(body = ""): number {
  // A chart's data is looked at, not read (lib/prose-charts.ts): a block fenced with three
  // backticks or tildes or more, whatever its lines end with.
  const text = body.replace(/\r\n?/g, "\n").replace(/^(`{3,}|~{3,})chart\b[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, "");
  const cjk = text.match(JAPANESE)?.length ?? 0;
  const words = text.replace(JAPANESE, " ").split(/\s+/).filter(Boolean).length;

  return Math.max(1, Math.round(words / 200 + cjk / 400));
}

/** Each language's posts, once read, in a build. */
const read = new Map<Lang, Promise<Post[]>>();

/**
 * Every post, newest first, each in the page's language when it was written in it
 * and in English otherwise. Drafts only show in development.
 *
 * @param lang - The page's language
 * @returns The posts
 */
export function getPosts(lang: Lang): Promise<Post[]> {
  // Each language's posts are read once a build: every page that lists, links or counts
  // them asks again. While writing, they are read anew, as the posts change under them.
  if (import.meta.env.DEV) {
    return readPosts(lang);
  }

  let posts = read.get(lang);

  if (!posts) {
    posts = readPosts(lang);
    read.set(lang, posts);
  }

  return posts;
}

/**
 * Every post, as getPosts() gives them, read from the collection.
 *
 * @param lang - The page's language
 * @returns The posts
 */
async function readPosts(lang: Lang): Promise<Post[]> {
  const entries = await getCollection("posts", ({ data }) => import.meta.env.DEV || !data.draft);
  const slugs = [...new Set(entries.map(entry => entry.id.split("/")[0]!))];

  return slugs
    .map((slug) => {
      const entry = entries.find(e => e.id === `${slug}/${lang}`) ?? entries.find(e => e.id === `${slug}/${DEFAULT_LANG}`);

      if (!entry) {
        return null;
      }

      return { slug, lang: entry.id.split("/")[1] as Lang, entry, minutes: readingTime(entry.body) };
    })
    .filter(post => post !== null)
    .sort((a, b) => b.entry.data.date.getTime() - a.entry.data.date.getTime());
}

/**
 * The posts about a project, newest first, as getPosts() gives them.
 *
 * @param project - The project's id, its file's name
 * @param lang - The page's language
 * @returns The posts that list it among their projects
 */
export async function postsAbout(project: string, lang: Lang): Promise<Post[]> {
  // A post is about a project when its English version says so, or the version in the
  // page's language: a translation needn't repeat the list.
  const english = new Set((await getPosts(DEFAULT_LANG)).filter(post => post.entry.data.projects.includes(project)).map(post => post.slug));

  return (await getPosts(lang)).filter(post => english.has(post.slug) || post.entry.data.projects.includes(project));
}

/**
 * A post's path inside the site, before the language prefix.
 *
 * @param post - The post
 * @returns Its path, such as "posts/hello/"
 */
export function postPath(post: Post): string {
  return `posts/${post.slug}/`;
}
