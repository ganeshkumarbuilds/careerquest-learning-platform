package app;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;

@Service
public class AuthService {
    private static final Base64.Encoder ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder DECODER = Base64.getUrlDecoder();
    private static final String HEADER = encode("{\"alg\":\"HS256\",\"typ\":\"JWT\"}");
    private final ObjectMapper json;
    private final SecretKeySpec key;

    AuthService(ObjectMapper json, @Value("${JWT_SECRET}") String secret) {
        if (secret.isBlank()) throw new IllegalArgumentException("JWT_SECRET is required");
        this.json = json;
        this.key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    private static String encode(String value) {
        return ENCODER.encodeToString(value.getBytes(StandardCharsets.UTF_8));
    }

    private byte[] mac(String value) {
        try {
            Mac signer = Mac.getInstance("HmacSHA256");
            signer.init(key);
            return signer.doFinal(value.getBytes(StandardCharsets.US_ASCII));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Cannot initialize JWT signer", ex);
        }
    }

    public String sign(ObjectNode payload, Duration ttl) {
        long issued = Instant.now().getEpochSecond();
        ObjectNode claims = payload.deepCopy().put("iat", issued).put("exp", issued + ttl.toSeconds());
        String signed = HEADER + "." + encode(claims.toString());
        return signed + "." + ENCODER.encodeToString(mac(signed));
    }

    public ObjectNode verify(String token) {
        try {
            String[] parts = token.split("\\.", -1);
            if (parts.length != 3 || !MessageDigest.isEqual(mac(parts[0] + "." + parts[1]), DECODER.decode(parts[2]))) {
                throw invalid();
            }
            if (!"HS256".equals(json.readTree(DECODER.decode(parts[0])).path("alg").textValue())) throw invalid();
            ObjectNode claims = (ObjectNode) json.readTree(DECODER.decode(parts[1]));
            long now = Instant.now().getEpochSecond();
            if (!claims.path("exp").isIntegralNumber() || claims.path("exp").asLong() <= now ||
                (claims.has("nbf") && (!claims.path("nbf").isIntegralNumber() || claims.path("nbf").asLong() > now))) {
                throw invalid();
            }
            return claims;
        } catch (Exception ex) {
            throw invalid();
        }
    }

    public String userId(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) throw invalid();
        ObjectNode claims = verify(authorization.substring(7));
        String id = claims.path("id").textValue();
        if (id == null || id.isBlank() || claims.has("aud")) throw invalid();
        return id;
    }

    private static ResponseStatusException invalid() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid token");
    }
}
