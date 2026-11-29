package app;

import java.util.Map;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<?> apiError(ResponseStatusException error) {
        String reason = error.getReason();
        return ResponseEntity.status(error.getStatusCode()).body(Map.of("msg", reason == null ? "Request failed" : reason));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<?> invalidJson() {
        return ResponseEntity.badRequest().body(Map.of("msg", "Invalid JSON body"));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<?> oversized() {
        return ResponseEntity.badRequest().body(Map.of("msg", "Resume must be 5 MB or smaller"));
    }

    @ExceptionHandler(DataAccessException.class)
    ResponseEntity<?> databaseError(DataAccessException error) {
        // SQL exception messages can contain complete account rows.
        LoggerFactory.getLogger(ApiErrors.class).error("Database operation failed ({})", error.getClass().getSimpleName());
        return ResponseEntity.internalServerError().body(Map.of("msg", "Server error"));
    }
}
