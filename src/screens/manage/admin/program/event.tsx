import { AdminProgram } from './index';

/** /manage/admin/event/<id>: the page of one event. On the desk it opens beside its week. */
export function AdminEvent({ id }: { id: string }) {
  return <AdminProgram selected={id} />;
}
