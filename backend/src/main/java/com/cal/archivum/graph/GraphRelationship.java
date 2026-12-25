package com.cal.archivum.graph;

import com.cal.archivum.enums.RelationshipType;

//serves as data to be used by the graph structure
public record GraphRelationship(Long relationshipId, Long sourceId, Long targetId, RelationshipType type){

}