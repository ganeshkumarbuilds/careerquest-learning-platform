package app;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.sql.Timestamp;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
class CareerController {
    private final JdbcTemplate db;
    private final AuthService auth;
    private final ProgressService progress;

    CareerController(JdbcTemplate db, AuthService auth, ProgressService progress) {
        this.db = db;
        this.auth = auth;
        this.progress = progress;
    }

    String career(String id) {
        return db.queryForList("SELECT career FROM users WHERE _id = ?", String.class, id)
            .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    @GetMapping({"/jobs", "/jobs/"})
    List<Map<String, Object>> jobs(@RequestHeader(value = "Authorization", required = false) String token) {
        return db.queryForList("""
            SELECT _id, __v, career, title, company, location, "applyLink", salary
            FROM jobs WHERE career = ? ORDER BY insertion_order
            """, career(auth.userId(token)));
    }

    @GetMapping({"/internships", "/internships/"})
    List<Map<String, Object>> internships(@RequestHeader(value = "Authorization", required = false) String token) {
        return db.queryForList("""
            SELECT _id, __v, career, title, company, location, "applyLink", stipend, duration, "createdAt", "updatedAt"
            FROM internships WHERE career = ? ORDER BY insertion_order
            """, career(auth.userId(token)));
    }

    @Transactional
    @GetMapping("/certificate/check")
    Map<String, Object> certificate(@RequestHeader(value = "Authorization", required = false) String token) {
        String id = auth.userId(token);
        // Serialize eligibility checks with progress updates and concurrent issuance.
        db.queryForList("SELECT _id FROM users WHERE _id = ? FOR UPDATE", String.class, id);
        ObjectNode user = progress.dashboard(id);
        user.retain("_id", "name", "career", "xp", "level", "badges", "quizzesPassed", "completedTasks",
            "completedLectures", "interviewScore", "certificates");
        Set<String> lectures = new HashSet<>();
        user.path("completedLectures").forEach(item -> lectures.add(item.asText()));
        for (JsonNode task : user.path("completedTasks")) {
            if (task.asText().startsWith("Lecture-")) lectures.add(task.asText().substring(8));
        }
        boolean eligible = user.path("level").asInt() >= 7 && user.path("quizzesPassed").size() >= 7
            && lectures.size() >= 5 && user.path("interviewScore").asInt() > 0;
        String track = user.path("career").asText();
        if (eligible && db.update("""
                INSERT INTO certificates (user_id, career) VALUES (?, ?)
                ON CONFLICT (user_id, career) DO NOTHING
                """, id, track) == 1) {
            db.update("UPDATE users SET \"updatedAt\" = clock_timestamp() WHERE _id = ?", id);
        }
        List<Timestamp> issued = db.queryForList("""
            SELECT "issuedAt" FROM certificates WHERE user_id = ? AND career = ?
            """, Timestamp.class, id, track);
        if (issued.isEmpty()) return Map.of("eligible", eligible, "user", user);
        return Map.of("eligible", eligible, "user", user, "issuedAt", issued.get(0).toInstant());
    }
}
