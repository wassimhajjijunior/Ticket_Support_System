package com.support_tickets.demo.security;

import java.util.Map;

import org.hibernate.cfg.AvailableSettings;
import org.hibernate.context.spi.CurrentTenantIdentifierResolver;
import org.springframework.boot.autoconfigure.orm.jpa.HibernatePropertiesCustomizer;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/**
 * Tells Hibernate which workspace the current session belongs to. Every entity with
 * {@code @TenantId} is then filtered by it automatically: queries, load by id, and inserts.
 *
 * Fails closed: a thread with no authenticated user and no explicit system scope gets
 * {@link #NO_TENANT}, which matches no rows, instead of seeing everything.
 */
@Component
public class TenantResolver implements CurrentTenantIdentifierResolver<Long>, HibernatePropertiesCustomizer {

	static final Long ROOT = 0L;
	static final Long NO_TENANT = -1L;

	@Override
	public Long resolveCurrentTenantIdentifier() {
		Long override = TenantContext.override();
		if (override != null) {
			return override;
		}
		Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
		if (authentication != null && authentication.getPrincipal() instanceof AppUserPrincipal principal) {
			return principal.organizationId();
		}
		return NO_TENANT;
	}

	@Override
	public boolean validateExistingCurrentSessions() {
		return false;
	}

	@Override
	public boolean isRoot(Long tenantId) {
		return ROOT.equals(tenantId);
	}

	@Override
	public void customize(Map<String, Object> hibernateProperties) {
		hibernateProperties.put(AvailableSettings.MULTI_TENANT_IDENTIFIER_RESOLVER, this);
	}
}
