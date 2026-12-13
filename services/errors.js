class AppError extends Error {
  constructor(status, message) { super(message); this.status = status; this.expose = true; }
}
function requireUser(user, role) {
  if (!user || !Number.isInteger(user.id) || user.id < 1) throw new AppError(401, 'Unauthorized');
  if (role && user.role !== role) throw new AppError(403, 'Forbidden');
  return user;
}
function positiveId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new AppError(400, 'Invalid identifier');
  return id;
}
function text(value, name, max = 500) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new AppError(400, `Invalid ${name}`);
  return value.trim();
}
module.exports = { AppError, requireUser, positiveId, text };
