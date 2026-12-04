import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal } from '@/ui/Modal';
import { usersApi } from '@/api/endpoints';
import { useToast } from '@/ui/Toast';
import type { AdminAchievement, UserRow } from '@/types';

const ROLE_LABEL: Record<string, string> = {
  special: 'Especiales',
  player: 'Jugador',
  coach: 'Coach',
};

const ROLE_ORDER = ['special', 'player', 'coach'];

export function UserAchievementsModal({
  user, onClose,
}: {
  user: UserRow | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();

  const query = useQuery({
    queryKey: ['user-achievements', user?.id],
    queryFn: () => usersApi.listAchievements(user!.id),
    enabled: !!user,
  });

  const mutate = useMutation({
    mutationFn: ({ key, granted }: { key: string; granted: boolean }) =>
      usersApi.patchAchievement(user!.id, key, granted),
    onSuccess: (data, vars) => {
      toast.success(vars.granted ? 'Logro otorgado' : 'Logro quitado');
      qc.setQueryData(['user-achievements', user?.id], data);
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e) => toast.error(e),
  });

  const porRol = useMemo(() => {
    const todos = query.data?.achievements ?? [];
    // A un jugador no se le muestran los 10 logros de coach, y al revés igual.
    // Los especiales (el Mago) se muestran siempre. Si el usuario no tiene
    // ningún rol reconocido, se muestra el catálogo completo.
    const roles = user?.roles ?? [];
    const visibles = roles.some((r) => r === 'player' || r === 'coach')
      ? todos.filter((a) => a.role === 'special' || roles.includes(a.role))
      : todos;

    const items = visibles;
    const grupos = new Map<string, AdminAchievement[]>();
    for (const a of items) {
      const lista = grupos.get(a.role);
      if (lista) lista.push(a);
      else grupos.set(a.role, [a]);
    }
    for (const lista of grupos.values()) lista.sort((x, y) => x.sort_order - y.sort_order);
    return ROLE_ORDER
      .filter((r) => grupos.has(r))
      .map((r) => [r, grupos.get(r)!] as const);
  }, [query.data, user]);

  const otorgados = (query.data?.achievements ?? []).filter((a) => a.granted_by_admin).length;

  return (
    <Modal open={!!user} onClose={onClose} title={`Logros · ${user?.full_name ?? ''}`}>
      <div className="space-y-4">
        <p className="text-[13px] text-white/55">
          Los que otorgues desde acá quedan fijos: <strong>ningún test posterior puede
          quitarlos</strong>, aunque el jugador no llegue al puntaje. Solo se quitan desde
          esta misma pantalla.
        </p>

        {query.isPending && <p className="text-[13px] text-white/40">Cargando logros…</p>}
        {query.isError && (
          <p className="text-[13px] text-red-300">No se pudieron cargar los logros.</p>
        )}

        {porRol.map(([rol, items]) => (
          <div key={rol} className="space-y-1.5">
            <h3 className="text-[11px] uppercase tracking-wide text-white/40 font-semibold">
              {ROLE_LABEL[rol] ?? rol}
            </h3>
            {items.map((a) => {
              const pendiente = mutate.isPending && mutate.variables?.key === a.key;
              return (
                <div
                  key={a.key}
                  className="flex items-start gap-3 rounded-lg border border-white/[.06] bg-white/[.02] px-3 py-2.5"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[13px] font-medium text-white">{a.title}</span>
                      {a.granted_by_admin && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-nova-cyan/20 text-nova-cyan">
                          OTORGADO
                        </span>
                      )}
                      {a.unlocked && !a.granted_by_admin && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-400/15 text-emerald-300">
                          GANADO
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] text-white/45 mt-0.5">{a.description}</p>
                    {a.unlocked && !a.granted_by_admin && (
                      <p className="text-[11px] text-white/30 mt-1">
                        Lo ganó jugando. Si lo quitas, el sistema se lo devolverá en el
                        próximo cálculo mientras siga cumpliendo.
                      </p>
                    )}
                  </div>

                  <button
                    className="btn !py-1 !px-2.5 text-[12px] shrink-0 self-center"
                    disabled={pendiente || mutate.isPending}
                    onClick={() => mutate.mutate({ key: a.key, granted: !a.unlocked })}
                  >
                    {pendiente ? '…' : a.unlocked ? 'Quitar' : 'Otorgar'}
                  </button>
                </div>
              );
            })}
          </div>
        ))}

        <div className="flex items-center justify-between pt-1">
          <span className="text-[12px] text-white/35">
            {otorgados > 0
              ? `${otorgados} otorgado${otorgados === 1 ? '' : 's'} a mano`
              : 'Ninguno otorgado a mano'}
          </span>
          <button className="btn" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </Modal>
  );
}
