WITH ns8_visits AS (SELECT * FROM values('member String, at_local String, visit_id String, club String, kind String',
('A42', '2026-03-01 09:00:00', 'V01', 'north', 'yoga'),
('A42', '2026-03-09 19:00:00', 'V02', 'south', 'pool'),
('B07', '2026-03-12 08:00:00', 'V03', 'north', 'pool'),
('A42', '2026-03-15 18:30:00', 'V04', 'north', 'bike'),
('A42', '2026-03-29 17:00:00', 'V05', 'south', 'pool'),
('A42', '2026-03-29 17:00:00', 'V06', 'north', 'yoga'),
('L02', '2026-03-29 20:00:00', 'V07', 'south', 'yoga'),
('A42', '2026-04-01 00:00:00', 'V08', 'north', 'yoga'),
('B07', '2026-03-10 09:00:00', 'V09', 'south', 'pool'),
('B07', '2026-03-15 12:00:00', 'V10', 'south', 'bike'),
('D04', '2026-03-15 14:30:00', 'V11', 'south', 'pool'),
('D04', '2026-02-28 23:59:59', 'V12', 'north', 'bike')))

