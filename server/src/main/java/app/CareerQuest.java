package app;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.web.embedded.tomcat.TomcatServletWebServerFactory;
import org.springframework.boot.web.server.WebServerFactoryCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@SpringBootApplication
@RestController
public class CareerQuest {
    public static void main(String[] args) {
        SpringApplication.run(CareerQuest.class, args);
    }

    @Bean
    DataSource dataSource(@Value("${DATABASE_URL}") String connectionString) {
        URI uri;
        try {
            uri = URI.create(connectionString);
            if (!List.of("postgres", "postgresql").contains(uri.getScheme()) || uri.getHost() == null) {
                throw new IllegalArgumentException();
            }
        } catch (IllegalArgumentException ex) {
            throw new IllegalStateException("DATABASE_URL must be a PostgreSQL connection URI");
        }
        HikariConfig config = new HikariConfig();
        String authority = uri.getHost() + (uri.getPort() < 0 ? "" : ":" + uri.getPort());
        String query = uri.getRawQuery();
        config.setJdbcUrl("jdbc:postgresql://" + authority + uri.getRawPath() +
            (query == null ? "" : "?" + query.replace("channel_binding=", "channelBinding=")));
        if (uri.getRawUserInfo() != null) {
            String[] credentials = uri.getRawUserInfo().split(":", 2);
            config.setUsername(decode(credentials[0]));
            if (credentials.length == 2) config.setPassword(decode(credentials[1]));
        }
        return new HikariDataSource(config);
    }

    private static String decode(String value) {
        return URLDecoder.decode(value.replace("+", "%2B"), StandardCharsets.UTF_8);
    }

    @Bean
    org.springframework.beans.factory.InitializingBean schemaReadiness(JdbcTemplate db) {
        return () -> {
            List<String> migrations = db.queryForList("SELECT name FROM careerquest_migrations ORDER BY name", String.class);
            Integer tables = db.queryForObject("""
                SELECT count(*) FROM information_schema.tables WHERE table_schema = current_schema()
                AND table_type = 'BASE TABLE' AND table_name IN
                ('users','missions','roadmaps','roadmap_topics','jobs','internships','certificates')
                """, Integer.class);
            if (!List.of("001-fresh-postgres.sql").equals(migrations) || tables == null || tables != 7) {
                throw new IllegalStateException("CareerQuest schema is not ready. Check the database configuration.");
            }
        };
    }

    @Bean
    WebServerFactoryCustomizer<TomcatServletWebServerFactory> encodedCareerPaths() {
        return factory -> factory.addConnectorCustomizers(connector -> connector.setEncodedSolidusHandling("passthrough"));
    }

    @Bean
    WebMvcConfigurer apiCors(@Value("${CLIENT_ORIGINS:}") String[] origins) {
        return new WebMvcConfigurer() {
            @Override public void addCorsMappings(CorsRegistry registry) {
                registry.addMapping("/api/**")
                        .allowedOrigins("https://careerquest-frontend.vercel.app",
                                "https://careerquest-frontend-lxg628x04-ganesh-projects2.vercel.app")
                        .allowedOriginPatterns(origins)
                        .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                        .allowedHeaders("*")
                        .allowCredentials(false);
            }
        };
    }

    @GetMapping("/")
    public Map<String, Object> health() {
        return Map.of("success", true, "message", "CareerQuest API running");
    }
}
