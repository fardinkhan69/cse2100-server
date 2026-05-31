const NodeCache = require('node-cache');

// 5-minute TTL cache for analytics results (per requirement).
const cache = new NodeCache({ stdTTL: 300, checkperiod: 120, useClones: false });

/**
 * Return a cached value for `key`, or compute + store it via `producer`.
 * @template T
 * @param {string} key
 * @param {() => Promise<T>} producer
 * @returns {Promise<T>}
 */
const getOrSet = async (key, producer) => {
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const value = await producer();
    cache.set(key, value);
    return value;
};

/** Build a stable cache key from the request path + query. */
const keyFromRequest = (req) => `${req.path}?${JSON.stringify(req.query || {})}`;

/** Clear the whole analytics cache (useful for tests / manual invalidation). */
const flush = () => cache.flushAll();

module.exports = { cache, getOrSet, keyFromRequest, flush };
