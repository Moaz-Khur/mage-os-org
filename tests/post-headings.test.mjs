import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const postDir = fileURLToPath(new URL('../src/data/post', import.meta.url));
const posts = readdirSync(postDir).filter((name) => /\.mdx?$/.test(name));

// Markdown headings with their line numbers, skipping fenced code, where `#` starts a shell comment.
const headings = (source) => {
  let fenced = false;
  return source.split('\n').flatMap((line, index) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const match = !fenced && line.match(/^(#{1,6}) /);
    return match ? [{ level: match[1].length, line: index + 1 }] : [];
  });
};

test('posts have no h1 in the body: the layout renders the title as the h1', () => {
  const found = posts.flatMap((name) =>
    headings(readFileSync(join(postDir, name), 'utf8'))
      .filter(({ level }) => level === 1)
      .map(({ line }) => `${name}:${line}`)
  );
  assert.deepEqual(found, [], 'Start sections with ##');
});

test('release posts start their sections at h2', () => {
  const found = posts
    .filter((name) => /-release\.mdx?$/.test(name))
    .filter((name) => headings(readFileSync(join(postDir, name), 'utf8'))[0]?.level > 2);
  assert.deepEqual(found, [], 'Move every heading up one level: ### to ## and #### to ###');
});
