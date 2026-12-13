const crypto = require('crypto');
const usersData = require('../data/usersData');

function verifyPassword(password, storedHash) {
  if (!storedHash) return false;
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derivedKey = crypto.scryptSync(password, salt, 64);
  const keyBuffer = Buffer.from(key, 'hex');
  if (derivedKey.length !== keyBuffer.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedKey);
}

async function authenticateUser(email, password) {
  if (!email || !password || typeof email !== 'string' || typeof password !== 'string' || email.length > 254 || password.length > 1024) {
    const err = new Error('Invalid email or password');
    err.status = 400;
    throw err;
  }
  try {
    const user = await usersData.findUserByEmail(email);
    if (!user || !user.password_hash) {
      const err = new Error('Invalid email or password');
      err.status = 401;
      throw err;
    }
    const isValid = verifyPassword(password, user.password_hash);
    if (!isValid) {
      const err = new Error('Invalid email or password');
      err.status = 401;
      throw err;
    }
    return {
      id: user.id,
      email: user.email,
      role: user.role
    };
  } catch (err) {
    if (err.status) {
      throw err;
    }
    const internalErr = new Error('Internal server error');
    internalErr.status = 500;
    throw internalErr;
  }
}

module.exports = {
  authenticateUser,
  verifyPassword
};
