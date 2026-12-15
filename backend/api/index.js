require('dotenv').config();
const app = require('../src/app');
const connectDB = require('../src/config/db');

module.exports = async (req, res) => {
  await connectDB(process.env.MONGO_URI);
  return app(req, res);
};
