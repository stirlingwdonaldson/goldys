package com.goldys.platform.conversational.eval;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.reporting.ToolDispatcher;
import com.goldys.platform.reporting.ToolId;
import com.goldys.platform.reporting.ToolInput;
import com.goldys.platform.reporting.ToolResult;
import com.goldys.platform.widget.WidgetSpec;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Set;

public final class ConversationalEvalHarness {

  private ConversationalEvalHarness() {}

  public record ToolCall(ToolId tool, ToolInput input) {
    public ToolCall {
      if (tool == null) {
        throw new IllegalArgumentException("tool must not be null");
      }
      if (input == null) {
        throw new IllegalArgumentException("input must not be null");
      }
    }
  }

  public record Scenario(
      String name, String category, String question, UserRole role, List<ToolCall> goldenCalls) {
    public Scenario {
      if (name == null || name.isBlank()) {
        throw new IllegalArgumentException("name must not be blank");
      }
      if (category == null || category.isBlank()) {
        throw new IllegalArgumentException("category must not be blank");
      }
      if (question == null || question.isBlank()) {
        throw new IllegalArgumentException("question must not be blank");
      }
      if (role == null) {
        throw new IllegalArgumentException("role must not be null");
      }
      goldenCalls = goldenCalls == null ? List.of() : List.copyOf(goldenCalls);
    }
  }

  public record Step(ToolCall call, ToolResult result, RuntimeException failure) {
    public Step {
      if (call == null) {
        throw new IllegalArgumentException("call must not be null");
      }
    }

    public boolean succeeded() {
      return failure == null;
    }
  }

  public static final class ScriptedAgent {
    private final ToolDispatcher dispatcher;

    public ScriptedAgent(ToolDispatcher dispatcher) {
      this.dispatcher = dispatcher;
    }

    public List<Step> answer(Scenario scenario) {
      return scenario.goldenCalls().stream()
          .map(
              call -> {
                try {
                  return new Step(
                      call, dispatcher.dispatch(call.tool(), call.input(), scenario.role()), null);
                } catch (RuntimeException e) {
                  return new Step(call, null, e);
                }
              })
          .toList();
    }
  }

  public static final class WidgetSchemaValidator {
    private static final Set<String> ALLOWED_TYPES =
        Set.of("chart", "stat", "time-series", "bar-chart", "table", "ranked-list");

    private static final Set<String> ALLOWED_FORMATS =
        Set.of("currency", "number", "percent", "text");

    private final ObjectMapper mapper;
    private final int schemaVersion;

    public WidgetSchemaValidator(ObjectMapper mapper) {
      this.mapper = mapper;
      this.schemaVersion =
          loadSchema(mapper).at("/$defs/base/properties/schemaVersion/const").asInt();
    }

    public void assertValid(WidgetSpec widget) {
      JsonNode node = mapper.valueToTree(widget);

      assertThat(node.path("schemaVersion").asInt())
          .as("widget schemaVersion must match the contract")
          .isEqualTo(schemaVersion);

      String type = node.path("type").asText();
      assertThat(type).as("widget must declare one of the discriminated types").isIn(ALLOWED_TYPES);

      String id = node.path("id").asText();
      String title = node.path("title").asText();
      assertThat(id).as("widget id").isNotBlank();
      assertThat(title).as("widget title").isNotBlank();
      assertThat(title.length()).as("widget title must respect maxLength").isLessThanOrEqualTo(120);

      switch (type) {
        case "stat" -> assertFormat(node, "format");
        case "chart", "time-series", "bar-chart" -> {
          assertThat(node.has("series")).as("time-series/bar-chart must carry series").isTrue();
          node.path("series")
              .forEach(
                  s -> {
                    assertThat(s.path("key").asText()).as("series key").isNotBlank();
                    assertThat(s.path("label").asText()).as("series label").isNotBlank();
                    assertThat(s.has("points")).as("series points").isTrue();
                    s.path("points").forEach(p -> assertThat(p.has("x")).as("point x").isTrue());
                  });
          assertFormat(node, "yFormat");
        }
        case "table" -> {
          assertThat(node.has("columns")).as("table must carry columns").isTrue();
          assertThat(node.has("rows")).as("table must carry rows").isTrue();
          node.path("columns")
              .forEach(
                  c -> {
                    assertThat(c.path("key").asText()).as("column key").isNotBlank();
                    assertThat(c.path("label").asText()).as("column label").isNotBlank();
                  });
        }
        case "ranked-list" -> {
          assertThat(node.has("items")).as("ranked-list must carry items").isTrue();
          node.path("items")
              .forEach(i -> assertThat(i.path("label").asText()).as("item label").isNotBlank());
        }
        default -> throw new AssertionError("unhandled widget type: " + type);
      }
    }

    private void assertFormat(JsonNode node, String field) {
      if (node.has(field) && !node.get(field).isNull()) {
        assertThat(node.get(field).asText())
            .as("widget %s must be a constrained format", field)
            .isIn(ALLOWED_FORMATS);
      }
    }

    private static JsonNode loadSchema(ObjectMapper mapper) {
      for (Path candidate :
          List.of(
              Path.of("..", "docs", "contracts", "widget-spec.schema.json"),
              Path.of("docs", "contracts", "widget-spec.schema.json"))) {
        if (Files.isRegularFile(candidate)) {
          try {
            return mapper.readTree(Files.readString(candidate));
          } catch (Exception e) {
            throw new IllegalStateException("Could not read widget schema: " + candidate, e);
          }
        }
      }
      throw new IllegalStateException(
          "widget-spec.schema.json not found; run the test from backend/ or the repo root");
    }
  }
}
