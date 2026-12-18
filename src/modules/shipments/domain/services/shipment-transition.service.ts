import { InvalidShipmentTransitionError } from '../errors/invalid-shipment-transition.error.js';
import type { ShipmentStatus } from '../value-objects/shipment-status.vo.js';

export const SHIPMENT_TRANSITIONS: Readonly<Record<ShipmentStatus, readonly ShipmentStatus[]>> = {
  CREATED: ['PENDING_PICKUP', 'CANCELLED'],
  PENDING_PICKUP: ['IN_TRANSIT', 'EXCEPTION', 'CANCELLED'],
  IN_TRANSIT: ['OUT_FOR_DELIVERY', 'DELIVERED', 'EXCEPTION', 'RETURNED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'FAILED_DELIVERY', 'EXCEPTION'],
  FAILED_DELIVERY: ['OUT_FOR_DELIVERY', 'EXCEPTION', 'RETURNED'],
  EXCEPTION: ['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RETURNED'],
  DELIVERED: [],
  RETURNED: [],
  CANCELLED: [],
};

export type TransitionDecision = 'apply' | 'noop' | 'reject';

export class ShipmentTransitionService {
  evaluate(from: ShipmentStatus, to: ShipmentStatus): TransitionDecision {
    if (from === to) return 'noop';
    return SHIPMENT_TRANSITIONS[from].includes(to) ? 'apply' : 'reject';
  }

  canTransition(from: ShipmentStatus, to: ShipmentStatus): boolean {
    return this.evaluate(from, to) === 'apply';
  }

  assertTransition(from: ShipmentStatus, to: ShipmentStatus): void {
    if (this.evaluate(from, to) === 'reject') throw new InvalidShipmentTransitionError(from, to);
  }

  allowedFrom(from: ShipmentStatus): readonly ShipmentStatus[] {
    return SHIPMENT_TRANSITIONS[from];
  }

  isTerminal(status: ShipmentStatus): boolean {
    return SHIPMENT_TRANSITIONS[status].length === 0;
  }

  canCancel(status: ShipmentStatus): boolean {
    return this.canTransition(status, 'CANCELLED');
  }
}
