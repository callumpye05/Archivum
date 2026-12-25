package com.cal.archivum.repository;

import com.cal.archivum.entity.CharacterRelationship;
import com.cal.archivum.entity.User;
import com.cal.archivum.entity.World;
import com.cal.archivum.entity.WorldCharacter;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;

import static com.cal.archivum.enums.RelationshipType.*;
import static org.junit.jupiter.api.Assertions.*;

// H2 verifies JPA mappings and derived queries only. MySQL DDL/cascades have separate tests.
@DataJpaTest(properties = {
        "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.sql.init.mode=never"
})
class CharacterRelationshipRepositoryTest {
    @Autowired private CharacterRelationshipRepository repository;
    @Autowired private EntityManager entityManager;
    private World world;
    private World otherWorld;
    private WorldCharacter from;
    private WorldCharacter to;
    private CharacterRelationship relationship;

    @BeforeEach
    void setUp() {
        User owner = new User();
        owner.setUserName("relationship-owner");
        owner.setEmail("relationship@example.com");
        owner.setUserHashedPassword("unused");
        entityManager.persist(owner);
        world = world("First", owner);
        otherWorld = world("Second", owner);
        from = character("Source", world);
        to = character("Target", world);
        relationship = relationship(world, from, to);
        relationship(otherWorld, character("Other source", otherWorld), character("Other target", otherWorld));
        entityManager.flush();
        entityManager.clear();
    }

    private World world(String name, User owner) {
        World result = new World();
        result.setWorldName(name);
        result.setOwner(owner);
        entityManager.persist(result);
        return result;
    }

    private WorldCharacter character(String name, World scope) {
        WorldCharacter result = new WorldCharacter();
        result.setCharacterName(name);
        result.setCharacterSpecies("Human");
        result.setAge(20);
        result.setWorld(scope);
        entityManager.persist(result);
        return result;
    }

    private CharacterRelationship relationship(World scope, WorldCharacter source, WorldCharacter target) {
        CharacterRelationship result = new CharacterRelationship();
        result.setWorld(scope);
        result.setFromCharacter(source);
        result.setToCharacter(target);
        result.setRelationshipType(SIBLING);
        return repository.saveAndFlush(result);
    }

    @Test
    void retrievesOnlyRelationshipInRequestedWorldAndPersistsDirectWorldAssociation() {
        CharacterRelationship found = repository.findByRelationshipIdAndWorld_WorldId(
                relationship.getRelationshipId(), world.getWorldId()).orElseThrow();
        assertEquals(world.getWorldId(), found.getWorld().getWorldId());
        assertTrue(repository.findByRelationshipIdAndWorld_WorldId(
                relationship.getRelationshipId(), otherWorld.getWorldId()).isEmpty());
        assertEquals(1, repository.findAllByWorld_WorldId(world.getWorldId()).size());
        assertEquals(relationship.getRelationshipId(),
                repository.findAllByWorld_WorldId(world.getWorldId()).getFirst().getRelationshipId());
    }

    @Test
    void duplicateQueryDistinguishesEndpointsAndTypes() {
        assertTrue(repository.existsByFromCharacterAndToCharacterAndRelationshipType(from, to, SIBLING));
        assertFalse(repository.existsByFromCharacterAndToCharacterAndRelationshipType(to, from, SIBLING));
        assertFalse(repository.existsByFromCharacterAndToCharacterAndRelationshipType(from, to, ENEMY));
    }

    @Test
    void returnsEmptyListForWorldWithoutRelationships() {
        assertTrue(repository.findAllByWorld_WorldId(-1L).isEmpty());
    }

    @Test
    void deletingRelationshipPreservesCharactersAndWorld() {
        repository.deleteById(relationship.getRelationshipId());
        repository.flush();
        assertNotNull(entityManager.find(WorldCharacter.class, from.getCharacterId()));
        assertNotNull(entityManager.find(WorldCharacter.class, to.getCharacterId()));
        assertNotNull(entityManager.find(World.class, world.getWorldId()));
    }
}
