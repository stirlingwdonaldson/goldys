package com.goldys.platform.auth;

public class AccessDeniedException extends RuntimeException {
  public AccessDeniedException(String message) {
    super(message);
  }

  public static AccessDeniedException forResource(String resource) {
    return new AccessDeniedException("Access denied for resource: " + resource);
  }
}
