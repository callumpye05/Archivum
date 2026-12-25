package com.cal.archivum.dto.impl;

import com.cal.archivum.enums.RelationshipType;
import com.cal.archivum.graph.Edge;

public record GraphEdgeDto(Long relationshipId, Long sourceId, Long targetId, RelationshipType type, boolean symmetric){
}