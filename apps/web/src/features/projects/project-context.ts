import { useOutletContext } from 'react-router';
import type { Project } from '@researchflow/shared';

export interface ProjectLayoutContext {
  project: Project;
  refetch: () => void;
}

export function useProjectContext(): ProjectLayoutContext {
  return useOutletContext<ProjectLayoutContext>();
}
