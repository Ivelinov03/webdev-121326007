const crypto = require('node:crypto');
function getToken(req) { return req.session.csrfToken ||= crypto.randomBytes(32).toString('hex'); }
function verify(req,res,next) {
  const value = req.get('x-csrf-token') || req.body?._csrf;
  if (typeof value !== 'string' || !req.session.csrfToken || value !== req.session.csrfToken) return res.status(403).json({error:'Invalid or missing CSRF token'});
  next();
}
module.exports = {getToken, verify};
