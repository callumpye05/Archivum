package com.cal.archivum.dto.impl;

import com.cal.archivum.enums.RelationshipType;

public record CharacterRelationshipResponseDto(Long relationshipId, Long fromCharacterId, Long toCharacterId,
        RelationshipType relationshipType
) {}