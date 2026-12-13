const labsData = require('../data/labsData');

async function getLabs(user) {
  if (!user || !user.id) {
    const err = new Error('Unauthorized');
    err.status = 401;
    throw err;
  }
  return await labsData.getAllLabs();
}

module.exports = {
  getLabs,
};
