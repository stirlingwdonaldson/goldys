package com.goldys.platform.conversational;

import jakarta.validation.constraints.NotBlank;
import java.util.UUID;

public record ChatRequest(UUID threadId, @NotBlank String message) {}
