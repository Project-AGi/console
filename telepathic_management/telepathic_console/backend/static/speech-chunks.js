// Split long replies on sentence or word boundaries without losing text.
(function (root) {
    function speechChunks(text, limit = 400) {
        if (!Number.isInteger(limit) || limit < 1) throw new RangeError('limit must be positive');
        const chars = Array.from(String(text));
        const result = [];
        for (let start = 0; start < chars.length;) {
            let end = Math.min(chars.length, start + limit);
            if (end < chars.length) {
                let sentence = -1;
                let space = -1;
                for (let i = start; i < end; i++) {
                    if (/[.!?。！？\n]/u.test(chars[i])) sentence = i + 1;
                    else if (/\s/u.test(chars[i])) space = i + 1;
                }
                // Avoid very short fragments; hard split long unbroken text.
                const minimum = Math.floor(limit / 2);
                if (sentence > start && sentence - start >= minimum) end = sentence;
                else if (space > start && space - start >= minimum) end = space;
            }
            const chunk = chars.slice(start, end).join('');
            if (chunk.trim()) result.push(chunk);
            start = end;
        }
        return result;
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = { speechChunks };
    else root.agiSpeechChunks = speechChunks;
})(typeof globalThis === 'undefined' ? window : globalThis);
