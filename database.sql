CREATE TABLE IF NOT EXISTS users (
    user_id SERIAL PRIMARY KEY,

    username VARCHAR(50) UNIQUE NOT NULL,

    password_hash TEXT NOT NULL,

    full_name VARCHAR(100) NOT NULL,

    role VARCHAR(10) NOT NULL
        DEFAULT 'student'
        CHECK (role IN ('admin', 'student')),

    roll_number VARCHAR(20) UNIQUE,

    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

    CHECK (
        (role = 'student' AND roll_number IS NOT NULL)
        OR
        (role = 'admin' AND roll_number IS NULL)
    )
);


CREATE TABLE IF NOT EXISTS results (
    result_id SERIAL PRIMARY KEY,

    student_id INTEGER UNIQUE NOT NULL
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    english INTEGER NOT NULL
        CHECK (english BETWEEN 0 AND 100),

    mathematics INTEGER NOT NULL
        CHECK (mathematics BETWEEN 0 AND 100),

    science INTEGER NOT NULL
        CHECK (science BETWEEN 0 AND 100),

    social_science INTEGER NOT NULL
        CHECK (social_science BETWEEN 0 AND 100),

    marathi INTEGER NOT NULL
        CHECK (marathi BETWEEN 0 AND 100),

    total_marks INTEGER GENERATED ALWAYS AS (
        english + mathematics + science
        + social_science + marathi
    ) STORED,

    percentage NUMERIC(5,2) GENERATED ALWAYS AS (
        (english + mathematics + science
        + social_science + marathi) / 5.0
    ) STORED,

    status VARCHAR(10) GENERATED ALWAYS AS (
        CASE
            WHEN english >= 35
                AND mathematics >= 35
                AND science >= 35
                AND social_science >= 35
                AND marathi >= 35
            THEN 'PASS'
            ELSE 'FAIL'
        END
    ) STORED,

    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);