package com.cal.archivum.service.impl;

import com.cal.archivum.dto.impl.*;
import com.cal.archivum.entity.CharacterRelationship;
import com.cal.archivum.entity.World;
import com.cal.archivum.entity.WorldCharacter;
import com.cal.archivum.enums.RelationshipType;
import com.cal.archivum.exception.CharacterNotFoundByWorld;
import com.cal.archivum.exception.CharacterRelationshipNotFound;
import com.cal.archivum.exception.DuplicateCharacterRelationship;
import com.cal.archivum.exception.InvalidCharacterRelationship;
import com.cal.archivum.exception.WorldNotFound;
import com.cal.archivum.graph.CharacterGraph;
import com.cal.archivum.graph.GraphPath;
import com.cal.archivum.graph.GraphRelationship;
import com.cal.archivum.repository.CharacterRelationshipRepository;
import com.cal.archivum.repository.CharacterRepository;
import com.cal.archivum.repository.WorldRepository;
import com.cal.archivum.service.ICharacterRelationshipService;
import com.cal.archivum.service.ICharacterService;
import com.cal.archivum.service.IUserService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
public class CharacterRelationshipService implements ICharacterRelationshipService {

    private final CharacterRelationshipRepository repository;
    private final IUserService userService;
    private final WorldRepository worldRepository;
    private final CharacterRepository characterRepository;

    public CharacterRelationshipService(CharacterRelationshipRepository repository, IUserService userService,
                                        WorldRepository worldRepository, CharacterRepository characterRepository) {
        this.repository = repository;
        this.userService = userService;
        this.worldRepository = worldRepository;
        this.characterRepository = characterRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public CharacterRelationshipResponseDto getCharacterRelationship(Long worldId, Long relationshipId) {
        requireOwnedWorld(worldId);
        return toDto(requireRelationship(worldId, relationshipId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<CharacterRelationshipResponseDto> getRelationshipsByWorld(Long worldId) {
        requireOwnedWorld(worldId);
        return repository.findAllByWorld_WorldId(worldId).stream().map(this::toDto).toList();
    }

    @Override
    @Transactional
    public CharacterRelationshipResponseDto createCharacterRelationship(Long worldId, CreateCharacterRelationshipDto dto) {
        World world = requireOwnedWorld(worldId);
        if (dto == null || dto.fromCharacterId() == null || dto.toCharacterId() == null
                || dto.relationshipType() == null) {
            throw new InvalidCharacterRelationship("Source character, target character and relationship type are required");
        }
        if (dto.fromCharacterId().equals(dto.toCharacterId())) {
            throw new InvalidCharacterRelationship("A character cannot have a relationship with itself");
        }
        WorldCharacter from = requireCharacter(dto.fromCharacterId(), world);
        WorldCharacter to = requireCharacter(dto.toCharacterId(), world);
        rejectDuplicate(from, to, dto.relationshipType());

        CharacterRelationship relationship = new CharacterRelationship();
        relationship.setWorld(world);
        relationship.setFromCharacter(from);
        relationship.setToCharacter(to);
        relationship.setRelationshipType(dto.relationshipType());
        return toDto(repository.save(relationship));
    }

    @Override
    @Transactional
    public CharacterRelationshipResponseDto updateCharacterRelationship(Long worldId, Long relationshipId, UpdateCharacterRelationshipDto dto) {
        requireOwnedWorld(worldId);
        CharacterRelationship relationship=requireRelationship(worldId, relationshipId);
        if (dto == null || dto.relationshipType() == null) {
            throw new InvalidCharacterRelationship("Relationship type is required");
        }
        if (relationship.getRelationshipType() == dto.relationshipType()) {
            return toDto(relationship);
        }
        rejectDuplicate(relationship.getFromCharacter(), relationship.getToCharacter(), dto.relationshipType());
        relationship.setRelationshipType(dto.relationshipType());
        return toDto(relationship);
    }

    @Override
    @Transactional
    public void deleteCharacterRelationship(Long worldId, Long relationshipId) {
        requireOwnedWorld(worldId);
        repository.delete(requireRelationship(worldId, relationshipId));
    }

    @Override
    @Transactional(readOnly =true)
    public GraphResponseDto getGraph(Long worldId) {
        World world = requireOwnedWorld(worldId);

        List<WorldCharacter> characters = characterRepository.findAllByWorld(world);
        List<CharacterRelationship> relationships = repository.findAllByWorld_WorldId(world.getWorldId());

        List<GraphNodeDto> nodes = toGraphNodeList(characters);
        List<GraphEdgeDto> edges = toGraphEdgeList(relationships);
        return new GraphResponseDto(edges, nodes);


    }

    @Override
    @Transactional(readOnly=true)
    public ShortestPathResponseDto findShortestPath(Long worldId, Long sourceId, Long targetId) {
        World world = requireOwnedWorld(worldId);
        List<WorldCharacter> characters= characterRepository.findAllByWorld(world);
        List<CharacterRelationship> relationships =  repository.findAllByWorld_WorldId(world.getWorldId());

        List<Long> characterIds=characters.stream().map(WorldCharacter::getCharacterId).toList();
        List<GraphRelationship> graphRelationships=relationships.stream().map(r -> new GraphRelationship(r.getRelationshipId(),
                r.getFromCharacter().getCharacterId(), r.getToCharacter().getCharacterId(),
                r.getRelationshipType())).toList();

        CharacterGraph graph = new CharacterGraph(characterIds,graphRelationships);
        GraphPath path= graph.bfs(sourceId, targetId);

        return new ShortestPathResponseDto(path.characterIds(), path.relationshipIds());
    }



    private GraphEdgeDto toGraphEdge(CharacterRelationship relationship) {
        return new GraphEdgeDto(relationship.getRelationshipId(), relationship.getFromCharacter().getCharacterId(), relationship.getToCharacter().getCharacterId(), relationship.getRelationshipType(),
                relationship.getRelationshipType().isSymmetric());
    }


    private List<GraphEdgeDto> toGraphEdgeList(List<CharacterRelationship> relationships) {
        List<GraphEdgeDto> edges = new ArrayList<>();

        for(CharacterRelationship relationship : relationships) {
            edges.add(toGraphEdge(relationship));
        }
        return edges;
    }


    private GraphNodeDto toGraphNode(WorldCharacter character) {
        return new GraphNodeDto(character.getCharacterId(), character.getCharacterName());
    }


    private List<GraphNodeDto> toGraphNodeList(List<WorldCharacter> characters) {
        List<GraphNodeDto> list = new ArrayList<>();
        for(WorldCharacter character : characters) {
            list.add(toGraphNode(character));
        }
        return list;
    }

    private World requireOwnedWorld(Long worldId) {
        return worldRepository.findByWorldIdAndOwner(worldId, userService.getCurrentUser()).orElseThrow(() -> new WorldNotFound(worldId));
    }

    private CharacterRelationship requireRelationship(Long worldId, Long relationshipId) {
        return repository.findByRelationshipIdAndWorld_WorldId(relationshipId, worldId).orElseThrow(() -> new CharacterRelationshipNotFound(relationshipId));
    }

    private WorldCharacter requireCharacter(Long characterId, World world) {
        return characterRepository.findByCharacterIdAndWorldWorldIdAndWorldOwner(characterId, world.getWorldId(), world.getOwner()).orElseThrow(() -> new CharacterNotFoundByWorld(characterId, world.getWorldId()));
    }

    private void rejectDuplicate(WorldCharacter from, WorldCharacter to, RelationshipType type) {
        if (repository.existsByFromCharacterAndToCharacterAndRelationshipType(from, to, type) || (type.isSymmetric() && repository.existsByFromCharacterAndToCharacterAndRelationshipType(to, from, type))) {
            throw new DuplicateCharacterRelationship();
        }
    }


    private CharacterRelationshipResponseDto toDto(CharacterRelationship relationship) {
        return new CharacterRelationshipResponseDto(relationship.getRelationshipId(), relationship.getFromCharacter().getCharacterId(), relationship.getToCharacter().getCharacterId(), relationship.getRelationshipType());
    }
}
