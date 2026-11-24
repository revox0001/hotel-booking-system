import os

from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from sqlalchemy.exc import IntegrityError
from werkzeug.security import generate_password_hash

if __package__:
    from .models import Room, RoomType, User, db
    from .routes import api
else:
    from models import Room, RoomType, User, db
    from routes import api


def _seed_database():
    room_type_specs = (
        ("Standard", "100.00", 2),
        ("Deluxe", "150.00", 3),
        ("Suite", "250.00", 5),
    )
    room_types = {}
    for name, rate, occupancy in room_type_specs:
        room_type = RoomType.query.filter_by(name=name).first()
        if room_type is None:
            room_type = RoomType(
                name=name, base_nightly_rate=rate, max_occupancy=occupancy
            )
            db.session.add(room_type)
        room_types[name] = room_type

    db.session.flush()
    room_specs = (
        ("101", "Standard"),
        ("102", "Standard"),
        ("201", "Deluxe"),
        ("202", "Deluxe"),
        ("301", "Suite"),
        ("302", "Suite"),
    )
    for room_number, room_type_name in room_specs:
        if Room.query.filter_by(room_number=room_number).first() is None:
            db.session.add(
                Room(
                    room_number=room_number,
                    room_type_id=room_types[room_type_name].id,
                    is_active=True,
                )
            )

    user_specs = (
        ("Hotel Administrator", "admin@hotel.com", "admin123", "admin"),
        ("Hotel Guest", "guest@hotel.com", "guest123", "guest"),
    )
    for full_name, email, password, role in user_specs:
        if User.query.filter_by(email=email).first() is None:
            db.session.add(
                User(
                    full_name=full_name,
                    email=email,
                    password_hash=generate_password_hash(password),
                    role=role,
                )
            )

    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "Seed data could not be inserted"}), 409
    return jsonify({"message": "Seed data inserted"}), 201


def create_app(test_config=None):
    app = Flask(__name__)
    app.config.update(
        SQLALCHEMY_DATABASE_URI=os.getenv(
            "DATABASE_URL", "mysql+pymysql://root:root@localhost/hotel_db"
        ),
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        JWT_SECRET_KEY=os.getenv(
            "JWT_SECRET_KEY", "development-only-secret-change-before-deploy"
        ),
    )
    if test_config:
        app.config.update(test_config)

    db.init_app(app)
    JWTManager(app)
    CORS(app)
    app.register_blueprint(api)
    app.add_url_rule("/api/seed", "seed", _seed_database, methods=["POST"])

    with app.app_context():
        db.create_all()

    return app


app = create_app()


if __name__ == "__main__":
    app.run()
