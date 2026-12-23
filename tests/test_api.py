"""Integration tests with real PostgreSQL and actual JWT login.

Set TEST_DATABASE_URL to an explicitly dedicated test database before running.
Only a randomly named schema created by this test suite is modified/dropped.
"""
import os
import secrets
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

import jwt
import psycopg2
from psycopg2 import sql
from psycopg2.extras import RealDictCursor
from fastapi.testclient import TestClient

# Tests use an isolated JWT key, never the project's existing secret.
os.environ["SECRET_KEY"] = secrets.token_hex(32)
os.environ["ALGORITHM"] = "HS256"
os.environ["ACCESS_TOKEN_EXPIRE_MINUTES"] = "30"

from auth import hash_password, SECRET_KEY, create_access_token
from main import app

URL = os.environ.get("TEST_DATABASE_URL")
PASSWORD = "TestPassword_123!"
MARKS = {
    "english": 80, "mathematics": 90, "science": 70,
    "social_science": 60, "marathi": 50,
}
SCHEMA = Path(__file__).resolve().parents[1] / "database.sql"


@unittest.skipUnless(URL, "Set TEST_DATABASE_URL to a dedicated PostgreSQL test database")
class ResultSystemTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.schema = "gradeflow_test_" + secrets.token_hex(8)

        def drop_schema():
            with psycopg2.connect(URL) as connection:
                with connection.cursor() as cursor:
                    cursor.execute(sql.SQL("DROP SCHEMA IF EXISTS {} CASCADE").format(sql.Identifier(cls.schema)))

        cls.addClassCleanup(drop_schema)
        with psycopg2.connect(URL) as connection:
            with connection.cursor() as cursor:
                cursor.execute(sql.SQL("CREATE SCHEMA {}").format(sql.Identifier(cls.schema)))

        def test_connection():
            # Each API connection uses only this temporary schema.
            return psycopg2.connect(URL, options=f"-c search_path={cls.schema}", cursor_factory=RealDictCursor)

        cls.connect = staticmethod(test_connection)
        with cls.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute(SCHEMA.read_text(encoding="utf-8"))
                cursor.execute(
                    """INSERT INTO users (username, password_hash, full_name, role)
                       VALUES (%s, %s, %s, 'admin') RETURNING user_id""",
                    ("test_admin", hash_password(PASSWORD), "Test Admin"),
                )
                cls.admin_id = cursor.fetchone()["user_id"]

        db_patch = patch("main.get_db", side_effect=test_connection)
        db_patch.start()
        cls.addClassCleanup(db_patch.stop)
        cls.client = TestClient(app)
        cls.addClassCleanup(cls.client.close)

        cls.admin = cls.login("test_admin")
        cls.student_ids = []
        for index in range(1, 5):
            res = cls.client.post("/students", headers=cls.admin, json={
                "username": f"student{index}", "full_name": f"Student {index}",
                "roll_number": f"10{index}", "password": PASSWORD,
            })
            assert res.status_code == 201, res.text
            cls.student_ids.append(res.json()["user_id"])
        cls.student = cls.login("student1")
        cls.other = cls.login("student2")

    @classmethod
    def login(cls, username):
        result = cls.client.post("/login", data={"username": username, "password": PASSWORD})
        assert result.status_code == 200, result.text
        assert result.json()["token_type"] == "bearer"
        return {"Authorization": "Bearer " + result.json()["access_token"]}

    def setUp(self):
        # Reset ONLY the results in this test's own schema.
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("TRUNCATE results RESTART IDENTITY")

    def create(self, student_id, marks=None):
        result = self.client.post("/results", headers=self.admin,
                                  json={"student_id": student_id, **(MARKS if marks is None else marks)})
        self.assertEqual(result.status_code, 201, result.text)
        return result.json()

    def test_database_and_login(self):
        self.assertEqual(self.client.get("/db-status").status_code, 200)
        for headers, role in [(self.admin, "admin"), (self.student, "student")]:
            response = self.client.get("/users/me", headers=headers)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["role"], role)
            self.assertNotIn("password_hash", response.json())
            self.assertEqual(response.headers["cache-control"], "no-store")
        for username in ["student1", "unknown"]:
            self.assertEqual(self.client.post("/login", data={
                "username": username, "password": "incorrect"
            }).status_code, 401)
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT password_hash FROM users WHERE username = %s", ("student1",))
                hashed = cursor.fetchone()["password_hash"]
                self.assertTrue(hashed.startswith("$argon2"))
                self.assertNotEqual(hashed, PASSWORD)

    def test_jwt_authentication(self):
        expired = jwt.encode({"sub": str(self.student_ids[0]), "exp": datetime.now(timezone.utc) - timedelta(minutes=1)}, SECRET_KEY, algorithm="HS256")
        forged = jwt.encode({"sub": str(self.admin_id), "exp": datetime.now(timezone.utc) + timedelta(minutes=10)}, "incorrect-signing-key-0123456789abc", algorithm="HS256")
        nonexistent = create_access_token(2147483647, "admin")
        for headers in [{}, {"Authorization": "Bearer invalid"}, {"Authorization": f"Bearer {expired}"},
                        {"Authorization": f"Bearer {forged}"}, {"Authorization": f"Bearer {nonexistent}"}]:
            self.assertEqual(self.client.get("/users/me", headers=headers).status_code, 401)
            self.assertEqual(self.client.get("/results", headers=headers).status_code, 401)

    def test_student_permissions_and_privacy(self):
        own, other = self.student_ids[:2]
        self.create(own)
        self.create(other, {**MARKS, "english": 20})
        self.assertEqual(self.client.get("/results/me", headers=self.student).json()["student_id"], own)
        self.assertEqual(self.client.get("/results/me", headers=self.other).json()["student_id"], other)
        # Extra query parameter cannot select another student's result.
        self.assertEqual(self.client.get(f"/results/me?student_id={other}", headers=self.student).json()["student_id"], own)
        for method, path, body in [
            ("GET", "/results", None), ("GET", "/students", None),
            ("GET", f"/students/{other}", None), ("GET", f"/students/{own}", None),
            ("POST", "/results", {"student_id": own, **MARKS}),
            ("PUT", f"/results/{own}", MARKS), ("PUT", f"/results/{other}", MARKS),
            ("DELETE", f"/results/{own}", None), ("DELETE", f"/results/{other}", None),
            ("POST", "/students", {"username": "blocked", "full_name": "Blocked Name",
                                   "roll_number": "999", "password": PASSWORD}),
        ]:
            with self.subTest(method=method, path=path):
                self.assertEqual(self.client.request(method, path, headers=self.student, json=body).status_code, 403)
        # Even a correctly signed token with an incorrect role claim cannot elevate
        # a student because authorization reads the role from PostgreSQL.
        wrong_role = {"Authorization": "Bearer " + create_access_token(own, "admin")}
        self.assertEqual(self.client.get("/results", headers=wrong_role).status_code, 403)
        self.assertEqual(self.client.get("/results/me", headers=self.admin).status_code, 403)

    def test_admin_crud_and_calculations(self):
        student_id = self.student_ids[0]
        original = self.create(student_id)
        self.assertEqual(original["total_marks"], 350)
        self.assertEqual(float(original["percentage"]), 70)
        self.assertEqual(original["status"], "PASS")
        self.assertEqual(self.client.get(f"/students/{student_id}", headers=self.admin).status_code, 200)
        # Verify a committed record is readable by a completely separate connection.
        with self.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT total_marks FROM results WHERE student_id = %s", (student_id,))
                self.assertEqual(cursor.fetchone()["total_marks"], 350)
        changed = self.client.put(f"/results/{student_id}", headers=self.admin, json={**MARKS, "marathi": 34})
        self.assertEqual(changed.status_code, 200, changed.text)
        self.assertEqual(changed.json()["total_marks"], 334)
        self.assertAlmostEqual(float(changed.json()["percentage"]), 66.8)
        self.assertEqual(changed.json()["status"], "FAIL")
        self.assertEqual(self.client.get("/results/me", headers=self.student).json()["marathi"], 34)
        self.assertEqual(self.client.delete(f"/results/{student_id}", headers=self.admin).status_code, 200)
        self.assertEqual(self.client.get("/results/me", headers=self.student).status_code, 404)
        self.assertEqual(self.client.delete(f"/results/{student_id}", headers=self.admin).status_code, 404)
        self.assertEqual(self.client.put(f"/results/{student_id}", headers=self.admin, json=MARKS).status_code, 404)

    def test_pagination_and_filters(self):
        for index, student_id in enumerate(self.student_ids):
            self.create(student_id, {**MARKS, "english": 20 if index == 1 else 80})
        first = self.client.get("/results?page=1&limit=2", headers=self.admin).json()
        second = self.client.get("/results?page=2&limit=2", headers=self.admin).json()
        self.assertEqual((first["total_records"], first["total_pages"]), (4, 2))
        ids = [r["result_id"] for r in first["results"] + second["results"]]
        self.assertEqual(ids, sorted(set(ids)))
        self.assertEqual(len(ids), 4)
        self.assertEqual(self.client.get("/results?page=3&limit=2", headers=self.admin).json()["results"], [])
        fail = self.client.get("/results?status=FAIL&search=102&limit=1", headers=self.admin).json()
        self.assertEqual((fail["total_records"], fail["total_pages"]), (1, 1))
        self.assertEqual(fail["results"][0]["student_id"], self.student_ids[1])
        self.assertEqual(self.client.get("/results?search=student", headers=self.admin).json()["total_records"], 4)
        self.assertEqual(self.client.get("/results?search=not-found", headers=self.admin).json()["total_pages"], 0)
        for query in ["page=0", "limit=0", "limit=101", "status=unknown"]:
            self.assertEqual(self.client.get(f"/results?{query}", headers=self.admin).status_code, 422)

    def test_validation_and_duplicate_records(self):
        student_id = self.student_ids[0]
        self.create(student_id)
        for invalid in [{**MARKS, "english": -1}, {**MARKS, "marathi": 101},
                        {**MARKS, "science": 2.5}, {**MARKS, "science": True},
                        {**MARKS, "science": "70"}, {**MARKS, "grade": "A"},
                        {k: v for k, v in MARKS.items() if k != "mathematics"}]:
            self.assertEqual(self.client.put(f"/results/{student_id}", headers=self.admin, json=invalid).status_code, 422)
        self.assertEqual(self.client.post("/results", headers=self.admin,
                         json={"student_id": student_id, **MARKS}).status_code, 409)
        self.assertEqual(self.client.post("/results", headers=self.admin,
                         json={"student_id": self.admin_id, **MARKS}).status_code, 404)
        self.assertEqual(self.client.post("/results", headers=self.admin,
                         json={"student_id": 999999, **MARKS}).status_code, 404)
        self.assertEqual(self.client.get("/results/me", headers=self.student).json()["english"], 80)

    def test_admin_student_registration(self):
        student_data = {"username": "student1", "full_name": "Duplicate", "roll_number": "101", "password": PASSWORD}
        self.assertEqual(self.client.post("/students", headers=self.admin, json=student_data).status_code, 409)
        self.assertEqual(self.client.post("/students", json=student_data).status_code, 401)
        self.assertEqual(self.client.post("/students", headers=self.admin,
                          json={**student_data, "role": "admin"}).status_code, 422)
        self.assertEqual(self.client.post("/students", headers=self.admin,
                          json={**student_data, "password": "short"}).status_code, 422)
        students = self.client.get("/students", headers=self.admin).json()
        self.assertEqual(len(students), 4)
        self.assertNotIn("password_hash", students[0])


if __name__ == "__main__":
    unittest.main()
