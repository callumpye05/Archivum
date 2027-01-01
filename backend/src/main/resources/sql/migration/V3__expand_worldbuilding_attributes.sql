ALTER TABLE worlds ADD COLUMN world_genre VARCHAR(100) NULL;
ALTER TABLE worlds ADD COLUMN world_era VARCHAR(150) NULL;
ALTER TABLE worlds ADD COLUMN world_history TEXT NULL;
ALTER TABLE worlds ADD COLUMN world_notes TEXT NULL;

ALTER TABLE characters ADD COLUMN character_alias VARCHAR(100) NULL;
ALTER TABLE characters ADD COLUMN character_gender VARCHAR(100) NULL;
ALTER TABLE characters ADD COLUMN character_occupation VARCHAR(150) NULL;
ALTER TABLE characters ADD COLUMN character_appearance TEXT NULL;
ALTER TABLE characters ADD COLUMN character_personality TEXT NULL;
ALTER TABLE characters ADD COLUMN character_background TEXT NULL;
ALTER TABLE characters ADD COLUMN character_motivation TEXT NULL;

ALTER TABLE locations ADD COLUMN location_population BIGINT NULL;
ALTER TABLE locations ADD COLUMN location_climate VARCHAR(150) NULL;
ALTER TABLE locations ADD COLUMN location_history TEXT NULL;
ALTER TABLE locations ADD COLUMN location_atmosphere TEXT NULL;
