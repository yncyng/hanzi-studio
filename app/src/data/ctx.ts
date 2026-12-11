import type { Content } from '../domain/content/types';
import type { ProjectCtx } from '../domain/events/project';

/** Builds the projection context (content-aware handlers). The SRS handlers are added in M5. */
export async function buildCtx(_content: Content): Promise<ProjectCtx> {
  return {};
}
