import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal } from '@/ui/Modal';
import { usersApi } from '@/api/endpoints';
import { useToast } from '@/ui/Toast';
import { useConfirm } from '@/ui/Confirm';
import { EmptyState } from '@/ui/EmptyState';
import type { AdminEvaluation, UserRow } from '@/types';

const PILLAR_LABEL: Record<string, string> = {
  tech: 'Técnico',
  tact: 'Táctico',
  ment: 'Mental',
  phys: 'Físico',
};

const SOURCE_LABEL: Record<string, string> = {
  full_test: 'Test completo',
  partial_test: 'Test parcial',
  class_session: 'Clase',
  post_match: 'Post-partido',
};

function fecha(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function UserEvaluationsModal({
  user, onClose,
}: {
  user: UserRow | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();

  const query = useQuery({
    queryKey: ['user-evaluations', user?.id],
    queryFn: () => usersApi.listEvaluations(user!.id),
    enabled: !!user,
  });

  const mutate = useMutation({
    mutationFn: (ev: AdminEvaluation) => usersApi.deleteEvaluation(user!.id, ev.id),
    onSuccess: (res) => {
      toast.success(
        res.pillar_cleared
          ? 'Prueba borrada. Era la única del pilar, así que quedó sin medir.'
          : 'Prueba borrada y pilar recalculado.',
      );
      qc.invalidateQueries({ queryKey: ['user-evaluations', user?.id] });
      qc.invalidateQueries({ queryKey: ['user-achievements', user?.id] });
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e) => toast.error(e),
  });

  async function borrar(ev: AdminEvaluation) {
    const pilar = PILLAR_LABEL[ev.pillar] ?? ev.pillar;
    const ok = await confirm({
      title: 'Borrar esta prueba',
      danger: true,
      confirmLabel: 'Borrar',
      message: (
        <div className="space-y-2 text-[13px]">
          <p>
            <strong>{pilar}</strong> del {fecha(ev.created_at)}
            {ev.coach_name ? <> · coach {ev.coach_name}</> : null}
            {ev.overall_score != null ? <> · {Math.round(ev.overall_score)} pts</> : null}
          </p>
          <p className="text-white/55">
            Se recalculan los puntajes de pilar del jugador y los logros que dependen
            del último test. Si era la única prueba de ese pilar, el pilar queda sin
            medir. El OVR no cambia.
          </p>
          <p className="text-white/40">No se puede deshacer.</p>
        </div>
      ),
    });
    if (ok) mutate.mutate(ev);
  }

  const evaluaciones = query.data?.evaluations ?? [];

  return (
    <Modal open={!!user} onClose={onClose} title={`Pruebas · ${user?.full_name ?? ''}`} width="max-w-2xl">
      <div className="space-y-3">
        <p className="text-[13px] text-white/55">
          Pruebas que le hicieron sus coaches, de la más reciente a la más antigua.
          Borrar una recalcula los puntajes de pilar y los logros atados al último test;
          el OVR no se toca.
        </p>

        {query.isPending && <p className="text-[13px] text-white/40">Cargando pruebas…</p>}
        {query.isError && (
          <p className="text-[13px] text-red-300">No se pudieron cargar las pruebas.</p>
        )}
        {!query.isPending && !query.isError && evaluaciones.length === 0 && (
          <EmptyState
            title="Sin pruebas registradas"
            hint="A este jugador todavía no le han hecho ningún test."
            compact
          />
        )}

        {evaluaciones.map((ev) => {
          const pendiente = mutate.isPending && mutate.variables?.id === ev.id;
          return (
            <div
              key={ev.id}
              className="flex items-center gap-3 rounded-lg border border-white/[.06] bg-white/[.02] px-3 py-2.5"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[13px] font-medium text-white">
                    {PILLAR_LABEL[ev.pillar] ?? ev.pillar}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-white/10 text-white/60">
                    {SOURCE_LABEL[ev.source] ?? ev.source}
                  </span>
                  {ev.overall_score != null && (
                    <span className="text-[12px] text-nova-cyan font-semibold tabular-nums">
                      {Math.round(ev.overall_score)} pts
                    </span>
                  )}
                </div>
                <p className="text-[12px] text-white/45 mt-0.5">
                  {fecha(ev.created_at)}
                  {ev.coach_name ? ` · ${ev.coach_name}` : ''}
                </p>
              </div>

              <button
                className="btn !py-1 !px-2.5 text-[12px] shrink-0 text-red-300"
                disabled={pendiente || mutate.isPending}
                onClick={() => void borrar(ev)}
              >
                {pendiente ? '…' : 'Borrar'}
              </button>
            </div>
          );
        })}

        <div className="flex justify-end pt-1">
          <button className="btn" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </Modal>
  );
}
