const SERVICE_TYPES = ['standard', 'express'];

// runs before any DB call; returns 400 on bad input
function validateParcel(req, res, next) {
  const { destinationCity, weightKg, serviceType, originHubId } = req.body || {};
  const errors = [];
  if (typeof destinationCity !== 'string' || destinationCity.trim() === '') errors.push('destinationCity must be a non-empty string');
  if (typeof weightKg !== 'number' || !Number.isFinite(weightKg)) errors.push('weightKg must be a number');
  if (serviceType !== undefined && !SERVICE_TYPES.includes(serviceType)) errors.push('serviceType must be standard or express');
  if (!originHubId) errors.push('originHubId is required');
  if (errors.length) return res.status(400).json({ success: false, message: errors.join('; '), errors });
  next();
}
module.exports = validateParcel;
