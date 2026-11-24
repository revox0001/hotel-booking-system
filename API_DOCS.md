# Hotel Room Booking API

Base URL: `http://127.0.0.1:5000`

Requests and responses use JSON unless noted. Protected routes use a JWT access token:

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

The login response supplies `access_token`. Registration creates guest accounts only. Admin routes require a token whose `role` claim is `admin`; `POST /api/bookings` accepts any authenticated account. Invoice reads are allowed to the booking owner or an admin.

Errors generally have this shape:

```json
{ "error": "Explanation of the error" }
```

## Endpoints

### `POST /api/register`

Public. Creates a guest account. Passwords must contain at least eight characters.

Request:

```json
{
  "full_name": "Asha Patel",
  "email": "asha@example.com",
  "password": "securepass123"
}
```

`201 Created`:

```json
{
  "message": "Registration successful",
  "user_id": 3
}
```

Returns `400` for invalid/missing fields or a short password, and `409` if the email is already registered.

### `POST /api/login`

Public. Returns a JWT and the authenticated user.

Request:

```json
{
  "email": "asha@example.com",
  "password": "securepass123"
}
```

`200 OK`:

```json
{
  "access_token": "<JWT>",
  "user": {
    "id": 3,
    "full_name": "Asha Patel",
    "email": "asha@example.com",
    "role": "guest"
  }
}
```

Returns `400` for missing fields and `401` for invalid credentials.

### `GET /api/rooms`

Public. Lists all rooms, including inactive rooms.

`200 OK`:

```json
[
  {
    "id": 1,
    "room_number": "101",
    "room_type_id": 1,
    "room_type": "Standard",
    "base_nightly_rate": "100.00",
    "max_occupancy": 2,
    "is_active": true
  }
]
```

### `GET /api/room-types`

Public. Lists room types for search and room creation forms.

`200 OK`:

```json
[
  {
    "id": 1,
    "name": "Standard",
    "base_nightly_rate": "100.00",
    "max_occupancy": 2
  }
]
```

### `POST /api/rooms`

Admin JWT required. Creates a room.

Request:

```json
{
  "room_number": "103",
  "room_type_id": 1,
  "is_active": true
}
```

`is_active` is optional and defaults to `true`.

`201 Created`: returns the room object shown by `GET /api/rooms`.

Returns `400` for invalid input, `401` without a valid token, `403` for a non-admin, `404` for an unknown room type, and `409` for a duplicate room number.

### `GET /api/rooms/available`

Public. Searches active rooms without a non-cancelled overlapping booking. All dates use `YYYY-MM-DD`; check-out must be later than check-in. The optional `type` parameter defaults to `All`.

Example:

```http
GET /api/rooms/available?check_in=2026-12-01&check_out=2026-12-03&type=Deluxe
```

Use `type=All` to search all room types.

`200 OK`: returns an array of room objects in the same format as `GET /api/rooms`.

Returns `400` for invalid dates or a check-out date that is not after check-in.

### `POST /api/bookings`

JWT required. Creates a confirmed booking for the authenticated user at the room type's current base nightly rate. Room locking and overlap checks prevent conflicting bookings.

Request:

```json
{
  "room_id": 3,
  "check_in": "2026-12-01",
  "check_out": "2026-12-03"
}
```

`201 Created`:

```json
{
  "id": 1,
  "user_id": 3,
  "room_id": 3,
  "room_number": "201",
  "room_type": "Deluxe",
  "check_in": "2026-12-01",
  "check_out": "2026-12-03",
  "nightly_rate": "150.00",
  "status": "confirmed"
}
```

Returns `400` for invalid dates or room ID, `401` without a valid token, `404` when the room is missing/inactive, and `409` if the room is already booked for any overlapping dates.

### `GET /api/bookings/my`

JWT required. Lists bookings belonging to the authenticated user, newest check-in first.

`200 OK`: returns an array of booking objects in the same format as `POST /api/bookings`.

### `GET /api/bookings`

Admin JWT required. Lists all bookings, newest check-in first.

`200 OK`: returns an array of booking objects in the same format as `POST /api/bookings`.

Returns `401` without a valid token and `403` for a non-admin.

### `PATCH /api/bookings/<booking_id>/status`

Admin JWT required. Updates a booking status. Accepted statuses are `confirmed`, `checked_in`, `checked_out`, and `cancelled`.

Request:

```json
{
  "status": "checked_in"
}
```

`200 OK`: returns the updated booking object in the same format as `POST /api/bookings`.

Returns `400` for an unsupported status, `401` without a valid token, `403` for a non-admin, and `404` if the booking does not exist.

### `POST /api/invoices/<booking_id>`

Admin JWT required. Creates an invoice for the booking. The subtotal is `nightly_rate × nights`; tax is 12% GST, rounded to two decimal places.

Request body: none.

`201 Created`:

```json
{
  "id": 1,
  "booking_id": 1,
  "invoice_number": "INV-<generated-id>",
  "nightly_rate": "150.00",
  "nights": 2,
  "subtotal": "300.00",
  "tax_amount": "36.00",
  "grand_total": "336.00",
  "status": "issued"
}
```

Returns `401` without a valid token, `403` for a non-admin, `404` if the booking does not exist, and `409` if an invoice already exists.

### `GET /api/invoices/<booking_id>`

JWT required. Returns an existing invoice when requested by the booking owner or an admin.

Request body: none.

`200 OK`: returns the same invoice object as `POST /api/invoices/<booking_id>`.

Returns `401` without a valid token, `403` if the caller is neither the booking owner nor an admin, and `404` if the booking or its invoice does not exist.

## Seed endpoint

### `POST /api/seed`

Defined in `backend/app.py` (not in `backend/routes.py`). Currently public and intended only for local development. Inserts missing seed records: Standard, Deluxe, and Suite room types; six rooms; one admin; and one guest.

Request body: none.

`201 Created`:

```json
{
  "message": "Seed data inserted"
}
```

Returns `409` if seed data cannot be committed. Disable or protect this endpoint before production deployment.
