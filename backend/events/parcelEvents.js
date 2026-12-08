const { EventEmitter } = require('events');

class ParcelEvents extends EventEmitter {}

// one shared instance for the whole process
module.exports = new ParcelEvents();
