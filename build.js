// Builds the Modera Counseling website from the files in /content.
// No packages needed: Netlify runs "node build.js" and publishes the "dist" folder.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'dist');
const read = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, 'content', name + '.json'), 'utf8'));

// ---------- helpers ----------
const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const paras = (text, cls) => String(text || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  .map((p) => `<p${cls ? ` class="${cls}"` : ''}>${esc(p).replace(/\n/g, '<br>')}</p>`).join('\n');
const list = (items, cls = 'dots') => (items && items.length)
  ? `<ul class="${cls}">${items.map((i) => `<li>${esc(typeof i === 'string' ? i : i.item)}</li>`).join('')}</ul>` : '';
const telHref = (phone) => 'tel:' + String(phone || '').replace(/[^0-9+]/g, '');
const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const safeUrl = (u) => /^(https?:\/\/|\/|mailto:|tel:)/i.test(String(u || '').trim()) ? String(u).trim() : '';

// Small Markdown converter for Resource Center articles.
function inline(md) {
  let s = esc(md);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, src) => safeUrl(src) ? `<img src="${src}" alt="${alt}">` : '');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, href) => {
    const h = safeUrl(href.replace(/&amp;/g, '&'));
    if (!h) return t;
    const ext = /^https?:/i.test(h) ? ' target="_blank" rel="noopener"' : '';
    return `<a href="${esc(h)}"${ext}>${t}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
  return s;
}
function markdown(md) {
  const lines = String(md || '').replace(/\r/g, '').split('\n');
  const out = []; let para = []; let listType = null;
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const closeList = () => { if (listType) { out.push(`</${listType}>`); listType = null; } };
  for (const raw of lines) {
    const line = raw.trim();
    let m;
    if (!line) { flush(); closeList(); continue; }
    if ((m = line.match(/^(#{2,4})\s+(.*)$/))) { flush(); closeList(); const n = Math.min(m[1].length, 4); out.push(`<h${n}>${inline(m[2])}</h${n}>`); continue; }
    if ((m = line.match(/^[-*]\s+(.*)$/))) { flush(); if (listType !== 'ul') { closeList(); out.push('<ul class="dots">'); listType = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    if ((m = line.match(/^\d+[.)]\s+(.*)$/))) { flush(); if (listType !== 'ol') { closeList(); out.push('<ol>'); listType = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    if ((m = line.match(/^>\s?(.*)$/))) { flush(); closeList(); out.push(`<blockquote>${inline(m[1])}</blockquote>`); continue; }
    closeList(); para.push(line);
  }
  flush(); closeList();
  return out.join('\n');
}
function frontMatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: src };
  const data = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (kv) data[kv[1]] = kv[2].replace(/^['"]|['"]$/g, '');
  }
  return { data, body: m[2] };
}
function videoEmbed(url) {
  const u = String(url || '').trim();
  let id;
  if ((id = (u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{6,})/) || [])[1])) {
    return `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="Video" allowfullscreen loading="lazy"></iframe></div>`;
  }
  if ((id = (u.match(/vimeo\.com\/(\d+)/) || [])[1])) {
    return `<div class="video"><iframe src="https://player.vimeo.com/video/${id}" title="Video" allowfullscreen loading="lazy"></iframe></div>`;
  }
  return u && safeUrl(u) ? `<p><a class="btn-m" href="${esc(u)}" target="_blank" rel="noopener">Watch the video</a></p>` : '';
}

// ---------- content ----------
const S = read('settings');
const home = read('home'), about = read('about'), who = read('who'), expect = read('expect');
const fees = read('fees'), resources = read('resources'), pros = read('professionals'), contact = read('contact');
const card = read('card');

const artDir = path.join(ROOT, 'content', 'articles');
const articles = (fs.existsSync(artDir) ? fs.readdirSync(artDir) : [])
  .filter((f) => f.endsWith('.md'))
  .map((f) => {
    const { data, body } = frontMatter(fs.readFileSync(path.join(artDir, f), 'utf8'));
    return { ...data, body, slug: slugify(data.title || f.replace(/\.md$/, '')) };
  })
  .filter((a) => a.title && a.draft !== 'true')
  .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

const PAGES = [
  ['/', 'Home'], ['/about/', 'About'], ['/who-i-help/', 'Who I Help'], ['/what-to-expect/', 'What to Expect'],
  ['/insurance-and-fees/', 'Insurance and Fees'], ['/resources/', 'Resources'], ['/for-professionals/', 'For Professionals'], ['/contact/', 'Contact'],
];
const bookHref = safeUrl(S.consultation_url) || '/contact/';
const bookExt = safeUrl(S.consultation_url) ? ' target="_blank" rel="noopener"' : '';


// ---------- search engine details ----------
const SITE = 'https://moderacounseling.com';
const addrMatch = String(S.address_line2 || '').match(/^(.*?),\s*([A-Za-z]{2})\s+(\d{5}(?:-\d{4})?)/);
const SCHEMA = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'MedicalBusiness',
  '@id': SITE + '/#practice',
  name: 'Modera Counseling LLC',
  description: 'Counseling for helping professionals, family caregivers and military-connected individuals in Warner Robins, Georgia, and by telehealth across Georgia.',
  url: SITE + '/',
  logo: SITE + '/images/og-image.jpg',
  image: SITE + '/images/og-image.jpg',
  telephone: '+1' + String(S.phone || '').replace(/[^0-9]/g, ''),
  email: S.email,
  address: {
    '@type': 'PostalAddress',
    streetAddress: S.address_line1,
    addressLocality: addrMatch ? addrMatch[1] : '',
    addressRegion: addrMatch ? addrMatch[2] : 'GA',
    postalCode: addrMatch ? addrMatch[3] : '',
    addressCountry: 'US',
  },
  areaServed: { '@type': 'State', name: 'Georgia' },
  medicalSpecialty: 'Psychiatric',
  founder: { '@type': 'Person', name: 'Christina Mason', jobTitle: 'Licensed Clinical Social Worker' },
}).replace(/</g, '\\u003c');

const MARK = (size, cls = '', label = '') => `<svg class="mark ${cls}" width="${size}" height="${size}" viewBox="0 0 200 200" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><path d="M93 179.7 A80 80 0 1 1 122.1 176.9" fill="none" stroke="currentColor" stroke-width="12"/><path d="M57 140 L57 62 L77 62 L98 86 L119 62 L140 62 L140 176 A86 86 0 0 1 119 183.9 L119 88 L98 113 L76 88 L76 140 Z" fill="currentColor"/></svg>`;

function layout({ url, title, description, body }) {
  const nav = PAGES.map(([href, name]) => `<a href="${href}"${(href === url || (href === '/resources/' && url.startsWith('/resources/'))) ? ' class="on" aria-current="page"' : ''}>${name}</a>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Modera Counseling">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}/images/og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
${S.google_verification ? `<meta name="google-site-verification" content="${esc(S.google_verification)}">` : ''}
<script type="application/ld+json">${SCHEMA}</script>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600&family=Lato:ital,wght@0,400;0,700;1,400&family=Allura&display=swap">
<link rel="stylesheet" href="/css/site.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
<div class="wrap top">
<a class="brand" href="/" aria-label="Modera Counseling home">${MARK(48)}<span class="brand-text"><span class="brand-name">MODERA</span><span class="brand-sub">COUNSELING LLC</span></span></a>
<input type="checkbox" id="menu-toggle" class="menu-toggle" aria-label="Open menu">
<label for="menu-toggle" class="menu-button"><span></span>Menu</label>
<div class="top-actions"><a class="phone" href="${telHref(S.phone)}">${esc(S.phone)}</a><a class="btn" href="${esc(bookHref)}"${bookExt}>Book a Consultation</a></div>
<nav class="nav" aria-label="Main">${nav}</nav>
</div>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
<div class="wrap foot-grid">
<div class="foot-brand"><div class="brand">${MARK(52)}<span class="brand-text"><span class="brand-name">MODERA</span><span class="brand-sub">COUNSELING LLC</span></span></div><p class="tagline">${esc(S.tagline)}</p></div>
<div class="foot-contact"><p>${esc(S.address_line1)}<br>${esc(S.address_line2)}</p><p><a href="${telHref(S.phone)}">${esc(S.phone)}</a><br><a href="mailto:${esc(S.email)}">${esc(S.email)}</a></p></div>
<nav class="foot-nav" aria-label="Footer">${PAGES.map(([h, n]) => `<a href="${h}">${n}</a>`).join('')}</nav>
</div>
<div class="foot-bottom"><div class="wrap"><p>${esc(S.crisis_line)}</p><p>© ${new Date().getFullYear()} Modera Counseling LLC</p></div></div>
</footer>
</body>
</html>`;
}

const band = (eyebrow, title, sub) => `<section class="band"><div class="wrap rise">
<p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(title)}</h1><div class="rule"></div>${sub ? `<p class="band-sub">${esc(sub)}</p>` : ''}
</div></section>`;
const cta = () => `<section class="cta"><div class="wrap center">
${MARK(64)}<h2>${esc(home.cta_title)}</h2><p>${esc(home.cta_text)}</p><a class="btn" href="${esc(bookHref)}"${bookExt}>Book a Consultation</a>
</div></section>`;
const contactLinks = () => `<p class="contact-links"><a href="${telHref(S.phone)}">${esc(S.phone)}</a><a href="mailto:${esc(S.email)}">${esc(S.email)}</a></p>`;

// ---------- pages ----------
const pages = {};

pages['/'] = {
  title: 'Modera Counseling | Therapy in Warner Robins, Georgia',
  description: home.hero_subtitle,
  body: `<section class="hero"><div class="wrap hero-grid">
<div class="hero-text">
<p class="hero-eyebrow rise">${esc(home.hero_eyebrow)}</p>
<h1 class="rise d1">${esc(home.hero_title)} <span class="script">${esc(home.hero_accent)}</span></h1>
<p class="hero-sub rise d2">${esc(home.hero_subtitle)}</p>
<div class="actions rise d3"><a class="btn" href="${esc(bookHref)}"${bookExt}>Book a Consultation</a><a class="btn-line" href="/who-i-help/">Who I Help</a></div>
</div>
<div class="hero-mark">${MARK(280, 'draw', 'Modera Counseling monogram')}<p class="tagline rise d4">${esc(S.tagline)}</p></div>
</div></section>
<section><div class="wrap narrow stack">
<p class="eyebrow">Welcome</p><h2>${esc(home.welcome_title)}</h2><div class="rule"></div>
${paras(home.welcome_body)}
<p class="pull">${esc(home.welcome_quote)}</p>
</div></section>
<section class="tint"><div class="wrap grid-2">
<div class="card stack"><p class="eyebrow">Our Mission</p><p>${esc(home.mission)}</p></div>
<div class="card stack"><p class="eyebrow">Our Vision</p><p>${esc(home.vision)}</p></div>
</div></section>
<section><div class="wrap stack-lg">
<div class="center stack"><p class="eyebrow">What guides our work</p><h2>Our Core Values</h2><div class="rule"></div></div>
<div class="grid-3">${(home.values || []).map((v) => `<div class="card stack-sm"><h3>${esc(v.name)}</h3><p class="small">${esc(v.description)}</p></div>`).join('')}</div>
</div></section>
${cta()}`,
};

pages['/about/'] = {
  title: `About | ${about.name_title}`,
  description: `${about.name_title}, ${about.role}, Modera Counseling.`,
  body: `${band('About', about.name_title, about.role)}
<section><div class="wrap split">
<div class="split-side"><img class="photo" src="${esc(about.headshot)}" alt="${esc(about.name_title.replace(/^Meet\s+/i, ''))}" width="400" height="500"><p class="photo-name">${esc(about.name_title.replace(/^Meet\s+/i, ''))}</p><p class="photo-role">${esc(about.role)}</p></div>
<div class="split-main stack">${paras(about.bio)}<p class="pull">${esc(about.bio_quote)}</p></div>
</div></section>
<section class="tint"><div class="wrap row-cards">
<div class="card stack grow"><p class="eyebrow">My therapeutic approach</p>${paras(about.approach)}</div>
<div class="card stack side"><h2 class="h3">${esc(about.credentials_title)}</h2>${list(about.credentials, 'dots one')}</div>
</div></section>
${cta()}`,
};

pages['/who-i-help/'] = {
  title: 'Who I Help | Modera Counseling',
  description: who.intro,
  body: `${band('Who I Help', 'Who I Help', who.intro)}
${(who.groups || []).map((g, i) => `<section class="${i % 2 ? 'tint' : ''}"><div class="wrap split ${i % 2 ? 'flip' : ''}">
<div class="split-side">${g.photo ? `<img class="photo" src="${esc(g.photo)}" alt="${esc(g.photo_alt)}" width="400" height="500" loading="lazy">` : ''}</div>
<div class="split-main stack">${g.eyebrow ? `<p class="eyebrow">${esc(g.eyebrow)}</p>` : ''}<h2>${esc(g.title)}</h2>${g.subtitle ? `<p class="subtitle">${esc(g.subtitle)}</p>` : ''}<div class="rule"></div>
${paras(g.body)}<p class="strong">${esc(g.list_lead)}</p>${list(g.items)}<p>${esc(g.closing)}</p></div>
</div></section>`).join('\n')}
<section class="${(who.groups || []).length % 2 ? 'tint' : ''}"><div class="wrap"><div class="card stack big">
<h2>${esc(who.additional_title)}</h2><div class="rule"></div><p>${esc(who.additional_intro)}</p>${list(who.additional_items)}
<p class="pull">${esc(who.additional_closing)}</p></div></div></section>
${cta()}`,
};

pages['/what-to-expect/'] = {
  title: 'What to Expect | Modera Counseling',
  description: expect.intro,
  body: `${band('What to Expect', expect.title, expect.intro)}
<section><div class="wrap narrow stack-lg">
<p class="lead">${esc(expect.lead)}</p>
<ol class="steps">${(expect.steps || []).map((s, i) => `<li class="reveal"><div class="step-num"><span>STEP</span><b>${i + 1}</b></div><div class="stack-sm"><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p>${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}</div></li>`).join('')}</ol>
<div class="card stack tint-card"><h2 class="h3">${esc(expect.role_title)}</h2><p>${esc(expect.role_body)}</p><p class="pull small-pull">${esc(expect.role_closing)}</p></div>
</div></section>
<section class="dark"><div class="wrap narrow-wide stack">
<p class="eyebrow gold">${esc(expect.method_eyebrow)}</p><h2>${esc(expect.method_title)}</h2><p class="method-sub">${esc(expect.method_subtitle)}</p>
${paras(expect.method_intro)}
<div class="stages">${(expect.stages || []).map((s, i) => `<div class="stage reveal"><span class="stage-num">0${i + 1}</span><div class="stack-sm"><h3>${esc(s.name)} <span>— ${esc(s.subtitle)}</span></h3><p>${esc(s.description)}</p></div></div>`).join('')}</div>
<p class="center italic">${esc(expect.method_note)}</p>
<p class="center small">${esc(expect.method_footer)}</p>
</div></section>
${cta()}`,
};

pages['/insurance-and-fees/'] = {
  title: 'Insurance and Fees | Modera Counseling',
  description: fees.intro,
  body: `${band('Insurance and Fees', 'Insurance and Fees', fees.intro)}
<section><div class="wrap row-cards">
<div class="card stack side-lg"><h2 class="h3">Insurance</h2><div class="rule short"></div><p>${esc(fees.insurance_lead)}</p>${list(fees.plans, 'dots one')}${paras(fees.insurance_notes)}<p class="italic">${esc(fees.verify_note)}</p></div>
<div class="card stack grow"><h2 class="h3">Self-Pay Services</h2><div class="rule short"></div><p>${esc(fees.selfpay_intro)}</p>
<div class="table-wrap"><table><thead><tr><th scope="col">Service</th><th scope="col" class="fee">Fee</th></tr></thead><tbody>${(fees.fees || []).map((f) => `<tr><td>${esc(f.service)}</td><td class="fee">${esc(f.fee)}</td></tr>`).join('')}</tbody></table></div>
<p class="small">${esc(fees.fees_note)}</p></div>
</div></section>
<section style="padding-top:0"><div class="wrap stack-lg">
<div class="card stack" id="cancellation-policy"><h2 class="h3">${esc(fees.policy_title)}</h2><div class="rule short"></div>${paras(fees.policy_body)}</div>
<div class="card stack tint-card"><h2 class="h3">${esc(fees.gfe_title)}</h2>${paras(fees.gfe_body)}${contactLinks()}</div>
</div></section>
${cta()}`,
};

const byCat = (name) => articles.filter((a) => a.category === name);
pages['/resources/'] = {
  title: 'Resources | Modera Counseling',
  description: resources.lead,
  body: `${band('Resources', resources.title, resources.lead)}
<section><div class="wrap stack-lg">
<div class="narrow-left stack">${paras(resources.intro)}</div>
<h2>Explore Our Resources</h2>
<div class="grid-3">${(resources.categories || []).map((c) => {
    const list2 = byCat(c.name);
    return `<div class="card stack-sm res-card" id="${slugify(c.name)}"><div class="rule short"></div><h3>${esc(c.name)}</h3><p class="small">${esc(c.description)}</p>
<div class="res-list">${list2.length ? `<ul>${list2.map((a) => `<li><a href="/resources/${a.slug}/">${esc(a.title)}</a>${a.video ? ' <span class="tag">Video</span>' : ''}</li>`).join('')}</ul>` : `<p class="muted">${esc(resources.empty_note)}</p>`}</div></div>`;
  }).join('')}</div>
<p class="muted small">${esc(resources.disclaimer)}</p>
</div></section>
${cta()}`,
};

for (const a of articles) {
  pages[`/resources/${a.slug}/`] = {
    title: `${a.title} | Modera Counseling`,
    description: a.summary || resources.lead,
    body: `${band(a.category || 'Resources', a.title, a.summary)}
<section><div class="wrap narrow stack article">
${a.date ? `<p class="muted small">${esc(new Date(a.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }))}</p>` : ''}
${a.image && safeUrl(a.image) ? `<img class="photo wide" src="${esc(a.image)}" alt="${esc(a.image_alt || '')}">` : ''}
${a.video ? videoEmbed(a.video) : ''}
${markdown(a.body)}
<p class="muted small">${esc(resources.disclaimer)}</p>
<p><a class="btn-m" href="/resources/">Back to the Resource Center</a></p>
</div></section>`,
  };
}

pages['/for-professionals/'] = {
  title: 'For Professionals | Modera Counseling',
  description: pros.intro,
  body: `${band('For Professionals', pros.title, pros.intro)}
<section><div class="wrap stack-lg">
<p class="narrow-left">${esc(pros.interest)}</p>
<div class="row-cards">
<div class="card stack grow"><h2 class="h3">${esc(pros.partners_title)}</h2><div class="rule short"></div>${list(pros.partners)}</div>
<div class="card stack side tint-card"><h2 class="h3">${esc(pros.when_title)}</h2><div class="rule short"></div><p>${esc(pros.when_body)}</p></div>
</div>
<div class="narrow-left stack">${paras(pros.closing)}${contactLinks()}</div>
<div class="warning">${esc(pros.warning)}</div>
</div></section>`,
};

const portal = safeUrl(S.portal_url);
pages['/contact/'] = {
  title: 'Contact | Modera Counseling',
  description: contact.intro,
  body: `${band('Contact', contact.title, contact.intro)}
<section><div class="wrap stack-lg">
<p class="narrow-left">${esc(contact.lead)}</p>
<div class="row-cards">
<div class="card stack half"><h2 class="h3">Modera Counseling LLC</h2><p class="muted">Warner Robins, Georgia</p><div class="rule short"></div>
<dl class="details"><dt>Phone</dt><dd><a href="${telHref(S.phone)}">${esc(S.phone)}</a></dd><dt>Email</dt><dd><a href="mailto:${esc(S.email)}">${esc(S.email)}</a></dd><dt>Office Address</dt><dd>${esc(S.address_line1)}<br>${esc(S.address_line2)}</dd></dl></div>
<div class="card stack half tint-card"><h2 class="h3">${esc(contact.availability_title)}</h2><div class="rule short"></div>${paras(contact.availability)}</div>
</div>
<div class="button-band"><a class="btn" href="${esc(safeUrl(S.consultation_url) || telHref(S.phone))}"${bookExt}>${esc(contact.consultation_label)}</a>${portal ? `<a class="btn-line" href="${esc(portal)}" target="_blank" rel="noopener">${esc(contact.portal_label)}</a>` : ''}</div>
<div class="narrow-left stack"><p class="small">${esc(contact.privacy_note)}</p><p class="small strong maroon">${esc(contact.emergency_note)}</p></div>
</div></section>`,
};



// Search-friendly titles and descriptions (what shows up in Google results).
const SEO = {
  '/': ['Therapist in Warner Robins, GA | Modera Counseling', 'Counseling for helping professionals, family caregivers and military-connected individuals. In-person therapy in Warner Robins, Georgia, and telehealth across Georgia.'],
  '/about/': ['Christina Mason, LCSW | Therapist in Warner Robins, GA', null],
  '/who-i-help/': ['Therapy for Caregivers, Helping Professionals and Military Families | Modera Counseling', null],
  '/what-to-expect/': ['What to Expect in Therapy | Modera Counseling, Warner Robins', null],
  '/insurance-and-fees/': ['Insurance and Fees | Modera Counseling, Warner Robins, GA', null],
  '/resources/': ['Mental Health Resources | Modera Counseling', null],
  '/for-professionals/': ['Professional Referrals | Modera Counseling, Warner Robins, GA', null],
  '/contact/': ['Contact | Book a Consultation | Modera Counseling, Warner Robins', 'Call 478-216-3191 or email to book a consultation with Modera Counseling in Warner Robins, Georgia. Telehealth available across Georgia.'],
};
for (const [u, [t, d]] of Object.entries(SEO)) {
  if (!pages[u]) continue;
  pages[u].title = t;
  if (d) pages[u].description = d;
}

// ---------- digital business card (/card/) ----------
// A standalone page (no site menu) plus a "Save Contact" file people can add to their phone.
const VCF_NAME = 'christina-mason.vcf';
function buildVcard() {
  const crlf = '\r\n';
  const ve = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\;').replace(/\n/g, '\\n');
  const parts = String(card.name || '').trim().split(/\s+/);
  const last = parts.length > 1 ? parts.pop() : '';
  const first = parts.join(' ');
  const m = String(S.address_line2 || '').match(/^(.*?),\s*([A-Za-z]{2})\s+(\d{5}(?:-\d{4})?)/);
  const digits = String(S.phone || '').replace(/[^0-9]/g, '');
  const lines = [
    'BEGIN:VCARD', 'VERSION:3.0',
    `N:${ve(last)};${ve(first)};;;${ve(card.credentials)}`,
    `FN:${String(card.name || '').replace(/[\r\n]/g, ' ')}${card.credentials ? ', ' + String(card.credentials).replace(/[\r\n]/g, ' ') : ''}`,
    'ORG:Modera Counseling LLC',
    `TITLE:${ve(card.title)}`,
    `TEL;TYPE=WORK,VOICE:${digits.length === 10 ? '+1' + digits : digits}`,
    `EMAIL;TYPE=WORK,INTERNET:${S.email}`,
    m ? `ADR;TYPE=WORK:;;${ve(S.address_line1)};${ve(m[1])};${m[2]};${m[3]};USA` : `ADR;TYPE=WORK:;;${ve(S.address_line1)} ${ve(S.address_line2)};;;;`,
    'URL:https://moderacounseling.com',
  ];
  const photoPath = path.join(ROOT, 'static', String(card.photo || '').replace(/^\//, ''));
  if (card.photo && fs.existsSync(photoPath) && /\.jpe?g$/i.test(photoPath)) {
    const b64 = fs.readFileSync(photoPath).toString('base64');
    let line = 'PHOTO;ENCODING=b;TYPE=JPEG:' + b64;
    const folded = [line.slice(0, 75)];
    for (let i = 75; i < line.length; i += 74) folded.push(' ' + line.slice(i, i + 74));
    lines.push(folded.join(crlf));
  }
  lines.push('END:VCARD');
  return lines.join(crlf) + crlf;
}

function cardPage() {
  const mapQ = encodeURIComponent(`${S.address_line1}, ${S.address_line2}`);
  const fullName = `${card.name}${card.credentials ? ', ' + card.credentials : ''}`;
  const ICON = {
    phone: '<path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/>',
    mail: '<path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1 2.4V17h16V7.4l-8 5.3zM5.2 7 12 11.5 18.8 7z"/>',
    cal: '<path d="M7 2h2v2h6V2h2v2h3a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3zm-2 8v9h14v-9zm0-2h14V6H5z"/>',
    web: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-2.9a15.7 15.7 0 0 0-1.4-3.6A8 8 0 0 1 18.9 8zM12 4.1c.8 1.1 1.5 2.4 1.9 3.9h-3.8c.4-1.5 1.1-2.8 1.9-3.9zM4.3 14a8 8 0 0 1 0-4h3.4a16.5 16.5 0 0 0 0 4zm.8 2h2.9c.3 1.3.8 2.5 1.4 3.6A8 8 0 0 1 5.1 16zM8 8H5.1a8 8 0 0 1 4.3-3.6C8.8 5.5 8.3 6.7 8 8zm4 11.9c-.8-1.1-1.5-2.4-1.9-3.9h3.8c-.4 1.5-1.1 2.8-1.9 3.9zM14.3 14H9.7a14.6 14.6 0 0 1 0-4h4.6a14.6 14.6 0 0 1 0 4zm.3 5.6c.6-1.1 1.1-2.3 1.4-3.6h2.9a8 8 0 0 1-4.3 3.6zm1.7-5.6a16.5 16.5 0 0 0 0-4h3.4a8 8 0 0 1 0 4z"/>',
    pin: '<path d="M12 2a7 7 0 0 1 7 7c0 5.2-7 13-7 13S5 14.2 5 9a7 7 0 0 1 7-7zm0 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/>',
    save: '<path d="M15 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2zm9 4c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4z"/>',
    qr: '<path d="M3 3h8v8H3zm2 2v4h4V5zm8-2h8v8h-8zm2 2v4h4V5zM3 13h8v8H3zm2 2v4h4v-4zm8-2h2v2h-2zm2 2h2v2h-2zm2-2h2v2h-2zm2 2h2v2h-2zm-6 2h2v2h-2zm2 2h2v2h-2zm2-2h2v2h-2zm2 2h2v2h-2z"/>',
    share: '<path d="M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7c0 .3 0 .5.1.8L8.4 11.2a3 3 0 1 0 0 3.6l6.7 3.4A3 3 0 1 0 18 16z"/>',
  };
  const ic = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
  const link = (href, icon, label, ext) => `<a class="cbtn" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${ic(icon)}<span>${esc(label)}</span></a>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#5B1F2E">
<title>${esc(fullName)} | Modera Counseling</title>
<meta name="description" content="${esc(card.intro)}">
<meta property="og:title" content="${esc(fullName)} | Modera Counseling">
<meta property="og:description" content="${esc(card.intro)}">
<meta property="og:image" content="https://moderacounseling.com${esc(card.photo)}">
<link rel="canonical" href="https://moderacounseling.com/card/">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="manifest" href="/card.webmanifest">
<link rel="apple-touch-icon" href="/images/card-icon-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="My Card">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600&family=Lato:ital,wght@0,400;0,700;1,400&family=Allura&display=swap">
<link rel="stylesheet" href="/css/site.css">
</head>
<body class="card-body">
<div class="qr-screen" id="qr-screen" hidden>
<div class="qr-inner">
${card.photo ? `<img class="qr-photo" src="${esc(card.photo)}" alt="" width="360" height="450">` : ''}
<p class="qr-name">${esc(fullName)}</p>
<p class="qr-sub">Modera Counseling LLC</p>
<div class="qr-box"><img src="/images/card-qr.svg" alt="QR code to save my contact" width="300" height="300"></div>
<p class="qr-hint">Scan with your phone camera to save my contact</p>
<div class="qr-actions"><button type="button" class="cbtn primary" id="qr-share">${ic('share')}<span>Send my card</span></button><button type="button" class="cbtn ghost light" id="qr-close"><span>View full card</span></button></div>
</div>
</div>
<main class="bcard-wrap">
<article class="bcard">
<header class="bcard-top">
<div class="bcard-brand">${MARK(34)}<span class="brand-text"><span class="brand-name">MODERA</span><span class="brand-sub">COUNSELING LLC</span></span></div>
${card.photo ? `<img class="bcard-photo" src="${esc(card.photo)}" alt="${esc(card.name)}" width="360" height="450">` : ''}
</header>
<div class="bcard-body">
<h1>${esc(card.name)}${card.credentials ? `<span class="cred">, ${esc(card.credentials)}</span>` : ''}</h1>
<p class="bcard-title">${esc(card.title)}</p>
<p class="bcard-role">${esc(card.role)}</p>
<div class="rule"></div>
<p class="bcard-intro">${esc(card.intro)}</p>
<div class="bcard-actions">
<button type="button" class="cbtn qr-open" id="qr-open">${ic('qr')}<span>Show my QR code</span></button>
<a class="cbtn primary" href="/${VCF_NAME}" download>${ic('save')}<span>Save Contact</span></a>
${link(telHref(S.phone), 'phone', 'Call ' + S.phone)}
${link('mailto:' + S.email, 'mail', 'Email')}
${link(bookHref, 'cal', 'Book a Consultation', !!bookExt)}
${link('/', 'web', 'Website')}
${card.show_address ? link('https://www.google.com/maps/search/?api=1&query=' + mapQ, 'pin', 'Directions', true) : ''}
</div>
${card.show_address ? `<p class="bcard-addr">${esc(S.address_line1)}<br>${esc(S.address_line2)}</p>` : ''}
</div>
<div class="bcard-share">
<img src="/images/card-qr.svg" alt="QR code that opens this card" width="220" height="220">
<p>Scan to save my contact</p>
<button class="cbtn ghost" type="button" id="share-card">${ic('share')}<span>Share this card</span></button>
</div>
<footer class="bcard-foot"><p class="tagline">${esc(S.tagline)}</p><p>${esc(S.crisis_line)}</p></footer>
</article>
</main>
<script>
(function(){var q=document.getElementById('qr-screen');
function show(){q.hidden=false;document.body.classList.add('qr-on');}
function hide(){q.hidden=true;document.body.classList.remove('qr-on');}
var standalone=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
if(standalone||/[?&](app|qr)=1/.test(location.search))show();
document.getElementById('qr-open').addEventListener('click',show);
document.getElementById('qr-close').addEventListener('click',hide);
document.getElementById('qr-share').addEventListener('click',function(){var u='https://moderacounseling.com/card/';
if(navigator.share){navigator.share({title:${JSON.stringify(fullName + ' | Modera Counseling')},url:u}).catch(function(){});}
else if(navigator.clipboard){navigator.clipboard.writeText(u);}});})();
(function(){var b=document.getElementById('share-card');if(!b)return;var u='https://moderacounseling.com/card/';
b.addEventListener('click',function(){var s=b.querySelector('span');
if(navigator.share){navigator.share({title:${JSON.stringify(fullName + ' | Modera Counseling')},url:u}).catch(function(){});}
else if(navigator.clipboard){navigator.clipboard.writeText(u).then(function(){s.textContent='Link copied';setTimeout(function(){s.textContent='Share this card';},2500);});}
else{prompt('Copy this link',u);}});})();
</script>
</body>
</html>`;
}

// ---------- write ----------
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}
fs.rmSync(OUT, { recursive: true, force: true });
copyDir(path.join(ROOT, 'static'), OUT);
for (const [url, p] of Object.entries(pages)) {
  const dir = path.join(OUT, url);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), layout({ url, ...p }));
}
fs.mkdirSync(path.join(OUT, 'card'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'card', 'index.html'), cardPage());
fs.writeFileSync(path.join(OUT, VCF_NAME), buildVcard());
fs.writeFileSync(path.join(OUT, '404.html'), layout({ url: '/404', title: 'Page not found | Modera Counseling', description: '', body: `${band('Page not found', 'We could not find that page', '')}<section><div class="wrap narrow stack"><p><a class="btn-m" href="/">Go to the home page</a></p></div></section>` }));
const base = 'https://moderacounseling.com';
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(pages).concat(['/card/']).map((u) => `<url><loc>${base}${u}</loc></url>`).join('')}</urlset>\n`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nDisallow: /admin/\nSitemap: ${base}/sitemap.xml\n`);
console.log(`Built ${Object.keys(pages).length} pages, the /card/ page and ${articles.length} articles into dist/`);
