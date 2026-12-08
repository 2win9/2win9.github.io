import { execFileSync } from 'node:child_process';
import { getCollection, type CollectionEntry } from 'astro:content';

export const categories = [
  { id: 'notes', label: '공부 기록', description: '이해한 개념을 내 언어로.' },
  { id: 'logs', label: '개발 기록', description: '만들며 마주친 문제와 해결 과정.' },
  { id: 'thoughts', label: '생각', description: '개발 사이사이, 남겨 두고 싶은 이야기.' },
] as const;

export function withBase(path = '') {
  return `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path.replace(/^\/+/, '')}`;
}

export function postUrl(post: CollectionEntry<'posts'>) {
  return withBase(`posts/${encodeURI(post.id)}/`);
}

function getPostAdditionOrder() {
  const order = new Map<string, number>();
  try {
    const history = execFileSync('git', [
      'log', '--first-parent', '--reverse', '--no-renames', '--diff-filter=A',
      '--format=%x00commit%x00', '--name-only', '-z', '--', 'src/content/posts/',
    ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

    let commitOrder = 0;
    for (const entry of history.split('\0')) {
      if (entry === 'commit') {
        commitOrder += 1;
      } else if (entry) {
        order.set(entry.replace(/^\n/, ''), commitOrder);
      }
    }
  } catch {
    // Builds from a source archive can still fall back to the post ID.
  }
  return order;
}

export async function getPosts() {
  const posts = await getCollection('posts', ({ data }) => data.published);
  const additionOrder = getPostAdditionOrder();

  return posts.sort((a, b) => {
    const aOrder = additionOrder.get(a.filePath ?? '') ?? 0;
    const bOrder = additionOrder.get(b.filePath ?? '') ?? 0;
    return b.data.pubDate.valueOf() - a.data.pubDate.valueOf()
      || bOrder - aOrder
      || a.id.localeCompare(b.id, 'ko');
  });
}

export function formatDate(date: Date) {
  return new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Seoul',
  }).format(date).replaceAll('-', '.');
}

export function categoryLabel(id: string) {
  return categories.find((item) => item.id === id)?.label || id;
}

export function httpsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch { return null; }
}
