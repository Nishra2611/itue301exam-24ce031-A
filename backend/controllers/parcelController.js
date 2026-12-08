const Parcel = require('../models/Parcel');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');
const AppError = require('../utils/AppError');
const { calculateCharge } = require('../utils/charge');
const parcelEvents = require('../events/parcelEvents');

const FLOW = Parcel.STATUS_FLOW; // ['booked','in-transit','out-for-delivery','delivered']

const newTrackingId = () => `SP${Date.now()}${Math.floor(1000 + Math.random() * 9000)}`;

exports.bookParcel = async (req, res, next) => {
  try {
    const { originHubId, destinationCity, weightKg, serviceType = 'standard' } = req.body;
    // (a) origin hub must exist and be operational
    const hub = await Hub.findById(originHubId);
    if (!hub) throw new AppError('Origin hub does not exist', 400);
    if (!hub.isOperational) throw new AppError('Origin hub is not operational', 400);

    const customer = await Customer.findById(req.user.id);
    if (!customer) throw new AppError('Account no longer exists', 401);

    // (b) charge is always computed on the server; any client "charge" is ignored
    const charge = calculateCharge(weightKg, serviceType);

    // (c)+(d) unique trackingId, save, 201
    const parcel = await Parcel.create({
      trackingId: newTrackingId(),
      customerId: req.user.id,
      originHubId: hub._id,
      destinationCity,
      weightKg,
      serviceType,
      charge,
    });

    // background work: emitted after save, NOT awaited -> response is not blocked
    parcelEvents.emit('parcel-booked', {
      trackingId: parcel.trackingId,
      destinationCity: parcel.destinationCity,
      email: customer.email,
    });

    res.status(201).json({ success: true, message: 'Parcel booked', data: parcel });
  } catch (err) { next(err); }
};

exports.myParcels = async (req, res, next) => {
  try {
    const parcels = await Parcel.find({ customerId: req.user.id })
      .sort({ createdAt: -1 })
      .populate('originHubId', 'name city');
    res.status(200).json({ success: true, count: parcels.length, data: parcels });
  } catch (err) { next(err); }
};

exports.cancelParcel = async (req, res, next) => {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) throw new AppError('Parcel not found', 404);
    if (parcel.customerId.toString() !== req.user.id) throw new AppError('You can only cancel your own parcels', 403);
    if (parcel.status !== 'booked') throw new AppError(`Cannot cancel a parcel that is ${parcel.status}`, 400);
    parcel.status = 'cancelled';
    await parcel.save();
    await parcel.populate('originHubId', 'name city');
    res.status(200).json({ success: true, message: 'Parcel cancelled', data: parcel });
  } catch (err) { next(err); }
};

// Forward-only: new index must equal current index + 1
exports.advanceStatus = async (req, res, next) => {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) throw new AppError('Parcel not found', 404);
    const current = FLOW.indexOf(parcel.status);
    if (current === -1) throw new AppError(`Cannot update a ${parcel.status} parcel`, 400);
    if (current === FLOW.length - 1) throw new AppError('Parcel is already delivered', 400);

    const requested = req.body && req.body.status;
    if (requested !== undefined) {
      const target = FLOW.indexOf(requested);
      if (target === -1) throw new AppError(`Invalid status "${requested}"`, 400);
      if (target !== current + 1) {
        throw new AppError(`Invalid transition ${parcel.status} -> ${requested}. Next allowed status is ${FLOW[current + 1]}`, 400);
      }
    }
    parcel.status = FLOW[current + 1];
    await parcel.save();
    await parcel.populate('originHubId', 'name city');
    res.status(200).json({ success: true, message: `Status updated to ${parcel.status}`, data: parcel });
  } catch (err) { next(err); }
};

// Agent: all parcels (feeds the Agent Panel)
exports.allParcels = async (req, res, next) => {
  try {
    const parcels = await Parcel.find()
      .sort({ createdAt: -1 })
      .limit(200)
      .populate('originHubId', 'name city')
      .populate('customerId', 'name email');
    res.status(200).json({ success: true, count: parcels.length, data: parcels });
  } catch (err) { next(err); }
};

// Public tracking by trackingId: limited fields only
exports.track = async (req, res, next) => {
  try {
    const parcel = await Parcel.findOne({ trackingId: String(req.params.trackingId).trim().toUpperCase() })
      .populate('originHubId', 'name city');
    if (!parcel) throw new AppError('No parcel found with that tracking ID', 404);
    const { trackingId, destinationCity, serviceType, status, createdAt, updatedAt, originHubId } = parcel;
    res.status(200).json({ success: true, data: { trackingId, destinationCity, serviceType, status, createdAt, updatedAt, originHub: originHubId } });
  } catch (err) { next(err); }
};
