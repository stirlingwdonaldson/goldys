# syntax=docker/dockerfile:1
FROM eclipse-temurin:25-jdk AS build
WORKDIR /workspace
COPY gradlew gradlew.bat ./
COPY gradle ./gradle
COPY build.gradle settings.gradle gradle.properties ./
RUN ./gradlew dependencies --no-daemon

COPY src ./src
RUN ./gradlew bootJar --no-daemon
FROM eclipse-temurin:25-jre AS runtime-base
RUN useradd --system --uid 1001 app
WORKDIR /app
USER app
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]

FROM runtime-base AS prebuilt
COPY build/libs/app.jar app.jar

FROM runtime-base AS runtime
COPY --from=build /workspace/build/libs/app.jar app.jar
