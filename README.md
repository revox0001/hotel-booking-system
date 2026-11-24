# Hotel Room Booking System

A full-stack hotel booking application with a Flask REST API and a React frontend. Guests can search room availability, create bookings, and view invoices. Administrators can manage rooms, check guests in and out, and generate invoices.

## Tech stack

- **Backend:** Python, Flask, Flask-SQLAlchemy, MySQL via PyMySQL, Flask-JWT-Extended, Flask-CORS
- **Frontend:** React 18, Create React App (`react-scripts`), React Router, Axios
- **Styling:** Bootstrap 5.3 CDN
- **Database:** MySQL

## Project structure

```text
backend/
  app.py
  models.py
  requirements.txt
  routes.py
frontend/
  package.json
  public/
  src/
API_DOCS.md
PROMPT_LOG.md
```

## Requirements

- Python 3.10 or later
- MySQL Server
- Node.js and npm

## Setup

### 1. Create the MySQL database

Create the database using a MySQL client:

```sql
CREATE DATABASE hotel_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

By default, the backend connects to:

```text
mysql+pymysql://root:root@localhost/hotel_db
```

For a different local database account, set `DATABASE_URL` before starting Flask. Set `JWT_SECRET_KEY` to a long, random value; the built-in fallback is for local development only.

PowerShell example:

```powershell
$env:DATABASE_URL = "mysql+pymysql://root:your-password@localhost/hotel_db"
$env:JWT_SECRET_KEY = "replace-with-a-long-random-secret"
```

### 2. Install and start the backend

From the project root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

Flask creates the tables at startup. The API listens on `http://127.0.0.1:5000`.

### 3. Seed development data

Send a `POST` request after the backend starts:

```powershell
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:5000/api/seed"
```

The seed endpoint inserts three room types, six rooms, and these development accounts when they do not already exist:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@hotel.com` | `admin123` |
| Guest | `guest@hotel.com` | `guest123` |

`/api/seed` is unauthenticated in this implementation. Do not expose it in production; disable or protect it, and change the default credentials.

### 4. Install and start the frontend

In another terminal, from the project root:

```powershell
cd frontend
npm install
npm start
```

The React app starts at `http://localhost:3000` and uses `http://127.0.0.1:5000/api` as its default API base URL. To use a different backend, set `REACT_APP_API_URL` before starting or building the app. For example:

```powershell
$env:REACT_APP_API_URL = "http://127.0.0.1:5000/api"
npm start
```

The Axios client adds the saved JWT as `Authorization: Bearer <token>` for API requests.

## Frontend routes

- `/` — landing page or role-based dashboard redirect
- `/login` — sign in
- `/register` — create a guest account
- `/dashboard` — guest room search and booking
- `/bookings` — guest bookings and invoice viewer
- `/admin` — room and booking administration

The dashboards require an authenticated account with the appropriate role.

## Data model

```mermaid
erDiagram
    USERS {
        int id PK
        string full_name
        string email UK
        string password_hash
        string role
    }
    ROOM_TYPES {
        int id PK
        string name UK
        decimal base_nightly_rate
        int max_occupancy
    }
    ROOMS {
        int id PK
        string room_number UK
        int room_type_id FK
        boolean is_active
    }
    BOOKINGS {
        int id PK
        int user_id FK
        int room_id FK
        date check_in
        date check_out
        decimal nightly_rate
        string status
    }
    INVOICES {
        int id PK
        int booking_id FK
        string invoice_number UK
        decimal nightly_rate
        int nights
        decimal subtotal
        decimal tax_amount
        decimal grand_total
        string status
    }

    USERS ||--o{ BOOKINGS : places
    ROOM_TYPES ||--o{ ROOMS : categorizes
    ROOMS ||--o{ BOOKINGS : assigned_to
    BOOKINGS ||--o| INVOICES : billed_by
```

`INVOICES.booking_id` is unique, so each booking has at most one invoice. User roles are `guest` or `admin`; booking statuses are `confirmed`, `checked_in`, `checked_out`, or `cancelled`. Invoice status defaults to `issued`.

Bookings use half-open date ranges for availability: a booking conflicts when the date ranges overlap; check-out on the same day as another booking's check-in is allowed. Invoice generation applies 12% GST.

## API reference

See [API_DOCS.md](./API_DOCS.md) for all endpoints, authorization requirements, and request/response examples.
