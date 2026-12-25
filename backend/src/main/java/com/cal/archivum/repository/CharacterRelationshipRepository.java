package com.cal.archivum.repository;

import com.cal.archivum.entity.CharacterRelationship;
import com.cal.archivum.entity.WorldCharacter;
import com.cal.archivum.enums.RelationshipType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CharacterRelationshipRepository extends JpaRepository<CharacterRelationship, Long> {

    Optional<CharacterRelationship> findByRelationshipIdAndWorld_WorldId(Long relationshipId, Long worldId);
    List<CharacterRelationship> findAllByWorld_WorldId(Long worldId);
    boolean existsByFromCharacterAndToCharacterAndRelationshipType(WorldCharacter fromCharacter, WorldCharacter toCharacter, RelationshipType type);

}
