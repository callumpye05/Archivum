
package com.cal.archivum.graph;

import org.junit.jupiter.api.Test;
import java.util.List;

import static com.cal.archivum.enums.RelationshipType.*;
import static org.junit.jupiter.api.Assertions.*;

class CharacterGraphTest {

    @Test
    void findsShortestPathWithCorrectRelationships() {
        CharacterGraph graph=new CharacterGraph(List.of(1L, 2L, 3L, 4L),
                List.of(new GraphRelationship(10L, 1L, 2L, ENEMY), new GraphRelationship(20L, 2L, 3L, RIVAL), new GraphRelationship(30L, 3L, 4L, ENEMY), new GraphRelationship(40L, 1L, 4L, RIVAL))
        );
        GraphPath path=graph.bfs(1L, 4L);
        assertEquals(List.of(1L, 4L), path.characterIds());
        assertEquals(List.of(40L), path.relationshipIds());
    }

    @Test
    void reconstructsPathCorrectly() {
        CharacterGraph graph=new CharacterGraph(List.of(1L, 2L, 3L), List.of(new GraphRelationship(10L, 1L, 2L, ENEMY), new GraphRelationship(20L, 2L, 3L, RIVAL)));
        GraphPath path=graph.bfs(1L, 3L);
        assertEquals(List.of(1L, 2L, 3L), path.characterIds());
        assertEquals(List.of(10L, 20L), path.relationshipIds());
    }

    @Test
    void returnsEmptyPathWhenDisconnected() {
        CharacterGraph graph=new CharacterGraph(List.of(1L, 2L, 3L), List.of(new GraphRelationship(10L, 1L, 2L, ENEMY)));
        GraphPath path=graph.bfs(1L, 3L);
        assertTrue(path.characterIds().isEmpty());
        assertTrue(path.relationshipIds().isEmpty());
    }

    @Test
    void symmetricRelationshipsWorkBothWays() {
        CharacterGraph graph=new CharacterGraph(List.of(1L, 2L),List.of(new GraphRelationship(10L, 1L, 2L, SIBLING))
        );
        GraphPath path=graph.bfs(2L, 1L);
        assertEquals(List.of(2L, 1L),path.characterIds());
        assertEquals(List.of(10L),path.relationshipIds());
    }

    @Test
    void asymmetricRelationshipsRespectDirection() {
        CharacterGraph graph = new CharacterGraph(
                List.of(1L,2L),
                List.of(new GraphRelationship(10L,1L, 2L, ENEMY))
        );

        assertEquals(List.of(1L, 2L), graph.bfs(1L,2L).characterIds());
        assertTrue(graph.bfs(2L, 1L).characterIds().isEmpty());
    }

    @Test
    void sameSourceAndTargetReturnsSingleCharacter() {
        CharacterGraph graph=new CharacterGraph(List.of(1L),List.of());
        GraphPath path=graph.bfs(1L, 1L);
        assertEquals(List.of(1L),path.characterIds());
        assertTrue(path.relationshipIds().isEmpty());
    }

    @Test
    void rejectsUnknownCharacters() {
        CharacterGraph graph=new CharacterGraph(List.of(1L, 2L), List.of());
        assertThrows(IllegalArgumentException.class, () ->graph.bfs(99L, 1L));
        assertThrows(IllegalArgumentException.class, () -> graph.bfs(1L, 99L));
    }
}
