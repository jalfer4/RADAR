export interface RadarDomainEvents {
  'alert.created': {
    tenantId: string;
    alertId: string;
    severity: string;
    title: string;
    message: string;
    assetId?: string | null;
    siteId?: string | null;
    rootCauseAlertId?: string | null;
    affectedCount: number;
    createdAt: string;
  };
  'alert.updated': {
    tenantId: string;
    alertId: string;
    status: string;
    affectedCount?: number;
  };
  'asset.statusChanged': {
    tenantId: string;
    assetId: string;
    siteId: string;
    name: string;
    previousStatus: string;
    newStatus: string;
    changedAt: string;
  };
  'topology.changed': {
    tenantId: string;
    action: 'site' | 'asset' | 'link';
    entityId: string;
  };
}

type EventHandler<T> = (payload: T) => void | Promise<void>;

class DomainEventBus {
  private listeners = new Map<string, Set<EventHandler<unknown>>>();

  on<K extends keyof RadarDomainEvents>(
    event: K,
    handler: EventHandler<RadarDomainEvents[K]>,
  ): () => void {
    const set = this.listeners.get(event) ?? new Set();
    set.add(handler as EventHandler<unknown>);
    this.listeners.set(event, set);
    return () => {
      set.delete(handler as EventHandler<unknown>);
    };
  }

  emit<K extends keyof RadarDomainEvents>(
    event: K,
    payload: RadarDomainEvents[K],
  ): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const handler of set) {
      Promise.resolve(handler(payload)).catch((err) => {
        console.error(`[DomainEventBus] Error handling ${event}:`, err);
      });
    }
  }
}

export const domainEvents = new DomainEventBus();
