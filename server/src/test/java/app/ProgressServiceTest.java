package app;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ProgressServiceTest {
    private ObjectNode user(int xp, int streak, String lastActive) {
        var user = new ObjectMapper().createObjectNode().put("xp", xp).put("streak", streak)
                .put("lastActiveDate", lastActive);
        user.putObject("daily");
        user.putArray("badges");
        return user;
    }

    @Test
    void dailyMissionAndCompletionBonusResetAtUtcMidnight() {
        var user = user(0, 3, "2026-01-01T23:59:00Z");
        var missions = List.of(Map.<String,Object>of("_id", "q", "missionType", "quiz", "xpReward", 50));
        Instant nextDay = Instant.parse("2026-01-02T00:01:00Z");
        assertEquals(250, ProgressService.recordActivity(user, "quiz", 150, missions, nextDay));
        assertEquals(4, user.path("streak").asInt());
        assertEquals(0, ProgressService.recordActivity(user, "quiz", 0, missions, nextDay));
        assertEquals(100, ProgressService.recordActivity(user, "quiz", 0, missions, Instant.parse("2026-01-05T00:01:00Z")));
        assertEquals(1, user.path("streak").asInt());
        assertEquals(350, user.path("xp").asInt());
    }

    @Test
    void awardsCrossEachLevelThresholdAndCapAtSeven() {
        Instant now = Instant.parse("2026-02-01T12:00:00Z");
        int[] thresholds = {0,400,900,1800,3000,4500,6500};
        for (int i = 0; i < thresholds.length; i++) {
            var user = user(Math.max(0, thresholds[i] - 1), 0, now.toString());
            ProgressService.recordActivity(user, "lecture", 0, List.of(), now);
            assertEquals(Math.max(1, i), user.path("level").asInt());
            ProgressService.recordActivity(user, "lecture", 1, List.of(), now);
            assertEquals(i+1, user.path("level").asInt());
        }
        var user = user(6500, 0, now.toString());
        ProgressService.recordActivity(user, "lecture", 10000, List.of(), now);
        assertEquals(7, user.path("level").asInt());
    }
}
