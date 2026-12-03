-- Stage observations are evidence. Retry outcomes append new rows rather than replacing history.
CREATE FUNCTION reject_ingestion_stage_mutation() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'ingestion_stage is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ingestion_stage_append_only
    BEFORE UPDATE OR DELETE ON ingestion_stage
    FOR EACH ROW EXECUTE FUNCTION reject_ingestion_stage_mutation();
