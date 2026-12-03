package com.goldys.platform.connectors.ctb;

import com.goldys.platform.ingestion.port.DocumentTextExtractor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;

@Component
@Primary
public class FallbackDocumentTextExtractor implements DocumentTextExtractor {

  private static final Logger log = LoggerFactory.getLogger(FallbackDocumentTextExtractor.class);

  private final PdfBoxTextExtractor pdfBox;
  private final OcrDocumentTextExtractor ocr;

  public FallbackDocumentTextExtractor(PdfBoxTextExtractor pdfBox, OcrDocumentTextExtractor ocr) {
    this.pdfBox = pdfBox;
    this.ocr = ocr;
  }

  @Override
  public String extractText(byte[] document, String contentType) {
    String text = pdfBox.extractText(document, contentType);
    if (text != null && !text.isBlank()) {
      return text;
    }
    long started = System.currentTimeMillis();
    String ocrText = ocr.extractText(document, contentType);
    log.info(
        "Invoice PDF has no text layer; OCR fallback took {} ms",
        System.currentTimeMillis() - started);
    return ocrText;
  }
}
