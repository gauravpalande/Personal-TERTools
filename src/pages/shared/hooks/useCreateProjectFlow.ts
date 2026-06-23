// pages/shared/hooks/useCreateProjectFlow.ts
import { useCallback, useRef, useState } from "react";
import type { ProjectLite } from "../projectTypes";

type Resolver = (project: ProjectLite | null) => void;

/**
 * Coordinates the shared create-project dialog and exposes promise-based
 * completion helpers to pages that need the created project immediately.
 */
export function useCreateProjectFlow() {
  const [isOpen, setIsOpen] = useState(false);
  const resolverRef = useRef<Resolver | null>(null);

  /**
   * Opens the project dialog and resolves with the created project, or null
   * when the user cancels. A second open safely resolves the previous waiter.
   */
  const openCreateProject = useCallback((): Promise<ProjectLite | null> => {
    resolverRef.current?.(null);

    return new Promise<ProjectLite | null>((resolve) => {
      resolverRef.current = resolve;
      setIsOpen(true);
    });
  }, []);

  const handleComplete = useCallback((project: ProjectLite) => {
    resolverRef.current?.(project);
    resolverRef.current = null;
    setIsOpen(false);
  }, []);

  const handleCancel = useCallback(() => {
    resolverRef.current?.(null);
    resolverRef.current = null;
    setIsOpen(false);
  }, []);

  return {
    isOpen,
    openCreateProject,
    handleComplete,
    handleCancel,
  };
}
