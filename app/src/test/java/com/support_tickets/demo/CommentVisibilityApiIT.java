package com.support_tickets.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MvcResult;

import com.fasterxml.jackson.databind.JsonNode;
import com.support_tickets.demo.entity.Project;
import com.support_tickets.demo.entity.Role;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CommentVisibilityApiIT extends ApiTestSupport {

	@Test
	void userCannotPostInternalComment() throws Exception {
		String creatorToken = registerAndLogin();
		Project project = createProjectEntity();
		long ticketId = createTicketId(creatorToken, "internal attempt", project.getId());

		mockMvc.perform(post("/ticket/" + ticketId + "/comments")
						.header(HttpHeaders.AUTHORIZATION, bearer(creatorToken))
						.contentType(JSON)
						.content("{\"content\":\"secret\",\"visibility\":\"INTERNAL\"}"))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.status").value(403));
	}

	@Test
	void internalNotesAreHiddenFromCreatorAndUsers() throws Exception {
		String creatorToken = registerAndLogin();
		String agentToken = tokenForRole(Role.AGENT);
		String otherUserToken = registerAndLogin();
		Project project = createProjectEntity();
		long ticketId = createTicketId(creatorToken, "visibility", project.getId());

		mockMvc.perform(post("/ticket/" + ticketId + "/comments")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentToken))
						.contentType(JSON)
						.content("{\"content\":\"internal note\",\"visibility\":\"INTERNAL\"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.visibility").value("INTERNAL"))
				.andExpect(jsonPath("$.authorRole").value("AGENT"));

		mockMvc.perform(post("/ticket/" + ticketId + "/comments")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentToken))
						.contentType(JSON)
						.content("{\"content\":\"public answer\"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.visibility").value("PUBLIC"));

		MvcResult creatorView = mockMvc.perform(get("/ticket/" + ticketId + "/comments")
						.header(HttpHeaders.AUTHORIZATION, bearer(creatorToken)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andReturn();
		assertThat(json(creatorView).get(0).path("content").asText()).isEqualTo("public answer");

		mockMvc.perform(get("/ticket/" + ticketId + "/comments")
						.header(HttpHeaders.AUTHORIZATION, bearer(otherUserToken)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1));

		JsonNode agentView = json(mockMvc.perform(get("/ticket/" + ticketId + "/comments")
						.header(HttpHeaders.AUTHORIZATION, bearer(agentToken)))
				.andExpect(status().isOk())
				.andReturn());
		assertThat(agentView.size()).isEqualTo(2);
	}

	@Test
	void invalidVisibilityReturns400() throws Exception {
		String creatorToken = registerAndLogin();
		Project project = createProjectEntity();
		long ticketId = createTicketId(creatorToken, "bad visibility", project.getId());

		mockMvc.perform(post("/ticket/" + ticketId + "/comments")
						.header(HttpHeaders.AUTHORIZATION, bearer(creatorToken))
						.contentType(JSON)
						.content("{\"content\":\"hello\",\"visibility\":\"PRIVATE\"}"))
				.andExpect(status().isBadRequest());
	}
}
