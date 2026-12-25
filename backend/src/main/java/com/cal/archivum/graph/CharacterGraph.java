package com.cal.archivum.graph;

import java.util.*;

public class CharacterGraph {
    private final Map<Long, List<Edge>> graph=new HashMap<>();

    public CharacterGraph(List<Long> characterIds, List<GraphRelationship> relationships) {
        for (Long characterId : characterIds) {
            graph.put(characterId, new ArrayList<>());
        }
        for (GraphRelationship relationship :  relationships) {
            Long source= relationship.sourceId();
            Long target = relationship.targetId();

            if (!graph.containsKey(source) || !graph.containsKey(target)) {
                throw new IllegalArgumentException("Relationship references an unknown character");
            }

            graph.get(source).add(new Edge(relationship.relationshipId(), target, relationship.type()));
            if (relationship.type().isSymmetric()) {
                graph.get(target).add(new Edge(relationship.relationshipId(), source, relationship.type()));
            }
        }
    }

    public GraphPath bfs(Long sourceCharacterId, Long targetCharacterId) {
        if (sourceCharacterId == null || targetCharacterId ==null || !graph.containsKey(sourceCharacterId) || !graph.containsKey(targetCharacterId)) {
            throw new IllegalArgumentException("Both characters must exist in the graph");
        }

        if (Objects.equals(sourceCharacterId, targetCharacterId)) {
            return new GraphPath(List.of(sourceCharacterId), List.of());
        }

        Queue<Long> q= new ArrayDeque<>();
        Set<Long> visited =  new HashSet<>();
        Map<Long, Long> predecessors= new HashMap<>();
        Map<Long, Long> predecessorEdges = new HashMap<>();

        q.add(sourceCharacterId);
        visited.add(sourceCharacterId);

        while (!q.isEmpty()) {
            Long current=q.poll();
            if (Objects.equals(current, targetCharacterId)) {
                break;
            }

            for (Edge e :graph.get(current)) {
                if (visited.add(e.targetId())) {
                    predecessors.put(e.targetId(), current);
                    predecessorEdges.put(e.targetId(), e.relationshipId());
                    q.add(e.targetId());
                }
            }
        }

        if (!visited.contains(targetCharacterId)) {
            return new GraphPath(List.of(), List.of());
        }

        List<Long> characters= new ArrayList<>();
        List<Long> relationships=new ArrayList<>();

        Long current=targetCharacterId;
        while (!Objects.equals(current, sourceCharacterId)) {
            characters.add(current);
            relationships.add(predecessorEdges.get(current));
            current=predecessors.get(current);
        }
        characters.add(sourceCharacterId);
        Collections.reverse(characters);
        Collections.reverse(relationships);
        return new GraphPath(characters, relationships);
    }
}