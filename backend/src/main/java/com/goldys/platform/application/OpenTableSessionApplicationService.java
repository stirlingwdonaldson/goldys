package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.connectors.opentable.session.InputEvent;
import com.goldys.platform.connectors.opentable.session.OpenTableSessionService;
import com.goldys.platform.connectors.opentable.session.OpenTableSessionService.Mode;
import com.goldys.platform.connectors.opentable.session.OpenTableSessionService.Snapshot;
import com.goldys.platform.connectors.opentable.session.OpenTableSessionService.Viewer;
import com.goldys.platform.connectors.opentable.session.ScreencastFrame;
import java.time.Instant;
import java.util.Locale;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

@Service
public class OpenTableSessionApplicationService {
  private static final ResourceKey RESOURCE = new ResourceKey("connectors.opentable.session");

  public record SessionState(
      String state, String mode, String runStatus, String detail, Instant at) {}

  public record Frame(String jpegBase64, int width, int height) {}

  public interface Listener {
    void onState(SessionState state);

    void onFrame(Frame frame);

    void onClosed();
  }

  public record Input(
      String type,
      String action,
      Double x,
      Double y,
      String button,
      Integer clickCount,
      Double deltaX,
      Double deltaY,
      String key,
      Integer modifiers,
      String text) {
    @Override
    public String toString() {
      return "Input[" + type + "]";
    }
  }

  private final ObjectProvider<OpenTableSessionService> sessions;
  private final PermissionService permissions;

  public OpenTableSessionApplicationService(
      ObjectProvider<OpenTableSessionService> sessions, PermissionService permissions) {
    this.sessions = sessions;
    this.permissions = permissions;
  }

  public boolean isAvailable() {
    return sessions.getIfAvailable() != null;
  }

  public SessionState state(UserRole role) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return toState(session().snapshot());
  }

  public SessionState start(UserRole role, String mode) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    Mode parsed =
        mode == null ? Mode.INCREMENTAL : Mode.valueOf(mode.trim().toUpperCase(Locale.ROOT));
    return toState(session().start(parsed));
  }

  public boolean input(UserRole role, Input input) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    return session().input(toEvent(input));
  }

  public void end(UserRole role, boolean signOut) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    session().end(signOut);
  }

  public Runnable watch(UserRole role, Listener listener) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    OpenTableSessionService session = session();
    Viewer viewer =
        new Viewer() {
          @Override
          public void onState(Snapshot snapshot) {
            listener.onState(toState(snapshot));
          }

          @Override
          public void onFrame(ScreencastFrame frame) {
            listener.onFrame(new Frame(frame.jpegBase64(), frame.width(), frame.height()));
          }

          @Override
          public void onClosed() {
            listener.onClosed();
          }
        };
    session.attach(viewer);
    return () -> session.detach(viewer);
  }

  private OpenTableSessionService session() {
    OpenTableSessionService session = sessions.getIfAvailable();
    if (session == null) {
      throw new IllegalStateException("OpenTable assisted sync is not enabled");
    }
    return session;
  }

  private static SessionState toState(Snapshot s) {
    return new SessionState(s.state().name(), s.mode().name(), s.runStatus(), s.detail(), s.at());
  }

  static InputEvent toEvent(Input in) {
    if (in == null || in.type() == null) {
      throw new IllegalArgumentException("Input type is required");
    }
    return switch (in.type()) {
      case "mouse" ->
          new InputEvent.Mouse(
              InputEvent.MouseAction.valueOf(upper(in.action())),
              require(in.x()),
              require(in.y()),
              in.button() == null ? null : InputEvent.MouseButton.valueOf(upper(in.button())),
              in.clickCount() == null ? 0 : in.clickCount());
      case "wheel" ->
          new InputEvent.Wheel(
              require(in.x()), require(in.y()), orZero(in.deltaX()), orZero(in.deltaY()));
      case "key" ->
          new InputEvent.Key(
              InputEvent.KeyAction.valueOf(upper(in.action())),
              in.key(),
              in.modifiers() == null ? 0 : in.modifiers());
      case "text" -> new InputEvent.Text(in.text());
      default -> throw new IllegalArgumentException("Unknown input type");
    };
  }

  private static String upper(String value) {
    if (value == null) {
      throw new IllegalArgumentException("Input action is required");
    }
    return value.trim().toUpperCase(Locale.ROOT);
  }

  private static double require(Double value) {
    if (value == null) {
      throw new IllegalArgumentException("Input coordinates are required");
    }
    return value;
  }

  private static double orZero(Double value) {
    return value == null ? 0 : value;
  }
}
