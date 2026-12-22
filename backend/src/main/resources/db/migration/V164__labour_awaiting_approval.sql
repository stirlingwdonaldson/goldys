ALTER TABLE canonical_labour_entry ADD COLUMN awaiting_approval boolean NOT NULL DEFAULT false;
ALTER TABLE resolved_labour_day ADD COLUMN unapproved_shift_count integer NOT NULL DEFAULT 0;
