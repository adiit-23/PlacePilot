const express = require('express');
const {
  getApplications,
  getStats,
  createApplication,
  updateApplication,
  deleteApplication,
} = require('../controllers/appController');

const router = express.Router();

router.get('/stats', getStats);
router.route('/').get(getApplications).post(createApplication);
router.route('/:id').patch(updateApplication).delete(deleteApplication);

module.exports = router;
