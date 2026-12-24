package com.support_tickets.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.LinkedHashMap;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.ResultActions;

import com.fasterxml.jackson.databind.JsonNode;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SignupIT extends ApiTestSupport {

	@Test
	void signupCreatesAReadyToUseWorkspace() throws Exception {
		String company = "Acme " + unique("co");
		String token = json(signup(company, unique("owner")).andExpect(status().isCreated()).andReturn())
				.path("token").asText();

		mockMvc.perform(get("/user/me").header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.role").value("ADMIN"));
		mockMvc.perform(get("/org/current").header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value(company))
				.andExpect(jsonPath("$.slug").value(company.toLowerCase().replaceAll("[^a-z0-9]+", "-")))
				.andExpect(jsonPath("$.portalPath").exists());
		mockMvc.perform(get("/project/allProjects").header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].name").value("General"));
		mockMvc.perform(get("/sla/policies").header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(4));
	}

	@Test
	void sameCompanyNameGetsADistinctSlugAndReservedNamesAreAvoided() throws Exception {
		String company = "Globex " + unique("co");
		String first = slugOf(signup(company, unique("a")));
		String second = slugOf(signup(company, unique("b")));
		assertThat(second).isNotEqualTo(first).startsWith(first);

		assertThat(slugOf(signup("Demo", unique("c")))).isNotEqualTo("demo").startsWith("demo-");
	}

	@Test
	void customersJoinAWorkspaceThroughItsPortalSlug() throws Exception {
		String slug = slugOf(signup("Initech " + unique("co"), unique("owner")));

		mockMvc.perform(get("/public/org/" + slug))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.slug").value(slug))
				.andExpect(jsonPath("$.id").doesNotExist());

		String customer = unique("customer");
		mockMvc.perform(post("/auth/register").contentType(JSON).content(objectMapper.writeValueAsString(Map.of(
						"username", customer,
						"email", customer + "@example.com",
						"password", PASSWORD,
						"orgSlug", slug))))
				.andExpect(status().isOk());

		String token = login(customer);
		mockMvc.perform(get("/org/current").header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(jsonPath("$.slug").value(slug));
		mockMvc.perform(get("/user/me").header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(jsonPath("$.role").value("USER"));
	}

	@Test
	void invalidSignupsAreRejected() throws Exception {
		String owner = unique("owner");
		signup("Hooli " + unique("co"), owner).andExpect(status().isCreated());
		signup("Hooli " + unique("co"), owner).andExpect(status().isConflict());

		Map<String, String> weak = signupBody("Weak Co", unique("weak"));
		weak.put("password", "short");
		mockMvc.perform(post("/auth/signup-workspace").contentType(JSON).content(objectMapper.writeValueAsString(weak)))
				.andExpect(status().isBadRequest());

		mockMvc.perform(get("/public/org/" + unique("missing"))).andExpect(status().isNotFound());

		String customer = unique("customer");
		Map<String, String> noWorkspace = new LinkedHashMap<>(Map.of(
				"username", customer, "email", customer + "@example.com", "password", PASSWORD));
		mockMvc.perform(post("/auth/register").contentType(JSON).content(objectMapper.writeValueAsString(noWorkspace)))
				.andExpect(status().isBadRequest());
		noWorkspace.put("orgSlug", unique("missing"));
		mockMvc.perform(post("/auth/register").contentType(JSON).content(objectMapper.writeValueAsString(noWorkspace)))
				.andExpect(status().isNotFound());
	}

	private ResultActions signup(String company, String username) throws Exception {
		return mockMvc.perform(post("/auth/signup-workspace")
				.contentType(JSON)
				.content(objectMapper.writeValueAsString(signupBody(company, username))));
	}

	private Map<String, String> signupBody(String company, String username) {
		Map<String, String> body = new LinkedHashMap<>();
		body.put("companyName", company);
		body.put("username", username);
		body.put("email", username + "@example.com");
		body.put("password", PASSWORD);
		return body;
	}

	private String slugOf(ResultActions signupResult) throws Exception {
		String token = json(signupResult.andExpect(status().isCreated()).andReturn()).path("token").asText();
		JsonNode organization = json(mockMvc.perform(get("/org/current")
						.header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk())
				.andReturn());
		return organization.path("slug").asText();
	}
}
