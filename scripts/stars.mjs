#!/usr/bin/env node
// Keeps docs/data up to date. Needs Node 20 or later, no packages. Commands: see `node scripts/stars.mjs help`.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';

const USER = 'amirkiarafiei';
const at = p => new URL('../' + p, import.meta.url);
const json = p => JSON.parse(readFileSync(at(p), 'utf8'));
const STARS = 'docs/data/stars.json', NOTES = 'docs/data/notes.json';
const topics = json('agent/topics.json');
const notes = existsSync(at(NOTES)) ? json(NOTES) : {};
const load = () => existsSync(at(STARS)) ? json(STARS) : { items: [] };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// One entry per line, so that a git diff shows which repositories changed.
const saveNotes = () => writeFileSync(at(NOTES), '{\n' + Object.keys(notes).sort((a, b) => a - b).map(k => `${JSON.stringify(k)}: ${JSON.stringify(notes[k])}`).join(',\n') + '\n}\n');
const saveStars = ({ items, ...head }) => writeFileSync(at(STARS), JSON.stringify(head).slice(0, -1) + ',"items":[\n' + items.map(s => JSON.stringify(s)).join(',\n') + '\n]}\n');

/** Public stars only. This request must never carry a login: a logged-in request also returns private repositories. */
async function fetchStars() {
  const out = [];
  for (let page = 1; ; page++) {
    let r;
    for (let i = 0; i < 3; i++) {
      r = await fetch(`https://api.github.com/users/${USER}/starred?per_page=100&page=${page}`, { headers: { Accept: 'application/vnd.github.star+json', 'User-Agent': 'stars-sync' } }).catch(e => ({ ok: false, status: e.message }));
      if (r.ok) break; await sleep(2000 * (i + 1));
    }
    if (!r.ok) throw Error(`GitHub answered ${r.status} on page ${page}. Nothing was changed.`);
    const part = await r.json();
    for (const { repo: x, starred_at } of part) {
      if (x.private !== false || x.visibility !== 'public') throw Error('GitHub returned a repository that is not public. Nothing was changed. Check that no login is attached to the request.');
      out.push({ id: x.id, owner: x.owner.login, name: x.name, full_name: x.full_name, url: x.html_url, avatar: x.owner.avatar_url, description: x.description, language: x.language, topics: x.topics, stars: x.stargazers_count, forks: x.forks_count, updated_at: x.pushed_at, archived: x.archived, license: x.license?.spdx_id ?? null, homepage: x.homepage || null, starred_at });
    }
    if (part.length < 100) return out;
  }
}

async function sync(force) {
  const old = load().items, items = [...new Map((await fetchStars()).map(s => [s.id, s])).values()];
  if (!force && items.length < old.length * 0.9) throw Error(`Only ${items.length} stars, before ${old.length}. Nothing was changed. If this is correct, run: sync --force`);
  const ids = new Set(items.map(s => s.id)), had = new Set(old.map(s => s.id)), colors = json('scripts/language-colors.json');
  const langs = [...new Set(items.map(s => s.language).filter(Boolean))].sort();
  const names = topics.map(t => t.name), last = ['Learning and awesome lists', 'Others']; // shown last on the page
  saveStars({ synced_at: new Date().toISOString(), topics: [...names.filter(n => !last.includes(n)), ...last.filter(n => names.includes(n))], languages: Object.fromEntries(langs.map(l => [l, colors[l] || '#8b949e'])), items });
  // A repository that lost its star, was deleted or became private loses its note too.
  for (const id of Object.keys(notes)) if (!ids.has(+id)) delete notes[id];
  saveNotes();
  console.log(`${items.length} public stars. New: ${items.filter(s => !had.has(s.id)).length}. Removed: ${old.filter(s => !ids.has(s.id)).length}.`);
}

const pending = () => load().items.filter(s => !notes[s.id]?.summary);

async function facts(s) {
  let readme = null;
  for (const f of ['README.md', 'readme.md', 'README.rst', 'README']) {
    const r = await fetch(`https://raw.githubusercontent.com/${s.full_name}/HEAD/${f}`).catch(() => null);
    if (r?.ok) { readme = (await r.text()).slice(0, 9000); break; }
  }
  return { id: s.id, full_name: s.full_name, description: s.description, language: s.language, topics: s.topics, readme_start: readme };
}

const prompt = () => readFileSync(at('agent/system-prompt.md'), 'utf8').replace('{{TOPICS}}', () => topics.map((t, i) => `${i + 1}. ${t.name}\n   In: ${t.in}\n   Out: ${t.out}`).join('\n'));
const S = { type: 'string' }, L = { type: 'array', items: S };
const FIELDS = { topic: { type: 'string', enum: topics.map(t => t.name) }, suggested_topic: { type: ['string', 'null'] }, summary: S, tags: L, keywords: L, similar_tools: L, confidence: { type: 'string', enum: ['high', 'medium', 'low'] } };
const obj = p => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false });
const SCHEMA = obj({ notes: { type: 'array', items: obj({ id: { type: 'integer' }, ...FIELDS }) } });
const GROUP = `

# Several repositories

You receive a list of repositories. Do all the steps for each one separately, and return one entry for each, with its \`id\`. Never move a fact from one repository to another. Search the web at least once for each repository, before you write its entry. The last entry needs the same care as the first. Give each entry 20 to 25 good keywords, or fewer when the project is very small.`;
const BUZZ = /\b(seamless(ly)?|powerful|robust|leverag(e|es|ing)|cutting-edge|next-generation|supercharg(e|es|ed)|unlocks?|empowers?|effortless(ly)?|revolutionary)\b/i;

/** Returns the reasons why a note is not acceptable. An empty list means that it is good. */
function problems(id, n, known) {
  const bad = [], text = l => Array.isArray(l) && l.every(x => typeof x === 'string' && x.trim() && x.length <= 80);
  if (!known.has(+id)) bad.push('this id is not in stars.json');
  if (!n || typeof n !== 'object') return [...bad, 'it is not an object'];
  if (!FIELDS.topic.enum.includes(n.topic)) bad.push(`the topic "${n.topic}" is not in agent/topics.json`);
  if (!FIELDS.confidence.enum.includes(n.confidence)) bad.push('confidence must be high, medium or low');
  if (typeof n.summary !== 'string' || !n.summary.trim()) bad.push('the summary is empty');
  else { const w = n.summary.trim().split(/\s+/).length; if (w > 90) bad.push(`the summary has ${w} words, the limit is 90`); const b = n.summary.match(BUZZ); if (b) bad.push(`the summary has the buzzword "${b[0]}"`); }
  for (const [k, max] of [['tags', 6], ['keywords', 40], ['similar_tools', 6]]) if (!text(n[k]) || n[k].length > max) bad.push(`${k} must be a list of at most ${max} short texts`);
  return bad;
}
function put(id, n) {
  notes[id] = { topic: n.topic, ...(n.suggested_topic ? { suggested_topic: String(n.suggested_topic).slice(0, 60) } : {}), summary: n.summary.trim(), tags: n.tags, keywords: n.keywords, similar_tools: n.similar_tools, confidence: n.confidence };
}

function save(file) {
  const list = JSON.parse(readFileSync(file, 'utf8')), known = new Set(load().items.map(s => s.id)); let failed = 0;
  for (const { id, ...n } of Array.isArray(list) ? list : [list]) { const bad = problems(id, n, known); if (bad.length) { failed++; console.error(`${id}: not saved, ${bad.join('; ')}`); } else put(id, n); }
  saveNotes(); console.log(`Saved ${(Array.isArray(list) ? list.length : 1) - failed}, refused ${failed}.`); if (failed) process.exitCode = 1;
}

/** One headless Claude Code call with the subscription login. API keys are removed, so it can never bill the API. */
const ask = group => new Promise(done => {
  const env = { ...process.env }; delete env.ANTHROPIC_API_KEY; delete env.ANTHROPIC_AUTH_TOKEN;
  const p = spawn('claude', ['-p', '--model', 'claude-haiku-5-5', '--effort', 'xhigh', '--tools', 'WebSearch', '--allowedTools', 'WebSearch', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence', '--system-prompt', prompt() + GROUP, '--output-format', 'json', '--json-schema', JSON.stringify(SCHEMA)], { cwd: tmpdir(), env });
  let o = '', e = ''; const t = setTimeout(() => p.kill(), 180000 + 90000 * group.length);
  p.stdout.on('data', d => o += d); p.stderr.on('data', d => e += d); p.on('error', x => { e = x.message; });
  p.on('close', () => {
    clearTimeout(t);
    try {
      const j = JSON.parse(o), searches = Object.values(j.modelUsage || {}).reduce((n, m) => n + (m.webSearchRequests || 0), 0);
      done(j.structured_output ? { list: j.structured_output.notes, searches, seconds: Math.round(j.duration_ms / 1000) } : { error: String(j.result || 'no answer').slice(0, 200) });
    } catch { done({ error: (e || o || 'no answer').slice(0, 200) }); }
  });
  p.stdin.end(JSON.stringify(group));
});

/** Oldest stars first, so that it does not do the same work as the cloud task, which takes the newest first. */
async function write(count, size, parallel) {
  const todo = pending().reverse().slice(0, count), known = new Set(load().items.map(s => s.id)), groups = [];
  for (let i = 0; i < todo.length; i += size) groups.push(todo.slice(i, i + size));
  let ok = 0, row = 0, next = 0;
  await Promise.all(Array.from({ length: parallel }, async () => {
    while (next < groups.length && row < 3) { // three failed groups in a row: probably a usage limit, so stop
      const n = ++next, group = groups[n - 1], { list = [], error, searches, seconds } = await ask(await Promise.all(group.map(facts)));
      if (error || searches < group.length * 0.8) { row++; console.error(`Group ${n}: refused, ${error || `only ${searches} web searches for ${group.length} repositories`}`); continue; }
      row = 0; let good = 0;
      for (const s of group) {
        const { id, ...note } = list.find(x => x.id === s.id) || {}, bad = id ? problems(id, note, known) : ['no note came back'];
        if (bad.length) console.error(`${s.full_name}: ${bad.join('; ')}`); else { put(id, note); good++; console.log(`  ${s.full_name}: ${note.topic}${note.suggested_topic ? ` (suggests: ${note.suggested_topic})` : ''}`); }
      }
      ok += good; saveNotes(); console.log(`Group ${n} of ${groups.length}: ${good} of ${group.length} notes, ${searches} searches, ${seconds} s`);
    }
  }));
  console.log(`Wrote ${ok} of ${todo.length} notes. Still without a note: ${pending().length}.`);
  if (!ok) process.exitCode = 1;
}

/** Everything that the notes task needs to know at the start of a run, in one short text. */
function brief() {
  const { items, synced_at } = load(), todo = pending().length, count = l => Object.entries(l.reduce((a, x) => (a[x] = (a[x] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1]);
  if (!todo) return console.log(`NOTHING TO DO. All ${items.length} stars have a note. Last star list: ${synced_at}. Stop here: no commit, no push.`);
  const done = Object.values(notes).filter(n => n.summary);
  console.log(`WORK TO DO. ${todo} of ${items.length} stars have no note. Write at most 20 in this run, newest star first. Last star list: ${synced_at}.

Stars in each topic: ${count(items.map(s => notes[s.id]?.topic || 'Others')).map(([k, n]) => `${k} ${n}`).join('; ')}.

Tags in use (prefer one of these when it fits): ${count(done.flatMap(n => n.tags)).slice(0, 80).map(([k]) => k).join(', ')}.

Topics already suggested to the owner: ${[...new Set(done.map(n => n.suggested_topic).filter(Boolean))].join(', ') || 'none'}.

THE WRITING RULES

${prompt()}`);
}

function status() {
  const { items, synced_at } = load(), known = new Set(items.map(s => s.id)), done = Object.entries(notes).filter(([, n]) => n.summary);
  console.log(`Last sync: ${synced_at}\nStars: ${items.length}\nWith a note: ${done.length}\nWithout a note: ${pending().length}`);
  for (const [id, n] of Object.entries(notes)) { const bad = n.summary ? problems(id, n, known) : FIELDS.topic.enum.includes(n.topic) && known.has(+id) ? [] : ['the topic or the id is not valid']; if (bad.length) { console.error(`Problem in ${id}: ${bad.join('; ')}`); process.exitCode = 1; } }
  const ideas = Object.entries(notes).filter(([, n]) => n.suggested_topic); if (ideas.length) console.log('Topics suggested by the agent, for the owner to decide:\n' + ideas.map(([id, n]) => `  ${n.suggested_topic} (${items.find(s => s.id === +id)?.full_name})`).join('\n'));
}

const [cmd, a, b, c] = process.argv.slice(2), int = (v, d) => Math.max(1, parseInt(v, 10) || d);
try {
  if (cmd === 'sync') await sync(a === '--force');
  else if (cmd === 'status') status();
  else if (cmd === 'brief') brief();
  else if (cmd === 'prompt') console.log(prompt());
  else if (cmd === 'next') console.log(JSON.stringify(await Promise.all(pending().slice(0, int(a, 5)).map(facts)), null, 1));
  else if (cmd === 'save' && a) save(a);
  else if (cmd === 'write') await write(int(a, 10), int(b, 10), int(c, 5));
  else console.log(`Usage: node scripts/stars.mjs <command>
  sync              Read the public stars from GitHub without a login, and refresh docs/data
  status            Show the counts, check every note, list the suggested topics
  brief             Start of a notes run: is there work, the numbers, common tags, the writing rules
  prompt            Print only the writing rules with the topic list
  next [n]          Print the facts and README of the next n repositories without a note (default 5)
  save <file>       Check notes from a JSON file ([{ id, topic, summary, ... }]) and store the good ones
  write [n] [g] [p] Write n notes with local Claude Code (Haiku, xhigh), g repositories for each agent,
                    p agents at a time, oldest star first (default 10, 10 and 5)`);
} catch (e) { console.error(e.message); process.exitCode = 1; }
