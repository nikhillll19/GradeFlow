from fastapi import FastAPI, HTTPException, Depends, Query, Path, Response, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from schemas import StudentCreate, ResultCreate, ResultUpdate
from auth import hash_password
from db import get_db
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from auth import verify_password, create_access_token, verify_token
import os
import psycopg2
from typing import Literal, Annotated
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="Student Result Portal", description="Student Result Portal - Class 10th"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")


@app.middleware("http")
async def prevent_private_data_caching(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith(("/login", "/users", "/students", "/results")):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(RequestValidationError)
def validation_error(request: Request, exc: RequestValidationError):
    # Return field names and messages, never raw passwords or submitted values.
    errors = [
        {"loc": error["loc"], "msg": error["msg"], "type": error["type"]}
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": errors})


@app.exception_handler(psycopg2.OperationalError)
def database_unavailable(request: Request, exc: psycopg2.OperationalError):
    # Do not expose connection details to clients.
    return JSONResponse(status_code=503, content={"detail": "Database unavailable"})


@app.exception_handler(psycopg2.Error)
def database_error(request: Request, exc: psycopg2.Error):
    return JSONResponse(status_code=500, content={"detail": "Database operation failed"})


def get_current_user(token: str = Depends(oauth2_scheme)):

    user_id = verify_token(token)

    if user_id is None:

        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    conn = get_db()
    cursor = conn.cursor()

    try:

        query = """
            SELECT user_id, username, full_name, role, roll_number
            FROM users
            WHERE user_id = %s
        """

        cursor.execute(query, (user_id,))

        user = cursor.fetchone()

        if user is None:

            raise HTTPException(
                status_code=401,
                detail="User not found",
                headers={"WWW-Authenticate": "Bearer"},
            )

        return user

    finally:

        cursor.close()
        conn.close()


def require_admin(user=Depends(get_current_user)):

    if user["role"] != "admin":

        raise HTTPException(status_code=403, detail="Only admin can access this API")

    return user


def require_student(user=Depends(get_current_user)):

    if user["role"] != "student":

        raise HTTPException(status_code=403, detail="Only students can access this API")

    return user


@app.get("/")
def home():
    return {"message": "Welcome to the Student Result System"}


@app.get("/db-status")
def get_db_status():

    conn = None

    try:
        conn = get_db()

        with conn.cursor() as cursor:
            cursor.execute("SELECT 1;")
            cursor.fetchone()

        return {"status": "success", "message": "Database Connection Successful!"}

    except psycopg2.Error:

        raise HTTPException(status_code=503, detail="Database Connection Failed...")

    finally:
        if conn is not None:
            conn.close()


@app.post("/students", status_code=201)
def register_student(student: StudentCreate, admin=Depends(require_admin)):

    hashed_password = hash_password(student.password)

    conn = get_db()
    cursor = conn.cursor()

    try:

        query = """
            INSERT INTO users
            (username, password_hash, full_name, role, roll_number)
            VALUES (%s, %s, %s, %s, %s)
            RETURNING user_id, username, full_name, roll_number
        """

        cursor.execute(
            query,
            (
                student.username,
                hashed_password,
                student.full_name,
                "student",
                student.roll_number,
            ),
        )

        new_student = cursor.fetchone()
        conn.commit()

        return {"message": "Student registered successfully", **new_student}

    except psycopg2.errors.UniqueViolation:

        conn.rollback()

        raise HTTPException(
            status_code=409, detail="Username or roll number already exists"
        )

    finally:

        cursor.close()
        conn.close()


@app.get("/students")
def get_students(admin=Depends(require_admin)):

    conn = get_db()
    cursor = conn.cursor()

    try:

        query = """
            SELECT user_id, username, full_name, roll_number
            FROM users
            WHERE role = 'student'
            ORDER BY user_id
        """

        cursor.execute(query)

        students = cursor.fetchall()

        return students

    finally:

        cursor.close()
        conn.close()


@app.post("/login")
def login(response: Response, form_data: OAuth2PasswordRequestForm = Depends()):
    response.headers["Cache-Control"] = "no-store"

    conn = get_db()
    cursor = conn.cursor()

    try:

        query = """
            SELECT user_id, username, password_hash, role
            FROM users
            WHERE username = %s
        """

        cursor.execute(query, (form_data.username,))

        user = cursor.fetchone()

        if user is None:

            raise HTTPException(
                status_code=401,
                detail="Invalid username or password",
                headers={"WWW-Authenticate": "Bearer"}
            )

        if not verify_password(
            form_data.password,
            user["password_hash"]
        ):

            raise HTTPException(
                status_code=401,
                detail="Invalid username or password",
                headers={"WWW-Authenticate": "Bearer"}
            )

        token = create_access_token(
            user["user_id"],
            user["role"]
        )

        return {
            "access_token": token,
            "token_type": "bearer"
        }

    finally:

        cursor.close()
        conn.close()


@app.get("/users/me")
def get_profile(user=Depends(get_current_user)):

    return user

# Create student result
@app.post("/results", status_code=201)
def create_result(
    result: ResultCreate,
    admin = Depends(require_admin)
):

    conn = get_db()
    cursor = conn.cursor()

    try:

        # Check whether student exists
        cursor.execute("""
            SELECT user_id FROM users
            WHERE user_id = %s AND role = 'student'
        """, (result.student_id,))

        student = cursor.fetchone()

        if student is None:
            raise HTTPException(
                status_code=404,
                detail="Student not found"
            )

        # Insert student result
        query = """
            INSERT INTO results
            (student_id, english, mathematics,
             science, social_science, marathi)
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING *
        """

        cursor.execute(query, (
            result.student_id,
            result.english,
            result.mathematics,
            result.science,
            result.social_science,
            result.marathi
        ))

        new_result = cursor.fetchone()

        conn.commit()

        return new_result

    except psycopg2.errors.UniqueViolation:

        conn.rollback()

        raise HTTPException(
            status_code=409,
            detail="Result already exists for this student"
        )

    finally:

        cursor.close()
        conn.close()


# View results with pagination, searching and filtering
@app.get("/results")
def get_all_results(
    page: int = Query(default=1, ge=1, le=2147483647),
    limit: int = Query(default=5, ge=1, le=100),
    search: str = Query(default="", max_length=100),
    status: Literal["PASS", "FAIL"] | None = None,
    admin = Depends(require_admin)
):

    search = search.strip()
    offset = (page - 1) * limit

    conn = get_db()
    cursor = conn.cursor()

    try:

        # Count and list use the same database snapshot.
        cursor.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")

        # Common SQL query
        base_query = """
            FROM results
            JOIN users
            ON results.student_id = users.user_id
            WHERE users.role = 'student'
        """

        params = []

        # Search by name or roll number
        if search:

            base_query += """
                AND (
                    users.full_name ILIKE %s
                    OR users.roll_number ILIKE %s
                )
            """

            params.extend([
                f"%{search}%",
                f"%{search}%"
            ])

        # Filter by PASS or FAIL
        if status:

            base_query += " AND results.status = %s"

            params.append(status)

        # Count total matching records
        count_query = "SELECT COUNT(*) AS total " + base_query

        cursor.execute(count_query, params)

        total_records = cursor.fetchone()["total"]

        # Retrieve paginated results
        query = """
            SELECT users.full_name,
                   users.roll_number,
                   results.*
        """ + base_query + """
            ORDER BY results.result_id
            LIMIT %s OFFSET %s
        """

        cursor.execute(query, params + [limit, offset])

        results = cursor.fetchall()

        # Calculate total pages
        total_pages = (total_records + limit - 1) // limit

        return {
            "page": page,
            "limit": limit,
            "total_records": total_records,
            "total_pages": total_pages,
            "results": results
        }

    finally:

        cursor.close()
        conn.close()

# Student views own result
@app.get("/results/me")
def get_my_result(student = Depends(require_student)):

    conn = get_db()
    cursor = conn.cursor()

    try:

        query = """
            SELECT users.full_name,
                   users.roll_number,
                   results.*
            FROM results
            JOIN users
            ON results.student_id = users.user_id
            WHERE results.student_id = %s AND users.role = 'student'
        """

        cursor.execute(query, (student["user_id"],))

        result = cursor.fetchone()

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Result not found"
            )

        return result

    finally:

        cursor.close()
        conn.close()


#Admin view a specific student result
@app.get("/students/{student_id}") 
def get_student_result(
    student_id: Annotated[int, Path(gt=0, le=2147483647)],
    admin = Depends(require_admin)
):

    conn = get_db()
    cursor = conn.cursor()

    try :
        
        query = """
                SELECT users.full_name,
                    users.roll_number,
                    results.*
                FROM results
                JOIN users
                ON results.student_id = users.user_id
                WHERE results.student_id = %s AND users.role = 'student'
            """
        
        cursor.execute(query, (student_id,))
        result = cursor.fetchone()

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Result not Found..."
            )
        
        return result

    finally :
        cursor.close()
        conn.close()

#Update student result 
@app.put("/results/{student_id}")
def update_result(
    student_id: Annotated[int, Path(gt=0, le=2147483647)],
    result : ResultUpdate,
    admin = Depends(require_admin)
):

    conn = get_db()
    cursor = conn.cursor()

    try :

        query = """
        UPDATE results
        SET english = %s,
            mathematics = %s,
            science = %s,
            social_science = %s,
            marathi = %s,
            updated_at = CURRENT_TIMESTAMP
        WHERE student_id = %s
        RETURNING *
        """

        cursor.execute(query, (
            result.english,
            result.mathematics,
            result.science,
            result.social_science,
            result.marathi,
            student_id
        ))

        updated_result = cursor.fetchone()

        if updated_result is None:
            raise HTTPException(
                status_code=404,
                detail="Result not found"
            )

        conn.commit()

        return updated_result

    finally :
        cursor.close()
        conn.close()

# Delete student result
@app.delete("/results/{student_id}")
def delete_result(
    student_id: Annotated[int, Path(gt=0, le=2147483647)],
    admin = Depends(require_admin)
):

    conn = get_db()
    cursor = conn.cursor()

    try :

        query = """
            DELETE FROM results
            WHERE student_id = %s
            RETURNING result_id
        """

        cursor.execute(query, (student_id,))

        deleted_result = cursor.fetchone()

        if deleted_result is None :
            raise HTTPException(
                status_code=404,
                detail="Result not Found..."
            )

        conn.commit()

        return {
            "message" : "Result Deleted Successfully"
        }


    finally :
        cursor.close()
        conn.close()
