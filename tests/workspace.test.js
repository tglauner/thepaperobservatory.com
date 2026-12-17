import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import collectionConfig from '../collection/vite.config.js';
import riskConfig from '../papers/risk-on-off/vite.config.js';
import flowConfig from '../papers/stochastic-flow-diagrams/vite.config.js';
import sabrConfig from '../papers/sabr-smile-risk/vite.config.js';
import hjmConfig from '../papers/hjm/vite.config.js';
import blackScholesConfig from '../papers/black-scholes/vite.config.js';
import hullWhiteConfig from '../papers/hull-white-2000-cds/vite.config.js';
import harrisonPliskaConfig from '../papers/harrison-pliska-1981/vite.config.js';
import longstaffSchwartzConfig from '../papers/longstaff-schwartz-1995/vite.config.js';
import markowitzConfig from '../papers/markowitz-1952/vite.config.js';
import sharpeConfig from '../papers/sharpe-1964/vite.config.js';
import harrisonKrepsConfig from '../papers/harrison-kreps-1979/vite.config.js';
import crrConfig from '../papers/cox-ross-rubinstein-1979/vite.config.js';
import vasicekConfig from '../papers/vasicek-1977/vite.config.js';
import merton74Config from '../papers/merton-1974-corporate-debt/vite.config.js';
import artznerConfig from '../papers/artzner-1999-coherent-risk/vite.config.js';
import { getPaper } from '../shared/catalog.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = relative => readFileSync(path.join(root, relative), 'utf8');
const json = relative => JSON.parse(read(relative));
const manifest = json('package.json');
const sites = [
  { slug: 'black-scholes', name: 'black-scholes-observatory', source: 'source/BlackScholes_73.pdf', hash: '5330ad899867327efd228ad4364a31f804ccdccb84527db29bc367859d6bce9f', devPort: 5178, previewPort: 4178, config: blackScholesConfig, publicCopy: false },
  { slug: 'risk-on-off', name: 'risk-observatory', source: 'ssrn-2150877.pdf', hash: 'e7a4b30973d60ccdf3a99143ce362cd202afff75d435cb3f87d3994afed1c5de', devPort: 5174, previewPort: 4174, config: riskConfig, publicCopy: true },
  { slug: 'stochastic-flow-diagrams', name: 'flow-observatory', source: 'ssrn-2379314.pdf', hash: '9d140b75c013124d8267d821412cd6ea7dc1a282d06d16e849f45ed452331e54', devPort: 5175, previewPort: 4175, config: flowConfig, publicCopy: true },
  { slug: 'sabr-smile-risk', name: 'sabr-smile-risk-observatory', source: 'Managing_Smile_Risk.pdf', hash: '6b177fe35f1f5f403ea2ce49e476bd00c08253d1c01d5659664032353e3e686e', devPort: 5176, previewPort: 4176, config: sabrConfig, publicCopy: true },
  { slug: 'hjm', name: 'hjm-term-structure-observatory', source: 'Bond Pricing and the Term Structure of Interest Rates A New Methodology for Contingent Claims Valuation1992.pdf', hash: '164ba6d32b06f482b41bbe5829ca18344175bd004e9c8ad426ece659ab75b7ab', devPort: 5177, previewPort: 4177, config: hjmConfig, publicCopy: false },
  { slug: 'hull-white-2000-cds', name: 'hull-white-2000-cds-observatory', source: 'FIN-00-021.pdf', hash: '901536438eee69aaa9fe20153447b71274429fd8b612d53bf17ea3e5b16610ed', devPort: 5179, previewPort: 4179, config: hullWhiteConfig, publicCopy: false },
  // Harrison & Pliska: no source PDF obtainable; hash recorded unavailable
  // (Tim authorized Dec 12, 2026), never a placeholder.
  { slug: 'harrison-pliska-1981', name: 'harrison-pliska-1981-observatory', source: null, hash: null, devPort: 5180, previewPort: 4180, config: harrisonPliskaConfig, publicCopy: false },
  { slug: 'longstaff-schwartz-1995', name: 'longstaff-schwartz-1995-observatory', source: 'longstaff-schwartz-1995.pdf', hash: '1303b72d33d71c5971ea93f9bdc6f2b8d82db1d84f7f5129983ff6078543cd81', devPort: 5181, previewPort: 4181, config: longstaffSchwartzConfig, publicCopy: false },
  { slug: 'markowitz-1952', name: 'markowitz-1952-observatory', source: null, hash: '27d23c2700f5fd3d32341026bf7146c870d8926fe818c68ac653ff09af781e90', devPort: 5182, previewPort: 4182, config: markowitzConfig, publicCopy: false },
  { slug: 'sharpe-1964', name: 'sharpe-1964-observatory', source: 'sharpe-1964.pdf', hash: '2ccd512e9566eeb9f3cae32ae91237fcfcc6f26fafb6d6289de9e19a20f09732', devPort: 5183, previewPort: 4183, config: sharpeConfig, publicCopy: false },
  { slug: 'harrison-kreps-1979', name: 'harrison-kreps-1979-observatory', source: null, hash: null, devPort: 5184, previewPort: 4184, config: harrisonKrepsConfig, publicCopy: false },
  { slug: 'cox-ross-rubinstein-1979', name: 'cox-ross-rubinstein-1979-observatory', source: 'cox-ross-rubinstein-1979.pdf', hash: '58f8d085611c62454bc5d6a2a7626d292b41d1dabbb5dff693ac502332e6cf43', devPort: 5185, previewPort: 4185, config: crrConfig, publicCopy: false },
  { slug: 'vasicek-1977', name: 'vasicek-1977-observatory', source: 'vasicek-1977.pdf', hash: '9bf2c60dec308cb6ef020700865ed5779c3d010d2258035f27ab0c4aa3aa08c0', devPort: 5186, previewPort: 4186, config: vasicekConfig, publicCopy: false },
  { slug: 'merton-1974-corporate-debt', name: 'merton-1974-corporate-debt-observatory', source: null, hash: null, devPort: 5187, previewPort: 4187, config: merton74Config, publicCopy: false },
  { slug: 'artzner-1999-coherent-risk', name: 'artzner-1999-coherent-risk-observatory', source: 'artzner-1999-coherent-risk.pdf', hash: 'c401ba97ce2fe7e779ccf279942b310f9ecf32d30842f44f447de579b91b03a3', devPort: 5188, previewPort: 4188, config: artznerConfig, publicCopy: false },
];
const digest = relative => createHash('sha256').update(readFileSync(path.join(root, relative))).digest('hex');
const actualPaperDirectories = () => readdirSync(path.join(root, 'papers'), { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name);
const scriptPort = command => Number(command.match(/--port(?:=|\s+)(\d+)/)?.[1]);

function publicEntries(directory) {
  return readdirSync(path.join(root, directory), { withFileTypes: true }).flatMap(entry => {
    const relative = path.posix.join(directory, entry.name);
    return [relative, ...(entry.isDirectory() ? publicEntries(relative) : [])];
  });
}

test('the private collection declares the paper workspace glob', () => {
  assert.equal(manifest.name, 'thepaperobservatory.com');
  assert.equal(manifest.private, true);
  assert.equal(manifest.type, 'module');
  assert.ok(manifest.workspaces.includes('papers/*'));
});

test('all paper folders are real workspaces with unique package identities', () => {
  const directories = actualPaperDirectories();
  for (const site of sites) assert.ok(directories.includes(site.slug), site.slug);
  const manifests = directories.map(slug => json(`papers/${slug}/package.json`));
  assert.equal(new Set(manifests.map(item => item.name)).size, manifests.length);
  for (const item of manifests) {
    assert.equal(item.private, true);
    assert.ok(typeof item.name === 'string' && item.name.trim());
    assert.ok(item.scripts.dev && item.scripts.build && item.scripts.test);
  }
  for (const site of sites) assert.equal(json(`papers/${site.slug}/package.json`).name, site.name);
});

test('root commands coordinate the collection and both workspaces', () => {
  assert.match(manifest.scripts.dev, /scripts\/serve\.mjs\s+dev/);
  assert.match(manifest.scripts.start, /scripts\/serve\.mjs\s+dev\s+--open/);
  assert.match(manifest.scripts.build, /scripts\/build\.mjs/);
  assert.match(manifest.scripts.test, /--workspaces/);
  for (const command of Object.values(manifest.scripts)) {
    const workspace = command.match(/--workspace\s+([^\s]+)/)?.[1];
    if (workspace) assert.ok(existsSync(path.join(root, workspace, 'package.json')), workspace);
  }
});

for (const site of sites) {
  test(`${site.slug}: source provenance is preserved locally and declared in public metadata`, () => {
    const publicCopy = `papers/${site.slug}/public/paper.pdf`;
    assert.equal(getPaper(site.slug).sourceHash, site.hash);
    if (site.source === null) {
      // No local PDF: either hash recorded unavailable, or a genuine hash of
      // a verified external copy that is not redistributed (Markowitz).
      if (site.hash === null) assert.equal(getPaper(site.slug).sourceHashStatus, 'unavailable');
      assert.equal(existsSync(path.join(root, publicCopy)), false);
      return;
    }
    const original = `papers/${site.slug}/${site.source}`;
    if (existsSync(path.join(root, original))) {
      assert.equal(readFileSync(path.join(root, original)).subarray(0, 5).toString(), '%PDF-');
      assert.equal(digest(original), site.hash);
      if (site.publicCopy) assert.equal(digest(publicCopy), site.hash);
      else assert.equal(existsSync(path.join(root, publicCopy)), false);
    } else {
      assert.equal(existsSync(path.join(root, publicCopy)), false);
      assert.ok(read('.gitignore').split(/\r?\n/).includes('**/*.pdf'));
    }
    assert.equal(existsSync(path.join(root, site.source)), false);
  });

  test(`${site.slug}: its base URL, direct ports and collection proxy agree`, () => {
    const app = json(`papers/${site.slug}/package.json`);
    assert.equal(site.config.base, `/${site.slug}/`);
    assert.equal(scriptPort(app.scripts.dev), site.devPort);
    assert.equal(scriptPort(app.scripts.preview), site.previewPort);
    for (const command of [app.scripts.dev, app.scripts.preview]) {
      assert.match(command, /--host\s+127\.0\.0\.1/);
      assert.match(command, /--strictPort/);
    }
    const proxy = collectionConfig.server.proxy[`/${site.slug}`];
    assert.equal(proxy.target, `http://127.0.0.1:${site.devPort}`);
    assert.equal(proxy.ws, true);
  });
}

test('collection and direct application servers have distinct loopback ports', () => {
  assert.equal(collectionConfig.server.host, '127.0.0.1');
  assert.equal(collectionConfig.server.port, 5173);
  assert.equal(collectionConfig.preview.host, '127.0.0.1');
  assert.equal(collectionConfig.preview.port, 4173);
  assert.equal(collectionConfig.server.strictPort, true);
  assert.equal(collectionConfig.preview.strictPort, true);
  const ports = [5173, 4173, ...sites.flatMap(site => [site.devPort, site.previewPort])];
  assert.equal(new Set(ports).size, ports.length);
});

test('catalog paper links resolve to declared application subfolders', () => {
  const catalog = read('collection/index.html');
  const links = [...catalog.matchAll(/<a\b[^>]*\bhref="([^\"]+)"/g)].map(match => match[1]);
  for (const site of sites) assert.ok(links.includes(`/${site.slug}/`), site.slug);
  const supportRoutes = new Set(['learn', 'about', 'channels', 'privacy', 'next']);
  const paperLinks = links.filter(href => href.startsWith('/') && href.split('/')[1] && !href.startsWith('/#'));
  for (const href of paperLinks) {
    const slug = href.split('/')[1];
    if (supportRoutes.has(slug)) {
      assert.ok(existsSync(path.join(root, 'collection', slug, 'index.html')), href);
      continue;
    }
    assert.ok(actualPaperDirectories().includes(slug), href);
    assert.ok(existsSync(path.join(root, 'papers', slug, 'package.json')), href);
  }
});

test('first-paper source and tests no longer occupy collection root paths', () => {
  for (const relative of ['src', 'public', 'tests/math.test.js', 'tests/architecture.test.js']) {
    assert.equal(existsSync(path.join(root, relative)), false, relative);
  }
  for (const relative of ['src/App.jsx', 'tests/math.test.js', 'tests/architecture.test.js']) {
    assert.ok(existsSync(path.join(root, 'papers/risk-on-off', relative)), relative);
  }
});


test('private material remains outside both public asset roots', () => {
  for (const site of sites) {
    for (const relative of publicEntries(`papers/${site.slug}/public`)) {
      assert.equal(lstatSync(path.join(root, relative)).isSymbolicLink(), false, relative);
      assert.doesNotMatch(relative, /(?:^|\/)(?:\.env(?:\..*)?|confidential|status|\.git|\.codex)(?:\/|$)/i);
      assert.doesNotMatch(relative, /\.(?:pem|key|sqlite3?|db)(?:$|-)/i);
    }
  }
});

test('workspace-wide ignores protect nested runtime and private directories', () => {
  const rules = read('.gitignore').split(/\r?\n/);
  for (const rule of ['node_modules/', 'dist/', '.venv/', 'confidential/', '.env', '.env.*', '!.env.example']) assert.ok(rules.includes(rule), rule);
  assert.ok(rules.indexOf('!.env.example') > rules.indexOf('.env.*'));
});
