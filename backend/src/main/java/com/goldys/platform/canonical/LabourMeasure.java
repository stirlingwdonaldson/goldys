package com.goldys.platform.canonical;

public enum LabourMeasure {
  COMBINED,
  ROSTER,
  WORKED,
  LEAVE;

  public boolean timesheet() {
    return this == WORKED || this == LEAVE;
  }
}
