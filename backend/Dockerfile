FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml ./
RUN mvn -B dependency:go-offline
COPY src ./src
RUN mvn -B package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/ponte-api-1.0.0.jar app.jar
COPY mysql-preview-cert.pem .
RUN keytool -importcert -noprompt -alias mysql-preview -file mysql-preview-cert.pem \
    -keystore mysql-preview.p12 -storetype PKCS12 -storepass changeit
USER 10001
ENTRYPOINT ["java", "-jar", "app.jar"]
