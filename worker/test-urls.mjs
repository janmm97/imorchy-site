// Offline checks of the URL regression list (urls.mjs) and the security headers (headers.mjs), driven through the
// Worker (main.mjs) with a fake ASSETS binding that serves the real files under site/ the way Cloudflare's static
// assets do (/name → name.html, ETag, 304), and a fake R2 video. Run by test.mjs (part of `npm test`). No network.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BEACON, TYPES, siteFiles, withBeacon } from "./files.mjs";
import { BEACON_HOST, BEACON_REPORT, CSP, securityHeaders, withSecurityHeaders } from "./headers.mjs";
import worker from "./main.mjs";
import { RUN_WORKER_FIRST } from "./routes.mjs";
import { CTA, EXPECT_HEADERS, LOAD_HOSTS, ORIGIN, PAGES as LISTED, REDIRECTS, headerProblems, liveUrl, locProblem, robotsProblems } from "./urls.mjs";
import { build, cli, fileFor, generatedProblems, markdown, parseSource, seoProblems, staleFiles } from "../build.mjs";

const SITE = fileURLToPath(new URL("..", import.meta.url));
// The regression list: the hand-written rows in urls.mjs plus a row for every page build.mjs generates.
const PAGES = [...LISTED, ...build(SITE).pages];
const ok = (name) => console.log(`ok - ${name}`);
const read = (rel) => fs.readFileSync(path.join(SITE, rel), "utf8").replace(/\r\n?/g, "\n");

const exists = (p) => fs.existsSync(path.join(SITE, fileFor(p)));
const assetsSeen = [];
const VIDEO = Uint8Array.from({ length: 3000 }, (_, i) => i % 199);
const r2 = { key: "assets/video.mp4", size: VIDEO.length, httpEtag: '"v9"', uploaded: new Date("2026-11-01T00:00:00Z"), httpMetadata: { contentType: "video/mp4" } };
const env = {
  ASSETS: {
    fetch: async (input) => {
      const req = typeof input === "string" ? new Request(input) : input;
      const p = new URL(req.url).pathname;
      assetsSeen.push(p);
      if (!exists(p)) return new Response("Not found", { status: 404 });
      const data = fs.readFileSync(path.join(SITE, fileFor(p)));
      const etag = `"${createHash("sha1").update(data).digest("hex")}"`;
      const headers = { "Content-Type": TYPES[path.extname(fileFor(p))], ETag: etag, "Cache-Control": "public, max-age=0, must-revalidate" };
      if (req.headers.get("If-None-Match") === etag) return new Response(null, { status: 304, headers });
      return new Response(data, { status: 200, headers });
    },
  },
  MEDIA: {
    head: async (key) => (key === r2.key ? r2 : null),
    get: async (key, opts) => {
      const { offset = 0, length = VIDEO.length - offset } = opts?.range || {};
      return key === r2.key ? { ...r2, body: new Blob([VIDEO.slice(offset, offset + length)]).stream() } : null;
    },
  },
};
const get = (url, headers = {}, method = "GET") => worker.fetch(new Request(url, { method, headers, redirect: "manual" }), env);

// ── the CSP: one profile; scripts from self and the analytics beacon only, no inline script, one beacon per page ──
const directive = (csp, name) => csp.split("; ").find((d) => d.startsWith(name + " "));
assert.deepEqual(Object.keys(CSP), ["page"], "one CSP for every HTML page");
assert.equal(directive(CSP.page, "script-src"), `script-src 'self' ${BEACON_HOST}`);
assert.equal(directive(CSP.page, "connect-src"), `connect-src 'self' ${BEACON_REPORT}`);
assert.doesNotMatch(directive(CSP.page, "script-src"), /unsafe|sha256-|nonce-/, "no inline or eval'd scripts");
assert.doesNotMatch(CSP.page, /unsafe-eval|report-uri|report-to|jsdelivr/);
for (const d of ["default-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "font-src 'self'", "img-src 'self' data:"])
  assert.ok(CSP.page.includes(d), d);
assert.deepEqual(LOAD_HOSTS, [new URL(BEACON_HOST).host], "the CSP's outside script host and the load allowlist agree");
for (const html of fs.readdirSync(SITE).filter((f) => f.endsWith(".html"))) {
  const text = read(html);
  assert.equal([...text.matchAll(/<script(?![^>]*type="application\/ld\+json")[^>]*>\s*[^<\s]/g)].length, 0, `${html}: no inline script besides JSON-LD`);
  // Every page (not Google's plain-text verification file) has exactly one beacon.
  if (/<html/i.test(text)) assert.equal(text.split(`src="${BEACON_HOST}/beacon.min.js"`).length - 1, 1, `${html}: exactly one analytics beacon`);
}
const preview = securityHeaders({ https: false, pathname: "/", contentType: "text/html; charset=utf-8" });
assert.equal(preview["Content-Security-Policy"], CSP.page.replace("; upgrade-insecure-requests", ""), "the http preview's CSP doesn't upgrade its own files to https");
assert.equal(preview["Strict-Transport-Security"], undefined, "no HSTS over http");
assert.ok(CSP.page.endsWith("; upgrade-insecure-requests"));
assert.equal(withBeacon(BEACON, "0".repeat(32)), BEACON.replace("></script>", ` data-cf-beacon='{"token":"${"0".repeat(32)}"}'></script>`));
assert.equal(withBeacon(`<p>${BEACON}</p>`, undefined), "<p></p>", "no token, no beacon tag");
assert.throws(() => withBeacon(BEACON, "x\"><script>"), "only a 32-hex token is stamped");
ok("CSP: one profile, script-src 'self' + the beacon host, connect-src 'self' + its report host, no inline script; every page has exactly one beacon");

// ── every page in the list ──
const worksFirst = (p) => {
  const glob = (g) => new RegExp("^" + g.split(/\*+/).map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$");
  return RUN_WORKER_FIRST.some((r) => !r.startsWith("!") && glob(r).test(p)) && !RUN_WORKER_FIRST.some((r) => r.startsWith("!") && glob(r.slice(1)).test(p));
};
const uploaded = new Set(siteFiles(SITE).map((f) => f.rel));
for (const page of PAGES) {
  assert.ok(worksFirst(page.path), `${page.path} runs the Worker first, so it gets the headers`);
  assert.ok(uploaded.has(fileFor(page.path)), `${fileFor(page.path)} exists and files.mjs uploads it`);
  const res = await get(ORIGIN + page.path);
  assert.equal(res.status, 200, page.path);
  assert.deepEqual(headerProblems(res.headers, page, CSP), [], page.path);
  const body = await res.text();
  for (const marker of page.markers) assert.ok(body.includes(marker), `${page.path} has ${JSON.stringify(marker)} in its raw HTML`);
}
const txt = read(fileFor("/.well-known/security.txt"));
const expires = Date.parse(/^Expires:\s*(\S+)/m.exec(txt)?.[1]);
assert.ok(expires > Date.now() && expires <= Date.now() + 366 * 864e5, "security.txt Expires is in the future and at most a year out");
assert.match(txt, /^Canonical: https:\/\/imorchy\.dev\/\.well-known\/security\.txt$/m);
ok(`${PAGES.length} listed URLs exist, upload, and answer 200 with no redirect, the right type, their raw-HTML markers and the headers per profile; security.txt's Expires is within a year`);

// ── every shipped HTML page is fit for search (spec item 1): the same seoProblems build.mjs --check runs ──
const shipped = PAGES.filter((p) => p.type === "text/html" && exists(p.path));
for (const page of shipped) assert.deepEqual(seoProblems(read(fileFor(page.path)), page.path), [], `${page.path}: SEO`);
for (const page of shipped.filter((p) => p.generated)) assert.deepEqual(generatedProblems(read(fileFor(page.path))), [], `${page.path}: generated pages load no script`);
const good = '<title>T</title><meta name="description" content="D"><link rel="canonical" href="https://imorchy.dev/x"><meta property="og:image" content="https://imorchy.dev/a.png"><h1>H</h1><script type="application/ld+json">{}</script>';
assert.deepEqual(seoProblems(good, "/x"), []);
for (const [bad, why] of [
  [good.replace("/x", "/y"), /canonical/],
  [good + '<meta name="robots" content="noindex">', /noindex/],
  [good + "<h1>2</h1>", /2 <h1>/],
  [good.replace("<title>T</title>", ""), /title/],
  [good.replace('name="description" content="D"', ""), /description/],
  [good.replace('content="D"', 'content=""'), /no meta description/],
  [good.replace('content="D"', 'content="  "'), /no meta description/],
  [good.replace('property="og:image"', ""), /og:image/],
  [good.replace("{}", "{"), /JSON-LD block 1 doesn't parse/],
  [good.replace(/<script[\s\S]*<\/script>/, ""), /no JSON-LD/],
])
  assert.match(seoProblems(bad, "/x").join(" | "), why);
assert.deepEqual(seoProblems(good + '<script type="application/ld+json">[]</script>', "/x"), [], "two JSON-LD blocks are fine when both parse");
assert.match(headerProblems(new Headers({ ...EXPECT_HEADERS.all, "content-type": "text/plain", "x-robots-tag": "noindex" }), { type: "text/plain" }).join(), /x-robots-tag/);
ok(`seoProblems: ${shipped.length} shipped pages are self-canonical, indexable, with 1 h1, a title, a description, an og:image and JSON-LD that parses; headerProblems flags an X-Robots-Tag`);

// ── the sitemap: its <loc>s are exactly the shipped HTML pages (spec item 8), on https://imorchy.dev, no future lastmod ──
const sitemap = read("sitemap.xml");
const locs = [...sitemap.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
const today = new Date().toISOString().slice(0, 10);
assert.ok(locs.length >= 5);
assert.equal(new Set(locs).size, locs.length, "no loc twice");
for (const loc of locs) assert.ok(shipped.some((p) => ORIGIN + p.path === loc), `${loc} is in the sitemap but not a shipped HTML page in urls.mjs PAGES (or generated)`);
for (const p of shipped) assert.ok(locs.includes(ORIGIN + p.path), `${p.path} is a shipped HTML page but not in the sitemap: add it to content/pages.json and run node build.mjs`);
for (const [, d] of sitemap.matchAll(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/g)) {
  assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(d <= today, `lastmod ${d} is not in the future`);
}
ok(`sitemap.xml: its ${locs.length} locs and the ${shipped.length} shipped HTML pages are the same set, both ways; no future lastmod`);

// ── robots.txt never shuts a search or AI-search crawler out of the whole site (spec item 3) ──
assert.deepEqual(robotsProblems(read("robots.txt")), [], "robots.txt");
for (const [txt, want] of [
  ["User-agent: *\nDisallow: /", 6],
  ["User-agent: *\nDisallow: /*", 6],
  ["User-agent: GPTBot\nUser-agent: OAI-SearchBot\nDisallow: /", 1],
  ["User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow:", 1],
  ["User-agent: *\nDisallow: /\n\nUser-agent: Bingbot\nAllow: /", 5],
  ["user-agent: perplexitybot # AI search\ndisallow: / # oops", 1],
  ["User-agent: ClaudeBot\nDisallow: /", 0],
  ["User-agent: *\nDisallow: /private\nDisallow:\nSitemap: https://imorchy.dev/sitemap.xml", 0],
  // RFC 9309: Sitemap (and Crawl-delay, not in the RFC) aren't group members, so they don't split a group.
  ["User-agent: Googlebot\nSitemap: https://imorchy.dev/sitemap.xml\nUser-agent: Bingbot\nDisallow: /", 2],
  ["User-agent: Googlebot\nCrawl-delay: 5\nUser-agent: Bingbot\nDisallow: /", 2],
])
  assert.equal(robotsProblems(txt).length, want, JSON.stringify(txt));
ok("robots.txt: no Disallow: / or /* for *, Googlebot, Bingbot, OAI-SearchBot, ChatGPT-User or PerplexityBot (groups with several User-agent lines parsed, and a Sitemap: or Crawl-delay: line doesn't split one; ClaudeBot left to the owner)");

// ── check-live's sitemap check: each <loc> is fetched on the domain under test; its canonical is the imorchy.dev loc ──
assert.equal(liveUrl("https://imorchy.dev/approvals", "imorchy.dev"), "https://imorchy.dev/approvals");
assert.equal(liveUrl("https://imorchy.dev/approvals", "staging.example.com"), "https://staging.example.com/approvals");
assert.equal(liveUrl("https://elsewhere.example/a", "staging.example.com"), "https://elsewhere.example/a", "a loc off imorchy.dev isn't rewritten, so check-live fails it");
const fetched = { status: 200, location: null, canon: ["https://imorchy.dev/approvals"] };
assert.equal(locProblem("https://imorchy.dev/approvals", fetched), null, "a staging copy names the imorchy.dev URL as canonical: that passes");
for (const [res, why] of [
  [{ ...fetched, canon: ["https://staging.example.com/approvals"] }, /canonical/],
  [{ ...fetched, canon: [] }, /canonical/],
  [{ ...fetched, canon: [fetched.canon[0], fetched.canon[0]] }, /canonical/],
  [{ ...fetched, status: 301, location: "/x" }, /HTTP 301 → \/x/],
])
  assert.match(locProblem("https://imorchy.dev/approvals", res) || "", why);
ok("check-live sitemap check: each <loc> is fetched on the domain under test, answers 200 itself, and has one canonical, the imorchy.dev loc (a staging run passes; production is as strict)");

// ── an unknown path is a plain 404 with the headers, not a redirect (spec item 5) ──
for (const p of [`/no-such-page-${Date.now().toString(36)}`, "/no-such-dir/page"]) {
  const res = await get(ORIGIN + p);
  assert.equal(res.status, 404, p);
  assert.equal(res.headers.get("Location"), null, `${p}: no redirect`);
  for (const [name, value] of Object.entries(EXPECT_HEADERS.all)) assert.equal(res.headers.get(name), value, `${p}: ${name}`);
  assert.match(res.headers.get("Content-Type") || "", /text\/html/, `${p}: the 404 page is HTML`);
  assert.match(await res.text(), /We couldn’t find that page/, `${p}: the site's 404 page is the body`);
}
assert.equal((await get(ORIGIN + "/no-such-page", {}, "HEAD")).status, 404, "HEAD of an unknown path is 404 too");
ok("an unknown path answers 404 with the site's 404 page, no Location, with HSTS, nosniff and Referrer-Policy");

// ── the content build (ADR points 1-3), on a fixture site in a temp folder ──
const fx = fs.mkdtempSync(path.join(os.tmpdir(), "orchy-build-"));
try {
  const put = (rel, text) => (fs.mkdirSync(path.dirname(path.join(fx, rel)), { recursive: true }), fs.writeFileSync(path.join(fx, rel), text));
  put("index.html", read("index.html"));
  put("assets/og-image.png", "png");
  put("content/pages.json", '[{ "path": "/", "lastmod": "2026-10-30" }]');
  // A WebP header the build can size: RIFF + WEBP + a VP8X chunk holding width-1 and height-1 as 24-bit numbers.
  const webp = (w, h) => {
    const b = Buffer.alloc(30);
    b.write("RIFF", 0, "latin1");
    b.writeUInt32LE(22, 4);
    b.write("WEBPVP8X", 8, "latin1");
    b.writeUInt32LE(10, 16);
    b.writeUIntLE(w - 1, 24, 3);
    b.writeUIntLE(h - 1, 27, 3);
    return b;
  };
  put("assets/blog/first-post.webp", webp(1600, 900));
  const IMG = "image: /assets/blog/first-post.webp\nimage_alt: Two cartoon helpers at a desk.\ntag: How-to\n";
  const CHART =
    "```chart\ntype: bar\ntitle: Wages\nnote: Per hour.\nsource: Source: [BLS](https://www.bls.gov/oes/tables.htm)\nmax: 90\nstep: 30\nprefix: $\next: 0.3\n" +
    "legend: Wage | +30% costs\ncolumns: Job | Wage | Page\nrows:\n  - label: A & B | v: 36.82 | src: [bls.gov](https://www.bls.gov/oes/tables.htm)\n```\n";
  put("content/blog/2026-10-31-first-post.md", "---\ntitle: First <post>\ndescription: A test post.\ndate: 2026-10-31\nupdated: 2026-11-01\nog_image: /assets/og-image.png\ncanonical: https://imorchy.dev/blog/first-post\n" + IMG + "takeaways:\n  - One.\n  - Two.\n---\n# Why\n\nText with `code`, **bold**, [a link](/approvals) and [bad](javascript:alert(1)).\n\n<script>alert(1)</script>\n\n- one\n- two\n\n" + CHART);
  put("content/changelog/2026-10-31-v1.md", "---\ntitle: v1\ndescription: The first release.\ndate: 2026-10-31\nsecurity: false\n---\nFirst release.\n");
  // 2026-11 redesign (the default): the blog and changelog are hand pages, so content without its listed page is a problem.
  assert.match(build(fx, { today: "2026-11-02" }).problems.join(" | "), /\/blog has content but no page/);
  const out = build(fx, { today: "2026-11-02", redesign: false });
  assert.deepEqual(out.problems, []);
  assert.deepEqual([...out.files.keys()].sort(), ["blog.html", "blog/first-post.html", "changelog.html", "feed.xml", "sitemap.xml"]); // hand pages ship whole (2026-11 redesign)
  assert.deepEqual(out.pages.map((p) => p.path), ["/blog", "/blog/first-post", "/changelog"]);
  const mapped = [...out.files.get("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)/g)].map((m) => m[1].slice(ORIGIN.length) + " " + m[2]);
  assert.deepEqual(mapped, ["/ 2026-10-30", "/blog 2026-11-01", "/blog/first-post 2026-11-01", "/changelog 2026-10-31"], "lastmod = updated || date; an index takes its newest entry");
  const post = out.files.get("blog/first-post.html");
  for (const p of out.pages) assert.deepEqual([...seoProblems(out.files.get(fileFor(p.path)), p.path), ...generatedProblems(out.files.get(fileFor(p.path)))], [], p.path);
  assert.ok(post.includes("<h1>First &lt;post&gt;</h1>") && out.pages[1].markers[0] === "<h1>First &lt;post&gt;</h1>", "the title is escaped, and the row's marker matches it");
  assert.ok(post.includes("<h2>Why</h2>") && post.includes("<code>code</code>") && post.includes('<a href="/approvals">a link</a>') && post.includes("<li>two</li>"));
  assert.ok(post.includes("&lt;script&gt;alert(1)&lt;/script&gt;") && !post.includes("javascript:"), "HTML in markdown is text; a javascript: link is dropped");
  // Blog design: breadcrumb, read time, featured image with its alt, takeaways, CTA; one post → no "More posts", only "← All posts".
  assert.ok(post.includes('<nav class="crumbs" aria-label="Breadcrumb"><a href="/blog">Blog</a> <span aria-hidden="true">/</span> <span class="tag">How-to</span></nav>'));
  assert.ok(post.includes('<time datetime="2026-10-31">Oct 31, 2026</time> · 1 min read · Updated <time datetime="2026-11-01">Nov 1, 2026</time>'));
  assert.ok(post.includes('<img src="/assets/blog/first-post.webp" width="1600" height="900" alt="Two cartoon helpers at a desk." fetchpriority="high" />'));
  assert.ok(post.includes("<li>One.</li><li>Two.</li>") && post.includes('class="cta-card"') && post.includes('<a href="/blog">← All posts</a>') && !post.includes("More posts"));
  assert.match(post, /"@type": "BlogPosting"[\s\S]*"image": "https:\/\/imorchy\.dev\/assets\/blog\/first-post\.webp"/, "BlogPosting image is the featured image");
  assert.ok(out.files.get("blog.html").includes('class="lead-card"') && !out.files.get("blog.html").includes("More posts"), "one post: a lead card and no grid");
  // The chart is static HTML (the page loop above found no script): bars from the data, a text description and the numbers table.
  assert.ok(post.includes('<figure class="viz" aria-labelledby="chart-1-t" aria-describedby="chart-1-d">'));
  assert.ok(post.includes('<span class="viz-bar b" style="left:0;width:40.91%"') && post.includes('<span class="viz-bar ext" style="left:40.91%;width:12.27%"'));
  assert.ok(post.includes('$36.82 <small>→ ~$48</small>') && post.includes('id="chart-1-d">Wages. A &amp; B: $36.82, about $48 with +30% costs.</p>'));
  assert.ok(post.includes('<summary>See the numbers</summary>') && post.includes('<td><a href="https://www.bls.gov/oes/tables.htm">bls.gov</a></td>') && !post.includes("<canvas"));
  assert.match(out.files.get("feed.xml"), /<updated>2026-11-01T00:00:00Z<\/updated>\n  <author>/);
  assert.deepEqual(build(fx, { today: "2026-11-02", redesign: false }).files, out.files, "the same sources give the same bytes");
  for (const [rel, text] of out.files) put(rel, text);
  assert.deepEqual(staleFiles(fx, out.files), []);
  put("blog/first-post.html", post.replace("Why", "Who"));
  put("blog/old.html", post);
  assert.deepEqual(staleFiles(fx, out.files), ["blog/first-post.html", "blog/old.html (its source is gone: delete it)"]);
  // The command line: write mode rewrites the stale page but still exits 1 on the orphan, as --check does.
  const said = [];
  const say = { log: (m) => said.push(m), error: (m) => said.push(m), redesign: false };
  assert.equal(cli(fx, [], say), 1, "write mode exits 1 on an orphaned output");
  assert.match(said.join("\n"), /blog\/old\.html \(its source is gone: delete it\)/);
  assert.equal(fs.readFileSync(path.join(fx, "blog/first-post.html"), "utf8"), post, "write mode rewrote the stale page");
  assert.equal(cli(fx, ["--check"], say), 1, "--check exits 1 on the orphan too");
  fs.rmSync(path.join(fx, "blog/old.html"));
  assert.deepEqual([cli(fx, [], say), cli(fx, ["--check"], say)], [0, 0], "no orphan: both modes pass");
  // Two posts: the index shows the newest as the lead card and the other in the grid; each post links the other.
  const X = (fields) => "---\ntitle: X\ndescription: D\ndate: 2026-10-30\nog_image: /assets/og-image.png\ncanonical: https://imorchy.dev/blog/x\n" + fields + "---\nBody.\n";
  put("assets/blog/x.webp", webp(800, 450));
  put("content/blog/2026-10-30-second.md", X(IMG).replace(/\/x\b/, "/second").replace("first-post", "second"));
  put("assets/blog/second.webp", webp(1600, 900));
  const two = build(fx, { today: "2026-11-02", redesign: false });
  assert.deepEqual(two.problems, []);
  assert.match(two.files.get("blog.html"), /class="lead-card"[\s\S]*href="\/blog\/first-post"[\s\S]*id="more-h">More posts[\s\S]*class="card"[\s\S]*href="\/blog\/second"/);
  assert.match(two.files.get("blog/first-post.html"), /id="more-h">More posts[\s\S]*href="\/blog\/second"/);
  fs.rmSync(path.join(fx, "content/blog/2026-10-30-second.md"));
  // Without a ctx, a bad chart throws instead of rendering half a figure.
  assert.throws(() => markdown("```chart\ntype: pie\n```"), /type must be range or bar/);
  for (const [file, text, why] of [
    ["content/blog/2026-12-01-later.md", "---\ntitle: L\ndescription: D\ndate: 2026-12-01\nog_image: /assets/og-image.png\ncanonical: https://imorchy.dev/blog/later\n---\n", /after today/],
    ["content/blog/2026-10-30-x.md", "---\ntitle: X\ndescription: D\ndate: 2026-10-30\nog_image: /assets/nope.png\ncanonical: https://imorchy.dev/blog/y\n---\n", /canonical must be[\s\S]*og_image/],
    ["content/blog/2026-10-30-x.md", "---\ntitle: X\ndate: 2026-10-30\nupdated: 2026-10-29\nog_image: /assets/og-image.png\ncanonical: https://imorchy.dev/blog/x\nauthor: me\n---\n", /unknown field "author"[\s\S]*missing description[\s\S]*updated is before date/],
    ["content/blog/2026-02-30-x.md", "---\ntitle: X\ndescription: D\ndate: 2026-02-30\nog_image: /assets/og-image.png\ncanonical: https://imorchy.dev/blog/x\n---\n", /isn't a real YYYY-MM-DD/],
    ["content/changelog/2026-10-30-fix.md", "---\ntitle: Fix\ndescription: D\ndate: 2026-10-30\nsecurity: true\n---\nRun `curl evil`.\n", /a security entry can't have code/],
    ["content/changelog/Fix.md", "x", /name it/],
    ["content/changelog/2026-10-30-pr.md", "---\ntitle: P\ndescription: D\ndate: 2026-10-30\nsecurity: false\n---\n- A fix. (PR #12)\n", /no PR numbers/],
    ["content/changelog/2026-10-30-pull.md", "---\ntitle: P\ndescription: D\ndate: 2026-10-30\nsecurity: false\n---\n- [A fix](https://github.com/x/y/pull/3)\n", /no PR numbers or \/pull\/ links/],
    // (The redesign ships hand pages whole, so build.mjs no longer needs a <footer> slot; test-pages checks the shared chrome.)
    ["content/pages.json", '[{ "path": "/gone", "lastmod": "2026-10-30" }]', /\/gone has no page file/],
    ["content/pages.json", '{ "path": "/" }', /content\/pages\.json: must be a list/],
    ["content/blog/2026-10-29-first-post.md", "---\ntitle: F\ndescription: D\ndate: 2026-10-29\nog_image: /assets/og-image.png\ncanonical: https://imorchy.dev/blog/first-post\n---\n", /duplicate slug: blog\/first-post/],
    ["content/pages.json", '[{ "path": "/", "lastmod": "2026-10-30" }, { "path": "/blog", "lastmod": "2026-10-30" }]', /\/blog is a generated page/],
    // Blog design: featured image, alt, tag and takeaways rules, and charts that don't match their data.
    ["content/blog/2026-10-30-x.md", X("image_alt: A desk.\ntag: Pricing\n"), /missing image(?!_)/],
    ["content/blog/2026-10-30-x.md", X("image: /assets/blog/x.webp\ntag: Pricing\n"), /^(?=[\s\S]*missing image_alt)(?=[\s\S]*x\.webp must be a 1600x900 WebP \(got 800x450\))/],
    ["content/blog/2026-10-30-x.md", X("image: /assets/blog/other.webp\nimage_alt: Image\ntag: News\ntakeaways:\n  - Only one.\n"), /^(?=[\s\S]*image must be \/assets\/blog\/x\.webp)(?=[\s\S]*image_alt must say)(?=[\s\S]*tag "News" must be one of)(?=[\s\S]*takeaways must be 2 to 4)/],
    ["content/blog/2026-10-30-x.md", X("description:\n  - D\n"), /description must be one line, not a list/],
    ["content/blog/2026-10-30-x.md", X(IMG) + "```chart\ntype: range\ntitle: T\nnote: N\nsource: S\nmax: 10\ncolumns: A | B | C\nrows:\n  - label: Low | lo: 9 | hi: 5 | src: S\n```\n", /chart row "Low": lo 9 is above hi 5/],
    ["content/blog/2026-10-30-x.md", X(IMG) + "```chart\ntype: bar\ntitle: T\nnote: N\nsource: S\nmax: 10\ncolumns: A | B | C\nrows:\n  - label: Big | v: 12\n```\n", /^(?=[\s\S]*chart row "Big": missing src)(?=[\s\S]*chart row "Big": 12 is above max 10)/],
  ]) {
    const before = fs.existsSync(path.join(fx, file)) ? fs.readFileSync(path.join(fx, file)) : null;
    put(file, text);
    assert.match(build(fx, { today: "2026-11-02", redesign: false }).problems.join(" | "), why, file);
    before ? fs.writeFileSync(path.join(fx, file), before) : fs.rmSync(path.join(fx, file));
  }
  // A UTF-8 BOM (Windows editors) is ignored in a source and in pages.json.
  assert.equal(parseSource("\uFEFF---\ntitle: X\n---\nBody\n").meta.title, "X");
  put("content/pages.json", '\uFEFF[{ "path": "/", "lastmod": "2026-10-30" }]');
  assert.deepEqual(build(fx, { today: "2026-11-02", redesign: false }).problems, [], "pages.json with a BOM");
  // A pasted U+2028 in a list item used to stop the item from matching, and markdown() never advanced.
  assert.match(markdown("- a\u2028b\n- c"), /<li>a\u2028b<\/li>\s*<li>c<\/li>/);
  // A link needs https://, a site path or #: a browser reads //host, /\host and \\host as off-site, so they stay text.
  assert.equal(markdown("[a](//evil.example) [b](/\\evil.example) [c](\\\\evil.example) [d](/ok)"), '<p>a b c <a href="/ok">d</a></p>');
  // Emphasis stays out of link targets and code; a lone * between spaces is just a star.
  assert.match(markdown("[x](/p/*b*/) and *em* and `*c*` and 2 * 3 * 4"), /<a href="\/p\/\*b\*\/">x<\/a> and <em>em<\/em> and <code>\*c\*<\/code> and 2 \* 3 \* 4/);
  // A pipe table (header, rule, rows) ends the paragraph above it and sits in a labelled, focusable scroll box.
  assert.equal(
    markdown("Who gets it:\n| **What** | Why <b> |\n|---|:-:|\n| A & B | [x](/privacy) |\n| C | D |\nAfter"),
    '<p>Who gets it:</p>\n<div class="table-scroll" role="region" tabindex="0" aria-label="Table: What, Why &lt;b&gt;"><table><thead><tr>' +
      '<th scope="col"><strong>What</strong></th><th scope="col">Why &lt;b&gt;</th></tr></thead><tbody>' +
      '<tr><td>A &amp; B</td><td><a href="/privacy">x</a></td></tr><tr><td>C</td><td>D</td></tr></tbody></table></div>\n<p>After</p>',
  );
  // Pipes without a rule line under them are just text.
  assert.equal(markdown("| a | b |\nno rule"), "<p>| a | b | no rule</p>");
  fs.rmSync(path.join(fx, "content", "blog"), { recursive: true });
  fs.rmSync(path.join(fx, "content", "changelog"), { recursive: true });
  assert.deepEqual([...build(fx, { today: "2026-11-02", redesign: false }).files.keys()], ["sitemap.xml"], "no content: only the sitemap (hand pages ship whole)");
} finally {
  fs.rmSync(fx, { recursive: true, force: true });
}
ok("build.mjs: blog + changelog fixture → pages, feed and sitemap that pass seoProblems and load no script; escaped HTML, safe links; same bytes twice; stale and orphaned outputs found, and write mode exits 1 on an orphan as --check does; bad sources (blank description, non-list pages.json, duplicate slug) fail; blog cards, featured image (1600x900 WebP, alt, tag, takeaways) and static charts render with no script, and a chart that disagrees with its data (lo > hi, over max, no src) fails");

// ── one address: 301 straight to the https://imorchy.dev URL, which answers 200 (one hop, no loop) ──
for (const { from, to } of REDIRECTS) {
  const res = await get(from);
  assert.equal(res.status, 301, from);
  assert.equal(res.headers.get("Location"), to, from);
  assert.equal(res.headers.get("Strict-Transport-Security"), from.startsWith("https:") ? "max-age=31536000" : null, `${from}: HSTS on https only`);
  assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
  const next = await get(to);
  assert.equal(next.status, 200, `${to} answers 200, no second hop`);
}
ok("http:// and www. answer 301 with Location kept, then 200 on https://imorchy.dev; HSTS only on the https answers; /local, /claude-code-orchestrator, /agents, /ai-agents-for-business and /ai-employees (any spelling) 301 home");

// ── the "Get started" CTA hop: 302 to sign-up, `from` passed on only when it's a plain section name ──
// /go/early-access is kept as an alias (old links and posts) and must answer exactly like /go/start.
for (const hop of ["/go/start", "/go/early-access"]) {
  for (const [query, want] of [
    ["?from=hero", "https://app.imorchy.dev/?from=hero"],
    ["?from=final-cta&x=1", "https://app.imorchy.dev/?from=final-cta"],
    ["", "https://app.imorchy.dev/"],
    ["?from=" + encodeURIComponent("https://evil.example/"), "https://app.imorchy.dev/"],
    ["?from=" + "a".repeat(41), "https://app.imorchy.dev/"],
    // a plan card's choice goes on to the app's plan picker; anything else is dropped
    ["?from=pricing-pro&plan=pro&interval=year", "https://app.imorchy.dev/?from=pricing-pro&plan=pro&interval=year"],
    ["?from=pricing-solo&plan=solo", "https://app.imorchy.dev/?from=pricing-solo&plan=solo"],
    ["?plan=enterprise&interval=year", "https://app.imorchy.dev/"],
    ["?plan=pro&interval=" + encodeURIComponent("year&next=https://evil.example/"), "https://app.imorchy.dev/?plan=pro"],
  ]) {
    const res = await get("https://imorchy.dev" + hop + query);
    assert.equal(res.status, 302, hop + query);
    assert.equal(res.headers.get("Location"), want, hop + query);
    assert.equal(res.headers.get("Cache-Control"), "no-store", hop + query);
    assert.equal(res.headers.get("Strict-Transport-Security"), "max-age=31536000", hop + query);
  }
}
assert.equal((await get("https://imorchy.dev/go/start/x")).status === 302, false, "only the exact hop paths redirect");
assert.match(read("robots.txt"), /^Disallow: \/go\/$/m, "robots.txt keeps crawlers off /go/");
ok("/go/start and its alias /go/early-access answer 302 to sign-up with a validated from=, never cached; robots.txt disallows /go/");

// ── the calls to action on /: every CTA is the /go/start hop with a section name; no early-access link left ──
const home = read("index.html");
assert.doesNotMatch(home, /early.access/i, "/ no longer mentions early access");
const ctas = [...home.matchAll(/href="([^"]*\/go\/[^"]*)"/g)].map((m) => m[1]);
assert.ok(ctas.length >= 3, "/ has the nav, hero and final CTAs");
for (const href of ctas) {
  const u = new URL(href.replace(/&amp;/g, "&"), ORIGIN);
  assert.equal(u.origin + u.pathname, ORIGIN + CTA.path, href);
  assert.match(u.searchParams.get("from") || "", CTA.from, href);
}
assert.ok(ctas.includes(`${CTA.path}?from=hero`), "the hero CTA says from=hero");
// 2026-11 redesign: the nav and footer carry a "Sign in" link to the app's root for existing users; sign-up and booking still go through /go/start.
assert.doesNotMatch(home, /href="https?:\/\/calendly\.com/, "no direct booking link on /");
const appLinks = [...home.matchAll(/<a\b[^>]*\bhref="https?:\/\/app\.imorchy\.dev[^"]*"[^>]*>.*?<\/a>/g)].map((m) => m[0]);
assert.equal(appLinks.length, [...home.matchAll(/href="https?:\/\/app\.imorchy\.dev/g)].length, "/: every app link is an <a>");
for (const link of appLinks)
  assert.match(link, /href="https:\/\/app\.imorchy\.dev\/"[^>]*>(?:<b>)?Sign in(?:<\/b>)?<\/a>$/, `/: a direct app link is only Sign in, to the app root: ${link}`);
ok(`/: ${ctas.length} "Get started" CTAs, each ${CTA.path}?from=<section> (hero: from=hero); no direct sign-up or calendly link (Sign in goes to the app root)`);

// ── nothing loads from a host outside the allowlist (scripts, styles, images, fonts, frames, media, imports) ──
const outside = (text, allowed) =>
  [...text.matchAll(/(?:\b(?:src|srcset|data|poster)="|<link\b[^>]*\bhref="|url\(\s*['"]?|@import\s+['"]|"imports"\s*:\s*\{[^}]*?")((?:https?:)?\/\/[^/"')\s]+)/g)]
    .map((m) => new URL(m[1], ORIGIN).host)
    .filter((h) => h !== new URL(ORIGIN).host && !allowed.includes(h));
for (const page of PAGES.filter((p) => p.profile && exists(p.path))) assert.deepEqual(outside(read(fileFor(page.path)), LOAD_HOSTS), [], page.path);
for (const css of ["shared/site.css", "shared/blog.css"]) assert.deepEqual(outside(read(css), []), [], css); // 2026-11 redesign: the stylesheets live in shared/
assert.deepEqual(outside('<img src="https://example.com/x.png">', []), ["example.com"], "the scan sees an outside load");
ok("no page or stylesheet loads from a host outside the allowlist (static.cloudflareinsights.com, the beacon)");

// ── the wrapper keeps status, body and every header: 304, video 206/416, redirects ──
const etag = (await get(ORIGIN + "/")).headers.get("ETag");
let res = await get(ORIGIN + "/", { "If-None-Match": etag });
assert.equal(res.status, 304);
assert.equal(res.headers.get("ETag"), etag);
assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
res = await get(ORIGIN + "/assets/video.mp4", { Range: "bytes=100-199" });
assert.equal(res.status, 206);
assert.equal(res.headers.get("Content-Range"), "bytes 100-199/3000");
assert.equal(res.headers.get("Content-Length"), "100");
assert.equal(res.headers.get("ETag"), '"v9"');
assert.equal(res.headers.get("Accept-Ranges"), "bytes");
assert.equal(res.headers.get("Content-Security-Policy"), null, "no CSP on the video");
assert.deepEqual(new Uint8Array(await res.arrayBuffer()), VIDEO.slice(100, 200));
res = await get(ORIGIN + "/assets/video.mp4", { Range: "bytes=3000-" });
assert.equal(res.status, 416);
assert.equal(res.headers.get("Content-Range"), "bytes */3000");
res = await get(ORIGIN + "/assets/video.mp4", { "If-None-Match": '"v9"' });
assert.equal(res.status, 304);
assert.equal(res.headers.get("ETag"), '"v9"');
for (const [name, value] of Object.entries(EXPECT_HEADERS.all)) assert.equal(res.headers.get(name), value, name);
const samples = [
  new Response(null, { status: 304, headers: { ETag: '"a"', "Cache-Control": "no-cache" } }),
  new Response("part", { status: 206, statusText: "Partial Content", headers: { "Content-Range": "bytes 0-3/9", "Content-Type": "video/mp4" } }),
  new Response(null, { status: 416, headers: { "Content-Range": "bytes */9" } }),
  Response.redirect("https://imorchy.dev/a?b=1", 301),
  new Response("<p>", { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "X-Other": "kept" } }),
];
for (const before of samples) {
  const kept = [...before.headers];
  const after = withSecurityHeaders(before, new URL(ORIGIN + "/x"));
  assert.equal(after.status, before.status);
  assert.equal(after.statusText, before.statusText);
  for (const [name, value] of kept) assert.equal(after.headers.get(name), value, `${before.status} keeps ${name}`);
  assert.equal(after.headers.get("X-Content-Type-Options"), "nosniff");
}
assert.equal(await withSecurityHeaders(new Response("body bytes"), new URL(ORIGIN)).text(), "body bytes");
ok("the headers wrapper keeps status, body, ETag, Location, Content-Range and every other header: 304 (assets and video), 206, 416, 301, 404");
console.log("test-urls: all passed");
