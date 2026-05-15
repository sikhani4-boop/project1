const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
  let token = null;

  if (req.cookies && req.cookies.adminToken) {
    token = req.cookies.adminToken;
  }

  const authHeader = req.headers['authorization'];
  if (!token && authHeader) {
    token = authHeader.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.admin = decoded;
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Invalid or expired token.' });
  }
}

module.exports = { authenticateToken };
