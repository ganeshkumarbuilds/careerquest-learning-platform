package app;

import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;
import java.util.Map;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.hwpf.HWPFDocument;
import org.apache.poi.hwpf.extractor.WordExtractor;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.MultipartHttpServletRequest;
import org.springframework.web.server.ResponseStatusException;

@RestController
class ResumeController {
    private final AuthService auth;

    ResumeController(AuthService auth) {
        this.auth = auth;
    }

    @PostMapping(value = "/api/resume/extract", consumes = "multipart/form-data")
    Map<String, String> extract(@RequestHeader(value = "Authorization", required = false) String token,
                                MultipartHttpServletRequest request) {
        auth.userId(token);
        MultipartFile file = request.getFile("resume");
        if (file == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select a resume file");
        if (request.getMultiFileMap().size() != 1 || request.getFiles("resume").size() != 1
                || !request.getParameterMap().isEmpty() || file.getSize() > 5L * 1024 * 1024) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Upload one document, up to 5 MB");
        }
        String name = String.valueOf(file.getOriginalFilename()).toLowerCase(Locale.ROOT);
        String text;
        try {
            if (name.endsWith(".pdf")) {
                try (PDDocument pdf = Loader.loadPDF(file.getBytes())) {
                    text = new PDFTextStripper().getText(pdf);
                }
            } else if (name.endsWith(".docx")) {
                try (InputStream input = file.getInputStream(); XWPFDocument word = new XWPFDocument(input);
                     XWPFWordExtractor extractor = new XWPFWordExtractor(word)) {
                    text = extractor.getText();
                }
            } else if (name.endsWith(".doc")) {
                try (InputStream input = file.getInputStream(); HWPFDocument word = new HWPFDocument(input);
                     WordExtractor extractor = new WordExtractor(word)) {
                    text = extractor.getText();
                }
            } else {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select a PDF or Word document");
            }
        } catch (ResponseStatusException e) {
            throw e;
        } catch (IOException | RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Unable to read this document");
        }
        if (text.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "The document contains no readable text");
        }
        return Map.of("text", text);
    }
}
