package app;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.bcrypt.BCrypt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AccountController {
    private final JdbcTemplate db;
    private final AuthService auth;
    private final LearningCatalog catalog;
    private final ObjectMapper json;
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder();

    AccountController(JdbcTemplate db, AuthService auth, LearningCatalog catalog, ObjectMapper json) {
        this.db = db;
        this.auth = auth;
        this.catalog = catalog;
        this.json = json;
    }

    private static String required(JsonNode body, String key) {
        var value = body.path(key).textValue();
        if (value == null || value.isBlank()) throw ProgressService.bad("Please complete all required fields");
        return value;
    }

    private Map<String,Object> session(Map<String,Object> user) {
        String token = auth.sign(json.createObjectNode().put("id", (String) user.get("id")), Duration.ofDays(7));
        return Map.of("user", user, "token", token);
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String,Object> register(@RequestBody JsonNode body) {
        String name = required(body, "name");
        String email = required(body, "email").trim();
        if (!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) throw ProgressService.bad("Enter a valid email address");
        String password = required(body, "password");
        String career = body.has("career") ? required(body, "career") : "Full Stack Dev";
        if (catalog.levels(career).isMissingNode()) throw ProgressService.bad("Please complete all required fields");
        if (password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72) {
            throw ProgressService.bad("Password must be 72 UTF-8 bytes or fewer");
        }
        try {
            return session(db.queryForMap("""
                    INSERT INTO users (name,email,password,career) VALUES (?,?,?,?)
                    RETURNING _id AS id,name,email,career,xp,level
                    """, name, email, passwords.encode(password), career));
        } catch (DuplicateKeyException ex) {
            throw ProgressService.bad("User already exists");
        }
    }

    @PostMapping("/login")
    public Map<String,Object> login(@RequestBody JsonNode body) {
        String email = required(body, "email");
        String password = required(body, "password");
        var rows = db.query("""
                SELECT _id AS id,name,email,career,xp,level,streak,badges,password FROM users WHERE email=?
                """, (rs, index) -> {
            var user = new java.util.LinkedHashMap<String,Object>();
            for (String field : List.of("id","name","email","career","xp","level","streak","password")) {
                user.put(field, rs.getObject(field));
            }
            user.put("badges", Arrays.asList((String[]) rs.getArray("badges").getArray()));
            return user;
        }, email);
        if (rows.isEmpty()) throw ProgressService.bad("Invalid credentials");
        var user = rows.get(0);
        String hash = (String) user.remove("password");
        byte[] bytes = password.getBytes(java.nio.charset.StandardCharsets.UTF_8);
        // bcryptjs accepted longer passwords and used their first 72 UTF-8 bytes.
        boolean valid = bytes.length <= 72 ? passwords.matches(password, hash) :
                BCrypt.checkpw(Arrays.copyOf(bytes, 72), hash);
        if (!valid) throw ProgressService.bad("Invalid credentials");
        return session(user);
    }

    @GetMapping("/leaderboard")
    public List<Map<String,Object>> leaderboard() {
        return db.queryForList("SELECT _id,name,career,xp,level FROM users ORDER BY xp DESC,insertion_order");
    }
}
