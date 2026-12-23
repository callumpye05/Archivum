package com.cal.archivum.service;

import com.cal.archivum.dto.impl.CharacterRelationshipResponseDto;
import com.cal.archivum.dto.impl.CreateCharacterRelationshipDto;
import com.cal.archivum.dto.impl.UpdateCharacterRelationshipDto;
import com.cal.archivum.entity.CharacterRelationship;
import com.cal.archivum.entity.User;
import com.cal.archivum.entity.World;
import com.cal.archivum.entity.WorldCharacter;
import com.cal.archivum.enums.RelationshipType;
import com.cal.archivum.exception.*;
import com.cal.archivum.repository.CharacterRelationshipRepository;
import com.cal.archivum.repository.CharacterRepository;
import com.cal.archivum.repository.WorldRepository;
import com.cal.archivum.service.impl.CharacterRelationshipService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

import java.util.List;
import java.util.Optional;

import static com.cal.archivum.enums.RelationshipType.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CharacterRelationshipServiceTest {
    @Mock private CharacterRelationshipRepository repository;
    @Mock private WorldRepository worlds;
    @Mock private CharacterRepository characters;
    @Mock private IUserService users;
    private CharacterRelationshipService service;
    private User user;
    private World world;
    private WorldCharacter from;
    private WorldCharacter to;
    private CharacterRelationship relationship;

    @BeforeEach
    void setUp() {
        service = new CharacterRelationshipService(repository, users, worlds, characters);
        user = new User();
        user.setId(1L);
        world = new World();
        world.setWorldId(2L);
        world.setOwner(user);
        from = character(10L);
        to = character(11L);
        relationship = new CharacterRelationship();
        relationship.setRelationshipId(30L);
        relationship.setWorld(world);
        relationship.setFromCharacter(from);
        relationship.setToCharacter(to);
        relationship.setRelationshipType(PARENT);
        when(users.getCurrentUser()).thenReturn(user);
    }

    private WorldCharacter character(Long id) {
        WorldCharacter result=new WorldCharacter();
        result.setCharacterId(id);
        result.setWorld(world);
        return result;
    }

    private void ownedWorld() {
        when(worlds.findByWorldIdAndOwner(2L, user)).thenReturn(Optional.of(world));
    }

    private void existingRelationship() {
        ownedWorld();
        when(repository.findByRelationshipIdAndWorld_WorldId(30L, 2L)).thenReturn(Optional.of(relationship));
    }

    private void endpoints() {
        ownedWorld();
        when(characters.findByCharacterIdAndWorldWorldIdAndWorldOwner(10L, 2L, user)).thenReturn(Optional.of(from));
        when(characters.findByCharacterIdAndWorldWorldIdAndWorldOwner(11L, 2L, user)).thenReturn(Optional.of(to));
    }

    private void saveSucceeds() {
        when(repository.save(any())).thenAnswer(invocation -> {
            CharacterRelationship saved=invocation.getArgument(0);
            saved.setRelationshipId(30L);
            return saved;
        });
    }

    @Test
    void retrievesRelationshipInOwnedWorld() {
        existingRelationship();
        assertEquals(new CharacterRelationshipResponseDto(30L, 10L, 11L, PARENT),
                service.getCharacterRelationship(2L, 30L));
    }

    @ParameterizedTest
    @ValueSource(strings = {"get", "list", "create", "update", "delete"})
    void everyOperationRejectsUnownedWorld(String operation) {
        assertThrows(WorldNotFound.class, () -> {
            switch (operation) {
                case "get" -> service.getCharacterRelationship(2L, 30L);
                case "list" -> service.getRelationshipsByWorld(2L);
                case "create" -> service.createCharacterRelationship(2L, new CreateCharacterRelationshipDto(10L, 11L, PARENT));
                case "update" -> service.updateCharacterRelationship(2L, 30L, new UpdateCharacterRelationshipDto(CHILD));
                case "delete" -> service.deleteCharacterRelationship(2L, 30L);
                default -> fail("Unexpected operation");
            }
        });
        verifyNoInteractions(repository, characters);
    }

    @ParameterizedTest
    @ValueSource(strings = {"get", "update", "delete"})
    void rejectsRelationshipOutsideRequestedWorld(String operation) {
        ownedWorld();
        assertThrows(CharacterRelationshipNotFound.class, () -> {
            switch (operation) {
                case "get" -> service.getCharacterRelationship(2L, 99L);
                case "update" -> service.updateCharacterRelationship(2L, 99L, new UpdateCharacterRelationshipDto(CHILD));
                case "delete" -> service.deleteCharacterRelationship(2L, 99L);
                default -> fail("Unexpected operation");
            }
        });
        verify(repository).findByRelationshipIdAndWorld_WorldId(99L, 2L);
        verify(repository, never()).save(any());
        verify(repository, never()).delete(any());
    }

    @Test
    void listsWorldRelationships() {
        ownedWorld();
        when(repository.findAllByWorld_WorldId(2L)).thenReturn(List.of(relationship));
        assertEquals(List.of(new CharacterRelationshipResponseDto(30L, 10L, 11L, PARENT)),
                service.getRelationshipsByWorld(2L));
    }

    @Test
    void returnsEmptyListForEmptyWorld() {
        ownedWorld();
        assertTrue(service.getRelationshipsByWorld(2L).isEmpty());
    }

    @Test
    void createsRelationshipWithVerifiedWorldAndEndpoints() {
        endpoints();
        saveSucceeds();
        assertEquals(new CharacterRelationshipResponseDto(30L, 10L, 11L, PARENT),
                service.createCharacterRelationship(2L, new CreateCharacterRelationshipDto(10L, 11L, PARENT)));
        verify(repository).save(argThat(saved -> saved.getWorld() == world
                && saved.getFromCharacter() == from && saved.getToCharacter() == to));
    }

    @Test
    void rejectsNullRequestAndMissingFields() {
        ownedWorld();
        for (CreateCharacterRelationshipDto dto : new CreateCharacterRelationshipDto[]{null,
                new CreateCharacterRelationshipDto(null, 11L, PARENT),
                new CreateCharacterRelationshipDto(10L, null, PARENT),
                new CreateCharacterRelationshipDto(10L, 11L, null)}) {
            assertThrows(InvalidCharacterRelationship.class, () -> service.createCharacterRelationship(2L, dto));
        }
        verifyNoInteractions(repository, characters);
    }

    @Test
    void rejectsSelfRelationship() {
        ownedWorld();
        assertThrows(InvalidCharacterRelationship.class, () -> service.createCharacterRelationship(2L,
                new CreateCharacterRelationshipDto(10L, 10L, SIBLING)));
        verifyNoInteractions(repository, characters);
    }

    @Test
    void rejectsMissingOrInaccessibleSource() {
        ownedWorld();
        assertThrows(CharacterNotFoundByWorld.class, () -> service.createCharacterRelationship(2L,
                new CreateCharacterRelationshipDto(10L, 11L, PARENT)));
        verifyNoInteractions(repository);
    }

    @Test
    void rejectsMissingOrInaccessibleTarget() {
        ownedWorld();
        when(characters.findByCharacterIdAndWorldWorldIdAndWorldOwner(10L, 2L, user)).thenReturn(Optional.of(from));
        assertThrows(CharacterNotFoundByWorld.class, () -> service.createCharacterRelationship(2L,
                new CreateCharacterRelationshipDto(10L, 11L, PARENT)));
        verifyNoInteractions(repository);
    }

    @Test
    void looksUpBothCharactersWithinAuthorizedWorld() {
        endpoints();
        saveSucceeds();
        service.createCharacterRelationship(2L, new CreateCharacterRelationshipDto(10L, 11L, PARENT));
        verify(characters).findByCharacterIdAndWorldWorldIdAndWorldOwner(10L, 2L, user);
        verify(characters).findByCharacterIdAndWorldWorldIdAndWorldOwner(11L, 2L, user);
    }

    @Test
    void rejectsIdenticalDuplicate() {
        endpoints();
        when(repository.existsByFromCharacterAndToCharacterAndRelationshipType(from, to, PARENT)).thenReturn(true);
        assertThrows(DuplicateCharacterRelationship.class, () -> service.createCharacterRelationship(2L,
                new CreateCharacterRelationshipDto(10L, 11L, PARENT)));
        verify(repository, never()).save(any());
    }

    @Test
    void allowsDifferentTypesForSameEndpoints() {
        endpoints();
        saveSucceeds();
        service.createCharacterRelationship(2L, new CreateCharacterRelationshipDto(10L, 11L, PARENT));
        when(repository.existsByFromCharacterAndToCharacterAndRelationshipType(from, to, PARENT)).thenReturn(true);
        assertThrows(DuplicateCharacterRelationship.class, () -> service.createCharacterRelationship(2L,
                new CreateCharacterRelationshipDto(10L, 11L, PARENT)));
        assertEquals(ENEMY, service.createCharacterRelationship(2L, new CreateCharacterRelationshipDto(10L, 11L, ENEMY)).relationshipType());
    }

    @ParameterizedTest
    @EnumSource(value = RelationshipType.class, names = {"SIBLING", "PARTNER"})
    void rejectsSymmetricReverseDuplicate(RelationshipType type) {
        endpoints();
        when(repository.existsByFromCharacterAndToCharacterAndRelationshipType(from, to, type)).thenReturn(false);
        when(repository.existsByFromCharacterAndToCharacterAndRelationshipType(to, from, type)).thenReturn(true);
        assertThrows(DuplicateCharacterRelationship.class, () -> service.createCharacterRelationship(2L, new CreateCharacterRelationshipDto(10L, 11L, type)));
        verify(repository, never()).save(any());
    }

    @ParameterizedTest
    @EnumSource(value = RelationshipType.class, names = {"PARENT", "CHILD", "ENEMY", "RIVAL"})
    void allowsBothDirectionsForAsymmetricTypes(RelationshipType type) {
        endpoints();
        saveSucceeds();
        service.createCharacterRelationship(2L, new CreateCharacterRelationshipDto(10L, 11L, type));
        assertEquals(new CharacterRelationshipResponseDto(30L, 11L, 10L, type), service.createCharacterRelationship(2L, new CreateCharacterRelationshipDto(11L, 10L, type)));
        verify(repository, times(1)).existsByFromCharacterAndToCharacterAndRelationshipType(from, to, type);
        verify(repository, times(1)).existsByFromCharacterAndToCharacterAndRelationshipType(to, from, type);
    }

    @Test
    void updatesOnlyType() {
        existingRelationship();
        assertEquals(new CharacterRelationshipResponseDto(30L, 10L, 11L, ENEMY),service.updateCharacterRelationship(2L, 30L, new UpdateCharacterRelationshipDto(ENEMY)));
        assertEquals(30L, relationship.getRelationshipId());
        assertEquals(ENEMY, relationship.getRelationshipType());
        assertSame(world, relationship.getWorld());
        assertSame(from, relationship.getFromCharacter());
        assertSame(to, relationship.getToCharacter());
        verify(repository, never()).save(any()); // Updated managed entity is persisted via dirty checking.
    }

    @Test
    void updatingToCurrentTypeIsNoOp() {
        existingRelationship();
        assertEquals(PARENT, service.updateCharacterRelationship(2L, 30L, new UpdateCharacterRelationshipDto(PARENT)).relationshipType());
        verify(repository, never()).save(any());
    }

    @Test
    void rejectsNullUpdateType() {
        existingRelationship();
        assertThrows(InvalidCharacterRelationship.class, () -> service.updateCharacterRelationship(2L, 30L, new UpdateCharacterRelationshipDto(null)));
        assertEquals(PARENT, relationship.getRelationshipType());
        verify(repository, never()).save(any());
    }

    @Test
    void rejectsNullUpdateDto() {
        existingRelationship();
        assertThrows(InvalidCharacterRelationship.class, () -> service.updateCharacterRelationship(2L, 30L, null));
        assertEquals(PARENT, relationship.getRelationshipType());
        verify(repository, never()).save(any());
    }

    @Test
    void rejectsDuplicateProducingUpdate() {
        existingRelationship();
        when(repository.existsByFromCharacterAndToCharacterAndRelationshipType(from, to, ENEMY)).thenReturn(true);
        assertThrows(DuplicateCharacterRelationship.class, () -> service.updateCharacterRelationship(2L, 30L, new UpdateCharacterRelationshipDto(ENEMY)));
        assertEquals(PARENT, relationship.getRelationshipType());
        verify(repository, never()).save(any());
    }

    @Test
    void rejectsSymmetricDuplicateProducingUpdate() {
        existingRelationship();
        when(repository.existsByFromCharacterAndToCharacterAndRelationshipType(from, to, SIBLING)).thenReturn(false);
        when(repository.existsByFromCharacterAndToCharacterAndRelationshipType(to, from, SIBLING)).thenReturn(true);
        assertThrows(DuplicateCharacterRelationship.class, () -> service.updateCharacterRelationship(2L, 30L, new UpdateCharacterRelationshipDto(SIBLING)));
        assertEquals(PARENT, relationship.getRelationshipType());
        verify(repository, never()).save(any());
    }

    @Test
    void propagatesDatabaseUniqueConstraintFailureOnCreate() {
        endpoints();
        DataIntegrityViolationException failure=new DataIntegrityViolationException("Duplicate directed relationship");
        when(repository.save(any())).thenThrow(failure);
        assertSame(failure, assertThrows(DataIntegrityViolationException.class, () ->
                service.createCharacterRelationship(2L, new CreateCharacterRelationshipDto(10L, 11L, PARENT))));
    }

    @Test
    void doesNotMisreportOtherIntegrityFailuresAsDuplicates() {
        endpoints();
        DataIntegrityViolationException failure=new DataIntegrityViolationException("Foreign key failure");
        when(repository.save(any())).thenThrow(failure);
        assertSame(failure, assertThrows(DataIntegrityViolationException.class, () ->
                service.createCharacterRelationship(2L, new CreateCharacterRelationshipDto(10L, 11L, PARENT))));
    }

    @Test
    void deletesOnlyRequestedRelationship() {
        existingRelationship();
        service.deleteCharacterRelationship(2L, 30L);
        verify(repository).delete(relationship);
        verifyNoInteractions(characters);
        verify(worlds, never()).delete(any());
    }
}
