import psycopg2
from getpass import getpass
from pydantic import ValidationError
from db import get_db
from auth import hash_password
from schemas import UserCreate


def create_admin():

    conn = None

    username = input("Enter admin username: ").strip()

    full_name = input("Enter admin full name: ").strip()

    password = getpass("Enter admin password: ")

    confirm_password = getpass("Confirm password: ")

    if password != confirm_password:

        print("Passwords do not match!")

        return

    # Validate admin details
    try:

        admin = UserCreate(
            username=username,
            password=password,
            full_name=full_name
        )

    except ValidationError:

        print("Invalid username, name or password.")

        return

    try:

        hashed_password = hash_password(
            admin.password
        )

        conn = get_db()

        with conn.cursor() as cursor:

            query = """
                INSERT INTO users (
                    username,
                    password_hash,
                    full_name,
                    role,
                    roll_number
                )
                VALUES (%s, %s, %s, %s, %s)
                RETURNING user_id;
            """

            cursor.execute(
                query,
                (
                    admin.username,
                    hashed_password,
                    admin.full_name,
                    "admin",
                    None
                )
            )

            new_admin = cursor.fetchone()

        conn.commit()

        print("Admin created successfully!")

        print("Admin ID:", new_admin["user_id"])

    except psycopg2.errors.UniqueViolation:

        if conn is not None:
            conn.rollback()

        print("Username already exists!")

    except psycopg2.Error as e:

        if conn is not None:
            conn.rollback()

        print("Database Error:", e)

    finally:

        if conn is not None:
            conn.close()


if __name__ == "__main__":

    create_admin()