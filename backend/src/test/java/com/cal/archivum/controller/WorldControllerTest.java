package com.cal.archivum.controller;

import com.cal.archivum.dto.impl.CreateWorldDto;
import com.cal.archivum.dto.impl.UpdateWorldDto;
import com.cal.archivum.dto.impl.WorldResponseDto;
import com.cal.archivum.exception.WorldNotFound;
import com.cal.archivum.security.ArchivumSecurityConfig;
import com.cal.archivum.service.IWorldService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.test.context.support.WithAnonymousUser;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;
import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(WorldController.class)
@Import(ArchivumSecurityConfig.class)
@WithMockUser(username = "test_user", roles = "USER")
class WorldControllerTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @MockitoBean private IWorldService worldService;
    @MockitoBean private UserDetailsService userDetailsService;

    private WorldResponseDto testWorld;

    @BeforeEach
    void setUp() {
        testWorld=new WorldResponseDto(1L, "Test world", "A test for the controller",
                "Fantasy", "Bronze Age", "A flood", "Lost maps");
    }

    // SECURITY

    @Test
    @WithAnonymousUser
    void getWorld_shouldReturn401_whenUserIsNotAuthenticated() throws Exception {
        mockMvc.perform(get("/worlds/1").with(csrf())).andExpect(status().isUnauthorized());
        verifyNoInteractions(worldService);
    }

    // GET WORLD

    @Test
    void getWorld_shouldReturn200_whenWorldExists() throws Exception {
        when(worldService.getWorld(1L)).thenReturn(testWorld);
        mockMvc.perform(get("/worlds/1")).andExpect(status().isOk()).andExpect(jsonPath("$.worldId").value(1L))
                .andExpect(jsonPath("$.worldName").value("Test world"))
                .andExpect(jsonPath("$.worldDesc").value("A test for the controller"))
                .andExpect(jsonPath("$.worldGenre").value("Fantasy")).andExpect(jsonPath("$.worldEra").value("Bronze Age"))
                .andExpect(jsonPath("$.worldHistory").value("A flood"))
                .andExpect(jsonPath("$.worldNotes").value("Lost maps")).andExpect(jsonPath("$.owner").doesNotExist())
                .andExpect(jsonPath("$..userHashedPassword").doesNotExist()).andExpect(jsonPath("$..email").doesNotExist());
        verify(worldService).getWorld(1L);
    }

    @Test
    void getWorld_shouldReturn404_whenWorldDoesNotExist() throws Exception {
        when(worldService.getWorld(99L)).thenThrow(new WorldNotFound(99L));
        mockMvc.perform(get("/worlds/99")).andExpect(status().isNotFound()).andExpect(jsonPath("$.errorCode").value(404)).andExpect(jsonPath("$.statusText").value("Not Found")).andExpect(jsonPath("$.apiPath").value("uri=/worlds/99")).andExpect(jsonPath("$.errorMessage").isNotEmpty()).andExpect(jsonPath("$.errorTime").isNotEmpty());
        verify(worldService).getWorld(99L);
    }

    // GET ALL WORLDS

    @Test
    void getAllWorlds_shouldReturn200_whenWorldsAreReturned() throws Exception {
        WorldResponseDto secondWorld=new WorldResponseDto(2L, "Eisenmark", "Another test world", null, null, null, null);
        when(worldService.getAllWorlds()).thenReturn(List.of(testWorld, secondWorld));
        mockMvc.perform(get("/worlds")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2)).andExpect(jsonPath("$[0].worldId").value(1L)).andExpect(jsonPath("$[0].worldName").value("Test world")).andExpect(jsonPath("$[1].worldId").value(2L)).andExpect(jsonPath("$[1].worldName").value("Eisenmark")).andExpect(jsonPath("$..owner").doesNotExist()).andExpect(jsonPath("$..userHashedPassword").doesNotExist()).andExpect(jsonPath("$..email").doesNotExist());
        verify(worldService).getAllWorlds();
    }

    @Test
    void getAllWorlds_shouldReturnEmptyArray_whenNoWorldsAreReturned() throws Exception {
        when(worldService.getAllWorlds()).thenReturn(List.of());
        mockMvc.perform(get("/worlds")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        verify(worldService).getAllWorlds();
    }

    // CREATE WORLD

    @Test
    void createWorld_shouldReturn200_whenRequestIsValid() throws Exception {
        CreateWorldDto dto=new CreateWorldDto("Novarii", "Technologically advanced world", null, null, null, null);
        WorldResponseDto createdWorld=new WorldResponseDto(3L, "Novarii", "Technologically advanced world",
                null, null, null, null);
        when(worldService.createWorld(any(CreateWorldDto.class))).thenReturn(createdWorld);
        mockMvc.perform(post("/worlds/create").with(csrf()).contentType("application/json").content(objectMapper.writeValueAsString(dto))).andExpect(status().isOk()).andExpect(jsonPath("$.worldId").value(3L)).andExpect(jsonPath("$.worldName").value("Novarii")).andExpect(jsonPath("$.worldDesc").value("Technologically advanced world")).andExpect(jsonPath("$.owner").doesNotExist()).andExpect(jsonPath("$..userHashedPassword").doesNotExist()).andExpect(jsonPath("$..email").doesNotExist());
        verify(worldService).createWorld(any(CreateWorldDto.class));
    }

    @Test
    void createWorld_shouldReturn400_whenNameIsBlank() throws Exception {
        CreateWorldDto dto=new CreateWorldDto("   ", "Some description", null, null, null, null);
        mockMvc.perform(post("/worlds/create").with(csrf()).contentType("application/json").content(objectMapper.writeValueAsString(dto))).andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value(400)).andExpect(jsonPath("$.statusText").value("Bad Request")).andExpect(jsonPath("$.apiPath").value("uri=/worlds/create")).andExpect(jsonPath("$.errorMessage").value("World name is required")).andExpect(jsonPath("$.errorTime").isNotEmpty());
        verifyNoInteractions(worldService);
    }

    @Test
    void createWorld_shouldReturn400_whenNameExceeds100Characters() throws Exception {
        CreateWorldDto dto=new CreateWorldDto("W".repeat(101), "Some description", null, null, null, null);
        mockMvc.perform(post("/worlds/create").with(csrf()).contentType("application/json").content(objectMapper.writeValueAsString(dto))).andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value(400)).andExpect(jsonPath("$.statusText").value("Bad Request")).andExpect(jsonPath("$.apiPath").value("uri=/worlds/create")).andExpect(jsonPath("$.errorMessage").value("World name must not exceed 100 characters")).andExpect(jsonPath("$.errorTime").isNotEmpty());
        verifyNoInteractions(worldService);
    }

    @Test
    void createWorld_shouldReturn400_whenDescriptionIsNull() throws Exception {
        CreateWorldDto dto=new CreateWorldDto("Novarii", null, null, null, null, null);
        mockMvc.perform(post("/worlds/create").with(csrf()).contentType("application/json").content(objectMapper.writeValueAsString(dto))).andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value(400)).andExpect(jsonPath("$.statusText").value("Bad Request")).andExpect(jsonPath("$.apiPath").value("uri=/worlds/create")).andExpect(jsonPath("$.errorMessage").value("World description is required")).andExpect(jsonPath("$.errorTime").isNotEmpty());
        verifyNoInteractions(worldService);
    }

    @Test
    void createWorld_shouldReturn400_whenDescriptionExceeds500Characters() throws Exception {
        CreateWorldDto dto=new CreateWorldDto("Novarii", "D".repeat(501), null, null, null, null);
        mockMvc.perform(post("/worlds/create").with(csrf()).contentType("application/json").content(objectMapper.writeValueAsString(dto))).andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value(400)).andExpect(jsonPath("$.statusText").value("Bad Request")).andExpect(jsonPath("$.apiPath").value("uri=/worlds/create")).andExpect(jsonPath("$.errorMessage").value("World description must not exceed 500 characters")).andExpect(jsonPath("$.errorTime").isNotEmpty());
        verifyNoInteractions(worldService);
    }

    @Test
    void createWorld_shouldReturn400_whenMultipleFieldsAreInvalid() throws Exception {
        CreateWorldDto dto=new CreateWorldDto("", null, null, null, null, null);
        mockMvc.perform(post("/worlds/create").with(csrf()).contentType("application/json").content(objectMapper.writeValueAsString(dto))).andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value(400)).andExpect(jsonPath("$.statusText").value("Bad Request")).andExpect(jsonPath("$.apiPath").value("uri=/worlds/create")).andExpect(jsonPath("$.errorMessage", containsString("World name is required"))).andExpect(jsonPath("$.errorMessage", containsString("World description is required"))).andExpect(jsonPath("$.errorTime").isNotEmpty());
        verifyNoInteractions(worldService);
    }

    // UPDATE WORLD

    @Test
    void updateWorld_shouldReturn200_whenRequestIsValid() throws Exception {
        UpdateWorldDto dto=new UpdateWorldDto("Updated Highberry", "Updated description", null, null, null, null);
        WorldResponseDto updatedWorld=new WorldResponseDto(1L, "Updated Highberry", "Updated description",
                null, null, null, null);
        when(worldService.updateWorld(eq(1L), any(UpdateWorldDto.class))).thenReturn(updatedWorld);
        mockMvc.perform(put("/worlds/1").with(csrf()).contentType("application/json").content(objectMapper.writeValueAsString(dto))).andExpect(status().isOk()).andExpect(jsonPath("$.worldId").value(1L)).andExpect(jsonPath("$.worldName").value("Updated Highberry")).andExpect(jsonPath("$.worldDesc").value("Updated description")).andExpect(jsonPath("$.owner").doesNotExist()).andExpect(jsonPath("$..userHashedPassword").doesNotExist()).andExpect(jsonPath("$..email").doesNotExist());
        verify(worldService).updateWorld(eq(1L), any(UpdateWorldDto.class));
    }

    @Test
    void updateWorld_shouldReturn404_whenWorldDoesNotExist() throws Exception {
        UpdateWorldDto dto=new UpdateWorldDto("Updated", "Updated description", null, null, null, null);
        when(worldService.updateWorld(eq(99L), any(UpdateWorldDto.class))).thenThrow(new WorldNotFound(99L));
        mockMvc.perform(put("/worlds/99").with(csrf()).contentType("application/json").content(objectMapper.writeValueAsString(dto))).andExpect(status().isNotFound()).andExpect(jsonPath("$.errorCode").value(404)).andExpect(jsonPath("$.statusText").value("Not Found")).andExpect(jsonPath("$.apiPath").value("uri=/worlds/99")).andExpect(jsonPath("$.errorMessage").isNotEmpty()).andExpect(jsonPath("$.errorTime").isNotEmpty());
        verify(worldService).updateWorld(eq(99L), any(UpdateWorldDto.class));
    }

    @Test
    void updateWorld_shouldReturn400_whenNameIsBlank() throws Exception {
        UpdateWorldDto dto=new UpdateWorldDto("   ", null, null, null, null, null);
        mockMvc.perform(put("/worlds/1").with(csrf()).contentType("application/json").content(objectMapper.writeValueAsString(dto))).andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value(400)).andExpect(jsonPath("$.statusText").value("Bad Request")).andExpect(jsonPath("$.apiPath").value("uri=/worlds/1")).andExpect(jsonPath("$.errorMessage").value("World name cannot be blank")).andExpect(jsonPath("$.errorTime").isNotEmpty());
        verifyNoInteractions(worldService);
    }

    @Test
    void updateWorld_shouldReturn400_whenNameExceeds100Characters() throws Exception {
        UpdateWorldDto dto=new UpdateWorldDto("W".repeat(101), null, null, null, null, null);
        mockMvc.perform(put("/worlds/1").with(csrf()).contentType("application/json").content(objectMapper.writeValueAsString(dto))).andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value(400)).andExpect(jsonPath("$.statusText").value("Bad Request")).andExpect(jsonPath("$.apiPath").value("uri=/worlds/1")).andExpect(jsonPath("$.errorMessage").value("World name must not exceed 100 characters")).andExpect(jsonPath("$.errorTime").isNotEmpty());
        verifyNoInteractions(worldService);
    }

    @Test
    void updateWorld_shouldReturn400_whenDescriptionExceeds500Characters() throws Exception {
        UpdateWorldDto dto=new UpdateWorldDto(null, "D".repeat(501), null, null, null, null);
        mockMvc.perform(put("/worlds/1").with(csrf()).contentType("application/json").content(objectMapper.writeValueAsString(dto))).andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value(400)).andExpect(jsonPath("$.statusText").value("Bad Request")).andExpect(jsonPath("$.apiPath").value("uri=/worlds/1")).andExpect(jsonPath("$.errorMessage").value("World description size cannot exceed 500 characters")).andExpect(jsonPath("$.errorTime").isNotEmpty());
        verifyNoInteractions(worldService);
    }

    @Test
    void updateWorld_shouldReturn400_whenMultipleFieldsAreInvalid() throws Exception {
        UpdateWorldDto dto=new UpdateWorldDto("", "D".repeat(501), null, null, null, null);
        mockMvc.perform(put("/worlds/1").with(csrf()).contentType("application/json").content(objectMapper.writeValueAsString(dto))).andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value(400)).andExpect(jsonPath("$.statusText").value("Bad Request")).andExpect(jsonPath("$.apiPath").value("uri=/worlds/1")).andExpect(jsonPath("$.errorMessage", containsString("World name cannot be blank"))).andExpect(jsonPath("$.errorMessage", containsString("World description size cannot exceed 500 characters"))).andExpect(jsonPath("$.errorTime").isNotEmpty());
        verifyNoInteractions(worldService);
    }

    // DELETE WORLD

    @Test
    void deleteWorld_shouldReturn200_whenWorldExists() throws Exception {
        doNothing().when(worldService).deleteWorld(1L);
        mockMvc.perform(delete("/worlds/1").with(csrf())).andExpect(status().isOk());
        verify(worldService).deleteWorld(1L);
    }

    @Test
    void deleteWorld_shouldReturn404_whenWorldDoesNotExist() throws Exception {
        doThrow(new WorldNotFound(99L)).when(worldService).deleteWorld(99L);
        mockMvc.perform(delete("/worlds/99").with(csrf())).andExpect(status().isNotFound()).andExpect(jsonPath("$.errorCode").value(404)).andExpect(jsonPath("$.statusText").value("Not Found")).andExpect(jsonPath("$.apiPath").value("uri=/worlds/99")).andExpect(jsonPath("$.errorMessage").isNotEmpty()).andExpect(jsonPath("$.errorTime").isNotEmpty());
        verify(worldService).deleteWorld(99L);
    }

    @ParameterizedTest
    @CsvSource({
            "worldGenre, 100",
            "worldEra, 150",
            "worldHistory, 3000",
            "worldNotes, 2000"
    })
    void optionalText_shouldAcceptLimitAndRejectLongerValues(String field, int limit) throws Exception {
        var body = objectMapper.createObjectNode();
        body.put("worldName", "Aster");
        body.put("worldDesc", "");
        body.put(field, "a".repeat(limit));
        mockMvc.perform(post("/worlds/create").with(csrf()).contentType("application/json").content(body.toString()))
                .andExpect(status().isOk());
        mockMvc.perform(put("/worlds/1").with(csrf()).contentType("application/json").content(body.toString()))
                .andExpect(status().isOk());
        body.put(field, "a".repeat(limit + 1));
        mockMvc.perform(post("/worlds/create").with(csrf()).contentType("application/json").content(body.toString()))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorMessage", containsString(limit + " characters")));
        mockMvc.perform(put("/worlds/1").with(csrf()).contentType("application/json").content(body.toString()))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorMessage", containsString(limit + " characters")));
    }
}
