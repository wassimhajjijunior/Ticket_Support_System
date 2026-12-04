package com.support_tickets.demo.mapper;

import java.util.List;

import org.springframework.stereotype.Component;

import com.support_tickets.demo.dto.CommentDto;
import com.support_tickets.demo.entity.Comment;
import com.support_tickets.demo.entity.CommentVisibility;

@Component
public class CommentMapper {

	public CommentDto toDto(Comment comment) {
		if (comment == null) {
			return null;
		}
		CommentDto dto = new CommentDto();
		dto.setId(comment.getId());
		dto.setTicketId(comment.getTicket() != null ? comment.getTicket().getId() : null);
		dto.setContent(comment.getContent());
		dto.setAuthorId(comment.getAuthor() != null ? comment.getAuthor().getId() : null);
		dto.setAuthorName(comment.getAuthor() != null ? comment.getAuthor().getUsername() : null);
		dto.setCreatedAt(comment.getCreatedAt());
		dto.setVisibility(comment.getVisibility() != null
				? comment.getVisibility().name()
				: CommentVisibility.PUBLIC.name());
		dto.setAuthorRole(comment.getAuthor() != null && comment.getAuthor().getRole() != null
				? comment.getAuthor().getRole().name()
				: null);
		return dto;
	}

	public List<CommentDto> toCommentDtoList(List<Comment> comments) {
		if (comments == null) {
			return List.of();
		}
		return comments.stream().map(this::toDto).toList();
	}
}
