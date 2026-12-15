const Application = require('../models/Application');
const { STAGES } = require('../models/Application');

// Escape user input for literal use inside a RegExp
const escapeRegExp = (value) => value.replace(/[.+^${}()|[\]\\]/g, '\\$&');

// Case-insensitive exact-match filter for company/role/location. A
// duplicate is the same company + role + location in ANY status (status
// is not part of the key). Duplicates are checked at write time
// (POST/PATCH -> 409) so that reads (GET) always return the list and a
// pre-existing duplicate can never blank the board.
const normalizedFilter = ({ company, role, location }) => ({
  company: { $regex: `^${escapeRegExp(company.trim())}$`, $options: 'i' },
  role: { $regex: `^${escapeRegExp(role.trim())}$`, $options: 'i' },
  location: { $regex: `^${escapeRegExp(normalizeLocation(location))}$`, $options: 'i' },
});

const sendDuplicateConflict = (res, { company, role, location }) =>
  res.status(409).json({
    error: `Duplicate application: "${company.trim()}" already has a "${role.trim()}" entry at "${normalizeLocation(location)}"`,
  });

// Location mirrors the schema default: blank/missing means 'Remote'.
// Non-string values are left to Mongoose casting/validation.
const normalizeLocation = (location) =>
  typeof location === 'string' && location.trim() !== ''
    ? location.trim()
    : 'Remote';

// True when company+role+location form a complete duplicate key.
// Non-string or blank company/role are left to Mongoose validation (400).
const hasDuplicateKey = ({ company, role, location }) =>
  typeof company === 'string' && company.trim() !== '' &&
  typeof role === 'string' && role.trim() !== '' &&
  (location === undefined || location === null ||
    typeof location === 'string');

// GET /api/applications?status=Interview&search=google
exports.getApplications = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const query = {};

    // Validate status against the pipeline stages enum
    if (status && status !== 'All') {
      if (!STAGES.includes(status)) {
        return res.status(400).json({ error: `Invalid status: ${status}. Must be one of: ${STAGES.join(', ')}` });
      }
      query.status = status;
    }

    // Sanitize search: trim, cap length, escape regex metacharacters
    let searchTerm = '';
    if (search) {
      searchTerm = search.trim();
      if (searchTerm) {
        // Escape regex special characters so user input is treated as literal text
        searchTerm = searchTerm.replace(/[.+^${}()|[\]\\]/g, '\\$&');
        if (searchTerm.length > 50) {
          return res.status(400).json({ error: 'Search query too long (max 50 characters)' });
        }
        const regex = new RegExp(searchTerm, 'i');
        query.$or = [{ company: regex }, { role: regex }, { location: regex }];
      }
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
    const {
  company,
  role,
  status,
  compensation,
  location,
  coordinates,
  initialFollowUpDate,
  followUpDate,
  notes,
} = req.body;

    // Reject duplicates at write time: never save a second entry with the
    // same company + role + location in any status (case-insensitive).
    // Incomplete/invalid keys fall through to schema validation (400).
    if (hasDuplicateKey({ company, role, location })) {
      const existing = await Application.findOne(
        normalizedFilter({ company, role, location })
      );
      if (existing) {
        return sendDuplicateConflict(res, { company, role, location });
      }
    }

const application = await Application.create({
  company,
  role,
  status,
  compensation,
  location,
  coordinates,
  initialFollowUpDate,
  followUpDate,
  notes,
});
    res.status(201).json({ data: application });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/applications/:id
exports.updateApplication = async (req, res, next) => {
  try {
    const allowedFields = [
      'company',
      'role',
      'status',
      'compensation',
      'location',
      'coordinates',
      'initialFollowUpDate',
      'followUpDate',
      'prepTasks',
      'notes',
    ];

    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    // Reject edits that would create a duplicate company + role +
    // location in any status (case-insensitive), excluding the document
    // being updated. Checked whenever company, role, location, or status
    // is touched, so every workflow (Kanban advance, table/drawer stage
    // selects, location picker, company/role edits) is covered.
    const keyTouched = ['company', 'role', 'location', 'status'].some(
      (key) => updates[key] !== undefined
    );
    if (keyTouched) {
      const current = await Application.findById(req.params.id);
      if (current) {
        const candidate = {
          company: updates.company ?? current.company,
          role: updates.role ?? current.role,
          location: updates.location ?? current.location,
        };
        if (hasDuplicateKey(candidate)) {
          const clash = await Application.findOne({
            ...normalizedFilter(candidate),
            _id: { $ne: current._id },
          });
          if (clash) {
            return sendDuplicateConflict(res, candidate);
          }
        }
      }
    }

    const updated = await Application.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ error: 'Application not found' });
    }

    res.status(200).json({ data: updated });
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
