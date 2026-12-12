CREATE TABLE IF NOT EXISTS ns8.visits_by_member (member text, ym text, at_local text, visit_id text, club text, kind text, PRIMARY KEY ((member,ym),at_local,visit_id)) WITH CLUSTERING ORDER BY (at_local DESC, visit_id DESC);

INSERT INTO ns8.visits_by_member (member,ym,at_local,visit_id,club,kind) VALUES ('A42', '2026-03', '2026-03-01 09:00:00', 'V01', 'north', 'yoga');

INSERT INTO ns8.visits_by_member (member,ym,at_local,visit_id,club,kind) VALUES ('A42', '2026-03', '2026-03-09 19:00:00', 'V02', 'south', 'pool');

INSERT INTO ns8.visits_by_member (member,ym,at_local,visit_id,club,kind) VALUES ('B07', '2026-03', '2026-03-12 08:00:00', 'V03', 'north', 'pool');

INSERT INTO ns8.visits_by_member (member,ym,at_local,visit_id,club,kind) VALUES ('A42', '2026-03', '2026-03-15 18:30:00', 'V04', 'north', 'bike');

INSERT INTO ns8.visits_by_member (member,ym,at_local,visit_id,club,kind) VALUES ('A42', '2026-03', '2026-03-29 17:00:00', 'V05', 'south', 'pool');

INSERT INTO ns8.visits_by_member (member,ym,at_local,visit_id,club,kind) VALUES ('A42', '2026-03', '2026-03-29 17:00:00', 'V06', 'north', 'yoga');

INSERT INTO ns8.visits_by_member (member,ym,at_local,visit_id,club,kind) VALUES ('L02', '2026-03', '2026-03-29 20:00:00', 'V07', 'south', 'yoga');

INSERT INTO ns8.visits_by_member (member,ym,at_local,visit_id,club,kind) VALUES ('A42', '2026-04', '2026-04-01 00:00:00', 'V08', 'north', 'yoga');

INSERT INTO ns8.visits_by_member (member,ym,at_local,visit_id,club,kind) VALUES ('B07', '2026-03', '2026-03-10 09:00:00', 'V09', 'south', 'pool');

INSERT INTO ns8.visits_by_member (member,ym,at_local,visit_id,club,kind) VALUES ('B07', '2026-03', '2026-03-15 12:00:00', 'V10', 'south', 'bike');

INSERT INTO ns8.visits_by_member (member,ym,at_local,visit_id,club,kind) VALUES ('D04', '2026-03', '2026-03-15 14:30:00', 'V11', 'south', 'pool');

INSERT INTO ns8.visits_by_member (member,ym,at_local,visit_id,club,kind) VALUES ('D04', '2026-02', '2026-02-28 23:59:59', 'V12', 'north', 'bike');
