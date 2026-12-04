import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeIndianPhone,
  validateIndianPhone,
  formatIndianPhoneDisplay,
  toWhatsAppDigits,
} from "../phone";
import {
  formatINRCompact,
  formatBudgetRange,
  parseBudgetToINR,
  renderWhatsAppTemplate,
} from "../format";
import { encryptSecret, decryptSecret, maskSecret } from "../crypto";

test("normalizeIndianPhone normalizes valid Indian phone formats", () => {
  assert.equal(normalizeIndianPhone("9876543210"), "+919876543210");
  assert.equal(normalizeIndianPhone("09876543210"), "+919876543210");
  assert.equal(normalizeIndianPhone("919876543210"), "+919876543210");
  assert.equal(normalizeIndianPhone("+91 98765 43210"), "+919876543210");
  assert.equal(normalizeIndianPhone("+91-98765-43210"), "+919876543210");
  assert.equal(normalizeIndianPhone(9820112233), "+919820112233");
});

test("normalizeIndianPhone rejects invalid numbers", () => {
  assert.equal(normalizeIndianPhone("1234567890"), null); // starts with 1
  assert.equal(normalizeIndianPhone("5123456789"), null); // starts with 5
  assert.equal(normalizeIndianPhone("987654321"), null); // 9 digits
  assert.equal(normalizeIndianPhone(""), null);
  assert.equal(normalizeIndianPhone(null), null);
  assert.equal(validateIndianPhone("12345").valid, false);
});

test("phone formatting and WhatsApp helper", () => {
  assert.equal(formatIndianPhoneDisplay("+919876543210"), "+91 98765 43210");
  assert.equal(toWhatsAppDigits("+91 98765-43210"), "919876543210");
});

test("INR currency formatting and parsing", () => {
  assert.equal(formatINRCompact(8500000), "₹85 L");
  assert.equal(formatINRCompact(14500000), "₹1.45 Cr");
  assert.equal(formatBudgetRange(7500000, 12000000), "₹75 L – ₹1.2 Cr");
  assert.equal(parseBudgetToINR("1.5 Cr"), 15000000);
  assert.equal(parseBudgetToINR("85 L"), 8500000);
  assert.equal(parseBudgetToINR("9500000"), 9500000);
});

test("WhatsApp template interpolation", () => {
  const msg = renderWhatsAppTemplate(
    "Hi {{name}}, interest in {{project}} ({{bhk}}) at {{location}} - {{agent}}",
    {
      name: "Aarav Sharma",
      project: "Lodha Park",
      bhk: "3 BHK",
      location: "Worli",
      agent: "Rohan",
    }
  );
  assert.equal(
    msg,
    "Hi Aarav Sharma, interest in Lodha Park (3 BHK) at Worli - Rohan"
  );
});

test("AES-256-GCM encryption roundtrip and masking", () => {
  const token = "EAAGm0PX4ZCpsBAExampleMetaToken123456";
  const encrypted = encryptSecret(token);
  assert.notEqual(encrypted, token);
  assert.equal(encrypted.split(":").length, 3);
  assert.equal(decryptSecret(encrypted), token);
  assert.equal(maskSecret(token), "EAAG••••••••3456");
});
