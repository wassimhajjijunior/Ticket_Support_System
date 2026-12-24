package com.support_tickets.demo.security;

import java.util.function.Supplier;

import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Runs work across all workspaces.
 *
 * Hibernate resolves the tenant when a session opens, and Spring opens the session when a
 * transaction begins. So the system flag must be set <em>before</em> a new transaction starts:
 * that is why this always uses REQUIRES_NEW rather than joining the caller's transaction,
 * which would still be bound to the caller's workspace.
 *
 * Entities persisted here must have their organizationId set explicitly.
 */
@Component
public class SystemTenant {

	private final TransactionTemplate transactionTemplate;

	public SystemTenant(PlatformTransactionManager transactionManager) {
		this.transactionTemplate = new TransactionTemplate(transactionManager);
		this.transactionTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
	}

	public <T> T call(Supplier<T> work) {
		boolean previous = TenantContext.enterSystem();
		try {
			return transactionTemplate.execute(status -> work.get());
		} finally {
			TenantContext.restore(previous);
		}
	}

	public void run(Runnable work) {
		call(() -> {
			work.run();
			return null;
		});
	}
}
