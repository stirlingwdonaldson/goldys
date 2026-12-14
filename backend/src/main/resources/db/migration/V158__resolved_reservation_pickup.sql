CREATE TABLE resolved_reservation_pickup (
    trading_date date NOT NULL,
    lead_days smallint NOT NULL CHECK (lead_days BETWEEN 0 AND 60),
    booked_covers bigint NOT NULL,
    PRIMARY KEY (trading_date, lead_days)
);
