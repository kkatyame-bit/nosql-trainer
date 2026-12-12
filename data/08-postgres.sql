CREATE TABLE IF NOT EXISTS ns8_equipment (bike text PRIMARY KEY, station text NOT NULL);

CREATE TABLE IF NOT EXISTS ns8_rides (ride text PRIMARY KEY, bike text NOT NULL REFERENCES ns8_equipment(bike), member text NOT NULL, started timestamp NOT NULL, returned timestamp, CHECK(returned IS NULL OR returned >= started));

INSERT INTO ns8_equipment VALUES ('B7', 'north'),('B8', 'north'),('B9', 'south'),('B10', 'north') ON CONFLICT DO NOTHING;

INSERT INTO ns8_rides VALUES ('R1','B7','A42','2026-03-01 10:00','2026-03-01 11:00'),('R2','B7','B07','2026-03-02 10:00',NULL),('R3','B8','A42','2026-03-03 10:00','2026-03-03 11:00'),('R4','B9','D04','2026-03-04 10:00',NULL) ON CONFLICT DO NOTHING;
