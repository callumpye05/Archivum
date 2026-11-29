package com.cal.archivum.dto.impl;

import com.cal.archivum.dto.CharacterRelationshipDto;
import com.cal.archivum.enums.RelationshipType;
import jakarta.validation.constraints.NotNull;


public record CreateCharacterRelationshipDto(

        @NotNull(message ="There must be a source character" )
        Long fromCharacterId,

        @NotNull(message = "There must be a target character")
        Long toCharacterId,

        @NotNull
        RelationshipType relationshipType

) implements CharacterRelationshipDto {
}
