package com.cal.archivum.controller;


import com.cal.archivum.dto.impl.*;
import com.cal.archivum.service.ICharacterRelationshipService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/worlds/{worldId}/relationships")
public class CharacterRelationshipController {

    private final ICharacterRelationshipService service;

    public CharacterRelationshipController(ICharacterRelationshipService service) {
        this.service = service;
    }

    @GetMapping
    public List<CharacterRelationshipResponseDto> getAllCharacterRelationshipsFromWorld(@PathVariable Long worldId) {
        return service.getRelationshipsByWorld(worldId);
    }

    @GetMapping("/{relationshipId}")
    public CharacterRelationshipResponseDto getCharacterRelationshipFromWorld(@PathVariable Long worldId , @PathVariable Long relationshipId) {
        return service.getCharacterRelationship(worldId,relationshipId);
    }

    @GetMapping("/graph")
    public GraphResponseDto getCharacterGraph(@PathVariable Long worldId) {
        return service.getGraph(worldId);
    }

    @GetMapping("/graph/path/{sourceId}/{targetId}")
    public ShortestPathResponseDto getShortestPath(@PathVariable Long worldId, @PathVariable Long sourceId, @PathVariable Long targetId) {
        return service.findShortestPath(worldId, sourceId, targetId);
    }


    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CharacterRelationshipResponseDto createCharacterRelationship(@PathVariable Long worldId,  @Valid @RequestBody CreateCharacterRelationshipDto dto) {
        return service.createCharacterRelationship(worldId , dto);
    }

    @PatchMapping("/{relationshipId}")
    public CharacterRelationshipResponseDto updateCharacterRelationship(@PathVariable Long worldId , @PathVariable Long relationshipId, @Valid @RequestBody UpdateCharacterRelationshipDto dto) {
        return service.updateCharacterRelationship(worldId , relationshipId ,dto);
    }

    @DeleteMapping("/{relationshipId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCharacterRelationship(@PathVariable Long worldId , @PathVariable Long relationshipId) {
        service.deleteCharacterRelationship(worldId , relationshipId);
    }



}
