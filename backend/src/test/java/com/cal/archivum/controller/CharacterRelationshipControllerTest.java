
package com.cal.archivum.controller;

import com.cal.archivum.dto.impl.CharacterRelationshipResponseDto;
import com.cal.archivum.dto.impl.CreateCharacterRelationshipDto;
import com.cal.archivum.dto.impl.UpdateCharacterRelationshipDto;
import com.cal.archivum.service.ICharacterRelationshipService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;

import static com.cal.archivum.enums.RelationshipType.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class CharacterRelationshipControllerTest {
    @Mock private ICharacterRelationshipService service;
    private MockMvc mockMvc;
    private CharacterRelationshipResponseDto response;

    @BeforeEach
    void setUp(){
        mockMvc=MockMvcBuilders.standaloneSetup(new CharacterRelationshipController(service)).build();
        response=new CharacterRelationshipResponseDto(30L, 10L, 11L,SIBLING);
    }

    @Test
    void getsAllRelationships() throws Exception {
        when(service.getRelationshipsByWorld(2L)).thenReturn(List.of(response));
        mockMvc.perform(get("/worlds/2/relationships")).andExpect(status().isOk()).andExpect(jsonPath("$[0].relationshipId").value(30)).andExpect(jsonPath("$[0].relationshipType").value("SIBLING"));
        verify(service).getRelationshipsByWorld(2L);
    }

    @Test
    void getsRelationshipById() throws Exception {
        when(service.getCharacterRelationship(2L, 30L)).thenReturn(response);
        mockMvc.perform(get("/worlds/2/relationships/30")).andExpect(status().isOk()).andExpect(jsonPath("$.fromCharacterId").value(10))
                .andExpect(jsonPath("$.toCharacterId").value(11));
        verify(service).getCharacterRelationship(2L, 30L);
    }

    @Test
    void createsRelationship() throws Exception {
        when(service.createCharacterRelationship(eq(2L), any(CreateCharacterRelationshipDto.class))).thenReturn(response);
        mockMvc.perform(post("/worlds/2/relationships").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fromCharacterId":10,"toCharacterId":11,"relationshipType":"SIBLING"}
                                """)).andExpect(status().isCreated()).andExpect(jsonPath("$.relationshipId").value(30));
        verify(service).createCharacterRelationship(eq(2L), argThat(dto ->
                dto.fromCharacterId().equals(10L) && dto.toCharacterId().equals(11L) && dto.relationshipType() == SIBLING));
    }

    @Test
    void updatesRelationship() throws Exception {
        CharacterRelationshipResponseDto updated=new CharacterRelationshipResponseDto(30L, 10L, 11L, ENEMY);
        when(service.updateCharacterRelationship(eq(2L), eq(30L), any(UpdateCharacterRelationshipDto.class))).thenReturn(updated);
        mockMvc.perform(patch("/worlds/2/relationships/30").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"relationshipType":"ENEMY"}
                                """)).andExpect(status().isOk()).andExpect(jsonPath("$.relationshipType").value("ENEMY"));
        verify(service).updateCharacterRelationship(eq(2L), eq(30L), argThat(dto -> dto.relationshipType() ==ENEMY));
    }

    @Test
    void deletesRelationship() throws Exception {
        mockMvc.perform(delete("/worlds/2/relationships/30")).andExpect(status().isNoContent());
        verify(service).deleteCharacterRelationship(2L, 30L);
    }
}
