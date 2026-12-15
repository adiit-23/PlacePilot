const errorHandler = (err, req, res, next) => {
  // Invalid MongoDB ObjectId
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid resource ID format' });
  }

  // Mongoose Schema Validation Error
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((val) => val.message);
    return res.status(400).json({ error: messages.join(', ') });
  }

  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    error: err.message || 'Internal Server Error',
  });
};

module.exports = errorHandler;
