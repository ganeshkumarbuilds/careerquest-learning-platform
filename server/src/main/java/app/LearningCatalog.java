package app;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@Service
class LearningCatalog {
    private final JdbcTemplate db;
    private final ObjectMapper json;
    private final JsonNode tracks;
    private final ArrayNode bank;
    private final ArrayNode publicBank;

    LearningCatalog(JdbcTemplate db, ObjectMapper json) throws IOException {
        this.db = db;
        this.json = json;
        try (var roadmaps = new ClassPathResource("catalog/roadmap.json").getInputStream();
             var quizzes = new ClassPathResource("catalog/quiz.json").getInputStream()) {
            tracks = json.readTree(roadmaps);
            bank = (ArrayNode) json.readTree(quizzes);
        }
        publicBank = bank.deepCopy();
        for (var quiz : publicBank) {
            for (var question : quiz.path("questions")) {
                ((com.fasterxml.jackson.databind.node.ObjectNode) question).remove("answer");
            }
        }
    }

    JsonNode levels(String career) {
        return tracks.path(career);
    }

    JsonNode quizzes() {
        return publicBank;
    }

    JsonNode questions(String key) {
        for (var quiz : bank) {
            if (("quiz-level-" + quiz.path("level").asInt()).equals(key)) return quiz.path("questions");
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Submit one answer for each question");
    }

    ArrayNode topics(String career) {
        List<Map<String,Object>> saved = db.queryForList("""
                SELECT t._id, t.title, t.description, t."lectureUrl", t."xpReward"
                FROM roadmap_topics t JOIN roadmaps r ON t.roadmap_id = r._id
                WHERE r.career = ? ORDER BY t.position
                """, career);
        if (!saved.isEmpty()) {
            ArrayNode topics = json.valueToTree(saved);
            var resources = new java.util.HashMap<String, JsonNode>();
            for (var level : levels(career)) {
                for (var resource : level.path("resources")) resources.put(resource.path("title").asText(), resource);
            }
            for (var topic : topics) {
                var resource = resources.get(topic.path("title").asText());
                if (resource != null) ((ObjectNode) topic).set("lectureUrl", resource.get("url"));
            }
            return topics;
        }
        ArrayNode topics = json.createArrayNode();
        for (var level : levels(career)) {
            for (var resource : level.path("resources")) {
                topics.addObject().put("title", resource.path("title").asText())
                      .put("description", level.path("title").asText()).put("lectureUrl", resource.path("url").asText());
            }
        }
        return topics;
    }

    Map<String,Object> roadmap(String career) {
        ArrayNode topics = topics(career);
        var levels = levels(career);
        if (levels.isMissingNode() && topics.isEmpty() &&
            !Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM roadmaps WHERE career=?)", Boolean.class, career))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Roadmap not found");
        }
        return Map.of("roadmap", Map.of("career", career, "topics", topics),
                      "levels", levels.isArray() ? levels : List.of());
    }
}
