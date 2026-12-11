package com.goldys.platform.connectors.opentable.session;

import java.util.function.Consumer;

public interface OpenTableBrowser {
  void navigateToGuestCenter();

  boolean isAuthenticated();

  boolean resumeSavedSession();

  void startScreencast(Consumer<ScreencastFrame> onFrame);

  void stopScreencast();

  void dispatch(InputEvent event);

  BrowserResponse fetch(String method, String path, String jsonBody);

  void signOut();

  void park();
}
