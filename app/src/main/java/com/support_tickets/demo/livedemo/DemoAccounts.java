package com.support_tickets.demo.livedemo;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import com.support_tickets.demo.entity.Role;

/**
 * The fictional people of the live demo. Only the three {@code demo.*} accounts can be entered,
 * through {@code POST /auth/demo}; the others exist so the queue, reports and conversations
 * look like a real team. Emails use example.com, a domain reserved for documentation.
 */
public final class DemoAccounts {

	public static final String ADMIN = "demo.admin";
	public static final String AGENT = "demo.agent";
	public static final String CUSTOMER = "demo.customer";

	public static final List<String> AGENTS = List.of(AGENT, "lina.agent", "omar.agent");
	public static final List<String> CUSTOMERS = List.of(
			CUSTOMER, "noah.client", "sara.client", "yusuf.client", "emma.client", "karim.client");

	private DemoAccounts() {
	}

	public static List<Person> people() {
		List<Person> people = new ArrayList<>();
		people.add(new Person(ADMIN, Role.ADMIN));
		AGENTS.forEach(username -> people.add(new Person(username, Role.AGENT)));
		CUSTOMERS.forEach(username -> people.add(new Person(username, Role.USER)));
		return List.copyOf(people);
	}

	public static List<String> usernames() {
		return people().stream().map(Person::username).toList();
	}

	/** The account a visitor enters when they pick a role on the landing page. */
	public static Optional<String> entryFor(Role role) {
		if (role == null) {
			return Optional.empty();
		}
		return Optional.of(switch (role) {
			case ADMIN -> ADMIN;
			case AGENT -> AGENT;
			case USER -> CUSTOMER;
		});
	}

	public record Person(String username, Role role) {
		public String email() {
			return username + "@example.com";
		}
	}
}
