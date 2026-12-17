/* Geode Warden - the top five scores, kept in the browser's local storage. */
(function (root) {
  'use strict';
  const GW = root.GW || (root.GW = {});

  const MAX_ENTRIES = 5;
  const KEY = 'geode-warden-scores-v1';

  function today(date) {
    const d = date || new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function cleanName(name) {
    const s = String(name || '').replace(/[^A-Za-z0-9 _.\-!?]/g, '').trim().slice(0, 10);
    return s || 'WARDEN';
  }

  function createScoreTable(storage, key) {
    const storageKey = key || KEY;
    let entries = load();

    function load() {
      try {
        const raw = storage && storage.getItem(storageKey);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
          .filter((e) => e && Number.isFinite(e.score) && e.score >= 0)
          .map((e) => ({
            name: cleanName(e.name),
            score: Math.floor(e.score),
            level: Number.isFinite(e.level) ? Math.floor(e.level) : 1,
            date: typeof e.date === 'string' ? e.date.slice(0, 10) : '',
          }))
          .sort((a, b) => b.score - a.score)
          .slice(0, MAX_ENTRIES);
      } catch (err) {
        return [];
      }
    }

    function save() {
      try {
        if (storage) storage.setItem(storageKey, JSON.stringify(entries));
      } catch (err) {
        /* private browsing or full storage: keep scores for this visit only */
      }
    }

    return {
      list() { return entries.map((e) => Object.assign({}, e)); },
      best() { return entries.length ? entries[0].score : 0; },
      qualifies(score) {
        if (!(score > 0)) return false;
        return entries.length < MAX_ENTRIES || score > entries[entries.length - 1].score;
      },
      // Adds a score and returns its place (1-5), or 0 if it did not make the table.
      add(entry) {
        if (!this.qualifies(entry.score)) return 0;
        const e = {
          name: cleanName(entry.name),
          score: Math.floor(entry.score),
          level: Math.floor(entry.level || 1),
          date: entry.date || today(),
        };
        entries.push(e);
        entries.sort((a, b) => b.score - a.score);
        entries = entries.slice(0, MAX_ENTRIES);
        save();
        const rank = entries.indexOf(e);
        return rank === -1 ? 0 : rank + 1;
      },
      clear() { entries = []; save(); },
    };
  }

  GW.scores = { MAX_ENTRIES, KEY, createScoreTable, today, cleanName };
  if (typeof module === 'object' && module.exports) module.exports = GW.scores;
})(typeof globalThis !== 'undefined' ? globalThis : this);
