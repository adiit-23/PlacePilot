const mongoose = require('mongoose');

let cachedPromise = null;

const connectDB = async (uri) => {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!cachedPromise) {
    cachedPromise = mongoose.connect(uri).catch((err) => {
      cachedPromise = null;
      throw err;
    });
  }
  await cachedPromise;
  if (process.env.NODE_ENV !== 'test') {
    console.log(`MongoDB Connected: ${mongoose.connection.host}`);
  }
  return mongoose.connection;
};

module.exports = connectDB;
