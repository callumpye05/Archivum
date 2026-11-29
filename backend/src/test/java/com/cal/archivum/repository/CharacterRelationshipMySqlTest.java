package com.cal.archivum.repository;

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
    static void migrate() {
        Flyway flyway = Flyway.configure().dataSource(mysql.getJdbcUrl(), mysql.getUsername(), mysql.getPassword())
                .locations("classpath:sql/migration").load();
        assertEquals(2, flyway.migrate().migrationsExecuted);
        assertEquals("2", flyway.info().current().getVersion().getVersion());
        assertEquals(0, flyway.migrate().migrationsExecuted);
    }

    @BeforeEach
    void seed() throws SQLException {
        // Only the disposable test container is changed; parent fixtures exercise the relationship constraints.
        execute("DELETE FROM character_relationships");
        execute("DELETE FROM characters");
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

    @Test
    void selfRelationshipsAreRejectedOnInsertAndUpdate() throws SQLException {
        assertThrows(SQLException.class, () -> insert("1", "10", "10", "'PARENT'"));
        insert("1", "10", "11", "'PARENT'");
        assertThrows(SQLException.class, () -> execute("UPDATE character_relationships SET to_character_id = 10"));
        assertEquals(11, count("SELECT to_character_id FROM character_relationships"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"SIBLING", "PARTNER"})
    void symmetricDuplicatesAreRejectedWithoutServiceChecks(String type) throws SQLException {
        insert("1", "10", "11", "'" + type + "'");
        SQLException identical = assertThrows(SQLException.class, () -> insert("1", "10", "11", "'" + type + "'"));
        assertEquals(1062, identical.getErrorCode());
        SQLException reverse = assertThrows(SQLException.class, () -> insert("1", "11", "10", "'" + type + "'"));
        assertEquals(1062, reverse.getErrorCode());
        insert("1", "11", "10", "'ENEMY'");
        assertThrows(SQLException.class, () -> execute("UPDATE character_relationships SET relationship_type = '"
                + type + "' WHERE relationship_type = 'ENEMY'"));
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
