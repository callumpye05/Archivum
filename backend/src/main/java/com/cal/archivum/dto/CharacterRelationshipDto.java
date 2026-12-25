package com.cal.archivum.dto;

import com.cal.archivum.entity.WorldCharacter;
import com.cal.archivum.enums.RelationshipType;

public interface CharacterRelationshipDto {

    Long toCharacterId();
    Long fromCharacterId();
    RelationshipType relationshipType();
}
