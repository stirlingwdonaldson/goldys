ALTER TABLE conversation_message ADD COLUMN provider text;
ALTER TABLE conversation_message ADD COLUMN model text;

CREATE TABLE venue_settings (
    id boolean PRIMARY KEY DEFAULT true CHECK (id),
    address text NOT NULL,
    hours jsonb NOT NULL,
    revision bigint NOT NULL DEFAULT 0,
    updated_at timestamp(6) with time zone NOT NULL DEFAULT now(),
    updated_by uuid REFERENCES user_account(id)
);

INSERT INTO venue_settings (address, hours) VALUES (
    '66 Goldys Street, Collingwood, VIC 3066',
    '[{"day":"MONDAY","opensAt":"15:00","closesAt":"01:30","closesNextDay":true,"closed":false},
      {"day":"TUESDAY","opensAt":"15:00","closesAt":"01:30","closesNextDay":true,"closed":false},
      {"day":"WEDNESDAY","opensAt":"15:00","closesAt":"01:30","closesNextDay":true,"closed":false},
      {"day":"THURSDAY","opensAt":"15:00","closesAt":"01:30","closesNextDay":true,"closed":false},
      {"day":"FRIDAY","opensAt":"12:00","closesAt":"01:30","closesNextDay":true,"closed":false},
      {"day":"SATURDAY","opensAt":"12:00","closesAt":"01:30","closesNextDay":true,"closed":false},
      {"day":"SUNDAY","opensAt":"12:00","closesAt":"23:00","closesNextDay":false,"closed":false}]'::jsonb
);

INSERT INTO permission(id, department, seniority, resource, can_read, can_write)
VALUES (gen_random_uuid(), 'ALL', 'OWNER', 'venue.settings', true, true);
