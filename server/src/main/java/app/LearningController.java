package app;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
class LearningController {
    private final AuthService auth;
    private final ProgressService progress;
    private final LearningCatalog catalog;

    LearningController(AuthService auth, ProgressService progress, LearningCatalog catalog) {
        this.auth = auth;
        this.progress = progress;
        this.catalog = catalog;
    }

    @GetMapping("/roadmaps/{career}")
    Map<String,Object> roadmap(@PathVariable String career) {
        return catalog.roadmap(career);
    }

    @GetMapping("/xp/dashboard")
    JsonNode dashboard(@RequestHeader(value="Authorization", required=false) String header) {
        return progress.dashboard(auth.userId(header));
    }

    private static Map<String,Object> success(Map<String,Object> values) {
        var result = new LinkedHashMap<>(values);
        result.put("success", true);
        return result;
    }

    @PostMapping("/xp/complete")
    Map<String,Object> lecture(@RequestHeader(value="Authorization", required=false) String header,
                               @RequestBody JsonNode body) {
        return success(progress.lecture(auth.userId(header), body.path("topic").textValue()));
    }

    @PostMapping("/xp/complete-task")
    Map<String,Object> task(@RequestHeader(value="Authorization", required=false) String header,
                            @RequestBody JsonNode body) {
        return success(progress.task(auth.userId(header), body.path("taskKey").textValue()));
    }

    @PostMapping("/xp/apply-internship")
    Map<String,Object> internship(@RequestHeader(value="Authorization", required=false) String header,
                                  @RequestBody JsonNode body) {
        return success(progress.internship(auth.userId(header), body.path("internshipId").textValue()));
    }

    @GetMapping("/missions")
    List<Map<String,Object>> missions(@RequestHeader(value="Authorization", required=false) String header) {
        return progress.missionsFor(auth.userId(header));
    }

    @PostMapping("/missions/activity")
    Map<String,Object> activity(@RequestHeader(value="Authorization", required=false) String header,
                                @RequestBody JsonNode body) {
        String id = auth.userId(header);
        String type = body.path("type").textValue();
        if ("job".equals(type)) return progress.activity(id, type, 0);
        var score = body.path("score");
        if ("resume".equals(type) && score.isIntegralNumber() && score.canConvertToInt() &&
            score.intValue() >= 0 && score.intValue() <= 100) return progress.resume(id, score.intValue());
        throw ProgressService.bad("Invalid activity");
    }

    @GetMapping("/quiz")
    JsonNode quizzes(@RequestHeader(value="Authorization", required=false) String header) {
        auth.userId(header);
        return catalog.quizzes();
    }

    @PostMapping("/quiz/submit")
    Map<String,Object> submit(@RequestHeader(value="Authorization", required=false) String header,
                              @RequestBody JsonNode body) {
        String id = auth.userId(header);
        String key = body.path("quizKey").textValue();
        var questions = catalog.questions(key);
        var answers = body.path("answers");
        if (!answers.isArray() || answers.size() != questions.size()) {
            throw ProgressService.bad("Submit one answer for each question");
        }
        var correct = new ArrayList<Integer>();
        int score = 0;
        for (int i = 0; i < questions.size(); i++) {
            var response = answers.get(i);
            var question = questions.get(i);
            if (!response.isIntegralNumber() || !response.canConvertToInt() ||
                response.intValue() < 0 || response.intValue() >= question.path("options").size()) {
                throw ProgressService.bad("Submit one answer for each question");
            }
            int answer = question.path("answer").intValue();
            correct.add(answer);
            if (response.intValue() == answer) score++;
        }
        boolean passed = score >= 2;
        return Map.of("passed", passed, "score", score, "correct", correct,
                      "earned", passed ? progress.passQuiz(id, key).get("earned") : 0);
    }
}
