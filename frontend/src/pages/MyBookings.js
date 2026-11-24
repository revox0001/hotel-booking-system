import { useEffect, useState } from "react";

import api from "../api";

function formatCurrency(value) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "INR",
  }).format(Number(value));
}

function formatDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString();
}

function InvoiceModal({ invoice, onClose }) {
  if (!invoice) {
    return null;
  }

  return (
    <div
      className="modal d-block"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoiceTitle"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content" id="invoice-print">
          <div className="modal-header">
            <h2 className="modal-title fs-5" id="invoiceTitle">
              Invoice {invoice.invoice_number}
            </h2>
            <button
              aria-label="Close"
              className="btn-close"
              onClick={onClose}
              type="button"
            />
          </div>
          <div className="modal-body">
            <dl className="row mb-0">
              <dt className="col-7">Booking</dt>
              <dd className="col-5 text-end">{invoice.booking_id}</dd>
              <dt className="col-7">Nightly rate</dt>
              <dd className="col-5 text-end">
                {formatCurrency(invoice.nightly_rate)}
              </dd>
              <dt className="col-7">Nights</dt>
              <dd className="col-5 text-end">{invoice.nights}</dd>
              <dt className="col-7">Subtotal</dt>
              <dd className="col-5 text-end">
                {formatCurrency(invoice.subtotal)}
              </dd>
              <dt className="col-7">GST</dt>
              <dd className="col-5 text-end">
                {formatCurrency(invoice.tax_amount)}
              </dd>
              <dt className="col-7 border-top pt-3 fw-bold">Total</dt>
              <dd className="col-5 border-top pt-3 text-end fw-bold">
                {formatCurrency(invoice.grand_total)}
              </dd>
            </dl>
          </div>
          <div className="modal-footer">
            <button
              className="btn btn-outline-secondary"
              onClick={onClose}
              type="button"
            >
              Close
            </button>
            <button
              className="btn btn-primary"
              onClick={() => window.print()}
              type="button"
            >
              Print invoice
            </button>
          </div>
        </div>
      </div>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #invoice-print, #invoice-print * { visibility: visible !important; }
          #invoice-print { position: absolute; inset: 0; width: 100%; }
          #invoice-print .modal-footer { display: none !important; }
        }
      `}</style>
    </div>
  );
}

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [invoice, setInvoice] = useState(null);
  const [invoiceError, setInvoiceError] = useState("");
  const [loadingInvoiceId, setLoadingInvoiceId] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .get("/bookings/my")
      .then(({ data }) => {
        if (active) {
          setBookings(data);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.error ||
              "Unable to load your bookings. Please try again."
          );
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleViewInvoice(bookingId) {
    setInvoiceError("");
    setLoadingInvoiceId(bookingId);
    try {
      const { data } = await api.get(`/invoices/${bookingId}`);
      setInvoice(data);
    } catch (requestError) {
      setInvoiceError(
        requestError.response?.status === 404
          ? "An invoice has not been generated for this booking yet."
          : requestError.response?.data?.error ||
              "Unable to load the invoice. Please try again."
      );
    } finally {
      setLoadingInvoiceId(null);
    }
  }

  return (
    <main className="container py-4 py-lg-5">
      <div className="mb-4">
        <h1 className="h2 mb-1">My bookings</h1>
        <p className="text-secondary mb-0">
          View your stays and invoices.
        </p>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}
      {invoiceError && (
        <div className="alert alert-warning" role="alert">
          {invoiceError}
          <button
            aria-label="Dismiss"
            className="btn-close float-end"
            onClick={() => setInvoiceError("")}
            type="button"
          />
        </div>
      )}

      {isLoading ? (
        <div className="text-center py-5" role="status">
          <span className="spinner-border text-primary" aria-hidden="true" />
          <span className="visually-hidden">Loading bookings...</span>
        </div>
      ) : bookings.length === 0 && !error ? (
        <div className="alert alert-info" role="status">
          You do not have any bookings yet.
        </div>
      ) : (
        <div className="row g-3">
          {bookings.map((booking) => (
            <div className="col-12 col-lg-6" key={booking.id}>
              <article className="card h-100 border-0 shadow-sm">
                <div className="card-body p-4">
                  <div className="d-flex justify-content-between align-items-start gap-3">
                    <div>
                      <span className="text-secondary small">
                        Booking #{booking.id}
                      </span>
                      <h2 className="h5 mt-1 mb-0">
                        {booking.room_type} · Room {booking.room_number}
                      </h2>
                    </div>
                    <span className="badge text-bg-light border text-capitalize">
                      {booking.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  <div className="row g-3 mt-2">
                    <div className="col-6">
                      <div className="text-secondary small">Check-in</div>
                      <div>{formatDate(booking.check_in)}</div>
                    </div>
                    <div className="col-6">
                      <div className="text-secondary small">Check-out</div>
                      <div>{formatDate(booking.check_out)}</div>
                    </div>
                    <div className="col-12">
                      <div className="text-secondary small">Nightly rate</div>
                      <div>{formatCurrency(booking.nightly_rate)}</div>
                    </div>
                  </div>
                  <button
                    className="btn btn-outline-primary mt-3"
                    disabled={loadingInvoiceId !== null}
                    onClick={() => handleViewInvoice(booking.id)}
                    type="button"
                  >
                    {loadingInvoiceId === booking.id
                      ? "Loading invoice..."
                      : "View invoice"}
                  </button>
                </div>
              </article>
            </div>
          ))}
        </div>
      )}
      <InvoiceModal invoice={invoice} onClose={() => setInvoice(null)} />
    </main>
  );
}
