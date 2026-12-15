const express = require('express');
const cors = require('cors');
const appRoutes = require('./routes/appRoutes');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/applications', appRoutes);
app.use(errorHandler);

module.exports = app;
