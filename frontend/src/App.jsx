import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createApplication,
  deleteApplication,
  fetchApplications,
  fetchStats,
  updateApplication,
} from './api/client';
import StatsBanner from './components/StatsBanner';
import ApplicationForm from './components/ApplicationForm';
import DrawerMiniMap from './components/DrawerMiniMap';
import LocationAutocomplete from './LocationAutocomplete';



const STAGES = [
  { key: 'Applied', color: '#3b82f6' },
  { key: 'OA', color: '#8b5cf6' },
  { key: 'Interview', color: '#f59e0b' },
  { key: 'Offer', color: '#10b981' },
  { key: 'Rejected', color: '#ef4444' },
];

function getReadiness(prepTasks = []) {
  if (!prepTasks.length) return 0;
  const completed = prepTasks.filter((t) => t.done).length;
  return Math.round((completed / prepTasks.length) * 100);
}

function isFollowUpDue(app) {
  if (app.status === 'Offer' || app.status === 'Rejected') return false;
  if (!app.followUpDate) return false;

  const raw = String(app.followUpDate);
  const targetIST = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? raw
    : toISTDateStr(raw);

  const todayIST = toISTDateStr(new Date());
  return targetIST >= todayIST;
}
function toISTDateStr(dateInput = new Date()) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  // 'en-CA' formats reliably as YYYY-MM-DD in Asia/Kolkata
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function buildFollowUpEmail(app) {
  if (app.status === 'Interview') {
    return `Subject: Thank you – ${app.role} Interview at ${app.company}\n\nHi Hiring Team,\n\nThank you for taking the time to speak with me regarding the ${app.role} position at ${app.company}. I really enjoyed learning more about the engineering team and would love to reiterate my strong interest in the role.\n\nPlease let me know if there is any additional information I can share.\n\nBest regards,\nAditya`;
  }
  return `Subject: Following up: ${app.role} Application – ${app.company}\n\nHi Hiring Team,\n\nI hope you're doing well. I recently applied for the ${app.role} role at ${app.company} and wanted to follow up to express my continued enthusiasm for the opportunity.\n\nI would welcome the chance to discuss how my full-stack and problem-solving background aligns with your team.\n\nBest regards,\nAditya`;
}

export default function App() {
  const [applications, setApplications] = useState([]);
  const [stats, setStats] = useState(null);
  const [search, setSearch] = useState('');
  const [onlyDue, setOnlyDue] = useState(false);
  const [viewMode, setViewMode] = useState('board');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedApp, setSelectedApp] = useState(null);
  const [newTaskText, setNewTaskText] = useState('');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [drawerLocation, setDrawerLocation] = useState('');
  // Guards async updates: while a PATCH is in flight, further drawer
  // updates are dropped instead of racing (lost task toggles / stale
  // responses resurrecting a superseded card).
  const updateInFlightRef = useRef(false);
  // Id of the application currently shown in the drawer, mirrored for
  // async callbacks that must not use render-closure state.
  const drawerAppIdRef = useRef(null);
  
  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [listRes, statsRes] = await Promise.all([
        fetchApplications({ search }),
        fetchStats(),
      ]);
      setApplications(listRes.data);
      setStats(statsRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (payload) => {
    setError('');
    try {
      await createApplication(payload);
      setShowAddModal(false);
      await loadData();
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  const handleUpdate = async (id, updates, holdsLock = false) => {
  // While a PATCH is in flight, drop further drawer updates instead of
  // racing them (lost task toggles / stale responses). Callers that
  // already hold the lock (prepTasks handlers) pass holdsLock=true.
  if (!holdsLock) {
    if (updateInFlightRef.current) return;
    updateInFlightRef.current = true;
  }
  setError('');
  try {
    const res = await updateApplication(id, updates);
    const updatedDoc = res?.data || res;
    if (updatedDoc) {
      // Functional update: only touch the drawer if it still shows the
      // record this update targeted (don't resurrect a superseded card).
      setSelectedApp((prev) => (prev?._id === id ? updatedDoc : prev));
      if (typeof updatedDoc.location === 'string') {
        setDrawerLocation((prev) =>
          drawerAppIdRef.current === id ? updatedDoc.location : prev
        );
      }
    }
    await loadData();
  } catch (err) {
    setError(err.message);
  } finally {
    if (!holdsLock) updateInFlightRef.current = false;
  }
};


  // Returns true if it claimed the in-flight slot; the caller MUST
  // release it in a finally block. Used for prepTasks updates, which
  // read from the render closure (wholesale array replacement means a
  // second toggle must wait for the first PATCH to land).
  const claimTaskUpdate = () => {
    if (updateInFlightRef.current) return false;
    updateInFlightRef.current = true;
    return true;
  };

  const handleToggleTask = async (taskIndex) => {
    if (!selectedApp || !claimTaskUpdate()) return;
    try {
      const updatedTasks = selectedApp.prepTasks.map((task, idx) =>
        idx === taskIndex ? { ...task, done: !task.done } : task
      );
      await handleUpdate(selectedApp._id, { prepTasks: updatedTasks }, true);
    } finally {
      updateInFlightRef.current = false;
    }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!selectedApp || !newTaskText.trim() || !claimTaskUpdate()) return;
    try {
      const updatedTasks = [
        ...(selectedApp.prepTasks || []),
        { label: newTaskText.trim(), done: false },
      ];
      setNewTaskText('');
      await handleUpdate(selectedApp._id, { prepTasks: updatedTasks }, true);
    } finally {
      updateInFlightRef.current = false;
    }
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      await deleteApplication(id);
      if (selectedApp?._id === id) {
        setSelectedApp(null);
        drawerAppIdRef.current = null;
        setDrawerLocation('');
        setNewTaskText('');
      }
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCopyEmail = () => {
    if (!selectedApp) return;
    navigator.clipboard.writeText(buildFollowUpEmail(selectedApp));
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  };

  const getNextStage = (current) => {
    const order = ['Applied', 'OA', 'Interview', 'Offer'];
    const idx = order.indexOf(current);
    return idx >= 0 && idx < order.length - 1 ? order[idx + 1] : null;
  };
    const openDrawer = useCallback((app) => {
    setCopiedEmail(false);
    setDrawerLocation(app?.location || '');
    setNewTaskText('');
    drawerAppIdRef.current = app?._id || null;
    setSelectedApp(app);
  }, []);

  const dueCount = applications.filter(isFollowUpDue).length;
  const visibleApps = onlyDue
    ? applications.filter(isFollowUpDue)
    : applications;

  return (
    <div className="dashboard">
      <nav className="topbar">
        <div>
          <h1>PlacePilot: Placement & Internship Command Center</h1>
          <span className="subtitle">
            Pipeline tracking, interview readiness & smart follow-up radar
          </span>
        </div>
        <div className="topbar-actions">
          <input
            type="search"
            className="search-input"
            placeholder="Filter company, role, location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button
            type="button"
            className={`radar-btn ${onlyDue ? 'active' : ''}`}
            onClick={() => setOnlyDue((prev) => !prev)}
          >
            Follow-Up Radar ({dueCount})
          </button>
          <div className="view-toggle">
            <button
              type="button"
              className={viewMode === 'board' ? 'active' : ''}
              onClick={() => setViewMode('board')}
            >
              Kanban Board
            </button>
            <button
              type="button"
              className={viewMode === 'table' ? 'active' : ''}
              onClick={() => setViewMode('table')}
            >
              Table View
            </button>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setShowAddModal(true)}
          >
            + Add Application
          </button>
        </div>
      </nav>

      <main className="main-content">
        {error && <div className="error-banner">{error}</div>}

        <StatsBanner stats={stats} applications={applications} />

        {loading ? (
          <p className="empty-state">Loading pipeline...</p>
        ) : viewMode === 'board' ? (
          <section className="kanban-board">
            {STAGES.map(({ key, color }) => {
              const items = visibleApps.filter((a) => a.status === key);
              return (
                <div key={key} className="kanban-col">
                  <div
                    className="col-header"
                    style={{ borderTop: `3px solid ${color}` }}
                  >
                    <span>{key}</span>
                    <span className="badge">{items.length}</span>
                  </div>

                  <div className="col-body">
                    {items.length === 0 ? (
                      <p className="col-empty">No entries</p>
                    ) : (
                      items.map((item) => {
                        const nextStage = getNextStage(item.status);
                        const readiness = getReadiness(item.prepTasks);
                        const due = isFollowUpDue(item);
                        return (
                          <article
                            key={item._id}
                            className={`kanban-card ${due ? 'card-due' : ''}`}
                            onClick={() => openDrawer(item)}
                          >
                            <div className="card-top">
                              <strong>{item.company}</strong>
                              {due && (
                            <span className="due-badge">
                                {new Date(`${toISTDateStr(item.followUpDate)}T00:00:00+05:30`).toLocaleDateString(
                                'en-IN',
                                { timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric' }
                                )}
                            </span>
                            )}
                            </div>
                            <p className="card-role">{item.role}</p>

                            <div className="readiness-wrap">
                              <div className="readiness-meta">
                                <span>Prep Readiness</span>
                                <span>{readiness}%</span>
                              </div>
                              <div className="progress-track">
                                <div
                                  className="progress-fill"
                                  style={{ width: `${readiness}%` }}
                                />
                              </div>
                            </div>

                            <div className="card-footer">
                            <span className="loc-tag">
                                {typeof item.coordinates?.lat === 'number' ? '📍 ' : ''}
                                {item.location || 'Remote'}
                                {item.compensation > 0 ? ` · ₹${item.compensation.toLocaleString()}` : ''}
                            </span>
                            {nextStage && (
                                <button
                                type="button"
                                className="btn-advance"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleUpdate(item._id, { status: nextStage });
                                }}
                                >
                                {nextStage} →
                                </button>
                            )}
                            </div>


                          </article>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        ) : (
          <div className="table-wrap">
           <table className="data-table">
            <thead>
                <tr>
                <th>Company</th>
                <th>Role</th>
                <th>Location</th>
                <th>Readiness</th>
                <th>Initial Follow-Up</th>
                <th>Next Follow-Up</th>
                <th>Stage</th>
                <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                {visibleApps.map((item) => (
                <tr key={item._id} onClick={() => openDrawer(item)}>
                    <td>
                    <strong>{item.company}</strong>
                    </td>
                    <td>{item.role}</td>
                    <td>
                    {typeof item.coordinates?.lat === 'number' ? '📍 ' : ''}
                    {item.location || 'Remote'}
                    </td>
                    <td>{getReadiness(item.prepTasks)}%</td>
                    <td>
                    {item.initialFollowUpDate
                        ? new Date(
                            `${toISTDateStr(item.initialFollowUpDate)}T00:00:00+05:30`
                        ).toLocaleDateString('en-IN', {
                            timeZone: 'Asia/Kolkata',
                            month: 'short',
                            day: 'numeric',
                        })
                        : '—'}
                    </td>
                    <td>
                    {isFollowUpDue(item) ? (
                        <span className="due-badge">
                        {new Date(
                            `${toISTDateStr(item.followUpDate)}T00:00:00+05:30`
                        ).toLocaleDateString('en-IN', {
                            timeZone: 'Asia/Kolkata',
                            month: 'short',
                            day: 'numeric',
                        })}
                        </span>
                    ) : item.followUpDate ? (
                        new Date(
                        `${toISTDateStr(item.followUpDate)}T00:00:00+05:30`
                        ).toLocaleDateString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        month: 'short',
                        day: 'numeric',
                        })
                    ) : (
                        '—'
                    )}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                    <select
                        value={item.status}
                        onChange={(e) =>
                        handleUpdate(item._id, { status: e.target.value })
                        }
                    >
                        {STAGES.map((s) => (
                        <option key={s.key} value={s.key}>
                            {s.key}
                        </option>
                        ))}
                    </select>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                    <button
                        type="button"
                        className="btn-delete"
                        onClick={() => handleDelete(item._id)}
                    >
                        Delete
                    </button>
                    </td>
                </tr>
                ))}
            </tbody>
            </table>

          </div>
        )}
      </main>

      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal-close"
              onClick={() => setShowAddModal(false)}
            >
              ✕
            </button>
            <ApplicationForm onSubmit={handleCreate} />
          </div>
        </div>
      )}

      {selectedApp && (
        <div className="modal-backdrop" onClick={() => { setSelectedApp(null); drawerAppIdRef.current = null; setDrawerLocation(''); setNewTaskText(''); }}>
          <aside className="drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div>
                <h2>{selectedApp.company}</h2>
                <p className="card-role" style={{ margin: 0 }}>
                  {selectedApp.role}
                </p>
              </div>
              <button type="button" onClick={() => { setSelectedApp(null); drawerAppIdRef.current = null; setDrawerLocation(''); setNewTaskText(''); }}>
                ✕
              </button>
            </div>
            <div className="drawer-location-box">
            <label>Office Location for {selectedApp.company}</label>
            <LocationAutocomplete
                key={`loc-${selectedApp._id}`}
                value={drawerLocation}
                onChange={(val) => setDrawerLocation(val)}
                onSelectPlace={({ location, coordinates }) => {
                setDrawerLocation(location);
                handleUpdate(selectedApp._id, { location, coordinates });
                }}
            />

            {typeof selectedApp.coordinates?.lat === 'number' &&
            typeof selectedApp.coordinates?.lng === 'number' &&
            drawerLocation === (selectedApp.location || '') ? (
                <DrawerMiniMap
                key={`map-${selectedApp._id}-${selectedApp.coordinates.lat}-${selectedApp.coordinates.lng}`}
                lat={selectedApp.coordinates.lat}
                lng={selectedApp.coordinates.lng}
                label={`${selectedApp.company} — ${selectedApp.location}`}
                />
            ) : (
                <p
                className="col-empty"
                style={{ padding: '0.35rem 0', textAlign: 'left' }}
                >
                {drawerLocation !== (selectedApp.location || '')
                  ? 'Location text changed — pick a suggestion to update the pin.'
                  : "Type a city above (e.g., Bengaluru, Hyderabad, Pune) and click a dropdown result to pin this role's location."}
                </p>
            )}
            </div>

             <div className="drawer-header">
              <span className="loc-tag">
                📍 {selectedApp.location || 'Remote'}
              </span>
              {typeof selectedApp.coordinates?.lat === 'number' &&
              typeof selectedApp.coordinates?.lng === 'number' &&
              drawerLocation === (selectedApp.location || '') ? (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${selectedApp.coordinates.lat}&mlon=${selectedApp.coordinates.lng}#map=14/${selectedApp.coordinates.lat}/${selectedApp.coordinates.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-advance"
                >
                  Open on Map ↗
                </a>
              ) : (
                selectedApp.location &&
                selectedApp.location.toLowerCase() !== 'remote' && (
                  <a
                    href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(
                      selectedApp.location
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-advance"
                  >
                    Search Map ↗
                  </a>
                )
              )}
            </div>

            <div className="drawer-row">
            <div>
                <label>Stage</label>
                <select
                value={selectedApp.status}
                onChange={(e) =>
                    handleUpdate(selectedApp._id, { status: e.target.value })
                }
                >
                {STAGES.map((s) => (
                    <option key={s.key} value={s.key}>
                    {s.key}
                    </option>
                ))}
                </select>
            </div>
            <div>
                <label>Initial Follow-Up Date</label>
                <input
                type="date"
                value={
                    selectedApp.initialFollowUpDate
                    ? toISTDateStr(selectedApp.initialFollowUpDate)
                    : ''
                }
                onChange={(e) =>
                    handleUpdate(selectedApp._id, {
                    initialFollowUpDate: e.target.value,
                    })
                }
                />
            </div>
            </div>

            <div className="drawer-row">
            <div>
                <label>Next Follow-Up Date</label>
                <input
                type="date"
                value={
                    selectedApp.followUpDate
                    ? toISTDateStr(selectedApp.followUpDate)
                    : ''
                }
                onChange={(e) =>
                    handleUpdate(selectedApp._id, {
                    followUpDate: e.target.value,
                    })
                }
                />
            </div>
            <div>
                <label>Compensation (₹)</label>
                <input
                type="number"
                min="0"
                defaultValue={selectedApp.compensation || 0}
                key={`comp-${selectedApp._id}`}
                onBlur={(e) =>
                    handleUpdate(selectedApp._id, {
                    compensation: Number(e.target.value) || 0,
                    })
                }
                />
            </div>
            </div>

            
            <div className="prep-section">
              <label>
                Interview Prep Checklist ({getReadiness(selectedApp.prepTasks)}%
                Ready)
              </label>
              <ul className="prep-list">
                {(selectedApp.prepTasks || []).map((task, idx) => (
                  <li key={task._id || idx}>
                    <label className="checkbox-item">
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() => handleToggleTask(idx)}
                      />
                      <span className={task.done ? 'done-text' : ''}>
                        {task.label}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <form className="add-task-row" onSubmit={handleAddTask}>
                <input
                  type="text"
                  placeholder="Add custom prep item..."
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                />
                <button type="submit" className="btn-advance">
                  + Add
                </button>
              </form>
            </div>

            <div className="email-section">
              <div className="drawer-header">
                <label>Smart Follow-Up Template</label>
                <button
                  type="button"
                  className="btn-advance"
                  onClick={handleCopyEmail}
                >
                  {copiedEmail ? 'Copied!' : 'Copy Email'}
                </button>
              </div>
              <textarea
                rows="15"
                readOnly
                value={buildFollowUpEmail(selectedApp)}
              />
            </div>

            <button
              type="button"
              className="btn-delete full-width"
              onClick={() => handleDelete(selectedApp._id)}
            >
              Delete Application
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
