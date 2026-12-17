// Run from a network allowed to reach the public site: node scripts/check-live-seo.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const origin = 'https://epsomlocksmiths.co.uk';
const sitemapUrl = origin + '/sitemap.xml';
const searchBots = ['Googlebot', 'bingbot', 'OAI-SearchBot'];

export function sitemapPages(xml) {
  return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map(match => match[1]);
}

export function checkRobots(robots, pages) {
  const groups = [];
  const sitemaps = [];
  let group;

  for (const line of robots.split(/\r?\n/)) {
    const directive = line.split('#', 1)[0].trim().match(/^([^:]+):\s*(.*)$/);
    if (!directive) continue;
    const field = directive[1].trim().toLowerCase();
    const value = directive[2];
    switch (field) {
      case 'user-agent':
        if (!value) break;
        if (!group || group.rules.length) {
          group = { agents: [], rules: [] };
          groups.push(group);
        }
        group.agents.push(value.toLowerCase());
        break;
      case 'allow':
      case 'disallow':
        group?.rules.push({ allow: field === 'allow', pattern: value });
        break;
      case 'sitemap':
        sitemaps.push(value);
        break;
    }
  }

  assert.ok(sitemaps.includes(sitemapUrl), 'robots.txt must reference the canonical sitemap');

  for (const bot of searchBots) {
    const specific = groups.filter(group => group.agents.includes(bot.toLowerCase()));
    const applicable = specific.length ? specific : groups.filter(group => group.agents.includes('*'));
    const rules = applicable.flatMap(group => group.rules)
      .filter(rule => rule.pattern.startsWith('/'))
      .map(rule => {
        const anchored = rule.pattern.endsWith('$');
        const path = anchored ? rule.pattern.slice(0, -1) : rule.pattern;
        const pattern = path.split('*').map(part => RegExp.escape(part)).join('.*');
        return { ...rule, matcher: new RegExp('^' + pattern + (anchored ? '$' : '')) };
      })
      .sort((a, b) => b.pattern.length - a.pattern.length || Number(b.allow) - Number(a.allow));

    for (const page of pages) {
      const { pathname, search } = new URL(page);
      const matched = rules.find(rule => rule.matcher.test(pathname + search));
      assert.ok(!matched || matched.allow, `${bot} is blocked from ${page}`);
    }
  }
}

function hasNoindex(response, html) {
  return /\b(?:noindex|none)\b/i.test(response.headers.get('x-robots-tag') || '') ||
    /<meta[^>]*name="(?:robots|googlebot|bingbot|oai-searchbot)"[^>]*content="[^"]*\b(?:noindex|none)\b/i.test(html);
}

async function main() {
  let failures = 0;
  const expected = sitemapPages(readFileSync(new URL('../dist/sitemap.xml', import.meta.url), 'utf8'));
  assert.ok(expected.length, 'The repository sitemap must contain public URLs');

  async function check(name, fn) {
    try {
      await fn();
      console.log('PASS', name);
    } catch (error) {
      failures++;
      console.error('FAIL', name, error.cause?.message ?? error.message);
    }
  }

  function get(url, options = {}) {
    return fetch(url, { signal: AbortSignal.timeout(15000), ...options });
  }

  await check('robots.txt permits Googlebot, bingbot and OAI-SearchBot on public pages', async () => {
    const response = await get(origin + '/robots.txt');
    assert.equal(response.status, 200);
    checkRobots(await response.text(), expected);
  });

  await check('sitemap returns 200 and matches the repository sitemap', async () => {
    const response = await get(sitemapUrl);
    assert.equal(response.status, 200);
    assert.deepEqual(sitemapPages(await response.text()).sort(), [...expected].sort());
  });

  for (const url of expected) {
    await check(url, async () => {
      const response = await get(url);
      assert.equal(response.status, 200);
      assert.equal(response.url, url);
      assert.match(response.headers.get('content-type') || '', /text\/html/);
      const html = await response.text();
      assert.ok(html.includes(`rel="canonical" href="${url}"`));
      assert.ok(!hasNoindex(response, html), 'Public page must be indexable');
    });
  }

  const www = 'https://www.epsomlocksmiths.co.uk';
  const probe = '/faq/?check=seo&source=www';
  await check('HTTPS www redirects permanently to the same path and query on the apex domain', async () => {
    const first = await get(www + probe, { redirect: 'manual' });
    assert.equal(first.status, 308);
    assert.equal(first.headers.get('location'), origin + probe);
  });

  for (const alias of ['http://epsomlocksmiths.co.uk', 'http://www.epsomlocksmiths.co.uk']) {
    await check(alias + ' upgrades to the HTTPS apex and preserves the path and query', async () => {
      const first = await get(alias + probe, { redirect: 'manual' });
      assert.ok([301, 308].includes(first.status), 'Expected a permanent HTTP-to-HTTPS redirect');
      assert.equal(new URL(first.headers.get('location'), alias).protocol, 'https:');
      const last = await get(alias + probe);
      assert.equal(last.status, 200);
      assert.equal(last.url, origin + probe);
    });
  }

  for (const path of ['/staff.html', '/track.html']) {
    await check(path + ' stays out of the search index', async () => {
      const response = await get(origin + path);
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.ok(hasNoindex(response, html), 'Expected noindex');
      assert.ok(html.includes(`rel="canonical" href="${origin + path}"`));
    });
  }

  await check('unknown URL returns a real HTTP 404', async () => {
    const response = await get(origin + '/seo-check-page-that-does-not-exist-20261023/');
    assert.equal(response.status, 404);
    const html = await response.text();
    assert.ok(hasNoindex(response, html), 'Expected the custom noindex 404 page');
    assert.ok(html.includes(`rel="canonical" href="${origin}/404.html"`));
  });

  process.exitCode = failures ? 1 : 0;
}

if (import.meta.main) await main();
