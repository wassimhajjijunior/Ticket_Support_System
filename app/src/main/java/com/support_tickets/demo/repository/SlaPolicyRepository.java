package com.support_tickets.demo.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.support_tickets.demo.entity.Priority;
import com.support_tickets.demo.entity.SlaPolicy;

@Repository
public interface SlaPolicyRepository extends JpaRepository<SlaPolicy, Long> {

	Optional<SlaPolicy> findByPriority(Priority priority);

	/** For system-scoped code, where the tenant filter is off and priority alone is ambiguous. */
	Optional<SlaPolicy> findByOrganizationIdAndPriority(Long organizationId, Priority priority);
}
