const mongoose = require('mongoose');

const STATUS_FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

const parcelSchema = new mongoose.Schema(
  {
    trackingId: { type: String, required: [true, 'trackingId is required'], unique: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: [true, 'customerId is required'] },
    originHubId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hub', required: [true, 'originHubId is required'] },
    destinationCity: { type: String, required: [true, 'Destination city is required'], trim: true },
    weightKg: { type: Number, required: [true, 'Weight is required'], min: [0.1, 'Weight must be at least 0.1 kg'], max: [30, 'Weight cannot exceed 30 kg'] },
    serviceType: { type: String, enum: { values: ['standard', 'express'], message: 'serviceType must be standard or express' }, default: 'standard' },
    charge: { type: Number, min: [0, 'Charge cannot be negative'] },
    status: {
      type: String,
      enum: { values: [...STATUS_FLOW, 'cancelled'], message: 'Invalid status' },
      default: 'booked',
    },
  },
  { timestamps: true }
);

parcelSchema.index({ customerId: 1, createdAt: -1 });

const Parcel = mongoose.model('Parcel', parcelSchema, 'Parcel');
Parcel.STATUS_FLOW = STATUS_FLOW;
module.exports = Parcel;
