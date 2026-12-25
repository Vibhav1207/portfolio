-- Additive migration: add issue_date_precision for partial certificate dates
ALTER TABLE certificates
    ADD COLUMN IF NOT EXISTS issue_date_precision VARCHAR(10) NOT NULL DEFAULT 'day';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_certificate_date_precision'
          AND conrelid = 'certificates'::regclass
    ) THEN
        ALTER TABLE certificates
            ADD CONSTRAINT chk_certificate_date_precision
            CHECK (issue_date_precision IN ('day', 'month', 'year'));
    END IF;
END $$;
