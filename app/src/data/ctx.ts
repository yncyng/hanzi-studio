import type { Content } from '../domain/content/types';
import type { ProjectCtx } from '../domain/events/project';
import { createSrs, type Srs } from '../domain/srs/scheduler';
import { srsHandlers } from '../domain/srs/handlers';

export let srs: Srs;

/** Builds the projection context: content-aware SRS handlers over one scheduler instance. */
export async function buildCtx(content: Content): Promise<ProjectCtx> {
  srs = await createSrs();
  return { handlers: srsHandlers(content, srs) };
}
