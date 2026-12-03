package com.goldys.platform.connectors.opentable.cdp;

import java.util.function.Consumer;

public interface CdpTransport {
  void send(String message);

  void listen(Consumer<String> onMessage, Runnable onClose);

  void close();
}
