from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import CheckConstraint, Index


db = SQLAlchemy()


class User(db.Model):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("role IN ('guest', 'admin')", name="ck_users_role"),
    )

    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), nullable=False, unique=True, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="guest")

    bookings = db.relationship("Booking", back_populates="user")


class RoomType(db.Model):
    __tablename__ = "room_types"
    __table_args__ = (
        CheckConstraint("base_nightly_rate >= 0", name="ck_room_types_rate"),
        CheckConstraint("max_occupancy > 0", name="ck_room_types_occupancy"),
    )

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), nullable=False, unique=True)
    base_nightly_rate = db.Column(db.Numeric(10, 2), nullable=False)
    max_occupancy = db.Column(db.Integer, nullable=False)

    rooms = db.relationship("Room", back_populates="room_type")


class Room(db.Model):
    __tablename__ = "rooms"

    id = db.Column(db.Integer, primary_key=True)
    room_number = db.Column(db.String(20), nullable=False, unique=True)
    room_type_id = db.Column(
        db.Integer, db.ForeignKey("room_types.id"), nullable=False, index=True
    )
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    room_type = db.relationship("RoomType", back_populates="rooms")
    bookings = db.relationship("Booking", back_populates="room")


class Booking(db.Model):
    __tablename__ = "bookings"
    __table_args__ = (
        CheckConstraint(
            "status IN ('confirmed', 'checked_in', 'checked_out', 'cancelled')",
            name="ck_bookings_status",
        ),
        CheckConstraint("check_out > check_in", name="ck_bookings_dates"),
        CheckConstraint("nightly_rate >= 0", name="ck_bookings_rate"),
        Index("ix_bookings_room_dates", "room_id", "check_in", "check_out"),
    )

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    room_id = db.Column(db.Integer, db.ForeignKey("rooms.id"), nullable=False)
    check_in = db.Column(db.Date, nullable=False)
    check_out = db.Column(db.Date, nullable=False)
    nightly_rate = db.Column(db.Numeric(10, 2), nullable=False)
    status = db.Column(db.String(20), nullable=False, default="confirmed")

    user = db.relationship("User", back_populates="bookings")
    room = db.relationship("Room", back_populates="bookings")
    invoice = db.relationship(
        "Invoice", back_populates="booking", uselist=False, cascade="all, delete-orphan"
    )


class Invoice(db.Model):
    __tablename__ = "invoices"
    __table_args__ = (
        CheckConstraint("nights > 0", name="ck_invoices_nights"),
        CheckConstraint(
            "subtotal >= 0 AND tax_amount >= 0 AND grand_total >= 0",
            name="ck_invoices_amounts",
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    booking_id = db.Column(
        db.Integer, db.ForeignKey("bookings.id"), nullable=False, unique=True
    )
    invoice_number = db.Column(db.String(40), nullable=False, unique=True)
    nightly_rate = db.Column(db.Numeric(10, 2), nullable=False)
    nights = db.Column(db.Integer, nullable=False)
    subtotal = db.Column(db.Numeric(10, 2), nullable=False)
    tax_amount = db.Column(db.Numeric(10, 2), nullable=False)
    grand_total = db.Column(db.Numeric(10, 2), nullable=False)
    status = db.Column(db.String(20), nullable=False, default="issued")

    booking = db.relationship("Booking", back_populates="invoice")
