const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const Application = require('../src/models/Application');

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterEach(async () => {
  await Application.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Applications REST API', () => {
  test('POST /api/applications creates a valid application (201)', async () => {
    const res = await request(app).post('/api/applications').send({
      company: 'Acme Corp',
      role: 'Software Engineer Intern',
      status: 'Applied',
      compensation: 50000,
      location: 'Bengaluru',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.company).toBe('Acme Corp');
  });

  test('POST /api/applications fails validation without required company (400)', async () => {
    const res = await request(app).post('/api/applications').send({
      role: 'Backend Developer',
    });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/Company name is required/i);
  });

  test('GET /api/applications filters by status and search query', async () => {
    await Application.create([
      { company: 'AlphaTech', role: 'SDE-1', status: 'Interview' },
      { company: 'BetaSystems', role: 'Frontend Intern', status: 'Applied' },
    ]);

    const res = await request(app).get(
      '/api/applications?status=Interview&search=Alpha'
    );

    expect(res.statusCode).toBe(200);
    expect(res.body.count).toBe(1);
    expect(res.body.data[0].company).toBe('AlphaTech');
  });

  test('PATCH /api/applications/:id updates stage and handles invalid ID (400)', async () => {
    const created = await Application.create({
      company: 'Delta',
      role: 'SWE',
      status: 'Applied',
    });

    const validRes = await request(app)
      .patch(`/api/applications/${created._id}`)
      .send({ status: 'Offer' });

    expect(validRes.statusCode).toBe(200);
    expect(validRes.body.data.status).toBe('Offer');

    const badRes = await request(app)
      .patch('/api/applications/not-a-valid-id')
      .send({ status: 'Offer' });

    expect(badRes.statusCode).toBe(400);
  });

  test('DELETE /api/applications/:id deletes an existing record', async () => {
    const created = await Application.create({
      company: 'Gamma',
      role: 'SWE',
    });

    const res = await request(app).delete(`/api/applications/${created._id}`);
    expect(res.statusCode).toBe(200);

    const remaining = await Application.countDocuments();
    expect(remaining).toBe(0);
  });

  // NOTE: POST /api/applications destructures only
  // { company, role, status, compensation, location, coordinates,
  //   initialFollowUpDate, followUpDate, notes } from req.body.
  // prepTasks is NOT destructured there, so a client-sent prepTasks on
  // POST is silently dropped and the 4-tuple model default applies
  // (asserted in the first test below). Custom prepTasks are therefore
  // set up via Application.create(...) directly, then exercised via PATCH.

  test('POST /api/applications persists coordinates and follow-up dates and returns default prepTasks (201)', async () => {
    const initialFollowUpDate = '2026-03-01T09:00:00.000Z';
    const followUpDate = '2026-03-08T09:00:00.000Z';

    const res = await request(app).post('/api/applications').send({
      company: 'CoordinateCo',
      role: 'QA Engineer',
      status: 'Applied',
      compensation: 60000,
      location: 'Bengaluru',
      coordinates: { lat: 12.9716, lng: 77.5946 },
      initialFollowUpDate,
      followUpDate,
      prepTasks: [{ label: 'Client task that must be dropped', done: true }],
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.company).toBe('CoordinateCo');
    expect(res.body.data.coordinates.lat).toBe(12.9716);
    expect(res.body.data.coordinates.lng).toBe(77.5946);
    expect(new Date(res.body.data.initialFollowUpDate).toISOString()).toBe(
      new Date(initialFollowUpDate).toISOString()
    );
    expect(new Date(res.body.data.followUpDate).toISOString()).toBe(
      new Date(followUpDate).toISOString()
    );
    // Client-sent prepTasks is dropped by createApplication; the 4 default
    // tasks apply instead.
    expect(res.body.data.prepTasks).toHaveLength(4);
    expect(res.body.data.prepTasks.map((task) => task.label)).toEqual([
      'Tailor resume to job description',
      'Research company products & tech stack',
      'Review core DSA & system design patterns',
      'Prepare STAR behavioral examples',
    ]);
    res.body.data.prepTasks.forEach((task) => {
      expect(task.done).toBe(false);
      expect(task._id).toBeDefined();
    });
  });

  test('PATCH /api/applications/:id toggles a prepTasks checklist item by subdocument _id (200)', async () => {
    const created = await Application.create({
      company: 'ToggleCo',
      role: 'Software Engineer',
      status: 'Applied',
      prepTasks: [
        { label: 'A', done: false },
        { label: 'B', done: true },
      ],
    });
    const taskAId = created.prepTasks[0]._id.toString();
    const taskBId = created.prepTasks[1]._id.toString();

    const res = await request(app)
      .patch(`/api/applications/${created._id}`)
      .send({
        prepTasks: [
          { _id: taskAId, label: 'A', done: true },
          { _id: taskBId, label: 'B', done: true },
        ],
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.prepTasks).toHaveLength(2);
    expect(res.body.data.prepTasks[0].label).toBe('A');
    expect(res.body.data.prepTasks[0].done).toBe(true);
    expect(res.body.data.prepTasks[0]._id).toBe(taskAId);
    expect(res.body.data.prepTasks[1].label).toBe('B');
    expect(res.body.data.prepTasks[1].done).toBe(true);
    expect(res.body.data.company).toBe('ToggleCo');
    expect(res.body.data.role).toBe('Software Engineer');
    expect(res.body.data.status).toBe('Applied');
  });

  test('PATCH /api/applications/:id rejects prepTasks item with blank-after-trim label (400)', async () => {
    const created = await Application.create({
      company: 'BlankLabelCo',
      role: 'Software Engineer',
    });

    const res = await request(app)
      .patch(`/api/applications/${created._id}`)
      .send({ prepTasks: [{ label: '  ', done: false }] });

    expect(res.statusCode).toBe(400);
  });

  test('PATCH /api/applications/:id rejects prepTasks item with missing label (400)', async () => {
    const created = await Application.create({
      company: 'MissingLabelCo',
      role: 'Software Engineer',
    });

    const res = await request(app)
      .patch(`/api/applications/${created._id}`)
      .send({ prepTasks: [{ done: true }] });

    expect(res.statusCode).toBe(400);
  });

  test('PATCH /api/applications/:id rejects prepTasks item with non-boolean done value (400)', async () => {
    const created = await Application.create({
      company: 'BadDoneCo',
      role: 'Software Engineer',
    });

    // An object cannot cast to Boolean (unlike 'true'/'false'/'yes'/'no'
    // strings or 1/0, which Mongoose casts successfully) -> CastError -> 400.
    const res = await request(app)
      .patch(`/api/applications/${created._id}`)
      .send({ prepTasks: [{ label: 'Valid label', done: {} }] });

    expect(res.statusCode).toBe(400);
  });

  test('PATCH /api/applications/:id updates initialFollowUpDate and followUpDate together (200)', async () => {
    const created = await Application.create({
      company: 'DatePatchCo',
      role: 'Software Engineer',
      status: 'Applied',
    });
    const initialFollowUpDate = '2026-01-15T10:30:00.000Z';
    const followUpDate = '2026-02-15T10:30:00.000Z';

    const res = await request(app)
      .patch(`/api/applications/${created._id}`)
      .send({ initialFollowUpDate, followUpDate });

    expect(res.statusCode).toBe(200);
    expect(new Date(res.body.data.initialFollowUpDate).toISOString()).toBe(
      new Date(initialFollowUpDate).toISOString()
    );
    expect(new Date(res.body.data.followUpDate).toISOString()).toBe(
      new Date(followUpDate).toISOString()
    );
  });

  test('PATCH /api/applications/:id updates only followUpDate when initialFollowUpDate is omitted (200)', async () => {
    const created = await Application.create({
      company: 'SingleDateCo',
      role: 'Software Engineer',
      status: 'Applied',
    });
    const originalInitial = new Date(
      created.initialFollowUpDate
    ).toISOString();
    const followUpDate = '2026-04-01T08:00:00.000Z';

    const res = await request(app)
      .patch(`/api/applications/${created._id}`)
      .send({ followUpDate });

    expect(res.statusCode).toBe(200);
    expect(new Date(res.body.data.followUpDate).toISOString()).toBe(
      new Date(followUpDate).toISOString()
    );
    expect(new Date(res.body.data.initialFollowUpDate).toISOString()).toBe(
      originalInitial
    );
  });

  test('PATCH /api/applications/:id rejects an invalid date string (400)', async () => {
    const created = await Application.create({
      company: 'InvalidDateCo',
      role: 'Software Engineer',
    });

    const res = await request(app)
      .patch(`/api/applications/${created._id}`)
      .send({ followUpDate: 'not-a-date' });

    // CastError; errorHandler uses one generic message for every CastError,
    // so only the status is asserted here.
    expect(res.statusCode).toBe(400);
  });

  test('PATCH /api/applications/:id sets and replaces coordinates, accepting out-of-range lat (200)', async () => {
    const created = await Application.create({
      company: 'ReplaceCoordsCo',
      role: 'Software Engineer',
    });

    const setRes = await request(app)
      .patch(`/api/applications/${created._id}`)
      .send({ coordinates: { lat: 12.9716, lng: 77.5946 } });

    expect(setRes.statusCode).toBe(200);
    expect(setRes.body.data.coordinates.lat).toBe(12.9716);
    expect(setRes.body.data.coordinates.lng).toBe(77.5946);

    // coordinates has no min/max validators in the schema, so an
    // out-of-range latitude is accepted rather than rejected.
    const replaceRes = await request(app)
      .patch(`/api/applications/${created._id}`)
      .send({ coordinates: { lat: 999, lng: 77.5946 } });

    expect(replaceRes.statusCode).toBe(200);
    expect(replaceRes.body.data.coordinates.lat).toBe(999);
    expect(replaceRes.body.data.coordinates.lng).toBe(77.5946);
  });

  test('PATCH /api/applications/:id rejects non-numeric coordinates (400)', async () => {
    const created = await Application.create({
      company: 'BadCoordsCo',
      role: 'Software Engineer',
    });

    const res = await request(app)
      .patch(`/api/applications/${created._id}`)
      .send({ coordinates: { lat: 'north', lng: 77.5946 } });

    expect(res.statusCode).toBe(400);
  });

  test('GET /api/applications/stats aggregates counts by status (200)', async () => {
    await Application.create([
      { company: 'StatsOne', role: 'SDE', status: 'Applied' },
      { company: 'StatsTwo', role: 'SDE', status: 'Applied' },
      { company: 'StatsThree', role: 'SDE', status: 'Interview' },
      { company: 'StatsFour', role: 'SDE', status: 'Offer' },
    ]);

    const res = await request(app).get('/api/applications/stats');

    expect(res.statusCode).toBe(200);
    expect(res.body.data).toEqual({
      Total: 4,
      Applied: 2,
      OA: 0,
      Interview: 1,
      Offer: 1,
      Rejected: 0,
    });
  });

  test('GET /api/applications/stats returns zeros on an empty database (200)', async () => {
    const res = await request(app).get('/api/applications/stats');

    expect(res.statusCode).toBe(200);
    expect(res.body.data).toEqual({
      Total: 0,
      Applied: 0,
      OA: 0,
      Interview: 0,
      Offer: 0,
      Rejected: 0,
    });
  });

  test('PATCH /api/applications/:id returns 404 for a well-formed but nonexistent id', async () => {
    const res = await request(app)
      .patch(`/api/applications/${new mongoose.Types.ObjectId()}`)
      .send({ status: 'Offer' });

    expect(res.statusCode).toBe(404);
    expect(res.body.error).toMatch(/not found/i);
  });

  test('DELETE /api/applications/:id returns 404 for a well-formed but nonexistent id', async () => {
    const res = await request(app).delete(
      `/api/applications/${new mongoose.Types.ObjectId()}`
    );

    expect(res.statusCode).toBe(404);
    expect(res.body.error).toMatch(/not found/i);
  });

  test('PATCH /api/applications/:id rejects an invalid status value (400)', async () => {
    const created = await Application.create({
      company: 'BadStatusCo',
      role: 'Software Engineer',
    });

    const res = await request(app)
      .patch(`/api/applications/${created._id}`)
      .send({ status: 'Bogus' });

    expect(res.statusCode).toBe(400);
  });

  test('GET /api/applications rejects an invalid status query param (400)', async () => {
    const res = await request(app).get('/api/applications?status=Bogus');

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/Invalid status/i);
  });

  test('POST /api/applications fails validation without required role (400)', async () => {
    const res = await request(app).post('/api/applications').send({
      company: 'NoRoleCo',
    });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/Role title is required/i);
  });

  test('POST /api/applications rejects a duplicate company+role+location entry in any status (409)', async () => {
    const first = await request(app).post('/api/applications').send({
      company: 'DupCo',
      role: 'SDE',
      status: 'Applied',
      location: 'Bengaluru',
    });
    expect(first.statusCode).toBe(201);

    // Same company + role + location in a DIFFERENT status is still a
    // duplicate (case/whitespace-insensitive) -> 409, nothing saved.
    const second = await request(app).post('/api/applications').send({
      company: 'dupco ',
      role: 'sde',
      status: 'Interview',
      location: 'bengaluru',
    });
    expect(second.statusCode).toBe(409);
    expect(second.body.error).toMatch(/Duplicate application/i);
    expect(String(second.body.error)).toContain('dupco');
    expect(String(second.body.error)).toContain('sde');
    expect(String(second.body.error)).toContain('bengaluru');

    const remaining = await Application.countDocuments();
    expect(remaining).toBe(1);
  });

  test('POST /api/applications allows the same company+role at a different location (201)', async () => {
    await Application.create({
      company: 'LocCo',
      role: 'SDE',
      status: 'Applied',
      location: 'Bengaluru',
    });

    const res = await request(app).post('/api/applications').send({
      company: 'LocCo',
      role: 'SDE',
      status: 'Interview',
      location: 'Pune',
    });

    expect(res.statusCode).toBe(201);
  });

  test('POST /api/applications treats a missing location as Remote for duplicate checks (409)', async () => {
    await Application.create({
      company: 'RemoteCo',
      role: 'QA',
      status: 'Applied',
      // no location -> schema default 'Remote'
    });

    const res = await request(app).post('/api/applications').send({
      company: 'RemoteCo',
      role: 'QA',
      status: 'Offer',
      location: ' remote ',
    });

    expect(res.statusCode).toBe(409);
    expect(String(res.body.error)).toContain('remote');
  });

  test('POST /api/applications allows the same company with a different role (201)', async () => {
    await Application.create({
      company: 'StageCo',
      role: 'SDE',
      status: 'Applied',
    });

    const res = await request(app).post('/api/applications').send({
      company: 'StageCo',
      role: 'QA Engineer',
      status: 'Applied',
    });

    expect(res.statusCode).toBe(201);
  });

  test('PATCH /api/applications/:id rejects an edit that creates a duplicate company+role+location (409)', async () => {
    const applied = await Application.create({
      company: 'ClashCo',
      role: 'SWE',
      status: 'Applied',
    });
    const interviewing = await Application.create({
      company: 'ClashCo',
      role: 'SWE',
      status: 'Interview',
    });

    const res = await request(app)
      .patch(`/api/applications/${interviewing._id}`)
      .send({ status: 'Applied' });

    expect(res.statusCode).toBe(409);
    expect(res.body.error).toMatch(/Duplicate application/i);

    const unchanged = await Application.findById(interviewing._id);
    expect(unchanged.status).toBe('Interview');
    expect(applied._id).toBeDefined();
  });

  test('PATCH changing location into an existing company+role+location is rejected (409)', async () => {
    // Mirrors the drawer location picker: re-pinning a card to a place
    // that already holds the same company+role must be rejected.
    const bengaluru = await Application.create({
      company: 'PinCo',
      role: 'Designer',
      status: 'Applied',
      location: 'Bengaluru',
    });
    const pune = await Application.create({
      company: 'PinCo',
      role: 'Designer',
      status: 'Offer',
      location: 'Pune',
    });

    const res = await request(app)
      .patch(`/api/applications/${pune._id}`)
      .send({ location: 'bengaluru' });

    expect(res.statusCode).toBe(409);
    expect(res.body.error).toMatch(/Duplicate application/i);

    const unchanged = await Application.findById(pune._id);
    expect(unchanged.location).toBe('Pune');
    expect(bengaluru._id).toBeDefined();
  });

  test('GET /api/applications always returns the list even when duplicates exist (200)', async () => {
    // Duplicates seeded directly in the DB (bypassing write-time checks)
    // must never blank the board: reads always return the list.
    await Application.create([
      { company: 'SeedDup', role: 'Ops', status: 'Applied' },
      { company: 'SeedDup', role: 'Ops', status: 'Applied' },
    ]);

    const res = await request(app).get('/api/applications?search=SeedDup');

    expect(res.statusCode).toBe(200);
    expect(res.body.count).toBe(2);
  });

  test('PATCH on a card whose company+role exists elsewhere is rejected (409), other edits still work', async () => {
    // Under the any-status rule, a pre-existing duplicate pair blocks
    // key edits on either card (Kanban advance, stage selects); the
    // board keeps rendering from GET (200) regardless.
    await Application.create({
      company: 'FlowCo',
      role: 'Analyst',
      status: 'Applied',
    });
    const oa = await Application.create({
      company: 'FlowCo',
      role: 'Analyst',
      status: 'OA',
    });

    const advance = await request(app)
      .patch(`/api/applications/${oa._id}`)
      .send({ status: 'Applied' });
    expect(advance.statusCode).toBe(409);
    expect(advance.body.error).toMatch(/Duplicate application/i);

    const stillOA = await Application.findById(oa._id);
    expect(stillOA.status).toBe('OA');

    // Non-key edits (dates, prepTasks) are unaffected by the guard.
    const notes = await request(app)
      .patch(`/api/applications/${oa._id}`)
      .send({ notes: 'Follow up Friday' });
    expect(notes.statusCode).toBe(200);
  });

  test('POST with a malformed duplicate key falls through to validation, not a crash (400)', async () => {
    await Application.create({
      company: 'EdgeCo',
      role: 'Dev',
      status: 'Applied',
    });

    // Non-string company: the duplicate guard must not throw on it.
    // Mongoose casts 123 -> "123" on the String path, so this is accepted
    // (201) rather than rejected; the guard simply skips the lookup.
    const numericCompany = await request(app).post('/api/applications').send({
      company: 123,
      role: 'Dev',
      status: 'Applied',
    });
    expect(numericCompany.statusCode).toBe(201);
    expect(numericCompany.body.data.company).toBe('123');

    // Invalid status with an existing company+role: status is no longer
    // part of the duplicate key, so the duplicate check (409) fires
    // before schema validation — still no crash, nothing saved.
    const badStatus = await request(app).post('/api/applications').send({
      company: 'EdgeCo',
      role: 'Dev',
      status: 'Bogus',
    });
    expect(badStatus.statusCode).toBe(409);

    // Blank company: required-field validation, not a duplicate lookup.
    const blank = await request(app).post('/api/applications').send({
      company: '   ',
      role: 'Dev',
      status: 'Applied',
    });
    expect(blank.statusCode).toBe(400);
    // Only the seeded EdgeCo and the cast "123" record were saved.
    expect(await Application.countDocuments()).toBe(2);
  });
});
