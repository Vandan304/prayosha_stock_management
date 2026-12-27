# AES-256-GCM Field-Level Encryption & MongoDB Atlas Backup Strategy

## 1. Encryption Architecture
- **Service**: `backend/services/encryptionService.js`
- **Algorithm**: `AES-256-GCM` (Node.js built-in `crypto`)
- **Key size**: 256-bit (32 bytes)
- **IV**: 12-byte cryptographically secure random IV per encryption (`crypto.randomBytes(12)`)
- **Auth Tag**: 16-byte authentication tag (`authTagLength: 16`)
- **AAD**: Binds ciphertext to `collection:documentId:field`
- **Envelope format**: `enc:v1:<kid>:<iv_b64>:<authTag_b64>:<ciphertext_b64>`
- **Fail-closed**: Any tampering, wrong key, or invalid envelope throws an error and never falls back to plaintext.

## 2. Field Classification
### Encrypted / Migration-Ready Sensitive Fields
- `Jewellers`: `mobile`, `notes`
- `GoldBalanceTransactions`: `referenceNote`
- `Bills`: `remarks`
- Additional fields can be added using `encryptField` / `decryptField` / `encryptDocumentFields` / `decryptDocumentFields`.

### Intentionally Kept Queryable (Aggregations, Sorting, Filtering)
- `GoldBalanceTransactions`: `jeweller`, `transactionDate`, `entryType`, `fineAdded`, `totalReceivedFine`, `balanceAfter` (required for MongoDB authoritative balance aggregation).
- `Items`: `objectId`, `category`, `jewelleryType`, `status`, `grossWeight`, `netWeight`, `purity`, `qrToken` (required for inventory filtering, QR lookup, and billing calculations).
- `Bills`: `billNumber`, `billDate`, `jeweller`, `status`, numeric totals (required for bill numbering, history filtering, and summaries).

## 3. Environment Variables (Backend ONLY)
Never use `VITE_` prefixes and never commit `.env` to Git.
```bash
DATA_ENCRYPTION_KEY_ID=v1
DATA_ENCRYPTION_KEY=<base64-32-byte-key>
# Optional for key rotation (active + historical keys):
# DATA_ENCRYPTION_KEYS={"v1":"<base64-key-1>","v2":"<base64-key-2>"}
# Optional separate HMAC-SHA256 blind index key:
# BLIND_INDEX_KEY=<base64-32-byte-key>
```
Generate a 32-byte key:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## 4. Safe Data Migration
1. Back up MongoDB Atlas first.
2. Run dry-run:
   ```bash
   node backend/scripts/migrateEncryptData.js
   ```
3. Apply migration once dry-run reports `errors=0`:
   ```bash
   node backend/scripts/migrateEncryptData.js --apply
   ```
The script is idempotent (skips already-encrypted fields) and performs round-trip decryption verification before every write.

## 5. Key Rotation Procedure
1. Generate a new 32-byte key (`v2`).
2. Add both `v1` and `v2` to `DATA_ENCRYPTION_KEYS` and set `DATA_ENCRYPTION_KEY_ID=v2`.
3. New writes automatically use `v2`; historical `v1` records remain decryptable.
4. Re-encrypt existing records using `rotateEncryptedField` from `encryptionService.js`.
5. Keep `v1` in the keyring until all backups/records using `v1` are verified migrated.

## 6. MongoDB Atlas Backup & Recovery
1. Enable **Automated Continuous / Cloud Backups** in MongoDB Atlas (encrypted at rest by Atlas).
2. Keep `DATA_ENCRYPTION_KEY` / KMS master keys completely separate from MongoDB backups and GitHub.
3. Restrict Atlas backup access using least-privilege IAM roles and MFA.
4. Retain multiple recovery points (daily + weekly snapshots).
5. **Restore testing**: Restore to a separate staging cluster/database only — never overwrite production during a test. Verify records decrypt cleanly with the matching `kid`.
