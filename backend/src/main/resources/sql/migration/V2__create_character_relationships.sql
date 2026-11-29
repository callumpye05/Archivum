CREATE TABLE character_relationships (
    relationship_id BIGINT NOT NULL AUTO_INCREMENT,
    world_id BIGINT NOT NULL,
    from_character_id BIGINT NOT NULL,
    to_character_id BIGINT NOT NULL,
    relationship_type VARCHAR(50) NOT NULL,

    PRIMARY KEY (relationship_id),
    FOREIGN KEY (world_id) REFERENCES worlds(world_id),
    FOREIGN KEY (from_character_id) REFERENCES characters(character_id) ON DELETE CASCADE,
    FOREIGN KEY (to_character_id) REFERENCES characters(character_id) ON DELETE CASCADE,
    CONSTRAINT uq_character_relationship UNIQUE (from_character_id, to_character_id, relationship_type)
);