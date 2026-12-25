package com.support_tickets.demo.dto;

import com.support_tickets.demo.entity.Role;

import jakarta.validation.constraints.NotNull;

public record DemoLoginDto(@NotNull(message = "role is required (USER, AGENT or ADMIN)") Role role) {
}
