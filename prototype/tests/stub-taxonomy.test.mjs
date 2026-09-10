import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';

// Exercise the actual compatibility projection without booting React or touching a real archive.
const source = await readFile(new URL('../src/Prototype.tsx', import.meta.url), 'utf8');
const section = source.slice(source.indexOf('function normalizeRecord('), source.indexOf('function recordTitle('));
const { normalizeRecord, normalizedTagName } = new Function(`${stripTypeScriptTypes(section)}; return { normalizeRecord, normalizedTagName };`)();
const fixture = (changes = {}) => ({
  id: 'old-user-stub', source: 'user', category: 'travel', subtype: 'unknown',
  tags: ['custom:朋友'], primaryMediaId: 'original-photo', attachmentIds: ['memory-photo'],
  details: { kind: 'generic', location: 'Shanghai' }, ...changes,
});

test('legacy flights and trains become distinct manual categories without changing media', () => {
  for (const kind of ['flight', 'train']) {
    const original = fixture({ details: { kind } });
    const normalized = normalizeRecord(original);
    assert.equal(normalized.category, kind);
    assert.equal(normalized.subtype, kind);
    assert.equal(normalized.primaryMediaId, 'original-photo');
    assert.deepEqual(normalized.attachmentIds, ['memory-photo']);
    assert.equal(original.category, 'travel');
    assert.equal(original.subtype, 'unknown');
  }
});

test('unknown transport remains unclassified and manual categories take precedence', () => {
  assert.equal(normalizeRecord(fixture()).category, 'travel');
  assert.equal(normalizeRecord(fixture({ subtype: 'flight' })).category, 'flight');
  assert.equal(normalizeRecord(fixture({ category: 'exhibition', details: { kind: 'flight' } })).category, 'exhibition');
});

test('old movie formats enter the same filterable tag set exactly once', () => {
  const original = fixture({ category: 'movie', tags: ['format:imax', 'custom:朋友'], details: { kind: 'movie', formatIds: ['imax', 'dolby-cinema'] } });
  const once = normalizeRecord(original);
  assert.deepEqual(once.tags, ['format:imax', 'custom:朋友', 'format:dolby-cinema']);
  assert.deepEqual(normalizeRecord(once), once);
  assert.deepEqual(original.tags, ['format:imax', 'custom:朋友']);
});

test('category and tag filters have independent intersection semantics on migrated records', () => {
  const records = [fixture({ category: 'movie', details: { kind: 'movie', formatIds: ['imax'] } }), fixture({ subtype: 'flight' })].map(normalizeRecord);
  assert.equal(records.filter((record) => record.category === 'movie' && record.tags.includes('format:imax')).length, 1);
  assert.equal(records.filter((record) => record.category === 'flight' && record.tags.includes('format:imax')).length, 0);
  assert.equal(records.filter((record) => record.tags.includes('custom:朋友')).length, 2);
});

test('normalize whitespace, full-width spelling and hash prefixes before tag deduplication', () => {
  assert.equal(normalizedTagName('  ＃ＩＭＡＸ  '), 'IMAX');
  assert.equal(normalizedTagName(' # 和朋友   一起 '), '和朋友 一起');
  assert.equal(normalizedTagName(' ### '), '');
});
