const Application = require('../models/Application');

// GET /api/applications?status=Interview&search=google
exports.getApplications = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const query = {};

    if (status && status !== 'All') {
      query.status = status;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ company: regex }, { role: regex }, { location: regex }];
    }

    const applications = await Application.find(query).sort({ updatedAt: -1 });
    res.status(200).json({ count: applications.length, data: applications });
  } catch (err) {
    next(err);
  }
};

// GET /api/applications/stats
exports.getStats = async (req, res, next) => {
  try {
    const grouped = await Application.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const stats = {
      Total: 0,
      Applied: 0,
      OA: 0,
      Interview: 0,
      Offer: 0,
      Rejected: 0,
    };

    grouped.forEach(({ _id, count }) => {
      if (_id in stats) stats[_id] = count;
      stats.Total += count;
    });

    res.status(200).json({ data: stats });
  } catch (err) {
    next(err);
  }
};

// POST /api/applications
exports.createApplication = async (req, res, next) => {
  try {
    const application = await Application.create(req.body);
    res.status(201).json({ data: application });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/applications/:id
exports.updateApplication = async (req, res, next) => {
  try {
    const application = await Application.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    res.status(200).json({ data: application });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/applications/:id
exports.deleteApplication = async (req, res, next) => {
  try {
    const application = await Application.findByIdAndDelete(req.params.id);

    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    res.status(200).json({ message: 'Application deleted', id: req.params.id });
  } catch (err) {
    next(err);
  }
};
