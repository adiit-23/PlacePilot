# PlacePilot — Placement & Internship Command Center

**Repository:** [https://github.com/adiit-23/PlacePilot](https://github.com/adiit-23/PlacePilot)

PlacePilot is a full-stack MERN (MongoDB, Express.js, React, Node.js) application built to centralize software engineering placement and internship tracking. Instead of scattered spreadsheets, it combines a 5-stage Kanban pipeline, a sortable Table view, per-application interview readiness checklists, an IST-locked (`Asia/Kolkata`) follow-up radar with one-click email templates, and OpenStreetMap/Leaflet office geocoding.

---

## Features and Functionality

* **5-Stage Kanban Board & Table View:** Track applications across `Applied`, `OA`, `Interview`, `Offer`, and `Rejected` stages with instant stage promotion (`OA →`, `Interview →`, `Offer →`) and live search across company, role, and location.
* **Live KPI Aggregation Banner:** Real-time MongoDB aggregation (`GET /api/applications/stats`) computing total applications, active OA/Interview count, secured offers, offer conversion percentage, and peak compensation (`₹`).
* **Interview Readiness Checklists:** Every application initializes with 4 baseline preparation tasks (resume tailoring, company/tech stack research, DSA/system design review, STAR behavioral prep), supports custom task additions, and dynamically calculates a per-card readiness percentage bar.
* **IST (`Asia/Kolkata`) Follow-Up Radar & Smart Email Generator:** Tracks both `initialFollowUpDate` and upcoming `followUpDate` locked to Indian Standard Time (`Asia/Kolkata`), highlights upcoming follow-ups in the **Follow-Up Radar**, and generates stage-aware follow-up/thank-you emails ready to copy in one click.
* **OpenStreetMap Geocoding & Leaflet Mini-Maps:** Integrates OpenStreetMap Nominatim autocomplete (`LocationAutocomplete.jsx`) to geocode office cities into `{ lat, lng }` coordinates and renders an interactive Leaflet map (`DrawerMiniMap.jsx`) inside each application's slide-over detail drawer.
* **Write-Time Duplicate Guard & Query Sanitization:** Prevents duplicate `(company, role, location)` entries at write time (`POST` and `PATCH` return `409 Conflict` case-insensitively across any stage) while keeping `GET /api/applications` safe via stage enum validation and regex-escaped search filtering.

---

## Technologies Used

* **Frontend:** React 18, Vite 5, Axios, Leaflet (`1.9.4`), OpenStreetMap Nominatim Geocoding API, CSS3 (Grid/Flexbox)
* **Backend:** Node.js, Express.js 4, Mongoose 8, CORS, `dotenv`
* **Database:** MongoDB Atlas (production/dev) & `mongodb-memory-server` (isolated integration testing)
* **Testing & Tooling:** Jest 29, Supertest 7, `nodemon`, `concurrently`, CodeZero (`frigga.code0`)

---

## Application Architecture

```text
PlacePilot (mern-placement-tracker)/
├── assets/                          # README screenshots & visual previews
├── package.json                     # Root scripts: install:all, dev (concurrently), test
├── backend/
│   ├── server.js                    # Express entry point & MongoDB connection bootstrap
│   ├── src/
│   │   ├── app.js                   # Express middleware, CORS, /api/health & route mounting
│   │   ├── config/
│   │   │   └── db.js                # Mongoose connection helper
│   │   ├── models/
│   │   │   └── Application.js       # Mongoose schema (STAGES, prepTasks subdocs, IST dates, coordinates)
│   │   ├── controllers/
│   │   │   └── appController.js     # CRUD handlers, regex sanitization, stats aggregation & 409 conflict checks
│   │   ├── routes/
│   │   │   └── appRoutes.js         # REST endpoints (/api/applications & /api/applications/stats)
│   │   └── middleware/
│   │       └── errorHandler.js      # Centralized CastError & ValidationError JSON formatter
│   └── tests/
│       └── app.test.js              # Jest + Supertest integration tests on MongoMemoryServer
└── frontend/
    ├── index.html                   # App shell & Leaflet CDN assets
    ├── vite.config.js               # Vite dev server configuration (port 5173)
    └── src/
        ├── main.jsx                 # React DOM mount
        ├── App.jsx                  # Main dashboard state, Kanban/Table views, IST radar & detail drawer
        ├── App.css                  # Responsive dashboard, modal, drawer & card styles
        ├── LocationAutocomplete.jsx # Debounced Nominatim search with AbortController
        ├── api/
        │   └── client.js            # Axios client & error interceptor (port 5001)
        └── components/
            ├── StatsBanner.jsx      # Top KPI metrics cards
            ├── ApplicationForm.jsx  # Add-application modal with IST date defaults & location pinning
            ├── DrawerMiniMap.jsx    # Interactive Leaflet map inside the slide-over drawer
            ├── LocationMap.jsx      # Multi-pin stage-colored Leaflet map component
            └── FilterBar.jsx        # Stage filter pills & search input
```

### REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check (`{ status: "ok" }`) |
| `GET` | `/api/applications` | List applications with validated `status` and regex-escaped `search` filters |
| `GET` | `/api/applications/stats` | Aggregate application counts grouped by pipeline stage |
| `POST` | `/api/applications` | Create a new application (`409` if `company + role + location` already exists) |
| `PATCH` | `/api/applications/:id` | Update stage, IST follow-up dates, coordinates, compensation, or `prepTasks` |
| `DELETE` | `/api/applications/:id` | Delete an application by MongoDB `ObjectId` |

---

## Setup and Installation Instructions

### Prerequisites
* **Node.js** (v18+ recommended) and **npm**
* A **MongoDB Atlas** cluster URI (or local MongoDB instance)

### 1. Clone the Repository
```bash
git clone [https://github.com/adiit-23/PlacePilot.git](https://github.com/adiit-23/PlacePilot.git)
cd PlacePilot
```

### 2. Install Root, Backend & Frontend Dependencies
```bash
npm install
npm run install:all
```

### 3. Configure Backend Environment Variables
Create `backend/.env` with your port and MongoDB connection string:
```env
PORT=5001
MONGO_URI=mongodb+srv://<username>:<url_encoded_password>@<cluster>.mongodb.net/placement_tracker?retryWrites=true&w=majority
CLIENT_URL=http://localhost:5173
```

---

## Instructions to Run the Application

### Run Backend & Frontend Concurrently (Development)
From the root directory:
```bash
npm run dev
```
* **Frontend (Vite):** [http://localhost:5173](http://localhost:5173)
* **Backend API (Express):** [http://localhost:5001/api/applications](http://localhost:5001/api/applications)
* **Health Check:** [http://localhost:5001/api/health](http://localhost:5001/api/health)

### Run Automated Integration Tests
```bash
npm test
```
Runs the Jest + Supertest suite (`backend/tests/app.test.js`) against an isolated in-memory MongoDB instance (`mongodb-memory-server`), verifying CRUD operations, subdocument task toggles, IST date updates, statistics aggregation, and `400`/`404`/`409` error paths.

---

### 1. Kanban Pipeline & Live KPI Banner
![PlacePilot Kanban Board](./assets/Screenshot%202026-12-15%20Image%201.png)
*5-stage Kanban pipeline (`Applied`, `OA`, `Interview`, `Offer`, `Rejected`) with real-time conversion metrics, prep readiness bars, and IST follow-up due badges.*

### 2. Slide-Over Detail Drawer, Leaflet Office Map & Prep Checklist
![Slide-Over Drawer with Leaflet Map and Checklist](./assets/Screenshot%202026-12-15%20Image%202.png)
*Interactive OpenStreetMap/Leaflet office pin, per-application interview readiness checklist, IST initial/next follow-up date pickers, and one-click follow-up email template.*

### 3. Table View & IST Follow-Up Radar
![Follow-Up Radar](./assets/Screenshot%202026-12-15%20Image%203.png)

![Table View](./assets/Screenshot%202026-12-15%20Image%204.png)
*Side-by-side comparison of initial and upcoming IST (`Asia/Kolkata`) follow-up dates with quick stage transitions and Follow-Up Radar filtering.*

### 4. CodeZero (`frigga.code0`) AI Agent Workflow in VS Code
![CodeZero Planning and Tasks Panel](./assets/Screenshot%202026-12-15%20Image%205.png)
*Structured feature planning, security review, and automated task execution inside VS Code using CodeZero.*


---

## AI Development Experience with CodeZero (`frigga.code0`)

I integrated **CodeZero (`frigga.code0`)** directly inside VS Code as an AI coding agent connected via **OpenRouter** (`CodeZero: Connect OpenRouter`). Rather than using single-shot code generation, I used CodeZero's structured **Plan → Approve → Execute → Verify** workflow (`feature-plan` playbook), **Tasks** runner panel, and read-only **Security Reviewer** sub-agent to audit schemas, implement backend guards, and expand integration tests.

### Specific Tasks Completed Using CodeZero

1. **Workspace Indexing & OpenRouter Model Setup:**
   Connected OpenRouter in CodeZero settings and verified repository checkout/indexing for `mern-placement-tracker` so CodeZero's Git tree, graph, and file-search tools could inspect `backend/src/` and `frontend/src/` in context.
2. **Structured Feature Planning & Input Sanitization (`getApplications`):**
   Prompted CodeZero to review `Application.js`, `appController.js`, `appRoutes.js`, and `errorHandler.js`. CodeZero generated an approved implementation plan, exported the `STAGES` enum from `Application.js`, enforced enum validation (`400` on invalid status), and added regex metacharacter escaping + a 50-character cap on `search` queries to prevent ReDoS and NoSQL regex injection.
3. **Read-Only Security & Schema Validation Audit (`createApplication` & `updateApplication`):**
   Triggered CodeZero's specialized read-only **Security Reviewer** agent to inspect how `coordinates` (`lat`, `lng`), `prepTasks` subdocuments, `initialFollowUpDate`, and `followUpDate` flow through `POST` and `PATCH` handlers—verifying field whitelisting (`allowedFields`), timestamp protection, and subdocument casting behavior without unintended mutations.
4. **Write-Time Duplicate Conflict Refactor (`409 Conflict` on `POST` & `PATCH`):**
   Identified that checking duplicates during `GET /api/applications` could block the entire board from rendering if colliding records existed in the database. Refactored duplicate detection (`normalizedFilter` + `hasDuplicateKey`) to run at write time on `POST /api/applications` and `PATCH /api/applications/:id`—rejecting duplicate `(company, role, location)` combinations across any stage with a clear `409 Conflict` message while guaranteeing `GET /api/applications` always loads the dashboard.
5. **Automated Jest & Supertest Integration Test Expansion (`backend/tests/app.test.js`):**
   Used CodeZero to expand and verify the integration test suite covering `coordinates` persistence, `prepTasks` subdocument toggling and blank-label rejection (`400`), independent `initialFollowUpDate` / `followUpDate` updates, `GET /api/applications/stats` aggregation, and `409 Conflict` duplicate prevention across stage and location edits.
