package com.goldys.platform.ingestion;

import java.util.List;

public interface SftpDrop {
  record SftpFile(String path, String filename) {}

  List<SftpFile> list();

  byte[] download(String path);

  void markProcessed(String path);
}
