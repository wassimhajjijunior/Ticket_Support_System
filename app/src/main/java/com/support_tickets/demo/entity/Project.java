package com.support_tickets.demo.entity;

import org.hibernate.annotations.TenantId;
import lombok.*;
import jakarta.persistence.*;
import java.util.List;

@Entity
@Table(name = "projects", uniqueConstraints = @UniqueConstraint(
		name = "uq_projects_org_name", columnNames = { "organization_id", "name" }))
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Project {
	
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@TenantId
	@Column(name = "organization_id", nullable = false, updatable = false)
	private Long organizationId;

	@Column(nullable = false)
	private String name;


	@OneToMany(mappedBy = "project", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
	private List<Ticket> tickets;
}
