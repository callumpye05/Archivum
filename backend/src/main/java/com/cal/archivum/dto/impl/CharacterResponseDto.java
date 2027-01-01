package com.cal.archivum.dto.impl;

public record CharacterResponseDto(Long characterId, String characterName, String characterSpecies, Integer age,
                                   String characterDescription, String characterNationality, Long worldId,
                                   String characterAlias, String characterGender, String characterOccupation,
                                   String characterAppearance, String characterPersonality,
                                   String characterBackground, String characterMotivation) {}
