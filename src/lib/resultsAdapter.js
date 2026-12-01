export function flattenResultSheets(sheets = []) {
  return sheets.flatMap((sheet) =>
    (sheet.results || []).map((row) => ({
      ...row,
      class_id: sheet.class_id,
      class_name: sheet.class_name,
      subject_id: sheet.subject_id,
      subject_name: sheet.subject_name,
      class_subject_id: sheet.class_subject_id,
      academic_session_id: sheet.academic_session_id,
      academic_term_id: sheet.academic_term_id,
      status: sheet.status,
      submitted_at: sheet.submitted_at,
      approved_at: sheet.approved_at,
      sheet_id: sheet.id,
    })),
  );
}

export function chooseResultsSource(apiMode, apiRows, demoRows) {
  return apiMode ? apiRows || [] : demoRows || [];
}

export function rosterForResultSheet(sheet, activeStudents = []) {
  if (!sheet) return activeStudents.filter((student) => student.status === "active");
  return (sheet.roster || []).map((student) => ({
    id: student.student_id,
    first_name: student.first_name,
    middle_name: student.middle_name,
    last_name: student.last_name,
    full_name: student.full_name,
    admission_no: student.admission_no,
    status: student.current_status,
    captured_class_id: student.captured_class_id,
    current_class_id: student.current_class_id,
    captured_at: student.captured_at,
  }));
}

export function scoresForResultSheet(sheet) {
  return Object.fromEntries((sheet?.roster || []).flatMap((student) => {
    if (!student.result) return [];
    return [[student.student_id, {
      id: student.result.id,
      ca: student.result.ca_score ?? "",
      exam: student.result.exam_score ?? "",
      status: student.result.status,
      remark: student.result.remark,
    }]];
  }));
}
