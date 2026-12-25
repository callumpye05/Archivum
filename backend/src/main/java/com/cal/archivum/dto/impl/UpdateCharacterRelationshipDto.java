package com.cal.archivum.dto.impl;

import com.cal.archivum.enums.RelationshipType;
import jakarta.validation.constraints.NotNull;

public record UpdateCharacterRelationshipDto(
        @NotNull
        RelationshipType relationshipType

) {
}
