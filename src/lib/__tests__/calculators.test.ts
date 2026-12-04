import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateCostSheet,
  calculateEMI,
  calculateLoanEligibility,
  calculatePrepayment,
  calculateRentVsBuy,
  calculateStampDutyGst,
  convertArea,
} from "../calculators";

test("calculateEMI returns accurate EMI and amortization rows", () => {
  const res = calculateEMI(10_000_000, 8.5, 20);
  assert.ok(res.monthlyEmi > 86000 && res.monthlyEmi < 87500);
  assert.equal(res.yearlySchedule.length, 20);
  assert.equal(res.yearlySchedule[19].closingBalance, 0);
});

test("calculateLoanEligibility accounts for existing EMIs", () => {
  const res = calculateLoanEligibility({
    monthlyIncome: 300000,
    existingEmis: 30000,
    annualRatePct: 8.5,
    tenureYears: 20,
    foirPct: 50,
    ltvPct: 80,
  });
  assert.equal(res.maxEmi, 120000);
  assert.ok(res.maxLoanAmount > 13_000_000);
  assert.ok(res.maxPropertyPrice > res.maxLoanAmount);
});

test("calculateStampDutyGst applies Maharashtra registration cap", () => {
  const res = calculateStampDutyGst({
    agreementValue: 20_000_000,
    stampDutyPct: 6,
    registrationPct: 1,
    registrationCap: 30000,
    gstPct: 5,
  });
  assert.equal(res.stampDuty, 1_200_000);
  assert.equal(res.registrationFee, 30_000);
  assert.equal(res.gst, 1_000_000);
  assert.equal(res.allInPrice, 22_230_000);
});

test("calculateCostSheet sums base, floor rise, parking, plc, and taxes", () => {
  const res = calculateCostSheet({
    carpetArea: 1000,
    ratePerSqft: 25000,
    floorNo: 11,
    floorRisePerSqft: 100,
    parkingCount: 2,
    parkingRate: 500000,
    plcAmount: 500000,
    gstPct: 5,
    stampDutyPct: 6,
  });
  assert.equal(res.basePrice, 25_000_000);
  assert.equal(res.floorRiseTotal, 1_000_000);
  assert.equal(res.parkingTotal, 1_000_000);
  assert.equal(res.agreementValue, 27_500_000);
  assert.ok(res.finalPrice > res.agreementValue);
});

test("convertArea converts carpet to builtup/super-builtup and sq m", () => {
  const res = convertArea({
    value: 1000,
    basis: "carpet",
    unit: "sqft",
    loadingPct: 30,
  });
  assert.equal(res.carpetSqft, 1000);
  assert.equal(res.builtupSqft, 1150);
  assert.equal(res.superBuiltupSqft, 1300);
  assert.ok(res.carpetSqm > 92 && res.carpetSqm < 93.5);
});

test("calculateRentVsBuy and calculatePrepayment compute savings", () => {
  const rvb = calculateRentVsBuy({
    propertyPrice: 20_000_000,
    downPaymentPct: 20,
    loanRatePct: 8.5,
    tenureYears: 20,
    monthlyRent: 65000,
    rentEscalationPct: 7,
    appreciationPct: 8,
  });
  assert.equal(rvb.series.length, 10);
  assert.ok(rvb.year10!.buyNetWorth > 0);

  const prep = calculatePrepayment({
    principal: 10_000_000,
    annualRatePct: 8.5,
    tenureYears: 20,
    extraMonthly: 20000,
    lumpSum: 500000,
  });
  assert.ok(prep.interestSaved > 0);
  assert.ok(prep.monthsReduced > 0);
});
