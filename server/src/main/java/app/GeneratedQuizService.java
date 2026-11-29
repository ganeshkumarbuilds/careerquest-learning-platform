package app;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
class GeneratedQuizService {
    private final ObjectMapper mapper;
    private final AuthService auth;
    private final SecretKeySpec secret;

    GeneratedQuizService(ObjectMapper mapper, AuthService auth, @Value("${JWT_SECRET}") String jwtSecret) {
        this.mapper = mapper;
        this.auth = auth;
        this.secret = new SecretKeySpec(jwtSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    Map<String, Object> issue(String userId, String output) {
        JsonNode questions;
        try {
            questions = mapper.readTree(output.replaceFirst("(?i)^```(?:json)?\\s*", "").replaceFirst("\\s*```$", ""));
        } catch (JsonProcessingException e) {
            throw invalidGeneration();
        }
        if (questions == null || !questions.isArray() || questions.size() != 5) throw invalidGeneration();
        String nonce = UUID.randomUUID().toString();
        ObjectNode payload = mapper.createObjectNode().put("sub", userId).put("aud", "ai-quiz").put("nonce", nonce);
        ArrayNode sizes = payload.putArray("sizes"), tags = payload.putArray("tags");
        ArrayNode learnerQuestions = mapper.createArrayNode();
        for (JsonNode q : questions) {
            JsonNode options = q.path("options");
            if (!q.path("question").isTextual() || !options.isArray() || options.size() < 2 || !q.path("answer").isTextual()) {
                throw invalidGeneration();
            }
            int correct = -1;
            for (int i = 0; i < options.size(); i++) {
                if (!options.get(i).isTextual()) throw invalidGeneration();
                if (correct < 0 && options.get(i).equals(q.get("answer"))) correct = i;
            }
            if (correct < 0) throw invalidGeneration();
            tags.add(answerTag(nonce, learnerQuestions.size(), correct));
            sizes.add(options.size());
            learnerQuestions.addObject().put("question", q.get("question").textValue()).set("options", options);
        }
        return Map.of("ticket", auth.sign(payload, Duration.ofHours(2)), "questions", learnerQuestions);
    }

    int grade(String id, JsonNode body) {
        ObjectNode quiz;
        try {
            quiz = auth.verify(body.path("ticket").asText(""));
        } catch (ResponseStatusException invalidToken) {
            throw invalidTicket();
        }
        if (!"ai-quiz".equals(quiz.path("aud").asText()) || !id.equals(quiz.path("sub").asText())) throw invalidTicket();
        boolean tagged = quiz.has("tags");
        JsonNode key = quiz.path(tagged ? "tags" : "answers"), answers = body.path("answers");
        if (!key.isArray() || !answers.isArray() || answers.size() != key.size()) throw incomplete();
        int score = 0;
        for (int i = 0; i < answers.size(); i++) {
            JsonNode choice = answers.get(i);
            if (!choice.isIntegralNumber() || !choice.canConvertToInt() || choice.asInt() < 0
                    || (quiz.has("sizes") && choice.asInt() >= quiz.path("sizes").path(i).asInt())) throw incomplete();
            if (tagged ? key.get(i).asText().equals(answerTag(quiz.path("nonce").asText(), i, choice.asInt()))
                       : key.get(i).asInt() == choice.asInt()) score++;
        }
        return score;
    }

    // Keep the legacy HMAC input encoding so unexpired quizzes survive the Java deployment.
    private String answerTag(String nonce, int question, int choice) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(secret);
            String message = "[\"ai-quiz-answer\",\"" + nonce + "\"," + question + "," + choice + "]";
            return HexFormat.of().formatHex(mac.doFinal(message.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Unable to sign quiz answers", e);
        }
    }

    private static ResponseStatusException invalidTicket() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Generate a new quiz and retry");
    }

    private static ResponseStatusException incomplete() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Complete all questions");
    }

    private static ResponseStatusException invalidGeneration() {
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY, "The AI provider returned an incomplete quiz");
    }
}
