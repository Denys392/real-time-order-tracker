import { describe, expect, it } from 'vitest';
import {
  InvalidShipmentTransitionError,
  SHIPMENT_STATUSES,
  SHIPMENT_TRANSITIONS,
  ShipmentTransitionService,
} from '../../../src/modules/shipments/index.js';

const service = new ShipmentTransitionService();

describe('matriz de transiciones de envíos', () => {
  it('define una entrada para cada estado y solo apunta a estados válidos', () => {
    expect(Object.keys(SHIPMENT_TRANSITIONS).sort()).toEqual([...SHIPMENT_STATUSES].sort());
    for (const targets of Object.values(SHIPMENT_TRANSITIONS)) {
      for (const target of targets) expect(SHIPMENT_STATUSES).toContain(target);
    }
  });

  it('no tiene auto-transiciones', () => {
    for (const status of SHIPMENT_STATUSES) {
      expect(SHIPMENT_TRANSITIONS[status]).not.toContain(status);
    }
  });

  it('DELIVERED, RETURNED y CANCELLED son terminales', () => {
    for (const status of ['DELIVERED', 'RETURNED', 'CANCELLED'] as const) {
      expect(service.isTerminal(status)).toBe(true);
    }
  });

  it('el camino feliz es válido', () => {
    const path = ['CREATED', 'PENDING_PICKUP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;
    for (let i = 0; i < path.length - 1; i++) {
      expect(service.canTransition(path[i]!, path[i + 1]!)).toBe(true);
    }
  });

  it('solo se puede cancelar antes de IN_TRANSIT', () => {
    expect(service.canCancel('CREATED')).toBe(true);
    expect(service.canCancel('PENDING_PICKUP')).toBe(true);
    for (const status of ['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'FAILED_DELIVERY', 'EXCEPTION', 'DELIVERED'] as const) {
      expect(service.canCancel(status)).toBe(false);
    }
  });

  it('un evento repetido es noop, no un error', () => {
    expect(service.evaluate('IN_TRANSIT', 'IN_TRANSIT')).toBe('noop');
    expect(() => service.assertTransition('IN_TRANSIT', 'IN_TRANSIT')).not.toThrow();
  });

  it('rechaza retrocesos y salidas de estados terminales', () => {
    expect(service.evaluate('DELIVERED', 'IN_TRANSIT')).toBe('reject');
    expect(service.evaluate('IN_TRANSIT', 'CREATED')).toBe('reject');
    expect(() => service.assertTransition('CANCELLED', 'CREATED')).toThrow(InvalidShipmentTransitionError);
  });
});
