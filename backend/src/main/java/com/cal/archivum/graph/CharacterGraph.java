package com.cal.archivum.graph;

import com.cal.archivum.entity.CharacterRelationship;
import com.cal.archivum.entity.WorldCharacter;
import com.cal.archivum.enums.RelationshipType;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class CharacterGraph {

    private final Map<Long, List<Edge>> graph;

    public CharacterGraph(List<Long> characterIds, List<CharacterRelationship> relationshipData) {
        graph= new HashMap<>();

        //first initialize the character ids
        for(Long characterId : characterIds) {
            graph.put(characterId , new ArrayList<>());
        }

        for(CharacterRelationship relationship : relationshipData) {
            WorldCharacter source = relationship.getFromCharacter();
            WorldCharacter target = relationship.getToCharacter();
            RelationshipType type = relationship.getRelationshipType();
            graph.get(source.getCharacterId()).add(new Edge(target.getCharacterId(), type));
            if(type.isSymmetric()) {
                graph.get(target.getCharacterId()).add(new Edge(source.getCharacterId(), type));
            }
        }
    }
}