const router = require("express").Router();
const multer = require("multer");
const auth = require("../middleware/auth");
const WordExtractor = require("word-extractor");
const upload = multer({ limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 } });

router.post("/extract", auth, (req, res, next) => {
  upload.single("resume")(req, res, err => {
    if (err) return res.status(400).json({ msg: "Upload one document, up to 5 MB" });
    next();
  });
}, async (req, res) => {
  if (!req.file) return res.status(400).json({ msg: "Select a resume file" });
  let parser;
  try {
    const { buffer, originalname } = req.file;
    let text;
    if (/\.pdf$/i.test(originalname)) {
      const { PDFParse } = require("pdf-parse");
      parser = new PDFParse({ data: buffer });
      text = (await parser.getText({ pageJoiner: "" })).text;
    } else if (/\.docx?$/i.test(originalname)) {
      const doc = await new WordExtractor().extract(buffer);
      text = [doc.getHeaders(), doc.getBody(), doc.getFooters()].join("\n");
    } else {
      return res.status(400).json({ msg: "Select a PDF or Word document" });
    }
    if (!text.trim()) return res.status(422).json({ msg: "The document contains no readable text" });
    res.json({ text });
  } catch {
    res.status(422).json({ msg: "Unable to read this document" });
  } finally {
    if (parser) await parser.destroy();
  }
});
module.exports = router;
