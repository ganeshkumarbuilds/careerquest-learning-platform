package app;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.regex.Pattern;

@Service
public class ProgressService {
    private static final String PROFILE = "SELECT (to_jsonb(u) - 'password' - 'insertion_order')::text FROM users u WHERE _id=?";
    private static final Pattern TASK = Pattern.compile("level-([0-9])-task-([0-9])");
    private static final int[] THRESHOLDS = {400, 900, 1800, 3000, 4500, 6500};
    private final JdbcTemplate db;
    private final ObjectMapper json;
    private final LearningCatalog catalog;

    ProgressService(JdbcTemplate db, ObjectMapper json, LearningCatalog catalog) {
        this.db = db;
        this.json = json;
        this.catalog = catalog;
    }

    static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private ObjectNode profile(String id, boolean lock) {
        var rows = db.queryForList(PROFILE + (lock ? " FOR UPDATE" : ""), String.class, id);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        try {
            return (ObjectNode) json.readTree(rows.get(0));
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Invalid profile returned by database", ex);
        }
    }

    public ObjectNode dashboard(String id) {
        ObjectNode user = profile(id, false);
        user.set("certificates", json.valueToTree(db.queryForList("""
                SELECT _id, career, "issuedAt" FROM certificates WHERE user_id=? ORDER BY insertion_order
                """, id)));
        return user;
    }

    private List<Map<String,Object>> missions() {
        return db.queryForList("""
                SELECT _id,__v,title,description,"missionType","xpReward" FROM missions ORDER BY insertion_order
                """);
    }

    public List<Map<String,Object>> missionsFor(String id) {
        var daily = profile(id, false).path("daily");
        boolean today = LocalDate.now(ZoneOffset.UTC).toString().equals(daily.path("day").asText());
        var missions = missions();
        for (var mission : missions) {
            mission.put("completed", today && contains(daily.path("missions"), (String) mission.get("_id")));
        }
        return missions;
    }

    private static boolean contains(JsonNode array, String value) {
        for (var item : array) if (value.equals(item.textValue())) return true;
        return false;
    }

    private static boolean add(ObjectNode object, String field, String value) {
        ArrayNode list = object.withArray(field);
        if (contains(list, value)) return false;
        list.add(value);
        return true;
    }

    private record Activity(String type, int xp) {}

    static int levelFor(int xp) {
        int level = 1;
        for (int threshold : THRESHOLDS) if (xp >= threshold) level++;
        return level;
    }

    static int recordActivity(ObjectNode user, String activityType, int activityXP,
                              List<Map<String,Object>> missions, Instant now) {
        LocalDate day = LocalDate.ofInstant(now, ZoneOffset.UTC);
        LocalDate previous = OffsetDateTime.parse(user.path("lastActiveDate").asText())
                .atZoneSameInstant(ZoneOffset.UTC).toLocalDate();
        int streak = user.path("streak").asInt();
        if (!day.equals(previous) || streak == 0) {
            streak = day.minusDays(1).equals(previous) ? streak + 1 : 1;
        }
        user.put("streak", streak).put("lastActiveDate", now.toString());
        ObjectNode daily = (ObjectNode) user.path("daily");
        if (!day.toString().equals(daily.path("day").asText())) {
            daily = user.putObject("daily").put("day", day.toString()).put("bonus", false);
            daily.putArray("missions");
            daily.putArray("activities");
        }
        int baseXP = daily.path("baseXP").asInt() + activityXP;
        daily.put("baseXP", baseXP);
        add(daily, "activities", activityType);
        int earned = activityXP;
        boolean all = !missions.isEmpty();
        for (var mission : missions) {
            String type = (String) mission.get("missionType");
            String key = (String) mission.get("_id");
            boolean done = contains(daily.path("activities"), type) || "streak".equals(type) ||
                           ("xp".equals(type) && baseXP >= 100);
            if (done && add(daily, "missions", key)) earned += (int) mission.get("xpReward");
            all &= contains(daily.path("missions"), key);
        }
        if (all && !daily.path("bonus").asBoolean()) {
            daily.put("bonus", true);
            earned += 50;
        }
        int xp = user.path("xp").asInt() + earned;
        int level = levelFor(xp);
        user.put("xp", xp).put("level", level);
        if (xp >= 50) add(user, "badges", "🚀 Beginner");
        if (xp >= 200) add(user, "badges", "⚡ Learner");
        if (xp >= 500) add(user, "badges", "🏆 Champion");
        if (level >= 5) add(user, "badges", "🎯 Master");
        if (level >= 7) add(user, "badges", "👑 Legend");
        if (streak >= 7) add(user, "badges", "🔥 Dedicated");
        return earned;
    }

    private Map<String,Object> change(String id, Function<ObjectNode,Activity> operation) {
        // Lock before reading so concurrent awards see the previous transaction's changes.
        ObjectNode user = profile(id, true);
        ObjectNode before = user.deepCopy();
        var activity = operation.apply(user);
        int earned = activity == null ? 0 : recordActivity(user, activity.type, activity.xp, missions(), Instant.now());
        if (!before.equals(user)) {
            db.update("""
                    UPDATE users u SET xp=p.xp, level=p.level, streak=p.streak, badges=p.badges,
                      daily=p.daily, "completedTasks"=p."completedTasks", "quizzesPassed"=p."quizzesPassed",
                      "completedLectures"=p."completedLectures", "lastActiveDate"=p."lastActiveDate",
                      "resumeScore"=p."resumeScore", "interviewScore"=p."interviewScore",
                      __v=u.__v+1, "updatedAt"=clock_timestamp()
                    FROM jsonb_populate_record(null::users, cast(? as jsonb)) p WHERE u._id=?
                    """, user.toString(), id);
        }
        return Map.of("xp", user.path("xp").asInt(), "level", user.path("level").asInt(),
                      "streak", user.path("streak").asInt(), "badges", user.path("badges"),
                      "completedTasks", user.path("completedTasks"), "earned", earned);
    }

    @Transactional
    public Map<String,Object> activity(String id, String type, int xp) {
        return change(id, user -> new Activity(type, xp));
    }

    @Transactional
    public Map<String,Object> resume(String id, int score) {
        return change(id, user -> {
            user.put("resumeScore", score);
            return new Activity("resume", 0);
        });
    }

    @Transactional
    public Map<String,Object> interview(String id, String key, int score) {
        return change(id, user -> {
            user.put("interviewScore", Math.max(score, user.path("interviewScore").asInt()));
            if (!add(user, "completedTasks", key)) return null;
            int xp = score >= 9 ? 100 : score >= 7 ? 75 : score >= 5 ? 50 : 20;
            return new Activity("interview", xp);
        });
    }

    @Transactional
    public Map<String,Object> lecture(String id, String topic) {
        if (topic == null || !topic.startsWith("Lecture-")) throw bad("Invalid lecture");
        String title = topic.substring("Lecture-".length());
        return change(id, user -> {
            if (!add(user, "completedTasks", topic)) {
                add(user, "completedLectures", title);
                return null;
            }
            var topics = catalog.topics(user.path("career").asText());
            if (!topics.findValuesAsText("title").contains(title)) throw bad("Unknown lecture");
            add(user, "completedLectures", title);
            return new Activity("lecture", 10);
        });
    }

    @Transactional
    public Map<String,Object> task(String id, String key) {
        var match = TASK.matcher(key == null ? "" : key);
        if (!match.matches()) throw bad("Invalid task");
        return change(id, user -> {
            var level = catalog.levels(user.path("career").asText()).path(Integer.parseInt(match.group(1)));
            if (!level.path("tasks").path(Integer.parseInt(match.group(2))).isTextual() ||
                user.path("xp").asInt() < level.path("xp").asInt()) throw bad("Task unavailable");
            if (!add(user, "completedTasks", key)) throw bad("Task already completed");
            return new Activity("roadmap", 80);
        });
    }

    @Transactional
    public Map<String,Object> internship(String id, String internshipId) {
        if (internshipId == null || !internshipId.matches("[a-fA-F0-9]{24}")) throw bad("Invalid internship");
        return change(id, user -> {
            boolean exists = Boolean.TRUE.equals(db.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM internships WHERE _id=? AND career=?)", Boolean.class,
                internshipId, user.path("career").asText()));
            if (!exists) throw bad("Unknown internship");
            if (!add(user, "completedTasks", "internship-" + internshipId)) throw bad("Already rewarded");
            return new Activity("internship", 50);
        });
    }

    @Transactional
    public Map<String,Object> passQuiz(String id, String key) {
        return change(id, user -> add(user, "quizzesPassed", key) ? new Activity("quiz", 150) : null);
    }
}
