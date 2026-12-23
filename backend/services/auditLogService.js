import AuditLog from '../models/AuditLog.js';

export const recordAuditLog = async ({
  action,
  entityType,
  entityId,
  performedBy,
  previousData = null,
  newData = null,
  session = null,
}) => {
  const payload = {
    action,
    entityType,
    entityId: String(entityId),
    performedBy,
    previousData,
    newData,
    timestamp: new Date(),
  };

  if (session) {
    await AuditLog.create([payload], { session });
    return;
  }

  await AuditLog.create(payload);
};

export default recordAuditLog;
