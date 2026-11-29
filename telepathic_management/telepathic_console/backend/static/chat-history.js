/* Import browser-local conversations saved before the Grace-to-AIVA rename. */
((root) => {
    'use strict';
    const KEY = 'agi.aiva.chat.v1';
    const LEGACY_KEY = 'agi.grace.chat.v1';
    const MIGRATION_KEY = 'agi.aiva.chat.grace-import.v1';

    function readArray(storage, key) {
        const raw = storage.getItem(key);
        if (raw === null) return [];
        try {
            const value = JSON.parse(raw);
            return Array.isArray(value) ? value : null;
        } catch (_) {
            return null;
        }
    }

    function normalize(history) {
        return (history || []).flatMap((message) => {
            if (!message || typeof message.text !== 'string') return [];
            const sender = message.sender === 'grace' ? 'aiva' : message.sender;
            if (!['user', 'aiva'].includes(sender)) return [];
            return [{ ...message, sender }];
        });
    }

    function signature(message) {
        return JSON.stringify([message.sender, message.time || '', message.text]);
    }

    function load(storage, limit = 200) {
        const savedCurrent = readArray(storage, KEY);
        const current = normalize(savedCurrent);
        if (storage.getItem(MIGRATION_KEY) === '1') return current.slice(-limit);
        const savedLegacy = readArray(storage, LEGACY_KEY);
        const legacy = normalize(savedLegacy);
        if (!legacy.length) return current.slice(-limit);
        const currentSignatures = new Set(current.map(signature));
        const merged = [...legacy.filter(message => !currentSignatures.has(signature(message))), ...current]
            .map((message, index) => ({ message, index, time: Date.parse(message.time) }))
            .sort((a, b) => Number.isFinite(a.time) && Number.isFinite(b.time) ? a.time - b.time || a.index - b.index : a.index - b.index)
            .map(entry => entry.message)
            .slice(-limit);
        // Keep the legacy entry intact. Mark the import only after saving it;
        // a full/blocked store must still allow the merged history to render.
        if (savedCurrent !== null) {
            try {
                storage.setItem(KEY, JSON.stringify(merged));
                storage.setItem(MIGRATION_KEY, '1');
            } catch (error) {
                console.warn('Could not persist imported chat history:', error);
            }
        }
        return merged;
    }

    const api = { KEY, LEGACY_KEY, MIGRATION_KEY, load };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.AGIChatHistory = api;
})(globalThis);
