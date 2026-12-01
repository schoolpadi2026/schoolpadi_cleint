import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useDemoFn } from "@/hooks/useDemoFn";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, FileText, Save } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/shared/PageHeader";
import AccessDenied from "@/components/shared/AccessDenied";
import EmptyState from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { useResource, useSaveRecord } from "@/hooks/useResource";
import { useSchool } from "@/contexts/SchoolContext";
import { approveResultSheet, approveResults, getResultSheets, reopenResultSheet, saveResultSheet, submitResultSheet } from "@/lib/schoolService";
import { isApiAuth } from "@/lib/authApi";
import { fullName } from "@/lib/format";
import { rosterForResultSheet, scoresForResultSheet } from "@/lib/resultsAdapter";
import { gradeFor as gradeUsingScale, totalScore } from "@/lib/grading";

export const Route = createFileRoute("/_authed/results")({
  head: () => ({ meta: [{ title: "Results Â· SchoolPadi" }] }),
  component: ResultsPage,
});

export function gradeFor(total, scale) {
  const match = gradeUsingScale(total, scale);
  return match || { grade: "â€”", remark: "" };
}

function ResultsPage() {
  const { can, roleKey, school, schoolId, user, academicContext } = useSchool();
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const session = academicContext?.session || "";
  const term = academicContext?.term || "";
  const periodConfigured = Boolean(session && term);
  const periodOpen = Boolean(academicContext?.isActive);
  const [scores, setScores] = useState({});
  const queryClient = useQueryClient();
  const apiMode = isApiAuth();
  const approve = useDemoFn(approveResults);
  const save = useSaveRecord("results");

  const allowed = can("results.view");
  const classes = useResource("classes", { limit: 100, enabled: allowed });
  const subjects = useResource("classSubjects", {
    filter: classId ? { class_id: classId } : {},
    limit: 200,
    enabled: allowed && Boolean(classId && periodConfigured),
  });
  const students = useResource("students", {
    filter: { class_id: classId },
    limit: 200,
    enabled: allowed && Boolean(classId),
  });
  const results = useResource("results", {
    filter: {
      ...(classId ? { class_id: classId } : {}),
      ...(subjectId ? { subject_id: subjectId } : {}),
      ...(apiMode && academicContext?.sessionId ? { academic_session_id: academicContext.sessionId } : !apiMode && session ? { session } : {}),
      ...(apiMode && academicContext?.termId ? { academic_term_id: academicContext.termId } : !apiMode && term ? { term } : {}),
    },
    limit: 300,
    enabled: allowed && Boolean(classId),
  });
  const sheetsQuery = useQuery({
    queryKey: ["result-sheets", schoolId, classId, subjectId, academicContext?.termId],
    queryFn: () => getResultSheets({ class_id: classId, subject_id: subjectId, academic_term_id: academicContext?.termId }),
    enabled: apiMode && Boolean(allowed && classId && subjectId && academicContext?.termId),
  });

  useEffect(() => {
    if (apiMode) return;
    const map = {};
    for (const row of results.items)
      map[row.student_id] = {
        id: row.id,
        ca: row.ca_score ?? "",
        exam: row.exam_score ?? "",
        status: row.status,
      };
    setScores(map);
  }, [apiMode, results.items]);

  useEffect(() => {
    if (!apiMode) return;
    setScores(scoresForResultSheet(sheetsQuery.data?.[0]));
  }, [apiMode, sheetsQuery.data]);

  const selectedClass = classes.items.find((c) => c.id === classId);
  const selectedSubject = subjects.items.find(
    (s) => s.subject_id === subjectId && (!academicContext?.sessionId || s.academic_session_id === academicContext.sessionId),
  );
  const approved = useMemo(
    () => apiMode ? sheetsQuery.data?.[0]?.status === "approved" : results.items.some((r) => r.status === "approved"),
    [apiMode, sheetsQuery.data, results.items],
  );
  const activeSheet = sheetsQuery.data?.[0];
  const activeStudents = apiMode ? rosterForResultSheet(activeSheet, students.items) : students.items;
  const gradingScale = apiMode && activeSheet?.grading_scale_snapshot ? activeSheet.grading_scale_snapshot : school?.grading_scale;
  const sheetScoresComplete = Boolean(activeSheet?.roster?.length && activeSheet.roster.every((student) => {
    const score = scores[student.student_id];
    return score && score.ca !== "" && score.ca !== undefined && score.exam !== "" && score.exam !== undefined;
  }));

  const approveMutation = useMutation({
    mutationFn: () => apiMode && activeSheet?.id ? approveResultSheet(activeSheet.id) : approve({ data: { classId, session, term } }),
    onSuccess: () => {
      toast.success("Results approved for this class");
      queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
      queryClient.invalidateQueries({ queryKey: ["result-sheets", schoolId] });
    },
    onError: (error) =>
      toast.error(error?.message || "Could not approve results"),
  });
  const submitMutation = useMutation({
    mutationFn: () => activeSheet?.id ? submitResultSheet(activeSheet.id) : Promise.reject(new Error("Save a draft before submitting.")),
    onSuccess: () => { toast.success("Result sheet submitted for approval"); queryClient.invalidateQueries({ queryKey: ["res", schoolId] }); queryClient.invalidateQueries({ queryKey: ["result-sheets", schoolId] }); },
    onError: (error) => toast.error(error?.message || "Could not submit results"),
  });
  const reopenMutation = useMutation({
    mutationFn: () => {
      const reason = window.prompt("Why are these approved results being reopened?");
      if (reason === null) throw new Error("Reopening cancelled.");
      return reopenResultSheet(activeSheet.id, reason);
    },
    onSuccess: () => { toast.success("Result sheet reopened for correction"); queryClient.invalidateQueries({ queryKey: ["res", schoolId] }); queryClient.invalidateQueries({ queryKey: ["result-sheets", schoolId] }); },
    onError: (error) => { if (error?.message !== "Reopening cancelled.") toast.error(error?.message || "Could not reopen results"); },
  });

  if (!allowed) return <AccessDenied module="results" />;

  const handleSave = async () => {
    if (!periodConfigured) {
      toast.error("Configure an academic session and term before entering results.");
      return;
    }
    if (!periodOpen) {
      toast.error("This academic period is closed. Results cannot be changed.");
      return;
    }
    if (!classId || !subjectId) {
      toast.error("Choose a class and subject first");
      return;
    }
    let invalidScore = false;
    const rows = activeStudents
      .map((student) => {
        const entry = scores[student.id] || {};
        const caEmpty = entry.ca === "" || entry.ca === undefined || entry.ca === null;
        const examEmpty = entry.exam === "" || entry.exam === undefined || entry.exam === null;
        if (apiMode && caEmpty && examEmpty && !entry.id) return null;
        if (!apiMode && caEmpty && examEmpty && !entry.id) return null;
        const ca = caEmpty ? null : Number(entry.ca);
        const exam = examEmpty ? null : Number(entry.exam);
        if ((ca !== null && (!Number.isFinite(ca) || ca < 0 || ca > 40 || Math.abs(ca * 100 - Math.round(ca * 100)) >= 1e-8)) || (exam !== null && (!Number.isFinite(exam) || exam < 0 || exam > 60 || Math.abs(exam * 100 - Math.round(exam * 100)) >= 1e-8))) {
          invalidScore = true;
          return null;
        }
        const total = ca !== null && exam !== null ? totalScore(ca, exam) : null;
        const grade = total === null ? { grade: "—", remark: "" } : gradeFor(total, gradingScale);
        return {
          id: entry.id,
          student_id: student.id,
          student_name: fullName(student),
          class_id: classId,
          class_name: selectedClass?.name || "",
          subject_id: subjectId,
          subject_name: selectedSubject?.subject_name || "",
          session,
          term,
          ca_score: ca,
          exam_score: exam,
          grade: grade.grade,
          remark: grade.remark,
          teacher_email: user?.email || "",
          status: entry.status === "approved" ? "approved" : apiMode ? "draft" : "submitted",
          ...(apiMode ? {} : { teacher_email: user?.email || "" }),
        };
      })
      .filter(Boolean);

    if (invalidScore) {
      toast.error("Check the scores: CA must be 0–40 and the exam must be 0–60.");
      return;
    }

    if (!rows.length) {
      toast.error("Enter at least one score");
      return;
    }
    if (apiMode) {
      const assignment = subjects.items.find((item) => item.subject_id === subjectId && (!academicContext?.sessionId || item.academic_session_id === academicContext.sessionId));
      if (!assignment) { toast.error("The selected subject has no assignment in the active academic session."); return; }
      await saveResultSheet({ classSubjectId: assignment.id, academicTermId: academicContext.termId, rows: rows.map(({ student_id, ca_score, exam_score }) => ({ student_id, ca_score, exam_score })) });
      await sheetsQuery.refetch();
    } else {
      for (const row of rows) await save.mutateAsync(row);
    }
    toast.success(
      `Saved results for ${rows.length} student${rows.length === 1 ? "" : "s"}`,
    );
    queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
    queryClient.invalidateQueries({ queryKey: ["result-sheets", schoolId] });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Academic management"
        title="Results"
        description="Enter continuous assessment and examination scores. Totals, grades and remarks are calculated from the school grading scale."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link to="/results/report-cards">
                <FileText className="h-3.5 w-3.5" /> Report cards
              </Link>
            </Button>
            {apiMode && can("results.approve") && activeSheet?.status === "submitted" ? (
              <Button variant="outline" size="sm" className="gap-1.5" disabled={approveMutation.isPending || !periodOpen} onClick={() => approveMutation.mutate()}>
                <BadgeCheck className="h-3.5 w-3.5" /> Approve subject results
              </Button>
            ) : !apiMode && can("results.approve") && classId ? (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                disabled={approveMutation.isPending || approved || !periodOpen}
                onClick={() => approveMutation.mutate()}
              >
                <BadgeCheck className="h-3.5 w-3.5" />{" "}
                {approved ? "Approved" : "Approve class results"}
              </Button>
            ) : null}
            {apiMode && can("results.approve") && ["head_teacher", "administrator", "proprietor"].includes(roleKey) && activeSheet?.status === "approved" ? (
              <Button variant="outline" size="sm" disabled={reopenMutation.isPending} onClick={() => reopenMutation.mutate()}>
                {reopenMutation.isPending ? "Reopening…" : "Reopen results"}
              </Button>
            ) : null}
            {can("results.create") ? (
              <Button
                size="sm"
                className="gap-1.5"
                onClick={handleSave}
                disabled={save.isPending || !periodConfigured || !periodOpen || (apiMode && sheetsQuery.isLoading) || (apiMode && activeSheet && activeSheet.status !== "draft")}
              >
                <Save className="h-3.5 w-3.5" />{" "}
                {save.isPending ? "Savingâ€¦" : "Save scores"}
              </Button>
            ) : null}
            {apiMode && can("results.create") && activeSheet?.status === "draft" ? (
              <Button variant="outline" size="sm" disabled={submitMutation.isPending || !periodOpen || !sheetScoresComplete} onClick={() => submitMutation.mutate()}>
                {submitMutation.isPending ? "Submitting…" : "Submit for approval"}
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="sp-card grid gap-2 p-3 sm:grid-cols-2">
        <select
          value={classId}
          onChange={(event) => {
            setClassId(event.target.value);
            setSubjectId("");
            setScores({});
          }}
          className="h-9 rounded-md border border-input bg-white px-2.5 text-[13px] outline-none focus:ring-2 focus:ring-ring/30"
        >
          <option value="">Select class</option>
          {classes.items.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={subjectId}
          onChange={(event) => { setSubjectId(event.target.value); setScores({}); }}
          className="h-9 rounded-md border border-input bg-white px-2.5 text-[13px] outline-none focus:ring-2 focus:ring-ring/30"
          disabled={!classId}
        >
          <option value="">Select subject</option>
            {subjects.items.filter((s) => !academicContext?.sessionId || s.academic_session_id === academicContext.sessionId).map((s) => (
            <option key={s.id} value={s.subject_id}>
              {s.subject_name}
            </option>
          ))}
        </select>
      </div>

      <div className="sp-card overflow-hidden">
        {!periodConfigured ? (
          <EmptyState title="No academic period configured" description="Configure an academic session and term in School Settings before entering or reviewing results." />
        ) : !classId ? (
          <EmptyState
            title="Choose a class"
            description="Select a class and subject to enter or review scores."
          />
        ) : apiMode && sheetsQuery.isLoading ? (
          <EmptyState title="Loading result sheet" description="Retrieving the saved roster and scores for this class, subject and term." />
        ) : !activeStudents.length ? (
          <EmptyState
            title={apiMode && activeSheet ? "No students were captured for this sheet" : "No students in this class"}
            description={apiMode && activeSheet ? "This saved roster is empty. New enrolments are not added to existing sheets." : "Assign active students to this class before creating a result sheet."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left">
              <thead>
                <tr className="border-b border-border bg-slate-50/70">
                  <th className="sp-table-head px-4 py-2.5">Student</th>
                  <th className="sp-table-head px-4 py-2.5">CA (40)</th>
                  <th className="sp-table-head px-4 py-2.5">Exam (60)</th>
                  <th className="sp-table-head px-4 py-2.5">Total</th>
                  <th className="sp-table-head px-4 py-2.5">Grade</th>
                  <th className="sp-table-head px-4 py-2.5">Remark</th>
                  <th className="sp-table-head px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {activeStudents.map((student) => {
                  const entry = scores[student.id] || {};
                  const hasScores = entry.ca !== "" && entry.ca !== undefined && entry.exam !== "" && entry.exam !== undefined;
                  const total = hasScores ? totalScore(entry.ca, entry.exam) : null;
                  const grade = gradeFor(total, gradingScale);
                  return (
                    <tr
                      key={student.id}
                      className="border-b border-border/70 last:border-0"
                    >
                      <td className="px-4 py-2">
                        <p className="text-[13px] font-semibold text-slate-900">
                          {fullName(student)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {student.admission_no}
                        </p>
                      </td>
                      <td className="px-4 py-2">
          <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="40"
                          value={entry.ca ?? ""}
                          disabled={!can("results.create") || !periodOpen || (apiMode && activeSheet && activeSheet.status !== "draft")}
                          onChange={(event) =>
                            setScores((prev) => ({
                              ...prev,
                              [student.id]: {
                                ...prev[student.id],
                                ca: event.target.validity.badInput ? "invalid" : event.target.value,
                              },
                            }))
                          }
                          className="h-8 w-20 rounded-md border border-input px-2 text-[13px] outline-none focus:ring-2 focus:ring-ring/30"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="60"
                          value={entry.exam ?? ""}
                          disabled={!can("results.create") || !periodOpen || (apiMode && activeSheet && activeSheet.status !== "draft")}
                          onChange={(event) =>
                            setScores((prev) => ({
                              ...prev,
                              [student.id]: {
                                ...prev[student.id],
                                exam: event.target.validity.badInput ? "invalid" : event.target.value,
                              },
                            }))
                          }
                          className="h-8 w-20 rounded-md border border-input px-2 text-[13px] outline-none focus:ring-2 focus:ring-ring/30"
                        />
                      </td>
                      <td className="px-4 py-2 text-[13px] font-semibold text-slate-900">
                        {total ?? "â€”"}
                      </td>
                      <td className="px-4 py-2 text-[13px]">
                        {total !== null ? grade.grade : "â€”"}
                      </td>
                      <td className="px-4 py-2 text-[13px] text-muted-foreground">
                        {total !== null ? grade.remark : "â€”"}
                      </td>
                      <td className="px-4 py-2 text-[11px] capitalize text-muted-foreground">
                        {entry.status || "not entered"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-[11px] text-muted-foreground">
        Grading scale:{" "}
        {(gradingScale || [])
          .map((g) => `${g.grade} ${g.min}-${g.max}`)
          .join(" Â· ") || "not configured"}
      </p>
    </div>
  );
}


