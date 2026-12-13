const express = require('express');
const labsService = require('../services/labsService');

const router = express.Router();

router.get('/api/labs', async (req, res, next) => {
  try {
    if (!req.session || !req.session.user) {
      const err = new Error('Unauthorized');
      err.status = 401;
      throw err;
    }
    const labs = await labsService.getLabs(req.session.user);
    res.json(labs);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
