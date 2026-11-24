# Prompt Log

This log records the user prompts in this conversation that specified the design, implementation, verification, and documentation of the Hotel Room Booking System. No internal system or developer instructions are included.

## 1. Backend design and implementation

> Create a `backend/` folder with `requirements.txt`, `models.py`, `routes.py`, and `app.py` for a Hotel Room Booking System using Flask, Flask-SQLAlchemy (`PyMySQL`), Flask-JWT-Extended, and Flask-CORS.
>
> - `models.py`: `User` (id, full_name, email, password_hash, role: 'guest'/'admin'), `RoomType` (id, name, base_nightly_rate, max_occupancy), `Room` (id, room_number, room_type_id, is_active), `Booking` (id, user_id, room_id, check_in, check_out, nightly_rate, status: 'confirmed'/'checked_in'/'checked_out'/'cancelled'), and `Invoice` (id, booking_id, invoice_number, nightly_rate, nights, subtotal, tax_amount, grand_total, status).
> - `routes.py`: `/api/register`, `/api/login`, `/api/rooms`, `POST /api/rooms` (admin), `GET /api/rooms/available?check_in=YYYY-MM-DD&check_out=YYYY-MM-DD&type=All`, `POST /api/bookings` (using row-level locking `with_for_update()` to prevent overlapping dates), `GET /api/bookings/my`, `GET /api/bookings` (admin), `PATCH /api/bookings/<id>/status` (admin), and `POST /api/invoices/<booking_id>` (admin, 12% GST).
> - `app.py`: Connect to `mysql+pymysql://root:root@localhost/hotel_db`, enable CORS, create tables on startup, and include `POST /api/seed` to insert 3 room types (`Standard`, `Deluxe`, `Suite`), 6 rooms, 1 admin (`admin@hotel.com` / `admin123`), and 1 guest (`guest@hotel.com` / `guest123`).

## 2. Frontend scaffold and authentication

> Create a `frontend/` React app structure (`package.json`, `public/index.html` with Bootstrap 5 CDN, `src/index.js`, `src/api.js` with Axios JWT interceptor, `src/context/AuthContext.js`, `src/components/Navbar.js`, `src/pages/Login.js`, `src/pages/Register.js`, and `src/App.js`) configured to talk to `http://127.0.0`.

The incomplete backend address was interpreted using the Flask app's default local host and port: `http://127.0.0.1:5000/api`. The frontend also allows this base URL to be overridden with `REACT_APP_API_URL`.

## 3. Guest and admin dashboards

> Create the remaining React pages in `frontend/src/pages/` with Bootstrap 5 styling and wire them into `App.js`:
>
> 1. `GuestDashboard.js`: Search rooms by `check_in`, `check_out`, and `room_type`, display available room cards, and book a room (`POST /api/bookings`).
> 2. `MyBookings.js`: Show the logged-in guest's bookings (`GET /api/bookings/my`) and a modal to view/print the invoice.
> 3. `AdminDashboard.js`: Show summary cards (Total Rooms, Active Check-Ins, Revenue), a visual Room Status Grid + Add Room form (`POST /api/rooms`), and a Bookings Management table with Check-In, Check-Out, and Generate Bill buttons.

To support these requested screens, `GET /api/room-types` and owner/admin-protected `GET /api/invoices/<booking_id>` were added to `backend/routes.py`. The dashboard's Revenue card is calculated from checked-out bookings, including the 12% GST.

## 4. Ignore file and project documentation

> Create a `.gitignore` file (ignoring `venv/`, `.venv/`, `node_modules/`, `__pycache__/`, `.env`) and three Markdown files in the root folder:
>
> 1. `README.md` with project overview, tech stack, setup instructions for MySQL/Flask/React, and a Mermaid.js ER diagram matching `backend/models.py`.
> 2. `API_DOCS.md` documenting every REST endpoint in `backend/routes.py`, auth header requirements, and sample JSON requests/responses.
> 3. `PROMPT_LOG.md` documenting all prompts used to design, build, test, and document this full-stack application.

## Verification notes

- Backend smoke checks used an in-memory SQLite database to verify seed data, room-type listing, booking creation, invoice creation/retrieval, and invoice owner authorization.
- A frontend build was not run because Node.js/npm were unavailable in the environment.
- No separate user prompt requested those verification commands; the checks were performed as implementation verification.
