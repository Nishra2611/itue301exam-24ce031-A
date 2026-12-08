const express = require('express');
const cors = require('cors');
const requestLogger = require('./middleware/requestLogger');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(requestLogger);                                  // 1. global logger
app.use(cors({ origin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(','), exposedHeaders: ['X-Cache'] }));
app.use(express.json());                                 // 2. body parser

app.get('/api/v1/health', (req, res) => res.json({ success: true, message: 'ok' }));
app.use('/api/v1/auth', require('./routes/authRoutes')); // 3. routers
app.use('/api/v1/hubs', require('./routes/hubRoutes'));
app.use('/api/v1/parcels', require('./routes/parcelRoutes'));

app.use(notFound);                                       // 4. 404
app.use(errorHandler);                                   // 5. error handler (last)

module.exports = app;
