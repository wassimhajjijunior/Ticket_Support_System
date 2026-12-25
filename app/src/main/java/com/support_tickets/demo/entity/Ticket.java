package com.support_tickets.demo.entity;

import org.hibernate.annotations.TenantId;
import lombok.*;

import java.util.List;
import jakarta.persistence.*;
import org.hibernate.annotations.BatchSize;

import java.time.LocalDateTime;

@Entity
@Table(name = "tickets")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Ticket {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@TenantId
	@Column(name = "organization_id", nullable = false, updatable = false)
	private Long organizationId;

	private String title;

	/** Plain TEXT, no @Lob: on PostgreSQL @Lob String becomes a large object (see V4). */
	@Column(columnDefinition = "TEXT")
	private String description;


	@Builder.Default
	@Enumerated(EnumType.STRING)
	private Status status = Status.OPEN;

	private String priority;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "user_id", nullable = false)
	private User createdBy;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "assigned_to_id")
	private User assignedTo;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "assigned_by_id")
	private User assignedBy;

	@BatchSize(size = 50)
	@OneToMany(mappedBy = "ticket", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
	private List<Comment> comments;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "project_id", nullable = false)
	private Project project;

	private LocalDateTime createdAt;
	private LocalDateTime updatedAt;

	private LocalDateTime firstResponseDueAt;
	private LocalDateTime resolutionDueAt;
	private LocalDateTime firstRespondedAt;
	private LocalDateTime resolvedAt;

	@Builder.Default
	private int reopenedCount = 0;

	@Builder.Default
	private boolean archived = false;

	@PrePersist
    public void prePersist() {
        if (status == null) {
            status = Status.OPEN;
        }
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        if (updatedAt == null) {
            updatedAt = createdAt;
        }
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now();
    }

}
