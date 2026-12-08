const Hub = require('../models/Hub');
const { cache, HUBS_KEY } = require('../utils/cache');
const AppError = require('../utils/AppError');

exports.listHubs = async (req, res, next) => {
  try {
    const cached = cache.get(HUBS_KEY);
    if (cached) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({ success: true, count: cached.length, data: cached });
    }
    const hubs = await Hub.find().sort({ city: 1, name: 1 }).lean();
    cache.set(HUBS_KEY, hubs);
    res.set('X-Cache', 'MISS');
    res.status(200).json({ success: true, count: hubs.length, data: hubs });
  } catch (err) { next(err); }
};

// Toggle isOperational, then invalidate the single cache key
exports.toggleHub = async (req, res, next) => {
  try {
    const hub = await Hub.findById(req.params.id);
    if (!hub) throw new AppError('Hub not found', 404);
    hub.isOperational = !hub.isOperational;
    await hub.save();
    cache.del(HUBS_KEY);
    res.status(200).json({ success: true, message: `Hub is now ${hub.isOperational ? 'operational' : 'not operational'}`, data: hub });
  } catch (err) { next(err); }
};
