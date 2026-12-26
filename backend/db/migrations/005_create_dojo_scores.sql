-- Dojo "The Nine Trials" leaderboard table (additive, idempotent)
CREATE TABLE IF NOT EXISTS dojo_scores (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    trial_id VARCHAR(32) NOT NULL,
    player_name VARCHAR(40) NOT NULL,
    score INTEGER NOT NULL,
    duration_ms INTEGER NOT NULL,
    visitor_hash VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_dojo_trial_id CHECK (
        trial_id IN (
            'ember-strike',
            'perfect-parry',
            'falling-leaves',
            'shadow-dodge',
            'silent-focus',
            'blade-memory',
            'wind-runner',
            'precision-cut',
            'final-trial'
        )
    ),
    CONSTRAINT chk_dojo_score_nonneg CHECK (score >= 0),
    CONSTRAINT chk_dojo_duration_pos CHECK (duration_ms > 0)
);

CREATE INDEX IF NOT EXISTS idx_dojo_scores_trial_rank
    ON dojo_scores (trial_id, score DESC, duration_ms ASC, created_at ASC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_dojo_scores_visitor_trial
    ON dojo_scores (visitor_hash, trial_id)
    WHERE visitor_hash IS NOT NULL;
