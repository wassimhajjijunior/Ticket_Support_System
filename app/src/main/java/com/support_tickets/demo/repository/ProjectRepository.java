package com.support_tickets.demo.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.support_tickets.demo.entity.Project;

@Repository
public interface ProjectRepository extends JpaRepository<Project, Long> {

	boolean existsByName(String name);

	boolean existsByOrganizationIdAndName(Long organizationId, String name);

	Optional<Project> findByOrganizationIdAndName(Long organizationId, String name);

	boolean existsByNameIgnoreCase(String name);
}
