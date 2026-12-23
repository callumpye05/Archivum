package com.cal.archivum.service;


import com.cal.archivum.dto.impl.CharacterRelationshipResponseDto;
import com.cal.archivum.dto.impl.CreateCharacterRelationshipDto;
import com.cal.archivum.dto.impl.UpdateCharacterRelationshipDto;
import com.cal.archivum.enums.RelationshipType;

import java.util.List;

public interface ICharacterRelationshipService {

    CharacterRelationshipResponseDto getCharacterRelationship(Long worldId, Long relationshipId);
    List<CharacterRelationshipResponseDto> getRelationshipsByWorld(Long worldId);
    CharacterRelationshipResponseDto createCharacterRelationship(Long worldId, CreateCharacterRelationshipDto dto);
    CharacterRelationshipResponseDto updateCharacterRelationship(Long worldId, Long relationshipId, UpdateCharacterRelationshipDto dto);
    void deleteCharacterRelationship(Long worldId, Long relationshipId);
}
