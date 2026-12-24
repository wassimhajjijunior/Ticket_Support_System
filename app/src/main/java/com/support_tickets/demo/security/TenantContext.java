package com.support_tickets.demo.security;

/**
 * Thread-local switch for "system" work that must see every workspace (login lookup,
 * sign-up, seeding). Package-private on purpose: the only way in is {@link SystemTenant},
 * which also guarantees a fresh Hibernate session so the switch actually takes effect.
 */
final class TenantContext {

	private static final ThreadLocal<Boolean> SYSTEM = new ThreadLocal<>();

	private TenantContext() {
	}

	static boolean isSystem() {
		return Boolean.TRUE.equals(SYSTEM.get());
	}

	static boolean enterSystem() {
		boolean previous = isSystem();
		SYSTEM.set(Boolean.TRUE);
		return previous;
	}

	static void restore(boolean previous) {
		if (previous) {
			SYSTEM.set(Boolean.TRUE);
		} else {
			SYSTEM.remove();
		}
	}
}
