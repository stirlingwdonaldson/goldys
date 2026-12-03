package com.goldys.platform.connectors.opentable.session;

public record BrowserResponse(int status, String contentType, byte[] body) {
  public BrowserResponse {
    body = body == null ? new byte[0] : body.clone();
  }

  @Override
  public byte[] body() {
    return body.clone();
  }

  public boolean isJson() {
    return contentType != null && contentType.toLowerCase().contains("json");
  }
}
