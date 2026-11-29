package app;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.ByteArrayOutputStream;
import java.time.Duration;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.mock.web.MockMultipartHttpServletRequest;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

class CareerToolsTest {
    private final ObjectMapper json = new ObjectMapper();
    private final AuthService auth = new AuthService(json, "test-secret");
    private final GeneratedQuizService quizzes = new GeneratedQuizService(json, auth, "test-secret");

    @Test
    void legacyQuizTagsStillGradeAndBindToTheLearner() {
        ObjectNode payload = json.createObjectNode().put("sub", "learner").put("aud", "ai-quiz").put("nonce", "legacy");
        payload.putArray("sizes").add(2);
        payload.putArray("tags").add("baac8cb496c0c22f45a0e933c4da895ecc9c8b5e750b7e359135cbc112c2545f");
        ObjectNode body = json.createObjectNode().put("ticket", auth.sign(payload, Duration.ofHours(1)));
        body.putArray("answers").add(1);
        assertEquals(1, quizzes.grade("learner", body));
        assertThrows(ResponseStatusException.class, () -> quizzes.grade("someone-else", body));
        body.putArray("answers").add(0);
        assertEquals(0, quizzes.grade("learner", body));
        body.putArray("answers").add(2);
        assertThrows(ResponseStatusException.class, () -> quizzes.grade("learner", body));
    }

    @Test
    void extractsUploadedPdfAndWordTextAndRejectsBrokenDocuments() throws Exception {
        try (var docx = getClass().getResourceAsStream("/resume.docx")) {
            assertNotNull(docx);
            assertTrue(extract("resume.docx", docx.readAllBytes()).contains("Engineering resume"));
        }
        try (var pdf = new PDDocument(); var output = new ByteArrayOutputStream()) {
            var page = new PDPage();
            pdf.addPage(page);
            try (var stream = new PDPageContentStream(pdf, page)) {
                stream.beginText();
                stream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                stream.newLineAtOffset(20, 620);
                stream.showText("Engineering resume");
                stream.endText();
            }
            pdf.save(output);
            assertTrue(extract("resume.pdf", output.toByteArray()).contains("Engineering resume"));
        }
        var error = assertThrows(ResponseStatusException.class, () -> extract("broken.docx", new byte[]{1, 2, 3}));
        assertEquals(422, error.getStatusCode().value());
    }

    private String extract(String filename, byte[] bytes) {
        var request = new MockMultipartHttpServletRequest();
        request.addFile(new MockMultipartFile("resume", filename, "application/octet-stream", bytes));
        String token = auth.sign(json.createObjectNode().put("id", "learner"), Duration.ofMinutes(1));
        return new ResumeController(auth).extract("Bearer " + token, request).get("text");
    }
}
