package com.cal.archivum.dto.impl;


import java.util.List;

public record ShortestPathResponseDto(List<Long> characterIds, List<Long> relationshipIds){

}