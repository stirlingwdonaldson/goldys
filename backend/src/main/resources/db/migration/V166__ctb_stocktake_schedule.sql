ALTER TABLE scheduled_definition_observation DROP CONSTRAINT scheduled_definition_observation_schedule_check;
ALTER TABLE scheduled_definition_observation ADD CONSTRAINT scheduled_definition_observation_schedule_check
    CHECK (schedule IN ('CTB_PULL','CTB_STOCKTAKES','TANDA_PULL','CTB_SFTP'));
