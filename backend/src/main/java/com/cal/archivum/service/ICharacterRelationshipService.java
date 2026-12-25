package com.cal.archivum.service;


import com.cal.archivum.dto.impl.*;
import com.cal.archivum.entity.CharacterRelationship;
import com.cal.archivum.enums.RelationshipType;
import org.hibernate.graph.Graph;

import java.util.List;

public interface ICharacterRelationshipService {

    CharacterRelationshipResponseDto getCharacterRelationship(Long worldId, Long relationshipId);
    List<CharacterRelationshipResponseDto> getRelationshipsByWorld(Long worldId);
    CharacterRelationshipResponseDto createCharacterRelationship(Long worldId, CreateCharacterRelationshipDto dto);
    CharacterRelationshipResponseDto updateCharacterRelationship(Long worldId, Long relationshipId, UpdateCharacterRelationshipDto dto);
    void deleteCharacterRelationship(Long worldId, Long relationshipId);
    GraphResponseDto getGraph(Long worldId);
    ShortestPathResponseDto findShortestPath(Long worldId, Long sourceId, Long targetId);
}
