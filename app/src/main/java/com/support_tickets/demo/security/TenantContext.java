package com.support_tickets.demo.security;

/**
 * Thread-local tenant override for work that does not run as the logged-in user: system work
 * that must see every workspace (login lookup, sign-up) or a job that acts as one workspace
 * (the demo reset). Package-private on purpose: the only way in is {@link SystemTenant},
 * which also guarantees a fresh Hibernate session so the override actually takes effect.
 */
final class TenantContext {

	private static final ThreadLocal<Long> OVERRIDE = new ThreadLocal<>();

	private TenantContext() {
	}

	static Long override() {
		return OVERRIDE.get();
	}

	static Long enter(Long tenantId) {
		Long previous = OVERRIDE.get();
		OVERRIDE.set(tenantId);
		return previous;
	}

	static void restore(Long previous) {
		if (previous == null) {
			OVERRIDE.remove();
		} else {
			OVERRIDE.set(previous);
		}
	}
}
