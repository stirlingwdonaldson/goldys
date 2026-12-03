package com.goldys.platform.connectors.opentable.cdp;

public class CdpException extends RuntimeException {
  public CdpException(String message) {
    super(message);
  }

  public CdpException(String message, Throwable cause) {
    super(message, cause);
  }
}
