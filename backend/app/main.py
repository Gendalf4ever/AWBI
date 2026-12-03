from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.models import Base, engine, SessionLocal, Location, User
from app.core.security import get_password_hash
from app.api import auth, records, analytics, users


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(Location).count() == 0:
            locs = [
                Location(name="Пик", code="pik"),
                Location(name="Прометей", code="prometey"),
                Location(name="Июнь", code="iyun"),
            ]
            db.add_all(locs)
            db.commit()

            initial_users = [
                User(
                    username="master",
                    full_name="Руководитель",
                    password_hash=get_password_hash("1234"),
                    role="master",
                    location_id=None,
                    is_active=True,
                ),
                User(
                    username="alesha",
                    full_name="Алеша",
                    password_hash=get_password_hash("1234"),
                    role="operator",
                    location_id=None,
                    is_active=True,
                ),
                User(
                    username="serezha",
                    full_name="Сережа",
                    password_hash=get_password_hash("1234"),
                    role="operator",
                    location_id=None,
                    is_active=True,
                ),
            ]
            db.add_all(initial_users)
            db.commit()
    finally:
        db.close()

    yield


app = FastAPI(title="VR Club BI System", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(records.router)
app.include_router(analytics.router)
app.include_router(users.router)