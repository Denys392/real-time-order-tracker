import type { ShipmentStatus } from '../value-objects/shipment-status.vo.js';

export class InvalidShipmentTransitionError extends Error {
  readonly code = 'INVALID_SHIPMENT_TRANSITION';

  constructor(
    readonly from: ShipmentStatus,
    readonly to: ShipmentStatus,
  ) {
    super(`Transición de envío no permitida: ${from} → ${to}`);
    this.name = 'InvalidShipmentTransitionError';
  }
}
