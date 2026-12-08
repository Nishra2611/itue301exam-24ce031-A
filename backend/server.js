require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
require('./listeners/notificationListener'); // register the listener once at start

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => app.listen(PORT, () => console.log(`[SERVER] SwiftParcel API on http://localhost:${PORT}/api/v1`)))
  .catch((err) => { console.error('[SERVER] failed to start:', err.message); process.exit(1); });

process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e));
