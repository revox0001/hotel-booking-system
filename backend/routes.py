from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from functools import wraps
from uuid import uuid4

from flask import Blueprint, jsonify, request
from flask_jwt_extended import (
    create_access_token,
    get_jwt,
    get_jwt_identity,
    jwt_required,
)
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

if __package__:
    from .models import Booking, Invoice, Room, RoomType, User, db
else:
    from models import Booking, Invoice, Room, RoomType, User, db


api = Blueprint("api", __name__, url_prefix="/api")
BOOKING_STATUSES = {"confirmed", "checked_in", "checked_out", "cancelled"}
CENT = Decimal("0.01")


def _json_error(message, status_code):
    return jsonify({"error": message}), status_code


def _date_from_payload(value, field_name):
    if not isinstance(value, str):
        raise ValueError("{} must be a date in YYYY-MM-DD format".format(field_name))
    try:
        parsed = date.fromisoformat(value)
    except ValueError as exc:
        raise ValueError(
            "{} must be a date in YYYY-MM-DD format".format(field_name)
        ) from exc
    if parsed.isoformat() != value:
        raise ValueError("{} must be a date in YYYY-MM-DD format".format(field_name))
    return parsed


def _serialize_room(room):
    return {
        "id": room.id,
        "room_number": room.room_number,
        "room_type_id": room.room_type_id,
        "room_type": room.room_type.name,
        "base_nightly_rate": str(room.room_type.base_nightly_rate),
        "max_occupancy": room.room_type.max_occupancy,
        "is_active": room.is_active,
    }


def _serialize_booking(booking):
    return {
        "id": booking.id,
        "user_id": booking.user_id,
        "room_id": booking.room_id,
        "room_number": booking.room.room_number,
        "room_type": booking.room.room_type.name,
        "check_in": booking.check_in.isoformat(),
        "check_out": booking.check_out.isoformat(),
        "nightly_rate": str(booking.nightly_rate),
        "status": booking.status,
    }


def _serialize_invoice(invoice):
    return {
        "id": invoice.id,
        "booking_id": invoice.booking_id,
        "invoice_number": invoice.invoice_number,
        "nightly_rate": str(invoice.nightly_rate),
        "nights": invoice.nights,
        "subtotal": str(invoice.subtotal),
        "tax_amount": str(invoice.tax_amount),
        "grand_total": str(invoice.grand_total),
        "status": invoice.status,
    }


def admin_required(fn):
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        if get_jwt().get("role") != "admin":
            return _json_error("Admin access required", 403)
        return fn(*args, **kwargs)

    return wrapper


@api.post("/register")
def register():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return _json_error("A JSON request body is required", 400)

    full_name = data.get("full_name")
    email = data.get("email")
    password = data.get("password")
    if not all(
        isinstance(value, str) and value.strip()
        for value in (full_name, email, password)
    ):
        return _json_error("full_name, email, and password are required", 400)
    if len(password) < 8:
        return _json_error("Password must be at least 8 characters", 400)
    email = email.strip().lower()
    if User.query.filter_by(email=email).first():
        return _json_error("Email is already registered", 409)

    user = User(
        full_name=full_name.strip(),
        email=email,
        password_hash=generate_password_hash(password),
        role="guest",
    )
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return _json_error("Email is already registered", 409)
    return jsonify({"message": "Registration successful", "user_id": user.id}), 201


@api.post("/login")
def login():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return _json_error("A JSON request body is required", 400)
    email = data.get("email")
    password = data.get("password")
    if not isinstance(email, str) or not isinstance(password, str):
        return _json_error("email and password are required", 400)

    user = User.query.filter_by(email=email.strip().lower()).first()
    if user is None or not check_password_hash(user.password_hash, password):
        return _json_error("Invalid email or password", 401)

    token = create_access_token(
        identity=str(user.id), additional_claims={"role": user.role}
    )
    return jsonify(
        {
            "access_token": token,
            "user": {
                "id": user.id,
                "full_name": user.full_name,
                "email": user.email,
                "role": user.role,
            },
        }
    )


@api.get("/rooms")
def list_rooms():
    rooms = Room.query.order_by(Room.room_number).all()
    return jsonify([_serialize_room(room) for room in rooms])


@api.get("/room-types")
def list_room_types():
    room_types = RoomType.query.order_by(RoomType.name).all()
    return jsonify(
        [
            {
                "id": room_type.id,
                "name": room_type.name,
                "base_nightly_rate": str(room_type.base_nightly_rate),
                "max_occupancy": room_type.max_occupancy,
            }
            for room_type in room_types
        ]
    )


@api.post("/rooms")
@admin_required
def create_room():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return _json_error("A JSON request body is required", 400)
    room_number = data.get("room_number")
    room_type_id = data.get("room_type_id")
    if not isinstance(room_number, str) or not room_number.strip():
        return _json_error("room_number is required", 400)
    try:
        room_type_id = int(room_type_id)
    except (TypeError, ValueError):
        return _json_error("room_type_id must be an integer", 400)
    room_type = db.session.get(RoomType, room_type_id)
    if room_type is None:
        return _json_error("Room type not found", 404)

    room = Room(
        room_number=room_number.strip(),
        room_type_id=room_type.id,
        is_active=data.get("is_active", True),
    )
    if not isinstance(room.is_active, bool):
        return _json_error("is_active must be a boolean", 400)
    db.session.add(room)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return _json_error("Room number already exists", 409)
    return jsonify(_serialize_room(room)), 201


@api.get("/rooms/available")
def available_rooms():
    try:
        check_in = _date_from_payload(request.args.get("check_in"), "check_in")
        check_out = _date_from_payload(request.args.get("check_out"), "check_out")
    except ValueError as exc:
        return _json_error(str(exc), 400)
    if check_out <= check_in:
        return _json_error("check_out must be after check_in", 400)

    room_type_name = request.args.get("type", "All").strip()
    query = Room.query.join(RoomType).filter(Room.is_active.is_(True))
    if room_type_name.lower() != "all":
        query = query.filter(RoomType.name.ilike(room_type_name))
    overlapping_booking = (
        select(Booking.id)
        .where(
            Booking.room_id == Room.id,
            Booking.status != "cancelled",
            Booking.check_in < check_out,
            Booking.check_out > check_in,
        )
        .exists()
    )
    rooms = query.filter(~overlapping_booking).order_by(Room.room_number).all()
    return jsonify([_serialize_room(room) for room in rooms])


@api.post("/bookings")
@jwt_required()
def create_booking():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return _json_error("A JSON request body is required", 400)
    try:
        check_in = _date_from_payload(data.get("check_in"), "check_in")
        check_out = _date_from_payload(data.get("check_out"), "check_out")
        room_id = int(data.get("room_id"))
    except (ValueError, TypeError) as exc:
        return _json_error(str(exc) or "room_id must be an integer", 400)
    if check_out <= check_in:
        return _json_error("check_out must be after check_in", 400)

    try:
        room = db.session.execute(
            select(Room)
            .where(Room.id == room_id, Room.is_active.is_(True))
            .with_for_update()
        ).scalar_one_or_none()
        if room is None:
            db.session.rollback()
            return _json_error("Active room not found", 404)

        conflict = Booking.query.filter(
            Booking.room_id == room.id,
            Booking.status != "cancelled",
            Booking.check_in < check_out,
            Booking.check_out > check_in,
        ).first()
        if conflict:
            db.session.rollback()
            return _json_error("Room is not available for those dates", 409)

        booking = Booking(
            user_id=int(get_jwt_identity()),
            room_id=room.id,
            check_in=check_in,
            check_out=check_out,
            nightly_rate=room.room_type.base_nightly_rate,
            status="confirmed",
        )
        db.session.add(booking)
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return _json_error("Unable to create booking", 409)

    return jsonify(_serialize_booking(booking)), 201


@api.get("/bookings/my")
@jwt_required()
def my_bookings():
    user_id = int(get_jwt_identity())
    bookings = (
        Booking.query.filter_by(user_id=user_id)
        .order_by(Booking.check_in.desc())
        .all()
    )
    return jsonify([_serialize_booking(booking) for booking in bookings])


@api.get("/bookings")
@admin_required
def list_bookings():
    bookings = Booking.query.order_by(Booking.check_in.desc()).all()
    return jsonify([_serialize_booking(booking) for booking in bookings])


@api.patch("/bookings/<int:booking_id>/status")
@admin_required
def update_booking_status(booking_id):
    data = request.get_json(silent=True)
    status = data.get("status") if isinstance(data, dict) else None
    if not isinstance(status, str) or status not in BOOKING_STATUSES:
        return _json_error(
            "status must be one of: {}".format(", ".join(sorted(BOOKING_STATUSES))),
            400,
        )
    booking = db.session.get(Booking, booking_id)
    if booking is None:
        return _json_error("Booking not found", 404)
    booking.status = status
    db.session.commit()
    return jsonify(_serialize_booking(booking))


@api.post("/invoices/<int:booking_id>")
@admin_required
def create_invoice(booking_id):
    booking = db.session.get(Booking, booking_id)
    if booking is None:
        return _json_error("Booking not found", 404)
    if booking.invoice is not None:
        return _json_error("Invoice already exists for this booking", 409)

    nights = (booking.check_out - booking.check_in).days
    nightly_rate = Decimal(booking.nightly_rate)
    subtotal = (nightly_rate * nights).quantize(CENT, rounding=ROUND_HALF_UP)
    tax_amount = (subtotal * Decimal("0.12")).quantize(CENT, rounding=ROUND_HALF_UP)
    invoice = Invoice(
        booking_id=booking.id,
        invoice_number="INV-{}".format(uuid4().hex.upper()),
        nightly_rate=nightly_rate,
        nights=nights,
        subtotal=subtotal,
        tax_amount=tax_amount,
        grand_total=subtotal + tax_amount,
        status="issued",
    )
    db.session.add(invoice)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return _json_error("Invoice already exists for this booking", 409)

    return jsonify(_serialize_invoice(invoice)), 201


@api.get("/invoices/<int:booking_id>")
@jwt_required()
def get_invoice(booking_id):
    booking = db.session.get(Booking, booking_id)
    if booking is None:
        return _json_error("Booking not found", 404)
    if (
        get_jwt().get("role") != "admin"
        and booking.user_id != int(get_jwt_identity())
    ):
        return _json_error("You cannot view this invoice", 403)
    if booking.invoice is None:
        return _json_error("Invoice not found", 404)
    return jsonify(_serialize_invoice(booking.invoice))
