package com.support_tickets.demo.security;

import java.util.function.Supplier;

import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Runs work outside the logged-in user's workspace: either across all workspaces
 * ({@link #call}) or as one given workspace ({@link #callAs}).
 *
 * Hibernate resolves the tenant when a session opens, and Spring opens the session when a
 * transaction begins. So the override must be set <em>before</em> a new transaction starts:
 * that is why this always uses REQUIRES_NEW rather than joining the caller's transaction,
 * which would still be bound to the caller's workspace.
 *
 * Entities persisted under {@link #call} must have their organizationId set explicitly;
 * under {@link #callAs} Hibernate fills it in and filters every query to that workspace.
 */
@Component
public class SystemTenant {

	private final TransactionTemplate transactionTemplate;

	public SystemTenant(PlatformTransactionManager transactionManager) {
		this.transactionTemplate = new TransactionTemplate(transactionManager);
		this.transactionTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
	}

	public <T> T call(Supplier<T> work) {
		return scoped(TenantResolver.ROOT, work);
	}

	public void run(Runnable work) {
		call(() -> {
			work.run();
			return null;
		});
	}

	/** Least privilege for jobs that belong to one workspace: the ORM cannot reach any other. */
	public <T> T callAs(long organizationId, Supplier<T> work) {
		if (organizationId <= 0) {
			throw new IllegalArgumentException("Not a workspace id: " + organizationId);
		}
		return scoped(organizationId, work);
	}

	public void runAs(long organizationId, Runnable work) {
		callAs(organizationId, () -> {
			work.run();
			return null;
		});
	}

	private <T> T scoped(Long tenantId, Supplier<T> work) {
		Long previous = TenantContext.enter(tenantId);
		try {
			return transactionTemplate.execute(status -> work.get());
		} finally {
			TenantContext.restore(previous);
		}
	}
}
