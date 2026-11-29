const { test } = require('node:test');
const assert = require('node:assert/strict');
const history = require('../telepathic_management/telepathic_console/backend/static/chat-history.js');
function store(current, legacy) {
    const values = new Map();
    if (current !== undefined) values.set(history.KEY, typeof current === 'string' ? current : JSON.stringify(current));
    if (legacy !== undefined) values.set(history.LEGACY_KEY, typeof legacy === 'string' ? legacy : JSON.stringify(legacy));
    return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}
const oldQuestion = { sender: 'user', text: 'Earlier question', time: '2026-11-25T10:00:00Z' };
const oldReply = { sender: 'grace', text: 'Earlier reply', time: '2026-11-25T10:00:01Z', metrics: { tokens: 12 } };
const newQuestion = { sender: 'user', text: 'Recent question', time: '2026-11-28T10:00:00Z' };
const newReply = { sender: 'aiva', text: 'Recent reply', time: '2026-11-28T10:00:01Z' };
test('restores legacy questions and replies, with metrics, while retaining the old store', () => {
    const storage = store(undefined, [oldQuestion, oldReply]);
    const original = storage.getItem(history.LEGACY_KEY);
    const restored = history.load(storage);
    assert.deepEqual(restored, [oldQuestion, { ...oldReply, sender: 'aiva' }]);
    assert.equal(storage.getItem(history.LEGACY_KEY), original);
    assert.equal(storage.getItem(history.MIGRATION_KEY), '1');
    assert.deepEqual(JSON.parse(storage.getItem(history.KEY)), restored);
});
test('merges both stores chronologically and does not duplicate an already imported message', () => {
    const storage = store([oldQuestion, newQuestion, newReply], [oldQuestion, oldReply]);
    const restored = history.load(storage);
    assert.deepEqual(restored.map(message => message.text), ['Earlier question', 'Earlier reply', 'Recent question', 'Recent reply']);
    assert.deepEqual(history.load(storage), restored);
});
test('does not resurrect legacy messages after the import has completed', () => {
    const storage = store([], [oldQuestion, oldReply]);
    storage.setItem(history.MIGRATION_KEY, '1');
    assert.deepEqual(history.load(storage), []);
});
test('a malformed old store does not hide newer messages or overwrite either store', () => {
    const storage = store([newQuestion, newReply], '{broken');
    assert.deepEqual(history.load(storage), [newQuestion, newReply]);
    assert.equal(storage.getItem(history.LEGACY_KEY), '{broken');
    assert.equal(storage.getItem(history.MIGRATION_KEY), null);
});
test('a malformed current store is preserved while a valid old history can still render', () => {
    const storage = store('{broken', [oldQuestion, oldReply]);
    assert.equal(history.load(storage).length, 2);
    assert.equal(storage.getItem(history.KEY), '{broken');
    assert.equal(storage.getItem(history.MIGRATION_KEY), null);
});
test('normalizes old sender names even when they are present in the current key', () => {
    const storage = store([oldQuestion, oldReply]);
    assert.equal(history.load(storage)[1].sender, 'aiva');
});
test('respects the history limit while retaining the complete legacy copy', () => {
    const storage = store([newQuestion, newReply], [oldQuestion, oldReply]);
    assert.deepEqual(history.load(storage, 2), [newQuestion, newReply]);
    assert.equal(JSON.parse(storage.getItem(history.LEGACY_KEY)).length, 2);
});
test('a partially saved import deduplicates old reply aliases on the next load', () => {
    const storage = store([oldQuestion, { ...oldReply, sender: 'aiva' }, newQuestion, newReply], [oldQuestion, oldReply]);
    assert.equal(history.load(storage).length, 4);
});
test('a full store still renders merged history without discarding the legacy copy', t => {
    t.mock.method(console, 'warn', () => {});
    const storage = store([newQuestion, newReply], [oldQuestion, oldReply]);
    const original = storage.getItem(history.LEGACY_KEY);
    storage.setItem = () => { throw new Error('QuotaExceededError'); };
    assert.equal(history.load(storage).length, 4);
    assert.equal(storage.getItem(history.LEGACY_KEY), original);
    assert.equal(storage.getItem(history.MIGRATION_KEY), null);
});
