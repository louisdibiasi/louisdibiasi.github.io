import { readFile, writeFile } from 'node:fs/promises';

const FILE = 'js/data.js';
const AUTHOR = 'louisdibiasi';

const toPr = (x) => ({
  repo: x.repository_url.split('/repos/')[1],
  n: x.number,
  title: x.title,
  url: x.html_url,
  state: x.pull_request.merged_at ? 'merged' : x.state,
  date: (x.pull_request.merged_at || x.created_at).slice(0, 10),
});

const text = await readFile(FILE, 'utf8');
const saved = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
const byUrl = new Map(saved.prs.map((p) => [p.url, p]));
const query = `author:${AUTHOR}+-user:${AUTHOR}+type:pr+is:public+updated:>=${saved.fetched}`;
let seen = 0;

for (let page = 1; page <= 10; page += 1) {
  const res = await fetch(`https://api.github.com/search/issues?q=${query}&per_page=100&page=${page}`, {
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, 'user-agent': 'site-refresh' },
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const body = await res.json();
  for (const p of body.items.map(toPr)) {
    if (p.state === 'closed') byUrl.delete(p.url);
    else byUrl.set(p.url, p);
  }
  seen += body.items.length;
  if (seen >= body.total_count) break;
}

const prs = [...byUrl.values()];
if (JSON.stringify(prs) !== JSON.stringify(saved.prs)) {
  const next = { fetched: new Date().toISOString().slice(0, 10), prs };
  await writeFile(FILE, `window.GH=${JSON.stringify(next)};\n`);
}
