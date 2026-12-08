const NodeCache = require('node-cache');
// single in-process cache, 60 s TTL. Not shared between instances (see README scaling analysis).
const cache = new NodeCache({ stdTTL: 60, checkperiod: 120 });
const HUBS_KEY = 'hubs:all';
module.exports = { cache, HUBS_KEY };
