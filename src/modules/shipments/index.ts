export { SHIPMENT_STATUSES, isShipmentStatus, type ShipmentStatus } from './domain/value-objects/shipment-status.vo.js';
export {
  ShipmentTransitionService,
  SHIPMENT_TRANSITIONS,
  type TransitionDecision,
} from './domain/services/shipment-transition.service.js';
export { InvalidShipmentTransitionError } from './domain/errors/invalid-shipment-transition.error.js';
