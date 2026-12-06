// The shapes of the ids devcorner gives, as the plugin reads them before a
// word of devcorner's reaches a toast, a prompt or the row: nothing but an id
// of the right shape is said.

/**
 * A devcorner id in any form devcorner gives one: in a key (ra-r3, me-t5,
 * ra-t5-q2, ra-t5@rangojs), or as an older devcorner wrote it (dc-r3,
 * dc-q3@acme).
 */
export const ID =
  /^[a-z][a-z0-9]{0,9}-[a-z]\d{1,9}(?:-[a-z]\d{1,9})?(?:@[a-z0-9-]{1,40})?$/;

/** A conversation's id, in a key (me-h3) or as an older devcorner wrote it (dc-h3). */
export const CONVERSATION = /^(?:me|dc)-h\d{1,12}$/;

/** A message's id, in any form (`ID`): me-m9, ra-m9, dc-m9@acme. */
export const MESSAGE = /^[a-z][a-z0-9]{0,9}-m\d{1,12}(?:@[a-z0-9-]{1,40})?$/i;

/**
 * A paste's id: always the person's own store's, in its key (me-p4) or as an
 * older devcorner wrote it (dc-p4).
 */
export const PASTE_ID = /^(?:me|dc)-p\d{1,12}$/i;

/** An id without its store's tail: dc-s7@acme as dc-s7; null for an id with none. */
export const shortId = (id: string) =>
  id.includes("@") ? id.split("@")[0]! : null;
