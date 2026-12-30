// Publishing page. The access token is kept in memory only and is sent only to api.github.com.
// GitHub checks the token on every request, so nobody can publish without write access to the repository.
const OWNER = 'philmak999', REPO = 'strain-of-thought', BRANCH = 'main';
const COLOURS = { 'Antimicrobial resistance': 'c1', 'Alternatives to antibiotics': 'c2', 'Research methods': 'c3', 'Study comparisons': 'c4' };
const BIO = '<section class="bio"><img src="@@images/philip-mak-small.jpg" alt="" width="256" height="256" loading="lazy"><div><h2>About the author</h2><p>Philip Mak has a PhD in Animal Biosciences from the University of Guelph, where he studied antimicrobial resistance and alternatives to antibiotics in poultry with Agriculture and Agri-Food Canada. He is based in Markham, Ontario.</p></div></section>';
const $ = id => document.getElementById(id);
let token = '', cards = [], picture = null, dirty = false;

async function api(path, opts = {}) {
  let r;
  try {
    r = await fetch('https://api.github.com/' + path, { ...opts, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token } });
  } catch { throw new Error('GitHub could not be reached. Check your connection and try again.'); }
  if (r.ok) return r.json();
  if (r.status === 401) throw new Error('This password was not accepted. It may be mistyped or expired.');
  if (r.status === 403 || r.status === 404) throw new Error('This token cannot write to the strain-of-thought repository. Check that Contents is set to "Read and write".');
  if (r.status === 409 || r.status === 422) throw new Error('The site changed while you were publishing. Press Publish again.');
  throw new Error('GitHub returned an error (' + r.status + '). Try again in a few minutes.');
}
const repo = (path, opts) => api(`repos/${OWNER}/${REPO}${path && "/" + path}`, opts);
const send = (path, body, method = 'POST') => repo(path, { method, body: JSON.stringify(body) });
const decode = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
const readFile = async (path, ref) => decode((await repo(`contents/${path}?ref=${ref}`)).content);

const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const plain = t => t.replace(/\*+/g, '');
function inline(t, nrefs = 0) {
  const kept = [], keep = h => '\u0000' + (kept.push(h) - 1) + '\u0000';
  t = esc(t.replace(/\u0000/g, ''));
  t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, a, u) => keep(`<a href="${u}">${a}</a>`));
  t = t.replace(/https?:\/\/[^\s<]*[^\s<.,;)]/g, u => keep(`<a href="${u}">${u}</a>`));
  t = t.replace(/\bdoi:\s?(10\.[^\s<]*[^\s<.,;])/gi, (_, d) => keep(`<a href="https://doi.org/${d}">doi:${d}</a>`));
  t = t.replace(/\s?\[(\d+(?:,\s?\d+)*)\]/g, (m, n) => {
    const all = n.split(',').map(Number);
    return all.every(x => x > 0 && x <= nrefs) ? keep('<sup>' + all.map(x => `<a href="#ref${x}" aria-label="Reference ${x}">${x}</a>`).join(',') + '</sup>') : m;
  });
  t = t.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*]+)\*/g, '<i>$1</i>');
  while (/\u0000\d+\u0000/.test(t)) t = t.replace(/\u0000(\d+)\u0000/g, (_, i) => kept[i]);
  return t;
}
function blocks(text, nrefs, h = 'h2') {
  const out = []; let para = [], list = null;
  const flush = () => {
    if (para.length) out.push('<p>' + inline(para.join(' '), nrefs) + '</p>');
    if (list) out.push(`<${list.tag}>${list.items.map(x => '<li>' + inline(x, nrefs) + '</li>').join('')}</${list.tag}>`);
    para = []; list = null;
  };
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.trim(), li = line.match(/^(-|\d+\.)\s+(.+)/), hd = line.match(/^#+\s+(.+)/);
    if (!line) flush();
    else if (hd) { flush(); out.push(`<${h}>${inline(hd[1])}</${h}>`); }
    else if (li) {
      const tag = li[1] === '-' ? 'ul' : 'ol';
      if (para.length || (list && list.tag !== tag)) flush();
      (list ||= { tag, items: [] }).items.push(li[2]);
    } else { if (list) flush(); para.push(line); }
  }
  flush();
  return out.join('\n');
}
const slugOf = t => plain(t).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '');
const today = () => new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
const kind = () => document.querySelector('[name=kind]:checked').value;

function collect() {
  const v = id => $(id).value.trim(), post = kind() === 'post';
  const need = (ok, id, m) => { if (!ok) { $(id).focus(); throw new Error(m); } };
  need(v('title'), 'title', 'Add a title.');
  const slug = slugOf(v('title'));
  need(slug, 'title', 'The title needs at least one letter or number.');
  if (post) need(v('dek'), 'dek', 'Add a summary.');
  need(v('text'), 'text', 'Add some text.');
  const d = { post, slug, title: v('title'), text: v('text'), dek: v('dek').replace(/\s+/g, ' ') };
  if (!post) return d;
  if ($('pic').value === 'upload') {
    need(picture, 'file', 'Choose a picture file.');
    need(v('alt'), 'alt', 'Add a picture description.');
    d.img = `${slug}.jpg`; d.alt = v('alt'); d.src = picture;
  } else { d.img = $('pic').value; d.alt = $('pic').selectedOptions[0].dataset.alt; d.src = 'images/' + d.img; }
  return Object.assign(d, { cat: $('cat').value, date: today(), refs: v('refs').split('\n').map(x => x.trim()).filter(Boolean), tags: v('tags').split(',').map(x => x.trim()).filter(Boolean) });
}
const article = (d, img, related = '') => `<article class="post"><div class="ph"><p class="info ${COLOURS[d.cat] || 'c1'}"><span>${esc(d.cat)}</span></p><h1>${inline(d.title)}</h1><p class="by"><b>By Philip Mak, PhD</b><time data-date="${d.slug}">${d.date}</time></p></div>
<img class="feat" src="${img}" alt="${esc(d.alt)}">
<div class="body">
${blocks(d.text, d.refs.length)}
${d.refs.length ? `<section class="refs"><h2>References</h2><ol>${d.refs.map((r, i) => `<li id="ref${i + 1}">${inline(r.replace(/^\d+\.\s+/, ''))}</li>`).join('')}</ol></section>\n` : ''}${d.tags.length ? `<p class="tags">Tags: ${esc(d.tags.join(', '))}</p>` : ''}${BIO.replace('@@', img.startsWith('../') ? '../' : '')}${related}</div></article>`;
const noteHtml = d => `<section class="short" id="note-${d.slug}"><h2>${inline(d.title)}</h2>${blocks(d.text, 0, 'h3')}</section>`;

function postPage(d, home) {
  const part = re => { const m = home.match(re); if (!m) throw new Error('The home page has changed, so the post could not be added.'); return m[0]; };
  const up = h => h.replace(/(href|src)="(?!https?:|mailto:|#|data:)/g, '$1="../');
  const t = esc(plain(d.title)) + ' | Strain of Thought', s = esc(plain(d.dek));
  const rel = [...cards].sort((a, b) => (b.cat === d.cat) - (a.cat === d.cat)).slice(0, 2);
  const related = rel.length ? `\n<section class="rel"><h2>Related posts</h2><div>${rel.map(r => `<a href="${r.href.replace('posts/', '')}"><img src="../${r.img}" alt=""><span>${r.title}</span></a>`).join('')}</div></section>` : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${t}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${s}">
<meta property="og:title" content="${t}"><meta property="og:description" content="${s}">
${part(/<link rel="icon"[^\n]*/)}
${up(part(/<link rel="stylesheet"[^\n]*/))}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${up(part(/<header>[\s\S]*?<\/header>/))}
<main id="main">
${article(d, '../images/' + d.img, related)}
</main>
${up(part(/<footer>[\s\S]*?<\/footer>/))}
<script src="../post-dates.js"></script>
<script src="../zoom.js"></script>
</body>
</html>
`;
}
function insert(file, after, add) {
  const i = file.indexOf(after);
  if (i < 0) throw new Error('A page has changed, so this could not be added.');
  return file.slice(0, i + after.length) + add + file.slice(i + after.length);
}
function readCards(home) {
  const doc = new DOMParser().parseFromString(home, 'text/html');
  cards = [...doc.querySelectorAll('.card')].map(c => ({ cat: c.dataset.cat, slug: c.dataset.slug, href: c.querySelector('h3 a').getAttribute('href'), title: c.querySelector('h3 a').innerHTML, img: c.querySelector('img').getAttribute('src') }));
  return [...doc.querySelectorAll('[data-f]')].map(b => b.dataset.f).filter(Boolean);
}

async function publish(d) {
  const head = (await repo('git/ref/heads/' + BRANCH)).object.sha;
  const base = (await repo('git/commits/' + head)).tree.sha;
  let home = await readFile('index.html', head);
  readCards(home);
  const tree = [], put = (path, content) => tree.push({ path, mode: '100644', type: 'blob', content });
  if (d.post) {
    if (cards.some(c => c.slug === d.slug)) throw new Error('There is already a post with this title. Change the title and try again.');
    put(`posts/${d.slug}.html`, postPage(d, home));
    home = insert(home, '<div class="feed" id="feed">', `<article class="card ${COLOURS[d.cat] || 'c1'}" data-cat="${esc(d.cat)}" data-slug="${d.slug}"><img src="images/${d.img}" alt=""><div class="txt"><p class="info"><span>${esc(d.cat)}</span></p><h3><a href="posts/${d.slug}.html">${inline(d.title)}</a></h3><p>${inline(d.dek)}</p><p class="foot"><b>By Philip Mak, PhD</b><time data-date="${d.slug}">${d.date}</time></p></div></article>`);
    put('post-dates.js', insert(await readFile('post-dates.js', head), 'const postDates = {', `\n  "${d.slug}": "${d.date}",`));
    if (d.src.startsWith('data:')) {
      const blob = await send('git/blobs', { content: d.src.split(',')[1], encoding: 'base64' });
      tree.push({ path: 'images/' + d.img, mode: '100644', type: 'blob', sha: blob.sha });
    }
  } else {
    const notes = await readFile('notes.html', head);
    if (notes.includes(`id="note-${d.slug}"`)) throw new Error('There is already a note with this title. Change the title and try again.');
    put('notes.html', insert(notes, '<h1>Notes</h1></div><div class="body">', noteHtml(d)));
    home = insert(home, '<h2>Notes</h2><ul>', `<li><a href="notes.html#note-${d.slug}">${inline(d.title)}</a></li>`);
  }
  put('index.html', home);
  const t = await send('git/trees', { base_tree: base, tree });
  const c = await send('git/commits', { message: `Add ${d.post ? 'post' : 'note'}: ${plain(d.title)}`, tree: t.sha, parents: [head] });
  await send('git/refs/heads/' + BRANCH, { sha: c.sha, force: false }, 'PATCH');
}

const say = (id, m, bad) => { $(id).textContent = m; $(id).classList.toggle('bad', !!bad); };
$('loginForm').onsubmit = async e => {
  e.preventDefault();
  const b = e.submitter || e.target.querySelector('button'); b.disabled = true; say('loginMsg', 'Signing in…');
  try {
    token = $('token').value.trim();
    const me = await api('user');
    if (me.login.toLowerCase() !== OWNER) throw new Error('This password belongs to a different account.');
    if (!(await repo('')).permissions?.push) throw new Error('This account cannot write to the strain-of-thought repository.');
    const cats = readCards(await readFile('index.html', BRANCH));
    $('cat').replaceChildren(...cats.map(c => new Option(c)));
    const seen = new Set();
    $('pic').replaceChildren(new Option('Upload a new picture', 'upload'), ...cards.filter(c => !seen.has(c.img) && seen.add(c.img)).map(c => {
      const name = c.title.replace(/<[^>]+>/g, ''), o = new Option('Same as: ' + name, c.img.replace('images/', '')); o.dataset.alt = ''; return o;
    }));
    $('pic').onchange();
    $('token').value = ''; say('loginMsg', ''); $('signin').hidden = true; $('editor').hidden = false; $('title').focus();
  } catch (x) { token = ''; say('loginMsg', x.message, true); }
  b.disabled = false;
};
$('signout').onclick = () => { if (dirty && !confirm('Sign out and lose what you have written?')) return; token = ''; dirty = false; location.reload(); };
$('pic').onchange = () => { $('up').hidden = $('pic').value !== 'upload'; };
$('file').onchange = async () => {
  picture = null; const f = $('file').files[0]; if (!f) return;
  try {
    const bmp = await createImageBitmap(f), k = Math.min(1, 1600 / bmp.width), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
    picture = c.toDataURL('image/jpeg', .86); say('msg', '');
  } catch { $('file').value = ''; say('msg', 'This picture could not be opened. Use a JPG, PNG or WebP file.', true); }
};
document.querySelectorAll('[name=kind]').forEach(r => r.onchange = () => {
  const note = kind() === 'note';
  document.querySelectorAll('[data-post]').forEach(x => x.hidden = note);
  $('dek').required = !note; $('out').hidden = true;
});
document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
  const a = $('text'), s = a.selectionStart, e = a.selectionEnd, w = a.value.slice(s, e);
  const n = s === 0 || a.value.slice(0, s).endsWith('\n\n') ? '' : '\n\n';
  const r = { h: n + '## ' + (w || 'Heading') + '\n\n', b: `**${w || 'bold text'}**`, i: `*${w || 'italic text'}*`, l: n + (w || 'First item').split('\n').map(x => '- ' + x).join('\n') + '\n', a: `[${w || 'link text'}](https://)`, r: w + '[1]' }[b.dataset.t];
  a.setRangeText(r, s, e, 'end'); a.focus(); dirty = true;
});
$('preview').onclick = () => {
  try { const d = collect(); $('out').innerHTML = d.post ? article(d, d.src) : '<div class="body">' + noteHtml(d) + '</div>'; $('out').hidden = false; say('msg', ''); $('out').scrollIntoView(); }
  catch (x) { say('msg', x.message, true); }
};
$('postForm').oninput = () => { dirty = true; };
$('postForm').onsubmit = async e => {
  e.preventDefault(); $('publish').disabled = true;
  try {
    const d = collect(); say('msg', 'Publishing…'); await publish(d);
    const k = kind(); e.target.reset(); document.querySelector(`[name=kind][value=${k}]`).checked = true; picture = null; dirty = false; $('pic').onchange(); $('out').hidden = true;
    say('msg', 'Published. It will be on the site in a minute or two. ');
    const a = document.createElement('a'); a.href = d.post ? `posts/${d.slug}.html` : `notes.html#note-${d.slug}`; a.textContent = 'Open it'; $('msg').append(a);
  } catch (x) { say('msg', x.message, true); }
  $('publish').disabled = false;
};
addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });
