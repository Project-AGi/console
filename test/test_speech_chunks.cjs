const { test } = require('node:test');
const assert = require('node:assert/strict');
const { speechChunks } = require('../telepathic_management/telepathic_console/backend/static/speech-chunks.js');

test('long speech keeps every character and avoids splitting words when possible', () => {
    const text = 'Hello dear friend. '.repeat(100);
    const chunks = speechChunks(text, 80);
    assert.equal(chunks.join(''), text);
    assert.ok(chunks.every(chunk => Array.from(chunk).length <= 80));
    assert.ok(chunks.slice(0, -1).every(chunk => /[.!?。！？\s]$/u.test(chunk)));
});

test('unbroken Japanese and emoji are kept intact and whitespace is ignored', () => {
    const text = '😊あ'.repeat(500);
    const chunks = speechChunks(text, 37);
    assert.equal(chunks.join(''), text);
    assert.ok(chunks.every(chunk => Array.from(chunk).length <= 37));
    assert.deepEqual(speechChunks('   ', 4), []);
});
