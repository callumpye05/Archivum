package com.cal.archivum.repository;

import com.cal.archivum.enums.LocationType;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

import static org.junit.jupiter.api.Assertions.*;

@Testcontainers(disabledWithoutDocker = true)
class CharacterRelationshipMySqlTest {
    @Container
    static MySQLContainer mysql = new MySQLContainer("mysql:8.4");

    @BeforeAll
    static void migrate() throws SQLException {
        var config = Flyway.configure().dataSource(mysql.getJdbcUrl(), mysql.getUsername(), mysql.getPassword())
                .locations("classpath:sql/migration");
        Flyway flyway = config.target("2").load();
        assertEquals(2, flyway.migrate().migrationsExecuted);
        assertEquals("2", flyway.info().current().getVersion().getVersion());
        seedRecords();
        execute("INSERT INTO locations (location_name, location_type, world_id) VALUES ('Old town', 'CITY', 1)");
        insert("1", "10", "11", "'PARENT'");

        flyway = config.target("latest").load();
        assertEquals(1, flyway.migrate().migrationsExecuted);
        assertEquals("3", flyway.info().current().getVersion().getVersion());
        assertEquals(0, flyway.migrate().migrationsExecuted);
        assertEquals(1, count("SELECT COUNT(*) FROM worlds WHERE world_name = 'First' AND world_history IS NULL"));
        assertEquals(3, count("SELECT COUNT(*) FROM characters WHERE character_alias IS NULL"));
        assertEquals(1, count("SELECT COUNT(*) FROM locations WHERE location_type = 'CITY' AND location_population IS NULL"));
        assertEquals(1, count("SELECT COUNT(*) FROM character_relationships WHERE relationship_type = 'PARENT'"));
    }

    @BeforeEach
    void seed() throws SQLException {
        seedRecords();
    }

    private static void seedRecords() throws SQLException {
        // Only the disposable test container is changed; parent fixtures exercise the relationship constraints.
        execute("DELETE FROM character_relationships");
        execute("DELETE FROM characters");
        execute("DELETE FROM locations");
        execute("DELETE FROM worlds");
        execute("DELETE FROM users");
        execute("INSERT INTO users (user_id, email, user_name, password_hash, created_at) "
                + "VALUES (1, 'relationship@example.com', 'relationship-owner', 'unused', CURRENT_TIMESTAMP)");
        execute("INSERT INTO worlds (world_id, world_name, user_id) VALUES (1, 'First', 1), (2, 'Second', 1)");
        execute("INSERT INTO characters (character_id, character_name, character_species, character_age, world_id) "
                + "VALUES (10, 'Source', 'Human', 20, 1), (11, 'Target', 'Human', 20, 1), (12, 'Third', 'Human', 20, 1)");
    }

    private static Connection connection() throws SQLException {
        return DriverManager.getConnection(mysql.getJdbcUrl(), mysql.getUsername(), mysql.getPassword());
    }

    private static void execute(String sql) throws SQLException {
        try (Connection connection = connection(); var statement = connection.createStatement()) {
            statement.execute(sql);
        }
    }

    private static long count(String sql) throws SQLException {
        try (Connection connection = connection(); var statement = connection.createStatement();
             var result = statement.executeQuery(sql)) {
            assertTrue(result.next());
            return result.getLong(1);
        }
    }

    private static void insert(String world, String from, String to, String type) throws SQLException {
        execute("INSERT INTO character_relationships (world_id, from_character_id, to_character_id, relationship_type) "
                + "VALUES (" + world + ", " + from + ", " + to + ", " + type + ")");
    }

    @Test
    void expandedAttributesSupportLongTextBigintAndEveryLocationType() throws SQLException {
        execute("UPDATE worlds SET world_history = REPEAT('w', 3000) WHERE world_id = 1");
        execute("UPDATE characters SET character_background = REPEAT('c', 2000) WHERE character_id = 10");
        assertEquals(3000, count("SELECT CHAR_LENGTH(world_history) FROM worlds WHERE world_id = 1"));
        assertEquals(2000, count("SELECT CHAR_LENGTH(character_background) FROM characters WHERE character_id = 10"));
        for (LocationType type : LocationType.values()) {
            execute("INSERT INTO locations (location_name, location_type, world_id, location_population, location_history) "
                    + "VALUES ('Place', '" + type + "', 1, 5000000000, REPEAT('l', 2000))");
        }
        assertEquals(LocationType.values().length, count("SELECT COUNT(DISTINCT location_type) FROM locations "
                + "WHERE location_population = 5000000000 AND CHAR_LENGTH(location_history) = 2000"));
    }

    @Test
    void worldAssociationIsRequiredAndReferencesWorlds() throws SQLException {
        insert("1", "10", "11", "'PARENT'");
        assertEquals(1, count("SELECT world_id FROM character_relationships"));
        assertThrows(SQLException.class, () -> insert("NULL", "10", "12", "'PARENT'"));
        assertThrows(SQLException.class, () -> insert("999", "10", "12", "'PARENT'"));
    }

    @Test
    void endpointsAndTypeAreMandatoryAndCharactersMustExist() {
        assertThrows(SQLException.class, () -> insert("1", "NULL", "11", "'PARENT'"));
        assertThrows(SQLException.class, () -> insert("1", "10", "NULL", "'PARENT'"));
        assertThrows(SQLException.class, () -> insert("1", "10", "11", "NULL"));
        assertThrows(SQLException.class, () -> insert("1", "999", "11", "'PARENT'"));
        assertThrows(SQLException.class, () -> insert("1", "10", "999", "'PARENT'"));
    }



    @ParameterizedTest
    @ValueSource(strings = {"SIBLING", "PARTNER"})
    void symmetricTypesRejectIdenticalDuplicatesButAllowReverse(String type) throws SQLException {
        insert("1", "10", "11", "'" + type + "'");
        SQLException duplicate=assertThrows(SQLException.class, () ->insert("1", "10", "11", "'" + type + "'"));
        assertEquals(1062, duplicate.getErrorCode());
        insert("1", "11", "10", "'" + type + "'");
        assertEquals(2, count("SELECT COUNT(*) FROM character_relationships"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"PARENT", "CHILD", "ENEMY", "RIVAL"})
    void directedTypesAllowReverseButRejectIdenticalDuplicate(String type) throws SQLException {
        insert("1", "10", "11", "'" + type + "'");
        insert("1", "11", "10", "'" + type + "'");
        SQLException duplicate = assertThrows(SQLException.class, () -> insert("1", "10", "11", "'" + type + "'"));
        assertEquals(1062, duplicate.getErrorCode());
        insert("1", "10", "11", "'SIBLING'");
        assertEquals(3, count("SELECT COUNT(*) FROM character_relationships"));
    }

    @ParameterizedTest
    @ValueSource(ints = {10, 11})
    void deletingEitherEndpointCascadesOnlyItsRelationships(int characterId) throws SQLException {
        insert("1", "10", "11", "'SIBLING'");
        insert("1", "11", "10", "'PARENT'");
        String survivor = characterId == 10 ? "11" : "10";
        insert("1", survivor, "12", "'ENEMY'");
        execute("DELETE FROM characters WHERE character_id = " + characterId);
        assertEquals(1, count("SELECT COUNT(*) FROM character_relationships"));
        assertEquals(2, count("SELECT COUNT(*) FROM characters"));
        assertEquals(2, count("SELECT COUNT(*) FROM worlds"));
    }

    @Test
    void deletingRelationshipDoesNotDeleteEndpoints() throws SQLException {
        insert("1", "10", "11", "'PARENT'");
        execute("DELETE FROM character_relationships");
        assertEquals(3, count("SELECT COUNT(*) FROM characters"));
        assertEquals(2, count("SELECT COUNT(*) FROM worlds"));
    }
}
