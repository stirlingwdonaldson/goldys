package com.goldys.platform.classification;

import com.fasterxml.jackson.annotation.JsonProperty;

public record SuggestedCategory(
    String name, @JsonProperty("group") String groupName, String hint) {}
