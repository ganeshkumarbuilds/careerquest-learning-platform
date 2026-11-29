# ---------- Build stage ----------
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app/server

COPY server/pom.xml .
RUN mvn dependency:go-offline -B

COPY client/src/data/roadmap.json /app/client/src/data/roadmap.json
COPY server/migrations ./migrations
COPY server/src ./src

RUN mvn -B package

# ---------- Run stage ----------
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/server/target/careerquest-1.0.0.jar app.jar
ENV PORT=8080
EXPOSE 8080
ENTRYPOINT ["java", "-Xmx384m", "-jar", "app.jar"]