# API Gateway (cổng 8080). Build jar trước: mvn -pl gateway -am package -DskipTests
# Chưa đưa vào docker compose. Khi chạy trong Docker, đặt USER_SERVICE_URL, VIDEO_SERVICE_URL,
# JWT_SECRET_KEY bằng biến môi trường (mặc định là localhost:8081 / localhost:8082).
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY target/gateway-1.0.0.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
