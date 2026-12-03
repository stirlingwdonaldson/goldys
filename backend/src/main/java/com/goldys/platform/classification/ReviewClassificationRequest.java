package com.goldys.platform.classification;

import java.util.List;

public record ReviewClassificationRequest(String featureText, List<String> aspects) {}
