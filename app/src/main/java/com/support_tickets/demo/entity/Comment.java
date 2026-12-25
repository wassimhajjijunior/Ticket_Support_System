package com.support_tickets.demo.entity;

import org.hibernate.annotations.TenantId;
import lombok.*;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "comments")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Comment {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@TenantId
	@Column(name = "organization_id", nullable = false, updatable = false)
	private Long organizationId;

	/** Plain TEXT, no @Lob: on PostgreSQL @Lob String becomes a large object (see V4). */
	@Column(columnDefinition = "TEXT")
	private String content;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "ticket_id", nullable = false)
	private Ticket ticket;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "user_id", nullable = false)
	private User author;

	@Builder.Default
	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 16)
	private CommentVisibility visibility = CommentVisibility.PUBLIC;

	@Column(name = "timestamp")
	private LocalDateTime createdAt;

	@PrePersist
	public void prePersist() {
		if (createdAt == null) {
			createdAt = LocalDateTime.now();
		}
		if (visibility == null) {
			visibility = CommentVisibility.PUBLIC;
		}
	}
}
