import { useCallback, useEffect, useState } from "react";

import api from "../api";

function formatCurrency(value) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "INR",
  }).format(Number(value));
}

function getNights(checkIn, checkOut) {
  const [inYear, inMonth, inDay] = checkIn.split("-").map(Number);
  const [outYear, outMonth, outDay] = checkOut.split("-").map(Number);
  return Math.max(
    0,
    (Date.UTC(outYear, outMonth - 1, outDay) -
      Date.UTC(inYear, inMonth - 1, inDay)) /
      86400000
  );
}

function roomStatus(room, bookings) {
  if (!room.is_active) {
    return { label: "Inactive", className: "text-bg-secondary" };
  }
  const roomBookings = bookings.filter(
    (booking) =>
      booking.room_id === room.id &&
      ["confirmed", "checked_in"].includes(booking.status)
  );
  if (roomBookings.some((booking) => booking.status === "checked_in")) {
    return { label: "Checked in", className: "text-bg-success" };
  }
  if (roomBookings.length > 0) {
    return { label: "Reserved", className: "text-bg-warning" };
  }
  return { label: "Available", className: "text-bg-primary" };
}

function getErrorMessage(error) {
  return error.response?.data?.error || "The request failed. Please try again.";
}

export default function AdminDashboard() {
  const [rooms, setRooms] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [roomNumber, setRoomNumber] = useState("");
  const [roomTypeId, setRoomTypeId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isAddingRoom, setIsAddingRoom] = useState(false);
  const [updatingBookingId, setUpdatingBookingId] = useState(null);
  const [generatingInvoiceId, setGeneratingInvoiceId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadDashboard = useCallback(async () => {
    setError("");
    try {
      const [roomsResponse, typesResponse, bookingsResponse] =
        await Promise.all([
          api.get("/rooms"),
          api.get("/room-types"),
          api.get("/bookings"),
        ]);
      setRooms(roomsResponse.data);
      setRoomTypes(typesResponse.data);
      setBookings(bookingsResponse.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleAddRoom(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setIsAddingRoom(true);
    try {
      const { data } = await api.post("/rooms", {
        room_number: roomNumber.trim(),
        room_type_id: Number(roomTypeId),
      });
      setRooms((currentRooms) =>
        [...currentRooms, data].sort((first, second) =>
          first.room_number.localeCompare(second.room_number, undefined, {
            numeric: true,
          })
        )
      );
      setRoomNumber("");
      setMessage(`Room ${data.room_number} was added.`);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsAddingRoom(false);
    }
  }

  async function handleStatusChange(booking, status) {
    setError("");
    setMessage("");
    setUpdatingBookingId(booking.id);
    try {
      const { data } = await api.patch(`/bookings/${booking.id}/status`, {
        status,
      });
      setBookings((currentBookings) =>
        currentBookings.map((currentBooking) =>
          currentBooking.id === booking.id ? data : currentBooking
        )
      );
      setMessage(`Booking #${booking.id} is now ${status.replaceAll("_", " ")}.`);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setUpdatingBookingId(null);
    }
  }

  async function handleGenerateInvoice(booking) {
    setError("");
    setMessage("");
    setGeneratingInvoiceId(booking.id);
    try {
      const { data } = await api.post(`/invoices/${booking.id}`);
      setMessage(
        `Invoice ${data.invoice_number} generated. Total: ${formatCurrency(
          data.grand_total
        )}.`
      );
    } catch (requestError) {
      if (requestError.response?.status === 409) {
        try {
          const { data } = await api.get(`/invoices/${booking.id}`);
          setMessage(
            `Invoice ${data.invoice_number} already exists. Total: ${formatCurrency(
              data.grand_total
            )}.`
          );
        } catch (invoiceError) {
          setError(getErrorMessage(invoiceError));
        }
      } else {
        setError(getErrorMessage(requestError));
      }
    } finally {
      setGeneratingInvoiceId(null);
    }
  }

  const checkedInCount = bookings.filter(
    (booking) => booking.status === "checked_in"
  ).length;
  const estimatedRevenue = bookings
    .filter((booking) => booking.status === "checked_out")
    .reduce((total, booking) => {
      const subtotal =
        Number(booking.nightly_rate) *
        getNights(booking.check_in, booking.check_out);
      return total + subtotal * 1.12;
    }, 0);

  return (
    <main className="container py-4 py-lg-5">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
        <div>
          <h1 className="h2 mb-1">Admin dashboard</h1>
          <p className="text-secondary mb-0">
            Manage rooms, check-ins, and guest bookings.
          </p>
        </div>
        <button
          className="btn btn-outline-secondary"
          disabled={isLoading}
          onClick={loadDashboard}
          type="button"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="alert alert-success" role="status">
          {message}
        </div>
      )}

      {isLoading ? (
        <div className="text-center py-5" role="status">
          <span className="spinner-border text-primary" aria-hidden="true" />
          <span className="visually-hidden">Loading dashboard...</span>
        </div>
      ) : (
        <>
          <section aria-label="Hotel summary" className="row g-3 mb-4">
            <div className="col-12 col-md-4">
              <article className="card h-100 border-0 shadow-sm">
                <div className="card-body">
                  <div className="text-secondary">Total Rooms</div>
                  <div className="display-6 fw-semibold">{rooms.length}</div>
                </div>
              </article>
            </div>
            <div className="col-12 col-md-4">
              <article className="card h-100 border-0 shadow-sm">
                <div className="card-body">
                  <div className="text-secondary">Active Check-Ins</div>
                  <div className="display-6 fw-semibold">{checkedInCount}</div>
                </div>
              </article>
            </div>
            <div className="col-12 col-md-4">
              <article className="card h-100 border-0 shadow-sm">
                <div className="card-body">
                  <div className="text-secondary">Revenue</div>
                  <div className="display-6 fw-semibold">
                    {formatCurrency(estimatedRevenue)}
                  </div>
                  <div className="form-text">
                    Checked-out stays, including 12% GST
                  </div>
                </div>
              </article>
            </div>
          </section>

          <section className="card border-0 shadow-sm mb-4">
            <div className="card-body p-3 p-lg-4">
              <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
                <div>
                  <h2 className="h4 mb-1">Room status</h2>
                  <p className="text-secondary small mb-0">
                    Current status based on room activity and bookings.
                  </p>
                </div>
                <div className="d-flex flex-wrap gap-2 small">
                  <span className="badge text-bg-primary">Available</span>
                  <span className="badge text-bg-warning">Reserved</span>
                  <span className="badge text-bg-success">Checked in</span>
                  <span className="badge text-bg-secondary">Inactive</span>
                </div>
              </div>
              {rooms.length === 0 ? (
                <p className="text-secondary mb-0">No rooms have been added.</p>
              ) : (
                <div className="row g-2">
                  {rooms.map((room) => {
                    const status = roomStatus(room, bookings);
                    return (
                      <div className="col-6 col-sm-4 col-lg-3 col-xl-2" key={room.id}>
                        <article className="border rounded-3 h-100 p-3">
                          <div className="fw-semibold">
                            Room {room.room_number}
                          </div>
                          <div className="small text-secondary mb-2">
                            {room.room_type}
                          </div>
                          <span className={`badge ${status.className}`}>
                            {status.label}
                          </span>
                        </article>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          <section className="card border-0 shadow-sm mb-4">
            <div className="card-body p-3 p-lg-4">
              <h2 className="h4 mb-3">Add a room</h2>
              {roomTypes.length === 0 ? (
                <p className="text-secondary mb-0">
                  Create room types before adding rooms.
                </p>
              ) : (
                <form className="row g-3 align-items-end" onSubmit={handleAddRoom}>
                  <div className="col-12 col-md-5">
                    <label className="form-label" htmlFor="roomNumber">
                      Room number
                    </label>
                    <input
                      className="form-control"
                      id="roomNumber"
                      onChange={(event) => setRoomNumber(event.target.value)}
                      required
                      type="text"
                      value={roomNumber}
                    />
                  </div>
                  <div className="col-12 col-md-5">
                    <label className="form-label" htmlFor="newRoomType">
                      Room type
                    </label>
                    <select
                      className="form-select"
                      id="newRoomType"
                      onChange={(event) => setRoomTypeId(event.target.value)}
                      required
                      value={roomTypeId}
                    >
                      <option value="">Select a room type</option>
                      {roomTypes.map((type) => (
                        <option key={type.id} value={type.id}>
                          {type.name} · {formatCurrency(type.base_nightly_rate)}
                          /night
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-12 col-md-2 d-grid">
                    <button
                      className="btn btn-primary"
                      disabled={isAddingRoom}
                      type="submit"
                    >
                      {isAddingRoom ? "Adding..." : "Add room"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>

          <section className="card border-0 shadow-sm">
            <div className="card-body p-3 p-lg-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h2 className="h4 mb-0">Bookings management</h2>
                <span className="badge text-bg-light border">
                  {bookings.length} total
                </span>
              </div>
              {bookings.length === 0 ? (
                <p className="text-secondary mb-0">No bookings to manage.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead>
                      <tr>
                        <th scope="col">Booking</th>
                        <th scope="col">Guest</th>
                        <th scope="col">Room</th>
                        <th scope="col">Check-in</th>
                        <th scope="col">Check-out</th>
                        <th scope="col">Status</th>
                        <th scope="col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map((booking) => (
                        <tr key={booking.id}>
                          <td>#{booking.id}</td>
                          <td>Guest #{booking.user_id}</td>
                          <td>
                            {booking.room_type} · {booking.room_number}
                          </td>
                          <td>{booking.check_in}</td>
                          <td>{booking.check_out}</td>
                          <td>
                            <span className="badge text-bg-light border text-capitalize">
                              {booking.status.replaceAll("_", " ")}
                            </span>
                          </td>
                          <td>
                            <div className="d-flex flex-wrap gap-2">
                              {booking.status === "confirmed" && (
                                <button
                                  className="btn btn-sm btn-outline-success"
                                  disabled={updatingBookingId === booking.id}
                                  onClick={() =>
                                    handleStatusChange(booking, "checked_in")
                                  }
                                  type="button"
                                >
                                  Check-In
                                </button>
                              )}
                              {booking.status === "checked_in" && (
                                <button
                                  className="btn btn-sm btn-outline-secondary"
                                  disabled={updatingBookingId === booking.id}
                                  onClick={() =>
                                    handleStatusChange(booking, "checked_out")
                                  }
                                  type="button"
                                >
                                  Check-Out
                                </button>
                              )}
                              {booking.status === "checked_out" && (
                                <button
                                  className="btn btn-sm btn-primary"
                                  disabled={generatingInvoiceId === booking.id}
                                  onClick={() => handleGenerateInvoice(booking)}
                                  type="button"
                                >
                                  {generatingInvoiceId === booking.id
                                    ? "Generating..."
                                    : "Generate Bill"}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
