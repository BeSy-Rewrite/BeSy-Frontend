import { ApprovalRequestDTO } from '../../../../../api-services-v2';
import { ORDER_APPROVAL_FORM_CONFIG } from '../../../../../configs/order/order-config';

export type ApprovalFlags = Record<string, boolean>;

const APPROVAL_FIELD_NAMES = ORDER_APPROVAL_FORM_CONFIG.fields.map(field => field.name);

/** Reduces a response or form value to exactly the flags of the form, as strict booleans. */
export function toApprovalFlags(source: object | null | undefined): ApprovalFlags {
  const values = (source ?? {}) as Record<string, unknown>;
  return Object.fromEntries(APPROVAL_FIELD_NAMES.map(name => [name, values[name] === true]));
}

/** Only the flags whose value differs from the persisted state. */
export function getChangedApprovalFlags(
  persisted: ApprovalFlags,
  current: ApprovalFlags
): Partial<ApprovalRequestDTO> {
  return Object.fromEntries(
    Object.entries(current).filter(([name, value]) => persisted[name] !== value)
  ) as Partial<ApprovalRequestDTO>;
}
