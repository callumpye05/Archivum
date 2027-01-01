package com.cal.archivum.dto.impl;

import com.cal.archivum.dto.LocationDto;
import com.cal.archivum.enums.LocationType;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record UpdateLocationDto(

        @Pattern(regexp= ".*\\S.*", message ="Location name cannot be blank")
        @Size(max = 100, message = "Location name must not exceed 100 characters")
        String locationName,

        LocationType locationType,

        @Size(max = 500, message = "Location description must not exceed 500 characters")
        String locationDesc,

        @PositiveOrZero(message = "Location population cannot be negative")
        Long locationPopulation,

        @Size(max = 150, message = "Location climate must not exceed 150 characters")
        String locationClimate,

        @Size(max = 2000, message = "Location history must not exceed 2000 characters")
        String locationHistory,

        @Size(max = 1000, message = "Location atmosphere must not exceed 1000 characters")
        String locationAtmosphere

) implements LocationDto {}
