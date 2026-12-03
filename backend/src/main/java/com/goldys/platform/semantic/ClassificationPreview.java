package com.goldys.platform.semantic;

import java.util.UUID;

public record ClassificationPreview(
    UUID runId, String contextSnapshot, String proposalSnapshot, String namingSnapshot) {}
