package com.support_tickets.demo.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class OrganizationSlugTest {

	@Test
	void slugIsLowercaseAsciiWithSingleDashes() {
		assertThat(OrganizationService.slugify("  Café Société & Co.  ")).isEqualTo("cafe-societe-co");
		assertThat(OrganizationService.slugify("ACME__Support--Team")).isEqualTo("acme-support-team");
	}

	@Test
	void longNamesAreCutWithoutATrailingDash() {
		String slug = OrganizationService.slugify("a".repeat(39) + " bbbbbbbbbb");
		assertThat(slug).hasSizeLessThanOrEqualTo(40).doesNotEndWith("-");
	}

	@Test
	void namesWithoutLettersOrDigitsFallBackToWorkspace() {
		assertThat(OrganizationService.slugify("!!! ???")).isEqualTo("workspace");
	}
}
