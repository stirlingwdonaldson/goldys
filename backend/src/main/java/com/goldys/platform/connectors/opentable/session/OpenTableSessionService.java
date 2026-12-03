package com.goldys.platform.connectors.opentable.session;

import com.goldys.platform.connectors.opentable.cdp.CdpException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class OpenTableSessionService {
  public enum State {
    DISCONNECTED,
    LOGIN_REQUIRED,
    SYNCING,
    DONE,
    FAILED
  }

  public enum Mode {
    INCREMENTAL,
    FULL
  }

  public record Snapshot(State state, Mode mode, String runStatus, String detail, Instant at) {}

  public interface Viewer {
    void onState(Snapshot snapshot);

    void onFrame(ScreencastFrame frame);

    void onClosed();
  }

  @FunctionalInterface
  public interface SyncLauncher {
    void launch(String watermark, Consumer<String> onCompleteStatusName);
  }

  private static final Logger log = LoggerFactory.getLogger(OpenTableSessionService.class);

  private final OpenTableBrowser browser;
  private final SyncLauncher launcher;
  private final ScheduledExecutorService scheduler;
  private final Clock clock;
  private final Duration pollInterval;
  private final Duration idleTimeout;

  private State state = State.DISCONNECTED;
  private Mode mode = Mode.INCREMENTAL;
  private String runStatus;
  private String detail;
  private Instant lastActivity;
  private volatile Viewer viewer;
  private boolean screencasting;
  private ScheduledFuture<?> poll;

  public OpenTableSessionService(
      OpenTableBrowser browser,
      SyncLauncher launcher,
      ScheduledExecutorService scheduler,
      Clock clock,
      Duration pollInterval,
      Duration idleTimeout) {
    this.browser = browser;
    this.launcher = launcher;
    this.scheduler = scheduler;
    this.clock = clock;
    this.pollInterval = pollInterval;
    this.idleTimeout = idleTimeout;
  }

  public synchronized Snapshot snapshot() {
    return new Snapshot(state, mode, runStatus, detail, clock.instant());
  }

  public Snapshot start(Mode requested) {
    synchronized (this) {
      if (state == State.SYNCING) {
        return snapshot();
      }
      mode = requested == null ? Mode.INCREMENTAL : requested;
      runStatus = null;
      detail = null;
    }
    try {
      if (browser.isAuthenticated()) {
        beginSync();
        return snapshot();
      }
      browser.navigateToGuestCenter();
    } catch (CdpException e) {
      fail("The OpenTable browser is unavailable");
      return snapshot();
    }
    synchronized (this) {
      lastActivity = clock.instant();
      transition(State.LOGIN_REQUIRED);
      startScreencastLocked();
      schedulePollLocked();
    }
    return snapshot();
  }

  public void attach(Viewer next) {
    Viewer previous;
    synchronized (this) {
      previous = viewer;
      viewer = next;
      lastActivity = clock.instant();
      if (state == State.LOGIN_REQUIRED) {
        startScreencastLocked();
      }
    }
    if (previous != null && previous != next) {
      previous.onClosed();
    }
    next.onState(snapshot());
  }

  public synchronized void detach(Viewer leaving) {
    if (viewer == leaving) {
      viewer = null;
      stopScreencastLocked();
    }
  }

  public boolean input(InputEvent event) {
    synchronized (this) {
      if (state != State.LOGIN_REQUIRED) {
        return false;
      }
      lastActivity = clock.instant();
    }
    try {
      browser.dispatch(event);
      return true;
    } catch (CdpException e) {
      fail("The OpenTable browser is unavailable");
      return false;
    }
  }

  public void end(boolean signOut) {
    Viewer closing;
    boolean abandonedLogin;
    synchronized (this) {
      cancelPollLocked();
      stopScreencastLocked();
      abandonedLogin = state == State.LOGIN_REQUIRED;
      if (abandonedLogin) {
        transition(State.DISCONNECTED);
      }
      closing = viewer;
      viewer = null;
    }
    if (signOut) {
      try {
        browser.signOut();
      } catch (CdpException e) {
        log.warn("Could not clear the OpenTable browser session: {}", e.getMessage());
      }
    } else if (abandonedLogin) {
      parkQuietly();
    }
    if (closing != null) {
      closing.onClosed();
    }
  }

  void pollOnce() {
    boolean idledOut = false;
    synchronized (this) {
      if (state != State.LOGIN_REQUIRED) {
        cancelPollLocked();
        return;
      }
      if (Duration.between(lastActivity, clock.instant()).compareTo(idleTimeout) > 0) {
        cancelPollLocked();
        stopScreencastLocked();
        detail = "Sign-in view closed after inactivity";
        transition(State.DISCONNECTED);
        idledOut = true;
      } else {
        startScreencastLocked();
      }
    }
    if (idledOut) {
      parkQuietly();
      return;
    }
    boolean authenticated;
    try {
      authenticated = browser.isAuthenticated();
    } catch (CdpException e) {
      fail("The OpenTable browser is unavailable");
      return;
    }
    if (authenticated) {
      beginSync();
    }
  }

  private void beginSync() {
    String watermark;
    synchronized (this) {
      if (state == State.SYNCING) {
        return;
      }
      cancelPollLocked();
      stopScreencastLocked();
      detail = "Signed in. Syncing; you can close this page";
      transition(State.SYNCING);
      watermark = mode == Mode.FULL ? "FULL" : null;
    }
    try {
      launcher.launch(watermark, this::onRunComplete);
    } catch (RuntimeException e) {
      log.warn("Could not start the OpenTable sync run", e);
      fail("The sync run could not be started");
    }
  }

  private void onRunComplete(String status) {
    parkQuietly();
    synchronized (this) {
      runStatus = status;
      if (status == null) {
        detail = "A sync was already running";
        transition(State.DONE);
      } else if ("SUCCESS".equals(status) || "NO_NEW_DATA".equals(status)) {
        detail = "Reservations, reviews and menu items are up to date.";
        transition(State.DONE);
      } else {
        detail = "Sync ended " + status + "; see Data health for details";
        transition(State.FAILED);
      }
    }
  }

  private void parkQuietly() {
    try {
      browser.park();
    } catch (CdpException e) {
      log.debug("Could not park the OpenTable browser: {}", e.getMessage());
    }
  }

  private void fail(String message) {
    synchronized (this) {
      cancelPollLocked();
      stopScreencastLocked();
      detail = message;
      transition(State.FAILED);
    }
  }

  private void transition(State next) {
    state = next;
    Viewer v = viewer;
    if (v != null) {
      Snapshot s = new Snapshot(state, mode, runStatus, detail, clock.instant());
      scheduler.execute(() -> v.onState(s));
    }
  }

  private void startScreencastLocked() {
    if (screencasting || viewer == null) {
      return;
    }
    try {
      browser.startScreencast(
          frame -> {
            Viewer v = viewer;
            if (v != null) {
              v.onFrame(frame);
            }
          });
      screencasting = true;
      detail = null;
    } catch (CdpException e) {
      detail = "Live view unavailable";
      log.warn("Could not start the OpenTable live view: {}", e.getMessage());
    }
  }

  private void stopScreencastLocked() {
    if (screencasting) {
      screencasting = false;
      try {
        browser.stopScreencast();
      } catch (CdpException e) {
        log.debug("Stopping the OpenTable live view failed: {}", e.getMessage());
      }
    }
  }

  private void schedulePollLocked() {
    cancelPollLocked();
    long millis = pollInterval.toMillis();
    poll = scheduler.scheduleWithFixedDelay(this::pollOnce, millis, millis, TimeUnit.MILLISECONDS);
  }

  private void cancelPollLocked() {
    if (poll != null) {
      poll.cancel(false);
      poll = null;
    }
  }
}
