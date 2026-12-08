const parcelEvents = require('../events/parcelEvents');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const stamp = () => new Date().toISOString();

// Simulated SMS gateway: takes 2 seconds
async function sendSms({ trackingId, destinationCity, email }) {
  console.log(`[NOTIFY] start ${stamp()} trackingId=${trackingId} to=${email} dest=${destinationCity}`);
  await delay(2000);
  console.log(`[NOTIFY] done  ${stamp()} trackingId=${trackingId}`);
}

// async listener; the try/catch means a failure can never become an unhandled rejection
parcelEvents.on('parcel-booked', async (payload) => {
  try {
    await sendSms(payload);
  } catch (err) {
    console.error(`[NOTIFY] failed ${stamp()} trackingId=${payload && payload.trackingId}:`, err.message);
  }
});

module.exports = { sendSms };
