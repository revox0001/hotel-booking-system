import { useEffect, useState } from "react";

import api from "../api";

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatCurrency(value) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "INR",
  }).format(Number(value));
}

function getErrorMessage(error) {
  return error.response?.data?.error || "The request failed. Please try again.";
}

export default function GuestDashboard() {
  const [roomTypes, setRoomTypes] = useState([]);
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [roomType, setRoomType] = useState("All");
  const [rooms, setRooms] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [isLoadingTypes, setIsLoadingTypes] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [bookingRoomId, setBookingRoomId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    api
      .get("/room-types")
      .then(({ data }) => {
        if (active) {
          setRoomTypes(data);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(getErrorMessage(requestError));
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingTypes(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSearch(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (checkOut <= checkIn) {
      setError("Check-out must be after check-in.");
      setRooms([]);
      setHasSearched(false);
      return;
    }
    setIsSearching(true);
    setHasSearched(true);
    try {
      const { data } = await api.get("/rooms/available", {
        params: {
          check_in: checkIn,
          check_out: checkOut,
          type: roomType,
        },
      });
      setRooms(data);
    } catch (requestError) {
      setRooms([]);
      setError(getErrorMessage(requestError));
    } finally {
      setIsSearching(false);
    }
  }

  async function handleBook(room) {
    setError("");
    setMessage("");
    setBookingRoomId(room.id);
    try {
      await api.post("/bookings", {
        room_id: room.id,
        check_in: checkIn,
        check_out: checkOut,
      });
      setRooms((currentRooms) =>
        currentRooms.filter((currentRoom) => currentRoom.id !== room.id)
      );
      setMessage(`Room ${room.room_number} has been booked.`);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBookingRoomId(null);
    }
  }

  return (
    <main className="container py-4 py-lg-5">
      <div className="mb-4">
        <h1 className="h2 mb-1">Find a room</h1>
        <p className="text-secondary mb-0">
          Choose your dates and room type to see what is available.
        </p>
      </div>

      <section className="card border-0 shadow-sm mb-4">
        <div className="card-body p-3 p-lg-4">
          <form
            className="row g-3 align-items-end"
            onSubmit={handleSearch}
          >
            <div className="col-12 col-md-4">
              <label className="form-label" htmlFor="checkIn">
                Check-in
              </label>
              <input
                className="form-control"
                id="checkIn"
                min={localDateString()}
                onChange={(event) => setCheckIn(event.target.value)}
                required
                type="date"
                value={checkIn}
              />
            </div>
            <div className="col-12 col-md-4">
              <label className="form-label" htmlFor="checkOut">
                Check-out
              </label>
              <input
                className="form-control"
                id="checkOut"
                min={checkIn || localDateString()}
                onChange={(event) => setCheckOut(event.target.value)}
                required
                type="date"
                value={checkOut}
              />
            </div>
            <div className="col-12 col-md-2">
              <label className="form-label" htmlFor="roomType">
                Room type
              </label>
              <select
                className="form-select"
                id="roomType"
                onChange={(event) => setRoomType(event.target.value)}
                value={roomType}
              >
                <option value="All">All types</option>
                {roomTypes.map((type) => (
                  <option key={type.id} value={type.name}>
                    {type.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-12 col-md-2 d-grid">
              <button
                className="btn btn-primary"
                disabled={isSearching || isLoadingTypes}
                type="submit"
              >
                {isSearching ? "Searching..." : "Search"}
              </button>
            </div>
          </form>
        </div>
      </section>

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

      {hasSearched && !isSearching && !error && rooms.length === 0 && (
        <div className="alert alert-info" role="status">
          No rooms are available for those dates. Try different dates or a
          different room type.
        </div>
      )}

      <div className="row g-3">
        {rooms.map((room) => (
          <div className="col-12 col-md-6 col-xl-4" key={room.id}>
            <article className="card h-100 border-0 shadow-sm">
              <div className="card-body d-flex flex-column p-4">
                <div className="d-flex justify-content-between align-items-start">
                  <div>
                    <span className="badge text-bg-primary mb-2">
                      {room.room_type}
                    </span>
                    <h2 className="h5 mb-1">Room {room.room_number}</h2>
                  </div>
                  <span className="text-secondary small">
                    Up to {room.max_occupancy} guests
                  </span>
                </div>
                <p className="text-secondary mt-3 mb-4">
                  {formatCurrency(room.base_nightly_rate)}{" "}
                  <span className="small">per night</span>
                </p>
                <button
                  className="btn btn-outline-primary mt-auto"
                  disabled={bookingRoomId !== null}
                  onClick={() => handleBook(room)}
                  type="button"
                >
                  {bookingRoomId === room.id ? "Booking..." : "Book this room"}
                </button>
              </div>
            </article>
          </div>
        ))}
      </div>
    </main>
  );
}
