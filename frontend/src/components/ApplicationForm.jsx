import { useState } from 'react';
import LocationAutocomplete from '../LocationAutocomplete';

const formatIST = (dateObj) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dateObj);

const todayIST = () => formatIST(new Date());
const plusDaysIST = (days) =>
  formatIST(new Date(Date.now() + days * 24 * 60 * 60 * 1000));

const buildInitialState = () => ({
  company: '',
  role: '',
  status: 'Applied',
  compensation: '',
  location: '',
  coordinates: null,
  initialFollowUpDate: todayIST(),
  followUpDate: plusDaysIST(7),
  notes: '',
});

export default function ApplicationForm({ onSubmit }) {
  const [form, setForm] = useState(buildInitialState);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({
        company: form.company.trim(),
        role: form.role.trim(),
        status: form.status,
        compensation: Number(form.compensation) || 0,
        location: form.location.trim() || 'Remote',
        coordinates: form.coordinates || null,
        initialFollowUpDate: form.initialFollowUpDate || undefined,
        followUpDate: form.followUpDate || undefined,
        notes: form.notes.trim(),
      });
      setForm(buildInitialState());
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="app-form" onSubmit={handleSubmit}>
      <h2>Add Application</h2>
      <div className="form-grid">
        <input
          name="company"
          placeholder="Company *"
          value={form.company}
          onChange={handleChange}
          required
        />
        <input
          name="role"
          placeholder="Role (e.g. SWE Intern) *"
          value={form.role}
          onChange={handleChange}
          required
        />
        <select name="status" value={form.status} onChange={handleChange}>
          <option value="Applied">Applied</option>
          <option value="OA">OA</option>
          <option value="Interview">Interview</option>
          <option value="Offer">Offer</option>
          <option value="Rejected">Rejected</option>
        </select>
        <input
          name="compensation"
          type="number"
          min="0"
          placeholder="Compensation / Stipend (₹)"
          value={form.compensation}
          onChange={handleChange}
        />

        <LocationAutocomplete
          placeholder="City or office (pick suggestion to pin) *"
          value={form.location}
          onChange={(val) =>
            setForm((prev) => ({ ...prev, location: val, coordinates: null }))
          }
          onSelectPlace={({ location, coordinates }) =>
            setForm((prev) => ({ ...prev, location, coordinates }))
          }
        />

        <input
          name="notes"
          placeholder="Notes (referral, portal link)"
          value={form.notes}
          onChange={handleChange}
        />

        <div className="date-field">
          <label>Initial Follow-Up Date (IST)</label>
          <input
            name="initialFollowUpDate"
            type="date"
            value={form.initialFollowUpDate}
            onChange={handleChange}
          />
        </div>

        <div className="date-field">
          <label>Next Follow-Up Date (IST)</label>
          <input
            name="followUpDate"
            type="date"
            value={form.followUpDate}
            onChange={handleChange}
          />
        </div>
      </div>

      {form.coordinates && (
        <p className="pin-confirm">
          📍 Map pin locked: <strong>{form.location}</strong> (
          {form.coordinates.lat.toFixed(3)}, {form.coordinates.lng.toFixed(3)})
        </p>
      )}

      <button type="submit" className="btn-primary" disabled={submitting}>
        {submitting ? 'Saving...' : 'Add Application'}
      </button>
    </form>
  );
}
