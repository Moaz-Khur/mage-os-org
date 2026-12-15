import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { load } from 'js-yaml';

const postDir = fileURLToPath(new URL('../src/data/post', import.meta.url));

// Each post's front matter and body. `offset` is the number of lines before
// the body, so reported line numbers point into the file.
const posts = readdirSync(postDir)
  .filter((name) => /\.mdx?$/.test(name))
  .map((name) => {
    const source = readFileSync(join(postDir, name), 'utf8');
    const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
    return match
      ? {
          name,
          data: load(match[1]) ?? {},
          body: source.slice(match[0].length),
          offset: match[0].split('\n').length - 1,
        }
      : { name, data: {}, body: source, offset: 0 };
  });

// Markdown headings with their line numbers, skipping fenced code, where `#` starts a shell comment.
const headings = (body, offset = 0) => {
  let fenced = false;
  return body.split('\n').flatMap((line, index) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const match = !fenced && line.match(/^(#{1,6}) /);
    return match ? [{ level: match[1].length, line: offset + index + 1 }] : [];
  });
};

test('posts have no h1 in the body: the layout renders the title as the h1', () => {
  const found = posts.flatMap(({ name, body, offset }) =>
    headings(body, offset)
      .filter(({ level }) => level === 1)
      .map(({ line }) => `${name}:${line}`)
  );
  assert.deepEqual(found, [], 'Start sections with ##');
});

// Release posts as the site lists them: by category, as findReleasePosts in
// src/utils/blog.ts does, whatever the file is named.
test('release posts start their sections at h2', () => {
  const releases = posts.filter(
    ({ data }) =>
      String(data.category ?? '')
        .trim()
        .toLowerCase() === 'releases'
  );
  assert.ok(releases.length > 0, 'no posts in the Releases category');
  const found = releases.filter(({ body }) => headings(body)[0]?.level > 2).map(({ name }) => name);
  assert.deepEqual(found, [], 'Move every heading up one level: ### to ## and #### to ###');
});
