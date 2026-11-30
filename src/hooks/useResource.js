import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDemoFn } from "@/hooks/useDemoFn";
import { toast } from "sonner";
import { useSchool } from "@/contexts/SchoolContext";
import {
  listResource,
  saveResource,
  deleteResource,
  dashboardSummary,
} from "@/lib/schoolService";

export function useResource(resource, options = {}) {
  const { schoolId, academicContext } = useSchool();
  const list = useDemoFn(listResource);
  const query = useQuery({
    queryKey: [
      "res",
      schoolId,
      academicContext?.sessionId,
      academicContext?.term,
      resource,
      options.filter,
      options.search,
      options.sort,
      options.limit,
    ],
    queryFn: () =>
      list({
        data: {
          resource,
          filter: options.filter,
          search: options.search || undefined,
          sort: options.sort,
          limit: options.limit || 50,
        },
      }),
    enabled: Boolean(schoolId) && options.enabled !== false,
  });

  return {
    items: query.data?.items ?? [],
    hasMore: query.data?.has_more ?? false,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useSaveRecord(resource) {
  const { schoolId } = useSchool();
  const save = useDemoFn(saveResource);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (record) =>
      save({ data: { resource, record } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
      queryClient.invalidateQueries({ queryKey: ["summary", schoolId] });
    },
    onError: (error) =>
      toast.error(error?.message || "Could not save this record"),
  });
}

export function useDeleteRecord(resource) {
  const { schoolId } = useSchool();
  const remove = useDemoFn(deleteResource);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      remove({ data: { resource, id } }),
    onSuccess: () => {
      toast.success("Deleted");
      queryClient.invalidateQueries({ queryKey: ["res", schoolId] });
      queryClient.invalidateQueries({ queryKey: ["summary", schoolId] });
    },
    onError: (error) =>
      toast.error(error?.message || "Could not delete this record"),
  });
}

export function useSummary() {
  const { schoolId, academicContext } = useSchool();
  const summary = useDemoFn(dashboardSummary);
  return useQuery({
    queryKey: ["summary", schoolId, academicContext?.sessionId, academicContext?.term],
    queryFn: () => summary({ data: {} }),
    enabled: Boolean(schoolId),
  });
}


