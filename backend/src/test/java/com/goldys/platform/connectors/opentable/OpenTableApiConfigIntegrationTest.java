package com.goldys.platform.connectors.opentable;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.support.PostgresContainerConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Import;
import org.springframework.core.task.TaskExecutor;

@SpringBootTest(properties = "opentable.api-enabled=true")
@Import(PostgresContainerConfiguration.class)
class OpenTableApiConfigIntegrationTest {

  @Autowired ApplicationContext context;

  @Test
  void enablingTheAssistedSessionKeepsBootsAsyncExecutor() {
    assertThat(context.getBean("applicationTaskExecutor", TaskExecutor.class)).isNotNull();
  }
}
