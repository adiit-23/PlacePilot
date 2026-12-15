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
});
