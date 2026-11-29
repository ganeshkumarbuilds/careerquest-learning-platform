package app;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
class OpenRouterClient {
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
    private final ObjectMapper json;
    private final String key;
    private final String model;
    private final URI endpoint;

    OpenRouterClient(ObjectMapper json, @Value("${OPENROUTER_API_KEY:}") String key,
               @Value("${OPENROUTER_BASE_URL:https://openrouter.ai/api/v1}") String baseUrl,
               @Value("${OPENROUTER_MODEL:openrouter/free}") String model) {
        this.json = json;
        this.key = key;
        this.model = model;
        this.endpoint = URI.create(baseUrl.replaceAll("/+$", "") + "/chat/completions");
    }

    String complete(String system, String prompt) {
        if (key.isBlank()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "AI service is unavailable");
        var messages = List.of(Map.of("role", "system", "content", system), Map.of("role", "user", "content", prompt));
        try {
            var request = HttpRequest.newBuilder(endpoint)
                .timeout(Duration.ofSeconds(45))
                .header("Authorization", "Bearer " + key)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of("model", model, "messages", messages))))
                .build();
            var response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 429) throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS, "AI request limit reached. Please try again later.");
            if (response.statusCode() / 100 != 2) throw unavailable();
            JsonNode root = json.readTree(response.body());
            String content = root == null ? "" : root.at("/choices/0/message/content").asText("");
            if (content.isBlank()) throw unavailable();
            return content.trim();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw unavailable();
        } catch (IOException e) {
            throw unavailable();
        }
    }

    private static ResponseStatusException unavailable() {
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY, "The AI provider could not complete this request");
    }
}
