package com.goldys.platform.ingestion;

import java.util.List;

public interface SftpDrop {
  record SftpFile(String path, String filename, long size) {
    public SftpFile(String path, String filename) {
      this(path, filename, -1);
    }
  }

  List<SftpFile> list();

  byte[] download(String path);

  void markProcessed(String path);
}
