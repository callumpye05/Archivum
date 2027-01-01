package com.cal.archivum.dto.impl;


import com.cal.archivum.dto.WorldDto;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateWorldDto(

        @Pattern(regexp = ".*\\S.*",message = "World name cannot be blank")
        @Size(max = 100, message = "World name must not exceed 100 characters")
        String worldName ,

        @Size(max = 500 , message = "World description size cannot exceed 500 characters")
        String worldDesc,

        @Size(max = 100, message = "World genre must not exceed 100 characters")
        String worldGenre,

        @Size(max = 150, message = "World era must not exceed 150 characters")
        String worldEra,

        @Size(max = 3000, message = "World history must not exceed 3000 characters")
        String worldHistory,

        @Size(max = 2000, message = "World notes must not exceed 2000 characters")
        String worldNotes

) implements WorldDto {}
