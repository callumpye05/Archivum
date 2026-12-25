package com.cal.archivum.graph;

import com.cal.archivum.enums.RelationshipType;

public record Edge(Long relationshipId, Long targetId, RelationshipType type){

}
