package com.goldys.platform.semantic;

import java.util.UUID;

public record CategorySuggestionView(
    UUID id, UUID runId, String name, String groupName, int displayOrder, String hint) {}
