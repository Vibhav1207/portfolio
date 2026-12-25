-- Dedicated experiences table (non-destructive, does not affect certificates or other tables)
CREATE TABLE IF NOT EXISTS experiences (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    role VARCHAR(150) NOT NULL,
    organization VARCHAR(150) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    start_date DATE NOT NULL,
    end_date DATE,
    location VARCHAR(150),
    experience_type VARCHAR(60) NOT NULL DEFAULT 'Internship',
    is_current BOOLEAN NOT NULL DEFAULT FALSE,
    proof_url TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_experience_dates CHECK (end_date IS NULL OR end_date >= start_date),
    CONSTRAINT chk_experience_current_end CHECK (NOT is_current OR end_date IS NULL)
);

CREATE INDEX IF NOT EXISTS idx_experiences_timeline
    ON experiences (is_current DESC, start_date DESC, display_order ASC, id DESC);
