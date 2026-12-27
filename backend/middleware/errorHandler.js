export const notFoundHandler = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

export const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Internal Server Error';

  if (err.name === 'ValidationError') {
    statusCode = 400;
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid identifier format.';
  } else if (
    message.includes('DATA_ENCRYPTION_KEY') ||
    message.includes('Invalid encrypted field') ||
    message.includes('Invalid IV or authentication tag') ||
    message.includes('Unsupported state or unable to authenticate data')
  ) {
    statusCode = 500;
    message = 'Server encryption configuration error. Please contact the administrator.';
  }

  // Safe technical log only — never log secrets, keys, request bodies, or decrypted data
  console.error(
    `[API_ERROR] ${req.method} ${req.originalUrl} status=${statusCode} name=${err.name || 'Error'}: ${err.message}`
  );

  const response = {
    success: false,
    message,
  };

  if (err.warning) {
    response.warning = true;
  }
  if (err.requiresConfirmation) {
    response.requiresConfirmation = true;
  }

  if (process.env.NODE_ENV === 'development' && err.stack) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};
