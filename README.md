
# 🎓 GradeFlow – Student Result Portal

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)

## 📌 Overview

GradeFlow is a full-stack student result portal designed to simplify academic result publishing and tracking for Class 10 students.

The application provides secure authentication, role-based authorization, CRUD operations, server-side pagination and a responsive user interface. Administrators can register students and manage academic results, while students can securely access their individual marksheets.

## 🚀 Features

### Admin Portal

- Secure admin login
- Student account registration
- Create, view, update and delete student results
- View paginated student records
- Search by student name or roll number
- Filter results by PASS or FAIL

### Student Portal

- Secure student login
- View individual academic results
- Subject-wise marks visualization
- Automatic total marks and percentage calculation
- PASS/FAIL status
- Printable marksheet
- Read-only access to academic results

### Authentication & Security

- JWT-based authentication
- Role-Based Access Control (RBAC)
- Argon2 password hashing
- Token expiration and verification
- Protected REST API endpoints
- Pydantic request validation
- Environment-based credential configuration
- Parameterized SQL queries

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, JavaScript, HTML5, CSS3 |
| Backend | Python, FastAPI, Uvicorn |
| Database | PostgreSQL, Psycopg2 |
| Authentication | PyJWT, Argon2, Pwdlib |
| Validation | Pydantic |
| API Testing | Swagger UI |
| Automated Testing | Unittest, HTTPX, Vitest |
| Version Control | Git, GitHub |

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[Admin] --> C[React Frontend]
    B[Student] --> C
    C --> D[FastAPI REST APIs]
    D --> E[JWT Authentication]
    E --> F[Role-Based Authorization]
    F --> G[Business Logic]
    G --> H[Psycopg2]
    H --> I[(PostgreSQL Database)]
```

## 📂 Project Structure

```text
GradeFlow/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── api/
│   │   ├── pages/
│   │   ├── tests/
│   │   ├── subjects.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── tests/
│   └── test_api.py
│
├── main.py
├── auth.py
├── db.py
├── schemas.py
├── create_admin.py
├── database.sql
├── requirements.txt
├── requirements-test.txt
├── .env.example
├── .gitignore
└── README.md
```

## 🔐 Role-Based Access Control

| Operation | Admin | Student |
|---|:---:|:---:|
| Login | ✅ | ✅ |
| Register students | ✅ | ❌ |
| View all results | ✅ | ❌ |
| View individual result | ✅ | Own result only |
| Create result | ✅ | ❌ |
| Update result | ✅ | ❌ |
| Delete result | ✅ | ❌ |

Authorization is enforced on the backend, preventing unauthorized users from modifying academic records through direct API requests.

## 📡 API Endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | `/` | Public |
| GET | `/db-status` | Public |
| POST | `/login` | Public |
| GET | `/users/me` | Authenticated |
| POST | `/students` | Admin |
| GET | `/students` | Admin |
| GET | `/students/{student_id}` | Admin |
| POST | `/results` | Admin |
| GET | `/results` | Admin |
| GET | `/results/me` | Student |
| PUT | `/results/{student_id}` | Admin |
| DELETE | `/results/{student_id}` | Admin |

### Pagination Example

```http
GET /results?page=1&limit=10
```

### Search and Filter Example

```http
GET /results?page=1&limit=10&search=student&status=PASS
```

Pagination is implemented at the database level using SQL `LIMIT` and `OFFSET`.

## ⚙️ Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/GradeFlow.git
cd GradeFlow
```

### 2. Create a Python virtual environment

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
```

### 3. Install backend dependencies

```bash
python -m pip install -r requirements.txt
```

### 4. Configure PostgreSQL

- Create a PostgreSQL database named `student_results_db`.
- Execute the provided `database.sql` file in the database.
- Skip database creation if the required database and tables already exist.

### 5. Configure environment variables

Create a `.env` file in the project root using `.env.example` as a reference.

```dotenv
DB_HOST=localhost
DB_NAME=student_results_db
DB_USER=postgres
DB_PASSWORD=your_database_password
DB_PORT=5432

SECRET_KEY=your_generated_secret_key
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

Generate a secure JWT secret key:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

Never commit confidential environment variables to GitHub.

### 6. Create an admin account

```bash
python create_admin.py
```

Enter the requested admin credentials.

### 7. Start the backend

```bash
python -m uvicorn main:app --reload
```

Backend: http://127.0.0.1:8000

Swagger API Documentation: http://127.0.0.1:8000/docs

### 8. Start the frontend

Open a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend: http://localhost:5173

## 🧪 Testing

The project includes automated backend integration tests and frontend workflow tests covering:

- Admin and student authentication
- JWT validation
- Role-based authorization
- Student registration
- CRUD operations
- Input validation
- Database persistence across connections
- Pagination, searching and filtering

### Frontend Testing

```bash
cd frontend
npm test
npm run lint
npm run build
```

### Validation Results

| Test | Result |
|---|---|
| Backend integration tests | 7/7 Passed |
| Frontend workflow tests | 3/3 Passed |
| ESLint | Passed |
| Production build | Passed |

## 🎯 Future Enhancements

- Cloud deployment
- Docker containerization
- Downloadable PDF marksheets
- Academic performance analytics
- Email notifications
- CI/CD pipeline integration

## 👨‍💻 Author

**Nikhil Kasaralu**

B.E. Information Technology  
Savitribai Phule Pune University

Aspiring Python & AI/ML Developer

---

⭐ If you find this project useful, consider giving it a star!
