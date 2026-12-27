const AUTHOR = 'louisdibiasi';
const CACHE = 'prs';
const MAX_AGE = 60 * 1000;
const RECHECK = 2 * 60 * 1000;
const HOST = 'louisdibiasi.is-a.dev';
const VIEWS_BEFORE = 15;
const COUNTER = 'https://abacus.jasoncameron.dev';
const GRAPH_DAYS = 60;
const ZONE = 'America/New_York';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const icon = (body) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ICON = {
  merged: icon('<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="14" r="2.5"/><path d="M6 8.5v7M6 9c1 4 5 5 9.5 5"/>'),
  open: icon('<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M6 8.5v7M18 15.5V10a4 4 0 0 0-4-4h-2"/>'),
};
const day = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toLowerCase();
const view = { day: null, repo: null, all: false };
let prs = window.GH.prs;
let fetched = window.GH.fetched;

const repoName = (full) => {
  const short = full.split('/')[1];
  const isShared = prs.some((p) => p.repo !== full && p.repo.split('/')[1] === short);
  return isShared ? full : short;
};

function repoStats() {
  const map = new Map();
  for (const p of prs) {
    const s = map.get(p.repo) || { repo: p.repo, merged: 0, open: 0 };
    map.set(p.repo, { ...s, [p.state]: s[p.state] + 1 });
  }
  return [...map.values()].sort((a, b) => b.merged + b.open - a.merged - a.open);
}

const row = (p) => `<a class="row" href="${esc(p.url)}"><span class="state ${p.state}" title="${p.state}">${ICON[p.state]}</span><b>${esc(repoName(p.repo))}</b><span class="t">${esc(p.title)}</span><span class="tag ${p.state}">${p.state === 'open' ? 'in review' : 'merged'}</span><i>${day(p.date)}</i></a>`;

function renderList() {
  const list = prs
    .filter((p) => (!view.day || p.date === view.day) && (!view.repo || p.repo === view.repo))
    .sort((a, b) => b.date.localeCompare(a.date));
  const limit = matchMedia('(min-width: 1700px)').matches ? 18 : 8;
  $('#listhead').textContent = view.day ? day(view.day) : 'right now';
  $('#prs').innerHTML = (view.all ? list : list.slice(0, limit)).map(row).join('') || '<p><em>Nothing that day.</em></p>';
  $('#more').hidden = list.length <= limit;
  $('#more').textContent = view.all ? 'show less' : `show all ${list.length}`;
}

function graphDays() {
  const out = [];
  const first = prs.reduce((a, p) => (p.date < a ? p.date : a), fetched);
  for (let d = new Date(`${first}T12:00:00Z`); d.toISOString().slice(0, 10) <= fetched; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10));
  return out.slice(-GRAPH_DAYS);
}

function renderGraph() {
  const days = graphDays();
  $('#graph').innerHTML = days.map((d, i) => {
    const list = prs.filter((p) => p.date === d).sort((a, b) => a.state.localeCompare(b.state));
    const label = `${day(d)}: ${list.length} pull request${list.length === 1 ? '' : 's'}`;
    const blocks = list.map((p) => `<s class="${p.state}"></s>`).join('') || '<s class="none"></s>';
    return `<button type="button" class="col" style="--i:${i}" data-d="${d}" data-label="${label}" aria-label="${label}" aria-pressed="${d === view.day}">${blocks}</button>`;
  }).join('');
  $('#graph').scrollLeft = $('#graph').scrollWidth;
  $('#from').textContent = day(days[0]);
  $('#to').textContent = day(days[days.length - 1]);
}

function renderRepos() {
  const stats = repoStats();
  const top = Math.max(1, ...stats.map((s) => s.merged + s.open));
  const badge = (s, state, label) => (s[state] ? `<span class="badge ${state}" title="${s[state]} ${label}">${ICON[state]}${s[state]}</span>` : '');
  const bar = (s, state) => (s[state] ? `<s class="${state}" style="width:${Math.max(3, (s[state] / top) * 100)}%"></s>` : '');
  $('#repos').innerHTML = stats.map((s) => `<a class="repo" href="https://github.com/${esc(s.repo)}/pulls?q=author%3A${AUTHOR}"><span class="top"><img src="https://github.com/${esc(s.repo.split('/')[0])}.png?size=48" width="20" height="20" alt="" loading="lazy"><b>${esc(repoName(s.repo))}</b>${badge(s, 'merged', 'merged')}${badge(s, 'open', 'in review')}</span><span class="bar">${bar(s, 'merged')}${bar(s, 'open')}</span></a>`).join('');
}

function renderChips() {
  $('#chips').innerHTML = repoStats().slice(0, 7).map((s) => `<button type="button" data-repo="${esc(s.repo)}" aria-pressed="${s.repo === view.repo}">${esc(repoName(s.repo))}</button>`).join('');
}

function render() {
  const merged = prs.filter((p) => p.state === 'merged').length;
  $('#totals').innerHTML = `<b>${merged}</b> merged, <em>${prs.length - merged} in review</em>`;
  renderGraph();
  renderChips();
  renderList();
  renderRepos();
}

const toPr = (x) => ({
  repo: x.repository_url.split('/repos/')[1],
  n: x.number,
  title: x.title,
  url: x.html_url,
  state: x.pull_request.merged_at ? 'merged' : x.state,
  date: (x.pull_request.merged_at || x.created_at).slice(0, 10),
});

async function changedSince(date) {
  const query = `author:${AUTHOR}+-user:${AUTHOR}+type:pr+is:public+updated:>=${date}`;
  const items = [];
  for (let page = 1; page <= 3; page += 1) {
    const res = await fetch(`https://api.github.com/search/issues?q=${query}&per_page=100&page=${page}`, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    const body = await res.json();
    items.push(...body.items.map(toPr));
    if (items.length >= body.total_count) break;
  }
  return items;
}

async function cachedChanges() {
  try {
    const hit = JSON.parse(localStorage.getItem(CACHE));
    if (hit && hit.since === window.GH.fetched && Date.now() - hit.at < MAX_AGE) return hit;
  } catch {
    localStorage.removeItem(CACHE);
  }
  const fresh = { at: Date.now(), since: window.GH.fetched, items: await changedSince(window.GH.fetched) };
  localStorage.setItem(CACHE, JSON.stringify(fresh));
  return fresh;
}

async function update() {
  try {
    const { at, items } = await cachedChanges();
    const byUrl = new Map(prs.map((p) => [p.url, p]));
    for (const p of items) {
      if (p.state === 'closed') byUrl.delete(p.url);
      else byUrl.set(p.url, p);
    }
    const next = [...byUrl.values()];
    const today = new Date(at).toISOString().slice(0, 10);
    if (today === fetched && JSON.stringify(next) === JSON.stringify(prs)) return;
    prs = next;
    fetched = today;
    $('#graph').classList.remove('grow');
    render();
  } catch (error) {
    console.warn('Showing the saved list:', error.message);
  }
}

function startClock() {
  const tick = () => { $('#time').textContent = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: ZONE }).toLowerCase(); };
  tick();
  setInterval(tick, 15000);
  $('.clock').hidden = false;
}

async function showViews() {
  if (location.hostname !== HOST) return;
  const action = sessionStorage.getItem('counted') ? 'get' : 'hit';
  try {
    const res = await fetch(`${COUNTER}/${action}/${HOST}/views`, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(`counter ${res.status}`);
    const { value } = await res.json();
    sessionStorage.setItem('counted', '1');
    $('#views').textContent = (Number(value) + VIEWS_BEFORE).toLocaleString('en-US');
    $('.views').hidden = false;
  } catch (error) {
    console.warn('View count unavailable:', error.message);
  }
}

function startCursor() {
  if (!matchMedia('(pointer: fine)').matches) return;
  const dot = document.createElement('div');
  const label = document.createElement('em');
  dot.className = 'cursor';
  dot.setAttribute('aria-hidden', 'true');
  dot.append(label);
  document.body.append(dot);
  document.documentElement.classList.add('has-cursor');
  addEventListener('pointermove', (e) => {
    dot.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    label.textContent = e.target.closest('[data-label]')?.dataset.label || '';
    dot.classList.toggle('flip', e.clientX > innerWidth - 220);
    dot.classList.add('on');
  });
  document.documentElement.addEventListener('pointerleave', () => dot.classList.remove('on'));
}

$('#graph').onclick = (e) => {
  const col = e.target.closest('button');
  if (!col) return;
  view.day = view.day === col.dataset.d ? null : col.dataset.d;
  view.all = false;
  $('#graph').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.d === view.day));
  renderList();
};
$('#chips').onclick = (e) => {
  const chip = e.target.closest('button');
  if (!chip) return;
  view.repo = view.repo === chip.dataset.repo ? null : chip.dataset.repo;
  view.all = false;
  renderChips();
  renderList();
};
$('#more').onclick = () => {
  view.all = !view.all;
  renderList();
};

document.querySelectorAll('.live').forEach((el) => { el.hidden = false; });
render();
startClock();
startCursor();
showViews();

function startGlide() {
  if (!matchMedia('(hover: hover)').matches) return;
  const pill = document.createElement('div');
  pill.className = 'glide';
  pill.setAttribute('aria-hidden', 'true');
  document.body.append(pill);
  document.addEventListener('pointerover', (event) => {
    const item = event.target.closest('a.row, a.repo');
    if (!item) {
      pill.classList.remove('on');
      return;
    }
    const box = item.getBoundingClientRect();
    pill.style.width = `${box.width}px`;
    pill.style.height = `${box.height}px`;
    pill.style.transform = `translate(${box.left + scrollX}px, ${box.top + scrollY}px)`;
    pill.classList.add('on');
  });
  document.documentElement.addEventListener('pointerleave', () => pill.classList.remove('on'));
}

startGlide();
update();
const recheck = () => { if (document.visibilityState === 'visible') update(); };
setInterval(recheck, RECHECK);
document.addEventListener('visibilitychange', recheck);
