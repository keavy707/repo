from sqlmodel import create_engine, SQLModel, Session
from .models import User, Post, PostLikeLink # Assuming models.py is in the same directory

# Using SQLite for a simple setup. Replace with PostgreSQL/MySQL for production.
sqlite_file_name = "database.db"
sqlite_url = f"sqlite:///{sqlite_file_name}"

# The connect_args are needed only for SQLite
engine = create_engine(sqlite_url, echo=True, connect_args={"check_same_thread": False})

def create_db_and_tables():
    """Initializes the database and creates all tables defined in SQLModel."""
    SQLModel.metadata.create_all(engine)

def get_session():
    """Dependency to get a database session."""
    with Session(engine) as session:
        yield session