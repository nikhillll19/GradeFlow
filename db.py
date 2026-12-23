import psycopg2
import os
from dotenv import load_dotenv
from psycopg2.extras import RealDictCursor

load_dotenv()

DB_HOST = os.getenv("DB_HOST")
DB_NAME = os.getenv("DB_NAME")
DB_USERNAME = os.getenv("DB_USER")
DB_PWD = os.getenv("DB_PASSWORD")
PORT_ID = os.getenv("DB_PORT", "5432")


def get_db():
    return psycopg2.connect(
        host=DB_HOST,
        database=DB_NAME,
        user=DB_USERNAME,
        password=DB_PWD,
        port=PORT_ID,
        cursor_factory=RealDictCursor,
        connect_timeout=5,
    )

