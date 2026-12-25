package com.cal.archivum.dto.impl;

import java.util.List;

public record GraphResponseDto(
        List<GraphEdgeDto> edges, List<GraphNodeDto> nodes){
}
