-- Dedicated Samurai Duel leaderboard table (additive, idempotent; preserves historical dojo_scores)
CREATE TABLE IF NOT EXISTS duel_scores (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    player_name VARCHAR(40) NOT NULL,
    difficulty VARCHAR(16) NOT NULL,
    won BOOLEAN NOT NULL DEFAULT FALSE,
    rounds_won SMALLINT NOT NULL DEFAULT 0,
    rounds_lost SMALLINT NOT NULL DEFAULT 0,
    perfect_parries INTEGER NOT NULL DEFAULT 0,
    damage_dealt INTEGER NOT NULL DEFAULT 0,
    duration_ms INTEGER NOT NULL,
    score INTEGER NOT NULL,
    visitor_hash VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_duel_difficulty CHECK (difficulty IN ('easy', 'normal', 'hard')),
    CONSTRAINT chk_duel_score_nonneg CHECK (score >= 0),
    CONSTRAINT chk_duel_rounds CHECK (rounds_won BETWEEN 0 AND 2 AND rounds_lost BETWEEN 0 AND 2),
    CONSTRAINT chk_duel_parries_nonneg CHECK (perfect_parries >= 0),
    CONSTRAINT chk_duel_damage_nonneg CHECK (damage_dealt >= 0),
    CONSTRAINT chk_duel_duration_pos CHECK (duration_ms > 0)
);

CREATE INDEX IF NOT EXISTS idx_duel_scores_rank
    ON duel_scores (difficulty, score DESC, duration_ms ASC, created_at ASC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_duel_scores_visitor_diff
    ON duel_scores (visitor_hash, difficulty)
    WHERE visitor_hash IS NOT NULL;
