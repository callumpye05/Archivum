package com.cal.archivum.dto.impl;

import com.cal.archivum.dto.CharacterDto;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record UpdateCharacterDto(

        @Size(max = 100, message ="Character name must not exceed 100 characters")
        String characterName,

        @Size(max = 100, message = "Character species must not exceed 100 characters")
        String characterSpecies,

        @PositiveOrZero(message= "Character age cannot be negative")
        Integer age,

        @Size(max =500, message ="Character description must not exceed 500 characters")
        String characterDescription,

        @Size(max = 100, message = "Character nationality must not exceed 100 characters")
        String characterNationality,

        @Size(max = 100, message = "Character alias must not exceed 100 characters")
        String characterAlias,

        @Size(max = 100, message = "Character gender must not exceed 100 characters")
        String characterGender,

        @Size(max = 150, message = "Character occupation must not exceed 150 characters")
        String characterOccupation,

        @Size(max = 1000, message = "Character appearance must not exceed 1000 characters")
        String characterAppearance,

        @Size(max = 1000, message = "Character personality must not exceed 1000 characters")
        String characterPersonality,

        @Size(max = 2000, message = "Character background must not exceed 2000 characters")
        String characterBackground,

        @Size(max = 1000, message = "Character motivation must not exceed 1000 characters")
        String characterMotivation

) implements CharacterDto {}
